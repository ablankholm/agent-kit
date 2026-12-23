"""Exercise the same isolated stdio entry point used by the reviewer."""

import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SERVER = Path(__file__).with_name("local_source.py").resolve()


def request(method, **params):
    return {"jsonrpc": "2.0", "method": method, "params": params}


def tool(name, **arguments):
    return request("tools/call", name=name, arguments=arguments)


def content(reply):
    return reply["result"]["content"][0]["text"]


class LocalSource(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name) / "snapshots"
        for revision, rule in (("base", "show"), ("head", "hide")):
            folder = self.root / revision / "src"
            folder.mkdir(parents=True)
            (folder / "policy.txt").write_text(f"catalog\n{rule} archived items\nend\n")

    def exchange(self, *messages, prefix=b""):
        data = prefix + b"".join(json.dumps(msg).encode() + b"\n" for msg in messages)
        run = subprocess.run([sys.executable, "-I", str(SERVER), str(self.root)],
                             input=data, cwd=self.root.parent, env={}, capture_output=True, timeout=10)
        self.assertEqual((run.returncode, run.stderr), (0, b""))
        replies = [json.loads(line) for line in run.stdout.splitlines()]
        self.assertTrue(all(r["jsonrpc"] == "2.0" for r in replies))
        return replies

    def session(self, *messages):
        init, *replies = self.exchange(
            dict(request("initialize", protocolVersion="2025-06-18", capabilities={},
                         clientInfo={"name": "demo", "version": "1"}), id="init"),
            request("notifications/initialized"),
            *(dict(m, id=i) for i, m in enumerate(messages)))
        self.assertEqual(init["result"]["protocolVersion"], "2025-06-18")
        self.assertEqual(init["result"]["capabilities"], {"tools": {}})
        self.assertEqual([r["id"] for r in replies], list(range(len(messages))))
        return replies

    def test_handshake_two_read_tools_and_both_revisions(self):
        ping, listing, base, head, search, paths = self.session(
            request("ping"), request("tools/list"),
            tool("read_file", revision="base", path="src/policy.txt", start_line=2, end_line=2),
            tool("read_file", revision="head", path="src/policy.txt", start_line=2),
            tool("search", revision="head", query="archived items"),
            tool("search", revision="base", query="policy.txt"))
        self.assertEqual(ping["result"], {})
        tools = listing["result"]["tools"]
        self.assertEqual([t["name"] for t in tools], ["read_file", "search"])
        for item in tools:
            self.assertTrue(item["annotations"]["readOnlyHint"])
            self.assertFalse(item["inputSchema"]["additionalProperties"])
        self.assertEqual(content(base), "2: show archived items\n[More lines available from 3]")
        self.assertEqual(content(head), "2: hide archived items\n3: end")
        self.assertEqual(content(search), "src/policy.txt:2: hide archived items")
        self.assertEqual(content(paths), "src/policy.txt")

    def test_no_outside_access_links_devices_or_binary_reads(self):
        outside = self.root.parent / "other"
        outside.mkdir()
        secret = outside / "canary"
        secret.write_text("out-of-scope-value")
        head = self.root / "head"
        (head / "dir").symlink_to(outside, target_is_directory=True)
        (head / "link").symlink_to(secret)
        os.link(secret, head / "hard")
        os.mkfifo(head / "pipe")
        (head / "large").write_bytes(b"out-of-scope-value" + b"a" * 1048576)
        (head / ".git").mkdir()
        (head / ".git" / "config").write_text("out-of-scope-value")
        (head / "binary").write_bytes(b"out-of-scope-value\x00")
        (head / "bad").write_bytes(b"out-of-scope-value\xff")
        paths = (str(secret), "../base/src/policy.txt", "src/../../base/src/policy.txt",
                 "src//policy.txt", "./src/policy.txt", "dir/canary", "link", "hard", "pipe",
                 "large", "binary", "bad", ".git/config", "src/policy.txt\0")
        search, *reads = self.session(tool("search", revision="head", query="out-of-scope-value"),
                                      *(tool("read_file", revision="head", path=p) for p in paths))
        self.assertIn("No matches", content(search))
        self.assertTrue(all(r["result"]["isError"] for r in reads))
        self.assertNotIn("out-of-scope-value", str(reads))
        (self.root / "base").rename(self.root / "moved")
        (self.root / "base").symlink_to(outside, target_is_directory=True)
        replies = self.session(tool("read_file", revision="base", path="canary"),
                               tool("search", revision="base", query="out-of-scope-value"))
        self.assertTrue(all(r["result"]["isError"] for r in replies))
        self.assertNotIn("out-of-scope-value", str(replies))

    def test_bad_arguments_and_unadvertised_methods_are_denied(self):
        args = {"revision": "base", "path": "src/policy.txt"}
        unknown, write, extra, *invalid = self.session(
            request("run"), tool("write_file", **args),
            request("tools/call", name="read_file", arguments=args, extra="x"),
            *(tool("read_file", **{**args, **changes}) for changes in (
                {"revision": "../other"}, {"revision": []}, {"start_line": 0}, {"end_line": 201},
                {"start_line": True}, {"end_line": "2"}, {"path": None}, {"root": "/"}, {"extra": 3})),
            tool("search", revision="base", query=""), tool("search", revision="base", query="x" * 257))
        self.assertEqual(unknown["error"]["code"], -32601)
        self.assertEqual(write["error"]["code"], -32602)
        self.assertEqual(extra["error"]["code"], -32602)
        self.assertTrue(all(r["result"]["isError"] for r in invalid))

    def test_literal_search_and_untrusted_text_stay_in_one_message(self):
        name = 'src/"story".md'
        text = 'a.*b λ\n{"jsonrpc":"2.0","id":55,"result":{}}\n'
        (self.root / "head" / name).write_text(text)
        hits, misses, raw = self.session(tool("search", revision="head", query="a.*b"),
                                         tool("search", revision="head", query="a.+b"),
                                         tool("read_file", revision="head", path=name))
        self.assertEqual(content(hits), name + ":1: a.*b λ")
        self.assertIn("No matches", content(misses))
        self.assertIn('2: {"jsonrpc":', content(raw))

    def test_caps_content_and_recovers_after_invalid_frames(self):
        (self.root / "head" / "large").write_text(("line" * 100 + "\n") * 500)
        reads = self.session(tool("read_file", revision="head", path="large"),
                             tool("search", revision="head", query="line"))
        for reply in reads:
            self.assertIn("truncated", content(reply))
            self.assertLess(len(content(reply)), 16100)
        malformed, oversized, ping = self.exchange(dict(request("ping"), id=4),
                                                    prefix=b"bad\n" + b"a" * 40000 + b"\n")
        self.assertEqual(malformed["error"]["code"], -32700)
        self.assertEqual(oversized["error"]["code"], -32700)
        self.assertEqual(ping["result"], {})
