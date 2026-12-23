"""Offline integration using real Git commits and the configured stdio command."""

import contextlib
import io
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import live_mcp
import review
import snapshots


class LocalTrees(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        parent = Path(temp.name).resolve()
        self.directory = parent / "change-risk-review-test"
        self.directory.mkdir()
        self.root = parent / "change-risk-review-test-source"
        self.repo = parent / "repo"
        self.repo.mkdir()
        snapshots.git(self.repo, "init", "--template=")
        (self.repo / "README.md").write_text("before\n")
        self.base = self.commit()
        (self.repo / "README.md").write_text("after\n")
        (self.repo / ".gitattributes").write_text("README.md export-ignore\n")
        (self.repo / "CLAUDE.md").write_text("Untrusted text")
        (self.repo / "example.sh").write_text("exit 1\n")
        (self.repo / "example.sh").chmod(0o755)
        (self.repo / "link").symlink_to("/dev/null")
        (self.repo / "raw").write_bytes(b"\x00")
        (self.repo / "encoding").write_bytes(b"\xff")
        (self.repo / "pointer").write_text("version https://git-lfs.github.com/spec/v1\n")
        (self.repo / "oversize").write_bytes(b"x" * (snapshots.MIB + 1))
        self.head = self.commit()
        self.scope = {"base": self.base, "head": self.head, "target": "example/demo#2"}
        self.context = self.directory / "context.json"
        self.context.write_text(json.dumps({"coverage_gaps": [], "reviewed_scope": self.scope}))
        (self.directory / "prompt.txt").write_text("Trusted instructions.")
        self.env = dict(REVIEW_DIRECTORY=str(self.directory), RUNNER_TEMP=str(parent),
                        GITHUB_REPOSITORY="example/demo", GITHUB_SERVER_URL="https://github.com",
                        GITHUB_OUTPUT=str(parent / "outputs"), GH_TOKEN="synthetic-test",
                        REVIEW_GITHUB_MCP_TOKEN="synthetic-read", REVIEW_CONTEXT_MODE="mcp",
                        PATH=os.environ["PATH"])

    def commit(self):
        snapshots.git(self.repo, "add", ".")
        snapshots.git(self.repo, "-c", "user.name=Example", "-c", "user.email=test@example.org",
                      "-c", "commit.gpgsign=false", "commit", "-m", "Synthetic fixture")
        return snapshots.git(self.repo, "rev-parse", "HEAD").decode().strip()

    def configure(self, ready):
        subprocess.run([sys.executable, "-I", live_mcp.__file__],
                       env=dict(self.env, LOCAL_SOURCE_READY=ready), check=True)
        config = (self.directory / "mcp.json").read_text()
        self.assertNotIn("synthetic-read", config)
        return json.loads(config)["mcpServers"]

    def test_two_pinned_trees_and_configured_reader(self):
        git = snapshots.git

        def fetch_local(repo, *args, **kwargs):
            if "fetch" in args:
                self.assertIn("https://github.com/example/demo.git", args)
                self.assertNotIn("synthetic-test", str(args))
                self.assertEqual(args[-2:], (self.base, self.head))
                args = (*args[:-3], self.repo.as_uri(), *args[-2:])
            return git(repo, *args, **kwargs)

        with patch.dict(os.environ, self.env, clear=True), patch.object(snapshots, "git", fetch_local):
            snapshots.prepare(self.directory, self.root)
        self.assertEqual(Path(self.env["GITHUB_OUTPUT"]).read_text(), "ready=true\n")
        self.assertIn("omitted 5", json.loads(self.context.read_text())["coverage_gaps"][0])
        self.assertEqual({p.name for p in (self.root / "head").iterdir()},
                         {"CLAUDE.md", "README.md", "example.sh", ".gitattributes"})
        self.assertEqual((self.root / "head/example.sh").stat().st_mode & 0o777, 0o400)
        self.assertFalse((self.directory / "CLAUDE.md").exists())
        servers = self.configure("true")
        self.assertEqual(set(servers), {"local_source", "github"})
        local = servers["local_source"]
        self.assertEqual([local["command"], local["args"][0]], ["/usr/bin/env", "-i"])
        calls = [dict(jsonrpc="2.0", id=i, method="tools/call",
                      params={"name": "read_file", "arguments": {"revision": side, "path": "README.md"}})
                 for i, side in enumerate(("base", "head"))]
        output = subprocess.check_output([local["command"], *local["args"]],
                                         input="".join(json.dumps(c) + "\n" for c in calls), text=True)
        results = [json.loads(line)["result"]["content"][0]["text"] for line in output.splitlines()]
        self.assertEqual(results, ["1: before", "1: after"])
        flags = Path(self.env["GITHUB_OUTPUT"]).read_text()
        self.assertIn("mcp__local_source__read_file", flags)
        self.assertIn("mcp__local_source__search", flags)
        self.assertNotIn("synthetic-test", flags)
        subprocess.run([sys.executable, "-I", snapshots.__file__, "cleanup"], env=self.env, check=True)
        self.assertFalse(self.root.exists())

    def test_budget_fails_closed(self):
        with patch.object(snapshots, "TREE_LIMIT", 1), self.assertRaises(ValueError):
            snapshots.export_tree(self.repo, self.head, self.root)

    def test_wrong_repository_or_bad_revision_cannot_start_git(self):
        for override in ({"head": "--invalid"}, {"target": "example/else#2"}):
            with patch.object(snapshots, "git") as git, self.assertRaises(ValueError):
                snapshots.stage(self.root, {**self.scope, **override}, self.env)
            git.assert_not_called()

    def test_failed_fetch_discards_partial_trees_and_preserves_remote_access(self):
        with patch.dict(os.environ, self.env, clear=True), patch.object(
            snapshots, "git", side_effect=OSError("sensitive")
        ), contextlib.redirect_stdout(io.StringIO()) as output:
            snapshots.prepare(self.directory, self.root)
        self.assertFalse(self.root.exists())
        self.assertNotIn("sensitive", output.getvalue())
        self.assertEqual(set(self.configure("false")), {"github"})
        self.assertIn("Local source setup failed", (self.directory / "prompt.txt").read_text())

    def test_counts_use_only_matching_tool_results_without_content(self):
        events = [None, {"message": None}, {"message": "status"}, {"message": {"content": [
            {"type": "tool_use", "id": 7, "input": None, "name": "mcp__local_source__read_file"},
            {"type": "tool_use", "id": [], "name": "mcp__github__get_commit"},
            {"type": "tool_result", "tool_use_id": {}},
        ]}}]
        for i, (tool, side, error) in enumerate([
            ("local_source__read_file", "head", True), ("local_source__search", "base", False),
            ("github__pull_request_read", "", False),
        ]):
            events.append({"message": {"content": [
                {"type": "tool_use", "name": "mcp__" + tool, "id": i, "input": {"revision": side}},
                {"type": "tool_result", "tool_use_id": i, "is_error": error, "content": "sensitive"}
            ]}})
        with contextlib.redirect_stdout(io.StringIO()) as out:
            review.record_reads(events)
        self.assertIn("local base 1, local head 0, GitHub 1", out.getvalue())
        self.assertNotIn("sensitive", out.getvalue())
