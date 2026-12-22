"""Collect authorized indexed and native evidence independently."""

import hashlib
import json
import os
import re
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def client():
    deadline = time.monotonic() + 75

    def request(url, token, payload=None):
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise ValueError("Time budget exhausted")
        req = Request(
            url,
            headers={
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
            data=None if payload is None else json.dumps(payload).encode(),
        )
        with build_opener(NoRedirect).open(req, timeout=min(10, remaining)) as response:
            raw = response.read(2000001)
        if len(raw) > 2000000:
            raise ValueError("Response exceeded size limit")
        return json.loads(raw)

    return request


def canonical(url):
    parts = urlsplit(url)
    if (
        parts.scheme != "https"
        or not parts.hostname
        or parts.username
        or parts.password
        or parts.port
    ):
        return None
    origin = "https://" + parts.hostname
    if parts.hostname.endswith(".atlassian.net"):
        m = re.fullmatch(r"/wiki/(?:spaces/[^/]+/)?pages/(\d+)(?:/.*)?", parts.path)
        if m:
            return origin + "/wiki/pages/" + m[1]
        m = re.fullmatch(r"/browse/([A-Z][A-Z0-9_]*-\d+)/?", parts.path)
        if m:
            return origin + "/browse/" + m[1]
    if parts.hostname.endswith(".slack.com") and re.fullmatch(
        r"/archives/[A-Z0-9]+/p\d+", parts.path
    ):
        return origin + parts.path
    return None


def glean(config, request, emit, gap, status):
    host = config.get("GLEAN_HOST", "")
    if not re.fullmatch(r"[a-z0-9-]+-be\.glean\.com", host):
        raise ValueError("Invalid Glean instance")
    prefixes = [
        p.strip()
        for p in config.get("APPROVED_URL_PREFIXES", "").splitlines()
        if p.strip()
    ]
    if (
        not prefixes
        or len(prefixes) > 32
        or any(not p.startswith("https://") or "?" in p or "#" in p for p in prefixes)
    ):
        raise ValueError("Missing or invalid allowed source prefixes")
    terms = [
        t.strip() for t in config.get("SEARCH_TERMS", "").splitlines() if t.strip()
    ]
    if not 0 < len(terms) <= 8 or any(len(t) > 80 for t in terms):
        raise ValueError("Invalid search terms")
    token = config["GLEAN_TOKEN"]
    api = "https://" + host + "/rest/api/v1/"
    seen = set()
    for term in terms:
        result = request(api + "search", token, {"query": term, "pageSize": 25})
        if len(result["results"]) >= 25 or result.get("hasMoreResults"):
            gap("Glean search result window was bounded.")
        for hit in result["results"][:25]:
            doc = hit.get("document", {})
            url = doc.get("url", "")
            if not any(
                url == p or url.startswith(p.rstrip("/") + "/") for p in prefixes
            ):
                continue
            key = canonical(url)
            docid = doc.get("id")
            if not key or not docid or docid in seen:
                continue
            if len(seen) >= 12:
                gap("Glean document limit reached.")
                return
            seen.add(docid)
            records = request(
                api + "getdocuments",
                token,
                {
                    "documentSpecs": [{"id": docid}],
                    "includeFields": ["DOCUMENT_CONTENT"],
                },
            )["documents"]
            record = records.get(docid, {})
            if record.get("id", docid) != docid or (
                record.get("url") and canonical(record["url"]) != key
            ):
                gap("Indexed document identity could not be verified.")
                continue
            content = record.get("content", {}).get("fullTextList", [])
            passage = " ".join(x for x in content if isinstance(x, str)).strip()
            if not passage:
                gap("An indexed search result lacked readable document content.")
                continue
            observed = datetime.now(timezone.utc).isoformat()
            updated = record.get("metadata", {}).get("updateTime") or doc.get(
                "metadata", {}
            ).get("updateTime")
            source = {
                "id": "index-" + hashlib.sha256(docid.encode()).hexdigest()[:20],
                "provider": "glean",
                "canonical_id": key,
                "observed_at": observed,
                "revision": updated
                or "snapshot-" + hashlib.sha256(passage.encode()).hexdigest()[:16],
                "scope": "approved indexed source",
                "text": passage[:1800],
                "title": doc.get("title", ""),
            }
            if updated:
                source["updated_at"] = updated
            if len(passage) > 1800:
                gap("Indexed document passages are truncated.")
            emit(source)
    status("Searched Glean and fetched permitted documents; indexing delay is unknown.")


def available(config, providers, bundle):
    def gap(message):
        if message not in bundle["coverage_gaps"]:
            bundle["coverage_gaps"].append(message)

    for name, key, reader in providers:
        if not config.get(key):
            continue
        try:
            reader(
                config,
                client(),
                bundle["sources"].append,
                gap,
                bundle["scope_status"].append,
            )
        except (OSError, ValueError, KeyError, TypeError, AttributeError) as exc:
            reason = (
                f"HTTP {exc.code}"
                if isinstance(exc, HTTPError)
                else "lookup incomplete"
            )
            gap(f"{name}: {reason}. Other available evidence was retained.")
    return bundle


def initial(config):
    event = json.loads(Path(config["GITHUB_EVENT_PATH"]).read_text())
    repo = config["GITHUB_REPOSITORY"]
    number = config.get("PR_NUMBER") or str(event.get("number", ""))
    if not re.fullmatch(r"[1-9]\d*", number) or not re.fullmatch(
        r"[\w.-]+/[\w.-]+", repo
    ):
        raise ValueError("Invalid target")
    pr = event.get("pull_request") or client()(
        "https://api.github.com/repos/" + repo + "/pulls/" + number,
        config["GITHUB_TOKEN"],
    )
    if (
        any(
            pr[side]["repo"]["full_name"] != repo
            or not re.fullmatch(r"[a-f0-9]{40}", pr[side]["sha"])
            for side in ("head", "base")
        )
        or str(pr["number"]) != number
    ):
        raise ValueError("Ineligible target")
    scope = {
        "target": repo + "#" + number,
        "base": pr["base"]["sha"],
        "head": pr["head"]["sha"],
    }
    bundle = {
        "schema_version": 1,
        "reviewed_scope": scope,
        "sources": [],
        "coverage_gaps": [],
        "scope_status": [],
    }
    if config.get("BASE_BUNDLE"):
        path = Path(config["BASE_BUNDLE"]).resolve(strict=True)
        if (
            Path(config["RUNNER_TEMP"]).resolve() not in path.parents
            or path.stat().st_size > 100000
        ):
            raise ValueError("Invalid earlier bundle")
        bundle = json.loads(path.read_text())
        if bundle["reviewed_scope"] != scope or bundle["schema_version"] != 1:
            raise ValueError("Earlier bundle scope mismatch")
    return bundle


def main(config):
    # With isolated Python, import the sibling module only from the pinned action.
    import sys

    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from slack_reader import collect as slack

    bundle = available(
        config,
        [("Glean", "GLEAN_TOKEN", glean), ("Slack", "SLACK_TOKEN", slack)],
        initial(config),
    )
    if config.get("DIRECT_STATUS") == "failure":
        bundle["coverage_gaps"].append(
            "Direct Atlassian collection failed; check applicable decisions through other available routes."
        )
    if not bundle["sources"]:
        bundle["coverage_gaps"].append(
            "No readable external records matched the configured scopes."
        )
    secrets = [
        v
        for k, v in config.items()
        if k in ("GLEAN_TOKEN", "SLACK_TOKEN", "GITHUB_TOKEN") and v
    ]
    for source in bundle["sources"]:
        for key, value in source.items():
            if isinstance(value, str) and any(secret in value for secret in secrets):
                source[key] = "[redacted]"
    while (
        len(bundle["sources"]) > 100
        or len(json.dumps(bundle, ensure_ascii=False).encode()) > 100000
    ):
        if not bundle["sources"]:
            raise ValueError("Evidence metadata exceeds size limit")
        bundle["sources"].pop()
        gap = "Combined evidence size limit reached."
        if gap not in bundle["coverage_gaps"]:
            bundle["coverage_gaps"].append(gap)
    with tempfile.NamedTemporaryFile(dir=config["RUNNER_TEMP"], delete=False) as f:
        f.write(json.dumps(bundle, ensure_ascii=False).encode())
    with open(config["GITHUB_OUTPUT"], "a") as output:
        print("bundle-path=" + f.name, file=output)


if __name__ == "__main__":
    try:
        main(os.environ)
    except Exception as exc:
        raise SystemExit(
            "Evidence configuration or target invalid: " + type(exc).__name__
        ) from None
