"""Read bounded Atlassian evidence from trusted tenant and scope configuration."""

import base64
import json
from datetime import datetime, timezone
import os
import re
import tempfile
import time
import uuid
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, Request, build_opener

FIELDS = "project,summary,description,status,updated,parent,issuelinks,fixVersions,components,labels"
PAGE_LIMIT = 20
SOURCE_LIMIT = 30


class Unavailable(Exception):
    """A safe failure description, without provider content."""


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


class Client:
    def __init__(self, base, authorization, deadline):
        self.base, self.authorization, self.deadline = base, authorization, deadline

    def get(self, path, **query):
        seconds = self.deadline - time.monotonic()
        if seconds <= 0:
            raise Unavailable("collection time limit reached")
        url = self.base + path + ("?" + urlencode(query) if query else "")
        req = Request(
            url,
            headers={"Accept": "application/json", "Authorization": self.authorization},
        )
        try:
            with build_opener(NoRedirect).open(
                req, timeout=min(10, seconds)
            ) as response:
                raw = response.read(2_000_001)
            if len(raw) > 2_000_000:
                raise Unavailable("response size limit reached")
            return json.loads(raw)
        except HTTPError as error:
            raise Unavailable(f"HTTP {error.code}") from None
        except (ValueError, OSError):
            raise Unavailable("request or response unavailable") from None


def items(value, pattern, separator=",", limit=8):
    values = list(dict.fromkeys(v.strip() for v in value.split(separator) if v.strip()))
    if len(values) > limit or not all(re.fullmatch(pattern, v) for v in values):
        raise ValueError("Invalid trusted scope configuration")
    return values


def plain(value):
    if isinstance(value, str):
        return value
    if isinstance(value, list):
        return " ".join(plain(child) for child in value)
    if isinstance(value, dict):
        return (
            value.get("text", "")
            if value.get("type") == "text"
            else plain(value.get("content", []))
        )
    return ""


class StorageText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_data(self, data):
        self.parts.append(data)


