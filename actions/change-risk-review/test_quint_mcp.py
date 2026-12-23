"""Exercise opt-out, bounded modeling, and the independent execution record."""

import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import live_mcp
import quint_mcp
import review


HEAD = "1" * 40
MODEL = {"initial": {"pending": True, "cancelled": False, "delivered": False},
         "transitions": [
             {"when": {"pending": True}, "set": {"cancelled": True}, "source": "queue.py:4"},
             {"when": {"pending": True}, "set": {"delivered": True, "pending": False}, "source": "queue.py:9"}],
         "forbidden": {"cancelled": True, "delivered": True}}


class HostedQuint(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.temp = Path(tmp.name).resolve()
        self.root = self.temp / "review"
        self.root.mkdir()
        self.cli = self.temp / "setup-quint-ABC123/bin/quint"
        self.cli.parent.mkdir(parents=True)
        self.cli.write_text('#!/bin/sh\nif [ "$1" = --version ]; then echo 0.32.0; else exit 1; fi\n')
        self.cli.chmod(0o700)
        self.scope = {"target": "sample/repo#2", "base": "0" * 40, "head": HEAD}
        self.context = {"reviewed_scope": self.scope, "quint": {"status": "not_used", "version": "0.32.0"}, "coverage_gaps": []}
        self.env = {"QUINT_VERSION": "0.32.0", "QUINT_AVAILABLE": "", "QUINT_REASON": "opted_out",
                    "RUNNER_TEMP": str(self.temp), "PATH": str(self.cli.parent),
                    "REVIEW_DIRECTORY": str(self.root), "GITHUB_OUTPUT": str(self.temp / "output")}

    def test_default_auto_setup_and_explicit_opt_out(self):
        metadata = (review.HERE / "action.yml").read_text()
        self.assertIn("use-quint:\n    default: 'true'", metadata)
        self.assertIn("quint-version:\n    default: '0.32.0'", metadata)
        with patch.dict(os.environ, self.env, clear=True), patch.object(review, "provision_quint") as setup:
            setup.return_value = ("true", "reused", "0.32.0")
            self.assertEqual(review.quint_record(self.root)["status"], "not_used")
            setup.assert_called_once_with(self.root, "0.32.0")
            setup.reset_mock()
            with patch.dict(os.environ, USE_QUINT="false"):
                self.assertEqual(review.quint_record(self.root)["status"], "off")
            with patch.dict(os.environ, USE_QUINT="ask"), self.assertRaises(ValueError):
                review.quint_record(self.root)
            for provided, reason, expected in [("false", "opted_out", "off"), ("false", "install_failed", "unavailable"),
                                               ("true", "installed", "not_used")]:
                with patch.dict(os.environ, QUINT_AVAILABLE=provided, QUINT_REASON=reason):
                    self.assertEqual(review.quint_record(self.root)["status"], expected)
            setup.assert_not_called()

    def test_setup_failure_and_secret_isolation(self):
        with patch.dict(os.environ, self.env, GH_TOKEN="secret", NODE_OPTIONS="untrusted"), patch.object(
                subprocess, "run", side_effect=OSError) as run:
            self.assertEqual(review.quint_record(self.root)["status"], "unavailable")
            env = run.call_args.kwargs["env"]
            self.assertNotIn("GH_TOKEN", env)
            self.assertNotIn("NODE_OPTIONS", env)
            self.assertEqual(env["INPUT_VERSION"], "0.32.0")

    def test_unavailable_opt_out_and_existing_result_never_offer_a_tool(self):
        for status in ("off", "unavailable", "executed"):
            self.context["quint"]["status"] = status
            servers, allowed = {}, []
            with patch.dict(os.environ, self.env):
                live_mcp.configure_quint(self.root, self.context, servers, allowed)
            self.assertEqual((servers, allowed), ({}, []))

    def test_wrong_launcher_version(self):
        servers, allowed = {}, []
        self.context["quint"]["version"] = "1.2.3"
        with patch.dict(os.environ, self.env):
            live_mcp.configure_quint(self.root, self.context, servers, allowed)
        self.assertFalse(allowed)
        self.assertEqual(self.context["quint"]["status"], "unavailable")

    def test_disallow_untrusted_cli(self):
        servers, allowed = {}, []
        self.cli.rename(self.temp / "quint")
        self.cli.symlink_to(self.temp / "quint")
        with patch.dict(os.environ, self.env):
            live_mcp.configure_quint(self.root, self.context, servers, allowed)
        self.assertEqual((servers, allowed), ({}, []))
        self.assertEqual(self.context["quint"]["status"], "unavailable")

    def test_reject_commands_excessive_or_ambiguous_data(self):
        step = MODEL["transitions"][0]
        with patch.object(quint_mcp, "simulate") as run:
            for change in ({"command": "ignored"}, {"initial": {"x;": False}}, {"initial": {"pending": 1}},
                           {"forbidden": {}}, {"forbidden": {"missing": True}},
                           {"transitions": [step] * 13}, {"transitions": [dict(step, source="../key:1")]},
                           {"transitions": [dict(step, source="")]}, {"transitions": [dict(step, set={"x": "yes"})]}):
                reply = quint_mcp.call(self.temp, self.cli, HEAD, {**MODEL, **change})
                self.assertTrue(reply["isError"])
            run.assert_not_called()
        program = quint_mcp.render(MODEL)
        self.assertNotIn("queue.py", program)
        self.assertNotIn("cancelled", program)

    def test_check_cli_status_and_trace_against_guarded_transitions(self):
        states = [{"f0": True, "f1": False, "f2": False}, {"f0": True, "f1": True, "f2": False},
                  {"f0": False, "f1": True, "f2": True}]
        def check(status, code, path):
            return quint_mcp.interpret(MODEL, code, {"#meta": {"status": status}, "states": path})
        self.assertEqual(check("violation", 1, states)[0], "counterexample")
        self.assertEqual(check("ok", 0, states[:2]), ("no_violation", []))
        for args in (("ok", 0, states), ("violation", 0, states), ("violation", 1, states[::2]),
                     ("ok", 0, []), ("fail", 1, states), ("ok", 1, states[:1])):
            with self.assertRaises(ValueError):
                check(*args)

    def test_real_mcp_reconnect_and_report_on_cli_failure(self):
        (self.root / "context.json").write_text(json.dumps(self.context))
        (self.root / "prompt.txt").write_text("Trusted prompt")
        (self.root / "citation-ids.json").write_text("{}")
        subprocess.run([sys.executable, "-I", live_mcp.__file__], check=True,
                       env=dict(self.env, REVIEW_CONTEXT_MODE="mcp", REVIEW_GITHUB_MCP_TOKEN="synthetic"))
        config = json.loads((self.root / "mcp.json").read_text())["mcpServers"]["quint"]
        self.assertEqual(config["args"][0], "-i")
        self.assertIn("mcp__quint__simulate", (self.temp / "output").read_text())
        self.assertIn("use_quint=true", (self.root / "prompt.txt").read_text())
        for repeated in (False, True):
            command = json.dumps({"jsonrpc": "2.0", "id": 1, "method": "tools/call",
                                  "params": {"name": "simulate", "arguments": MODEL}})
            reply = subprocess.run([config["command"], *config["args"]], input=command + "\n", capture_output=True,
                                   text=True, timeout=10, check=True)
            self.assertEqual(json.loads(reply.stdout)["result"]["isError"], repeated)
        response = {"schema_version": 1, "reviewed_scope": self.scope, "verdict": "no_material_finding",
                    "shipping_judgment": "Clean", "coverage_gaps": [], "inquiries": [], "findings": [],
                    "quint": {"status": "off"}}
        trace = self.temp / "messages.json"
        trace.write_text(json.dumps([{"type": "result", "subtype": "success", "structured_output": response}]))
        with patch.dict(os.environ, EXECUTION_FILE=str(trace)):
            review.finish_review(self.root)
        saved = json.loads((self.root / "report.json").read_text())
        self.assertEqual(saved["quint"]["head"], HEAD)
        self.assertEqual(saved["quint"]["result"], "evaluation_failed")
        self.assertEqual(saved["verdict"], "insufficient_evidence")
