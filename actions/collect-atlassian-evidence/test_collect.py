import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import collect as c


def issue(key, title, parent=None):
    return {
        "key": key,
        "fields": {
            "project": {"key": key.split("-")[0]},
            "summary": title,
            "description": {
                "type": "doc",
                "content": [
                    {"type": "text", "text": "Existing consumers retain access."}
                ],
            },
            "status": {"name": "Closed"},
            "updated": "2024-01-01",
            "parent": {"key": parent} if parent else {},
        },
    }


class CollectorTests(unittest.TestCase):
    def test_board_backlog_and_linked(self):
        r = c.Collector("https://example.atlassian.net", ["ABC"], ["old catalog"])
        paths = []

        class Jira:
            def get(self, path, **q):
                paths.append((path, q))
                if path.startswith("/rest/api/3/issue/"):
                    return issue(path.rsplit("/", 1)[1], "Catalog", "ABC-8")
                if path.endswith("/issue") and not q.get("nextPageToken"):
                    return {
                        "issues": [issue("ABC-3", "Unrelated")],
                        "nextPageToken": "page2",
                    }
                return {
                    "issues": [
                        issue("ABC-4", "Old catalog contract"),
                        issue("OTHER-4", "Old catalog"),
                    ]
                }

        jira = Jira()
        r.linked(jira, "ABC-10 OTHER-4")
        r.boards(jira, ["42"])
        self.assertEqual(set(r.sources), {"ABC-10", "ABC-8", "ABC-4"})
        self.assertIn("backlog", r.sources["ABC-4"]["scope"])
        self.assertEqual(r.sources["ABC-4"]["status"], "Closed")
        self.assertIn("page2", [q.get("nextPageToken") for _, q in paths])
        self.assertTrue(all("OTHER" not in p for p, _ in paths))

    def test_caps_and_denials(self):
        r = c.Collector("https://example.atlassian.net", ["ABC"], ["catalog"])

        class Jira:
            def get(self, path, **q):
                if path.endswith("backlog"):
                    raise c.Unavailable("HTTP 403")
                return {
                    "issues": [],
                    "nextPageToken": str(int(q.get("nextPageToken", "0")) + 1),
                }

        with patch.object(c, "PAGE_LIMIT", 2):
            r.boards(Jira(), ["42"])
        self.assertIn("board 42 issue: pagination cap reached.", r.gaps)
        self.assertIn("board 42 backlog: HTTP 403.", r.gaps)

    def test_space_boundary_and_fetch(self):
        r = c.Collector("https://example.atlassian.net", [], ["catalog"])

        class Wiki:
            def get(self, path, **q):
                if "/spaces/" in path:
                    return {"key": "WW"}
                if "search" in path:
                    return {
                        "results": [{"content": {"id": "1"}}, {"content": {"id": "2"}}]
                    }
                return {
                    "spaceId": "42" if path.endswith("1") else "9",
                    "title": "Contract",
                    "status": "current",
                    "version": {"number": 8},
                    "body": {"storage": {"value": "<p>Approved decision</p>"}},
                }

        r.pages(Wiki(), ["42"])
        self.assertEqual(list(r.sources), ["page-1"])
        self.assertEqual(r.sources["page-1"]["text"], "Approved decision")
        self.assertTrue(r.gaps)

    def test_private_bound_bundle_without_credentials(self):
        with tempfile.TemporaryDirectory() as d:
            temp = Path(d)
            pr = {
                "number": 1,
                "title": "Example",
                "head": {
                    "repo": {"full_name": "example/kit"},
                    "ref": "example",
                    "sha": "b" * 40,
                },
                "base": {"repo": {"full_name": "example/kit"}, "sha": "a" * 40},
            }
            (temp / "event").write_text(json.dumps({"pull_request": pr}))
            env = {
                "GITHUB_REPOSITORY": "example/kit",
                "GITHUB_EVENT_PATH": str(temp / "event"),
                "PR_NUMBER": "1",
                "SITE_URL": "https://example.atlassian.net",
                "JIRA_PROJECTS": "ABC",
                "JIRA_BOARD_IDS": "42",
                "CONFLUENCE_SPACE_IDS": "10",
                "SEARCH_TERMS": "catalog",
                "RUNNER_TEMP": str(temp),
                "GITHUB_OUTPUT": str(temp / "outputs"),
            }
            with patch.object(
                c.Client, "get", side_effect=AssertionError("unexpected network")
            ):
                c.main(env)
            bundle = Path((temp / "outputs").read_text().strip().split("=", 1)[1])
            self.assertEqual(os.stat(bundle).st_mode & 0o777, 0o600)
            data = json.loads(bundle.read_text())
            self.assertEqual(data["reviewed_scope"]["head"], "b" * 40)
            self.assertTrue(
                any("credentials unavailable" in g for g in data["coverage_gaps"])
            )
            env["SITE_URL"] = "https://example.atlassian.net@untrusted.invalid"
            with self.assertRaises(ValueError):
                c.main(env)
            env["SITE_URL"] = "https://example.atlassian.net"
            pr["head"]["repo"]["full_name"] = "other/fork"
            (temp / "event").write_text(json.dumps({"pull_request": pr}))
            with self.assertRaises(ValueError):
                c.main(env)


if __name__ == "__main__":
    unittest.main()