class Collector:
    def __init__(self, site, projects, terms):
        self.site, self.projects, self.terms = site, projects, terms
        self.sources, self.gaps, self.status = {}, [], []

    def gap(self, message):
        if message not in self.gaps:
            self.gaps.append(message)

    def add(self, source):
        source["provider"] = "atlassian"
        source["observed_at"] = datetime.now(timezone.utc).isoformat()
        timestamp = source.pop("updated_at", "")
        if timestamp:
            try:
                observed = datetime.fromisoformat(timestamp.replace("Z", "+00:00"))
                if observed.tzinfo:
                    source["updated_at"] = observed.astimezone(timezone.utc).isoformat()
            except (ValueError, TypeError):
                self.gap("A source timestamp could not be normalized.")
        if not source["text"].strip():
            self.gap("A source supplied no body text; only its title was available.")
            source["text"] = source["title"] or "Untitled source"
        identity = source["id"]
        if (
            identity in self.sources
            and self.sources[identity]["revision"] != source["revision"]
        ):
            self.gap("A record changed during collection; compare its revisions.")
            identity += "-snapshot-" + str(len(self.sources))
            source["id"] = identity
        if identity in self.sources:
            previous = self.sources[identity]
            if source["scope"] not in previous["scope"].split("; "):
                previous["scope"] += "; " + source["scope"]
            return
        if (
            len(self.sources) >= SOURCE_LIMIT
            or sum(s["type"] == source["type"] for s in self.sources.values()) >= 20
        ):
            self.gap("Evidence source limit reached; additional matches omitted.")
            return
        source["title"] = source["title"][:180]
        if len(source["text"].encode()) > 1800:
            source["text"] = source["text"].encode()[:1800].decode(errors="ignore")
            self.gap(
                "Long source passages were truncated; inspect originals before deciding."
            )
        self.sources[identity] = source

    def allowed(self, key):
        return (
            bool(re.fullmatch(r"[A-Z][A-Z0-9_]{0,30}-[1-9][0-9]{0,12}", key))
            and key.rsplit("-", 1)[0] in self.projects
        )

    @staticmethod
    def issue_text(fields):
        lines = []
        for key in ("fixVersions", "components", "labels"):
            values = [
                v.get("name", "") if isinstance(v, dict) else v
                for v in fields.get(key, [])
            ]
            if values:
                lines.append(key + ": " + ", ".join(values))
        lines.append(plain(fields.get("description")))
        return "\n".join(lines)

    def issue(self, issue, scope):
        key, fields = issue["key"], issue["fields"]
        if (
            not self.allowed(key)
            or fields.get("project", {}).get("key") != key.rsplit("-", 1)[0]
        ):
            return []
        self.add(
            {
                "type": "jira",
                "id": key,
                "scope": scope,
                "url": f"{self.site}/browse/{key}",
                "title": fields["summary"],
                "canonical_id": f"{self.site}/browse/{key}",
                "updated_at": fields.get("updated"),
                "revision": fields.get("updated") or "unknown",
                "status": fields.get("status", {}).get("name", "unknown"),
                "text": self.issue_text(fields),
            }
        )
        links = [fields.get("parent", {})] + [
            link.get("outwardIssue", link.get("inwardIssue", {}))
            for link in fields.get("issuelinks", [])
        ]
        return [link["key"] for link in links if self.allowed(link.get("key", ""))]

    def boards(self, jira, board_ids):
        for board in board_ids:
            for endpoint in ("issue", "backlog"):
                scope = f"board {board} {endpoint}"
                page, scanned, matched = {}, 0, 0
                try:
                    for _ in range(PAGE_LIMIT):
                        data = jira.get(
                            f"/rest/software/1.0/board/{board}/{endpoint}",
                            fields=FIELDS,
                            maxResults=50,
                            jql="project in (" + ",".join(self.projects) + ")",
                            **page,
                        )
                        for issue in data["issues"]:
                            scanned += 1
                            fields = issue["fields"]
                            body = (
                                fields["summary"] + " " + self.issue_text(fields)
                            ).casefold()
                            if self.allowed(issue["key"]) and any(
                                term.casefold() in body for term in self.terms
                            ):
                                matched += 1
                                self.issue(issue, scope)
                        token = data.get("nextPageToken")
                        if not token:
                            if data.get("isLast") is False:
                                self.gap(
                                    f"{scope}: API omitted continuation for an incomplete result."
                                )
                            break
                        if token == page.get("nextPageToken"):
                            self.gap(f"{scope}: repeated continuation token.")
                            break
                        page = {"nextPageToken": token}
                    else:
                        self.gap(f"{scope}: pagination cap reached.")
                except (Unavailable, KeyError, TypeError) as error:
                    self.gap(f"{scope}: {failure(error)}.")
                self.status.append(
                    f"{scope}: read {scanned} accessible issues; matched {matched} by configured terms."
                )

    def linked(self, jira, metadata):
        keys = list(
            dict.fromkeys(
                k
                for k in re.findall(r"\b[A-Z][A-Z0-9_]*-[1-9][0-9]*\b", metadata)
                if self.allowed(k)
            )
        )
        relatives = []
        for key_list, scope in (
            (keys, "PR reference"),
            (relatives, "linked issue or parent"),
        ):
            if len(key_list) > 8:
                self.gap(f"{scope}: lookup cap reached.")
            for key in list(dict.fromkeys(key_list))[:8]:
                try:
                    issue = jira.get("/rest/api/3/issue/" + key, fields=FIELDS)
                    if scope == "PR reference":
                        relatives.extend(self.issue(issue, scope))
                    else:
                        self.issue(issue, scope)
                except (Unavailable, KeyError, TypeError) as error:
                    self.gap(f"{scope}: {failure(error)}.")

    def pages(self, wiki, spaces, page_ids=()):
        for space in spaces:
            try:
                key = wiki.get("/wiki/api/v2/spaces/" + space)["key"]
                if not re.fullmatch(r"[A-Za-z0-9_~-]{1,128}", key):
                    raise Unavailable("unsupported space key")
                clauses = [f"id = {pid}" for pid in page_ids] + [
                    f'text ~ "{term}"' for term in self.terms
                ]
                for clause in clauses:
                    data = wiki.get(
                        "/wiki/rest/api/search",
                        cql=f'space = "{key}" AND type = page AND {clause}',
                        limit=4,
                    )
                    if (
                        data.get("_links", {}).get("next")
                        or data.get("totalSize", 0) > 4
                    ):
                        self.gap(
                            f"Confluence space {space}: search result cap reached."
                        )
                    for result in data["results"]:
                        pid = result["content"]["id"]
                        if (
                            not re.fullmatch(r"[0-9]{1,24}", pid)
                            or "page-" + pid in self.sources
                        ):
                            continue
                        page = wiki.get(
                            "/wiki/api/v2/pages/" + pid, **{"body-format": "storage"}
                        )
                        if str(page["spaceId"]) != space:
                            self.gap(
                                "A page moved outside the approved Confluence space."
                            )
                            continue
                        text = StorageText()
                        text.feed(page["body"]["storage"]["value"])
                        self.add(
                            {
                                "id": "page-" + pid,
                                "type": "confluence",
                                "title": page["title"],
                                "url": f"{self.site}/wiki/spaces/{key}/pages/{pid}",
                                "scope": "space " + space,
                                "status": page["status"],
                                "revision": str(page["version"]["number"]),
                                "canonical_id": f"{self.site}/wiki/pages/{pid}",
                                "updated_at": page["version"].get("createdAt"),
                                "text": " ".join(text.parts),
                            }
                        )
                self.status.append(
                    f"Confluence space {space}: searched {len(self.terms)} configured terms."
                )
            except (Unavailable, KeyError, TypeError) as error:
                self.gap(f"Confluence space {space}: {failure(error)}.")


