"""Check the actual SDK flags, trust boundary and redacted failure reports offline."""

import contextlib
import io
import json
import os
import shlex
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import live_mcp
import review


class ReportContract(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve() / "review"
        self.root.mkdir()
        self.scope = {"target": "example/demo#1", "base": "a"*40, "head": "b"*40}
        self.clean = {"schema_version": 1, "reviewed_scope": self.scope,
                      "shipping_judgment": "No material risk found in the listing.",
                      "verdict": "no_material_finding", "findings": [], "inquiries": [], "coverage_gaps": []}
        self.result = {"type": "result", "subtype": "success", "structured_output": self.clean}
        context = {"reviewed_scope": self.scope, "quint": {"status": "off"}, "coverage_gaps": []}
        (self.root / "context.json").write_text(json.dumps(context))
        (self.root / "citation-ids.json").write_text("{}")
        (self.root / "prompt.txt").write_text("Trusted prompt")
        self.trace = self.root / "trace.json"
        self.summary = self.root / "summary"
        self.env = dict(RUNNER_TEMP=str(self.root.parent), REVIEW_DIRECTORY=str(self.root),
                        GITHUB_OUTPUT=str(self.root / "outputs"), GITHUB_STEP_SUMMARY=str(self.summary),
                        EXECUTION_FILE=str(self.trace))

    def test_live_and_bundled_flags_supply_the_same_trusted_schema(self):
        schema = json.loads((review.HERE / "report-schema.json").read_text())
        self.assertEqual(set(schema["required"]), set(self.clean))
        self.assertEqual(schema["properties"]["shipping_judgment"]["maxLength"], 120)
        self.assertIn("MAX_STRUCTURED_OUTPUT_RETRIES: '2'", (review.HERE / "action.yml").read_text())
        for mode in ("mcp", "bundle"):
            with self.subTest(mode=mode):
                output = Path(self.env["GITHUB_OUTPUT"])
                output.write_text("")
                subprocess.run([sys.executable, "-I", live_mcp.__file__], check=True,
                               env=dict(self.env, REVIEW_CONTEXT_MODE=mode, REVIEW_GITHUB_MCP_TOKEN="secret-marker"))
                flags = output.read_text().split("claude-args=")[1]
                self.assertNotIn("secret-marker", flags)
                args = shlex.split(flags)
                self.assertEqual(json.loads(args[args.index("--json-schema")+1]), schema)
                allowed = args[args.index("--allowedTools")+1].split(",")
                self.assertIn("StructuredOutput", allowed)
                self.assertIn("--tools=", args)
                if mode == "bundle":
                    self.assertEqual(allowed, ["StructuredOutput"])
                else:
                    self.assertIn("mcp__github__pull_request_read", allowed)
                with contextlib.redirect_stderr(io.StringIO()):
                    for name in ("Bash", "Write", "StructuredOutputOther", "mcp__github__create_issue"):
                        self.assertEqual(live_mcp.guard(allowed, json.dumps({"tool_name": name})), 2)
                    self.assertEqual(live_mcp.guard(allowed, '{"tool_name":"StructuredOutput"}'), 0)
                for name in ("mcp.json", "tool-policy.json"):
                    (self.root / name).unlink()

    def finish(self, events, outcome="success"):
        self.trace.write_text(json.dumps(events))
        self.summary.write_text("")
        with patch.dict(os.environ, self.env, REVIEW_OUTCOME=outcome), contextlib.redirect_stdout(io.StringIO()) as log:
            review.finish_review(self.root)
        result = (self.root / "report.json").read_text()
        self.assertNotIn("sensitive-marker", log.getvalue() + self.summary.read_text() + result)
        return json.loads(result), log.getvalue()

    def test_only_final_structured_result_is_used_after_a_correction(self):
        submission = {"type": "tool_use", "name": "StructuredOutput", "input": {"raw": "sensitive-marker"}}
        events = [{"message": {"content": [dict(submission, id="first")]}},
                  {"message": {"content": [{"type": "tool_result", "tool_use_id": "first", "is_error": True}]}},
                  {"message": {"content": [dict(submission, id="second")]}},
                  dict(self.result, result="sensitive-marker")]
        report, log = self.finish(events)
        self.assertEqual(report["verdict"], "no_material_finding")
        self.assertEqual(report["quint"], {"status": "off"})
        self.assertIn("Report submissions: 2", log)

    def test_bad_reports_give_specific_safe_diagnostics_without_publishing(self):
        other = dict(self.clean, reviewed_scope=dict(self.scope, target="sensitive-marker"))
        for result, outcome, reason in [
            (dict(self.result, subtype="error_max_structured_output_retries"), "failure", "two format attempts"),
            (dict(self.result, subtype="error_max_turns"), "failure", "turn or cost"),
            (dict(self.result, structured_output=other), "success", "different PR"),
            (dict(self.result, structured_output=None, result=json.dumps(self.clean)), "success", "structured report"),
            (dict(self.result, structured_output=None, result="sensitive-marker"), "failure", "structured report"),
            (dict(self.result, structured_output=dict(self.clean, verdict="material_findings")), "success", "finding count"),
            (dict(self.result, structured_output=dict(self.clean, shipping_judgment="x"*121)), "success", "120 characters"),
            (dict(self.result, is_error=True, result="sensitive-marker"), "success", "provider access"),
            (self.result, "failure", "runner failed despite"),
        ]:
            with self.subTest(reason=reason):
                saved, log = self.finish([dict(result, errors=["sensitive-marker"])], outcome)
                self.assertTrue(saved["review_unavailable"])
                self.assertEqual(saved["findings"], [])
                self.assertEqual(saved["reviewed_scope"], self.scope)
                self.assertIn(reason, self.summary.read_text())
                self.assertIn(reason, log)

    def test_check_telemetry_does_not_log_requests_or_results(self):
        blocks = []
        for key, text in enumerate(("sensitive-marker", "Resource not accessible by integration")):
            blocks.extend([{"type": "tool_use", "id": key, "name": "mcp__github__pull_request_read",
                            "input": {"method": "get_check_runs", "owner": "sensitive-marker"}},
                           {"type": "tool_result", "tool_use_id": key, "content": text}])
        _, log = self.finish([{"message": {"content": blocks}}, self.result])
        self.assertIn("Check run lookups: 1 returned, 1 reported errors", log)
