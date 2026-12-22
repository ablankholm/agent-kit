import contextlib
import io
import json
import tempfile
import subprocess
import sys
import os
import unittest
from pathlib import Path

import live_mcp as mcp


def configure(root, legacy=""):
    env = {"REVIEW_GITHUB_MCP_TOKEN": "synthetic-gh", "REVIEW_SOURCEGRAPH_TOKEN": "synthetic-sg",
           "SOURCEGRAPH_MCP_URL": legacy}
    servers, allowed, _ = mcp.provider_plan(env)
    return mcp.settings(root, servers, allowed)


class NativeMcp(unittest.TestCase):
    def test_github_only_and_guard(self):
        with tempfile.TemporaryDirectory() as work:
            root = Path(work)
            flags = configure(root)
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
            flags = configure(root, "https://code.example.org/.api/mcp")
            servers = json.loads((root / "mcp.json").read_text())["mcpServers"]
            self.assertEqual(servers["sourcegraph"]["headers"]["Authorization"], "Bearer ${REVIEW_SOURCEGRAPH_TOKEN}")
            self.assertIn("mcp__sourcegraph__read_file", flags)
            self.assertNotIn("deepsearch", flags)
            self.assertNotIn("sourcegraph", servers["github"]["headers"]["Authorization"].lower())
            self.assertIn('"PreToolUse"', (root / "tool-policy.json").read_text())

    def test_optional_sources_require_config_and_distinct_nonblank_credentials(self):
        urls = {"slack": "https://mcp.slack.com/mcp", "atlassian": mcp.ATLASSIAN_URL,
                "sourcegraph": "https://code.example.org/.api/mcp", "glean": "https://example-be.glean.com/mcp/default"}
        requested = {name: {"url": url} for name, url in urls.items()}
        for name in urls:
            credential, _, tools = mcp.PROVIDERS[name]
            env = {"REVIEW_MCP_PROVIDERS": json.dumps(requested), credential: "synthetic-value"}
            servers, allowed, gaps = mcp.provider_plan(env)
            self.assertEqual(set(servers), {name})
            self.assertEqual(set(allowed), {f"mcp__{name}__{t}" for t in tools})
            self.assertNotIn("synthetic-value", json.dumps(servers))
            self.assertIn("${" + credential + "}", servers[name]["headers"]["Authorization"])
            self.assertEqual(len(gaps), 4)
            self.assertEqual(mcp.provider_plan({credential: "synthetic-value"})[0], {})
            self.assertEqual(mcp.provider_plan({**env, credential: " \t "})[0], {})

    def test_atlassian_auth_and_elected_subset(self):
        config = {"atlassian": {"url": mcp.ATLASSIAN_URL, "tools": ["getJiraIssue"]}}
        for auth in ("basic", "bearer"):
            config["atlassian"]["auth"] = auth
            servers, allowed, _ = mcp.provider_plan({"REVIEW_MCP_PROVIDERS": json.dumps(config),
                                                     "REVIEW_ATLASSIAN_CREDENTIAL": "synthetic"})
            self.assertEqual(allowed, ["mcp__atlassian__getJiraIssue"])
            self.assertEqual(servers["atlassian"]["url"], mcp.ATLASSIAN_URL + "?tools=all")
            self.assertTrue(servers["atlassian"]["headers"]["Authorization"].startswith(auth.title() + " "))

    def test_untrusted_fields_endpoints_and_writes_are_refused(self):
        for change in ({"command": "anything"}, {"url": "https://example.com/mcp"}, {"auth": "basic"},
                       {"tools": ["slack_send_message"]}, {"tools": ["*"]}):
            config = {"slack": {"url": "https://mcp.slack.com/mcp", **change}}
            with self.assertRaises(ValueError):
                mcp.provider_plan({"REVIEW_MCP_PROVIDERS": json.dumps(config), "REVIEW_SLACK_TOKEN": "synthetic"})

    def test_configure_records_missing_only_and_keeps_secrets_out_of_files(self):
        with tempfile.TemporaryDirectory() as parent:
            root = Path(parent) / "review"
            root.mkdir()
            (root / "context.json").write_text('{"coverage_gaps":[]}')
            (root / "prompt.txt").write_text("Trusted instructions.")
            output = root / "output"
            env = dict(os.environ, REVIEW_CONTEXT_MODE="mcp", REVIEW_DIRECTORY=str(root), RUNNER_TEMP=parent,
                       GITHUB_OUTPUT=str(output), REVIEW_GITHUB_MCP_TOKEN="synthetic-github-test",
                       REVIEW_MCP_PROVIDERS='{"slack":{"url":"https://mcp.slack.com/mcp"}}', REVIEW_SLACK_TOKEN=" ")
            subprocess.run([sys.executable, "-I", mcp.__file__], check=True, env=env)
            self.assertIn("slack-enabled=false", output.read_text())
            self.assertIn("github-enabled=true", output.read_text())
            self.assertEqual(json.loads((root / "context.json").read_text())["coverage_gaps"],
                             ["slack MCP was requested but lacked a credential."])
            for path in root.iterdir():
                self.assertNotIn("synthetic-github-test", path.read_text())

    def test_rejects_ambiguous_urls_before_writing(self):
        with tempfile.TemporaryDirectory() as work:
            root = Path(work)
            for bad in ("http://code.example/.api/mcp", "https://a.example@b.example/.api/mcp",
                        "https://code.example/.api/mcp/abc", "https://code.example/.api/mcp?token=test"):
                with self.assertRaises(ValueError):
                    configure(root, bad)
            self.assertEqual(list(root.iterdir()), [])