def failure(error):
    return str(error) if isinstance(error, Unavailable) else "unexpected response shape"


def main(env):
    repo = env["GITHUB_REPOSITORY"]
    event = json.loads(Path(env["GITHUB_EVENT_PATH"]).read_text())
    number = env.get("PR_NUMBER") or str(event.get("number", ""))
    if not re.fullmatch(r"[1-9][0-9]{0,9}", number) or not re.fullmatch(
        r"[\w.-]+/[\w.-]+", repo
    ):
        raise ValueError("Invalid PR target")
    deadline = time.monotonic() + 120
    pr = event.get("pull_request") or Client(
        "https://api.github.com", "Bearer " + env["GITHUB_TOKEN"], deadline
    ).get(f"/repos/{repo}/pulls/{number}")
    if (
        str(pr["number"]) != number
        or any(pr[side]["repo"]["full_name"] != repo for side in ("base", "head"))
        or not all(
            re.fullmatch(r"[a-f0-9]{40}", pr[side]["sha"]) for side in ("base", "head")
        )
    ):
        raise ValueError("Ineligible PR")
    site = env["SITE_URL"].rstrip("/")
    if not re.fullmatch(
        r"https://[a-z0-9][a-z0-9-]{0,61}[a-z0-9]\.atlassian\.net", site
    ):
        raise ValueError("Invalid Atlassian Cloud tenant")
    cloud = str(uuid.UUID(env["CLOUD_ID"])) if env.get("CLOUD_ID") else None
    projects = items(env["JIRA_PROJECTS"], r"[A-Z][A-Z0-9_]{0,30}")
    boards = items(env["JIRA_BOARD_IDS"], r"[1-9][0-9]{0,12}", limit=4)
    spaces = items(env["CONFLUENCE_SPACE_IDS"], r"[1-9][0-9]{0,23}", limit=4)
    terms = items(env["SEARCH_TERMS"], r"[\w][\w .-]{0,79}", separator="\n")
    collector = Collector(site, projects, terms)

    def service(prefix, product):
        user, token = env.get(prefix + "_USER"), env.get(prefix + "_TOKEN")
        if user and token:
            auth = base64.b64encode(f"{user}:{token}".encode()).decode()
            return Client(
                f"https://api.atlassian.com/ex/{product}/{cloud}" if cloud else site,
                "Basic " + auth,
                deadline,
            )
        collector.gap(product + " read credentials unavailable.")
        return None

    metadata = " ".join([pr["title"], pr.get("body") or "", pr["head"]["ref"]])
    if projects and (jira := service("JIRA", "jira")):
        collector.linked(jira, metadata)
        collector.boards(jira, boards)
    if spaces and (wiki := service("CONFLUENCE", "confluence")):
        references = (
            metadata + " " + " ".join(s["text"] for s in collector.sources.values())
        )
        pattern = (
            re.escape(site)
            + r"/wiki/(?:spaces/[\w~-]+/)?pages/([1-9][0-9]{0,23})(?:/|\b)"
        )
        page_ids = list(dict.fromkeys(re.findall(pattern, references)))
        if len(page_ids) > 4:
            collector.gap("Linked Confluence page limit reached.")
        collector.pages(wiki, spaces, page_ids[:4])
    if not terms:
        collector.gap("No trusted search terms configured for unlinked evidence.")
    if not boards or not projects:
        collector.gap(
            "Jira board and backlog search requires configured boards and projects."
        )
    if not spaces:
        collector.gap("No Confluence spaces configured.")
    collector.gap("API results are limited by the read account's visibility.")
    bundle = {
        "schema_version": 1,
        "reviewed_scope": {
            "base": pr["base"]["sha"],
            "head": pr["head"]["sha"],
            "target": repo + "#" + number,
        },
        "sources": list(collector.sources.values()),
        "coverage_gaps": collector.gaps,
        "scope_status": collector.status,
    }
    # A copied credential in an upstream document must never become evidence.
    for source in bundle["sources"]:
        for field, value in source.items():
            for secret in (
                env.get("JIRA_TOKEN"),
                env.get("CONFLUENCE_TOKEN"),
                env.get("GITHUB_TOKEN"),
            ):
                if secret and secret in value:
                    source[field] = "[redacted]"
                    break
    while True:
        raw = json.dumps(bundle, ensure_ascii=False).encode()
        if len(raw) <= 100000:
            break
        bundle["sources"].pop()
        collector.gap("Bundle size limit reached.")
    with tempfile.NamedTemporaryFile(
        dir=env["RUNNER_TEMP"], prefix="atlassian-", suffix=".json", delete=False
    ) as out:
        out.write(raw)
    with open(env["GITHUB_OUTPUT"], "a") as output:
        print("bundle-path=" + out.name, file=output)


if __name__ == "__main__":
    try:
        main(os.environ)
    except Exception as error:
        raise SystemExit("Collection failed: " + type(error).__name__) from None
