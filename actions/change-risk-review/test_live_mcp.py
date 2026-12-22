import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path

import live_mcp as mcp


class NativeMcp(unittest.TestCase):
    def test_github_only_and_guard(self):
        with tempfile.TemporaryDirectory() as work:
            root = Path(work)
            flags = mcp.settings(root, "")
            servers = json.loads((root / "mcp.json").read_text())["mcpServers"]
            self.assertEqual(list(servers), ["github"])
            self.assertEqual(servers["github"]["headers"]["X-MCP-Readonly"], "true")
            self.assertIn("--max-turns 20", flags)
            self.assertIn("--tools= ", flags)
            self.assertEqual((root / "mcp.json").stat().st_mode & 0o777, 0o600)
            allowed = flags.split("--allowedTools ")[1].split(",")
            with contextlib.redirect_stderr(io.StringIO()):
                for bad in ("Bash", "Read", "mcp__github__create_issue", "mcp__sourcegraph__read_file"):
                    self.assertEqual(mcp.guard(allowed, json.dumps({"tool_name": bad})), 2)
                self.assertEqual(mcp.guard(allowed, "{}"), 2)
                self.assertEqual(mcp.guard(allowed, '{"tool_name":"mcp__github__get_file_contents"}'), 0)

    def test_sourcegraph_endpoint_and_allowlist(self):
        with tempfile.TemporaryDirectory() as work:
            root = Path(work)
            flags = mcp.settings(root, "https://code.example.org/.api/mcp")
            servers = json.loads((root / "mcp.json").read_text())["mcpServers"]
            self.assertEqual(servers["sourcegraph"]["headers"]["Authorization"], "Bearer ${REVIEW_SOURCEGRAPH_TOKEN}")
            self.assertIn("mcp__sourcegraph__read_file", flags)
            self.assertNotIn("deepsearch", flags)
            self.assertNotIn("sourcegraph", servers["github"]["headers"]["Authorization"].lower())
            self.assertIn('"PreToolUse"', (root / "tool-policy.json").read_text())

    def test_rejects_ambiguous_urls_before_writing(self):
        with tempfile.TemporaryDirectory() as work:
            root = Path(work)
            for bad in ("http://code.example/.api/mcp", "https://a.example@b.example/.api/mcp",
                        "https://code.example/.api/mcp/abc", "https://code.example/.api/mcp?token=test"):
                with self.assertRaises(ValueError):
                    mcp.settings(root, bad)
            self.assertEqual(list(root.iterdir()), [])
