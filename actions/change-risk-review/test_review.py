"""Exercise the runner boundary with local data and no provider calls."""
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import review


class ReviewTest(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.repo = "example/catalog"
        self.finding = {"title": "Saved changes disappear", "observable_outcome": "Edits are lost on reload.",
                        "resolution_or_check": "Reload a saved edit."}
        default = {"repo": {"full_name": self.repo}, "ref": "main"}
        self.pr = {"number": 3, "base": dict(default, sha="a" * 40),
                   "head": dict(default, sha="b" * 40)}
        self.event = {"repository": {"default_branch": "main"}, "pull_request": self.pr}
        self.event_path = self.root / "event.json"
        self.event_path.write_text(json.dumps(self.event))
        env = {"GITHUB_EVENT_PATH": str(self.event_path), "GITHUB_REPOSITORY": self.repo,
               "GITHUB_REF": "refs/heads/main", "GITHUB_EVENT_NAME": "pull_request_target",
               "QUINT_VERSION": "", "QUINT_AVAILABLE": "false", "QUINT_REASON": "opted_out",
               "BRIEF": "", "BRIEF_PATH": "", "MODEL_RESULT_PATH": "", "RUNNER_TEMP": str(self.root),
               "GITHUB_WORKSPACE": str(self.root), "RUNNER_DEBUG": ""}
        patched = patch.dict(os.environ, env)
        patched.start()
        self.addCleanup(patched.stop)

    def test_fork_and_untrusted_trigger_fail_before_fetch(self):
        self.pr["head"]["repo"] = {"full_name": "other/catalog"}
        self.event_path.write_text(json.dumps(self.event))
        with patch.object(review, "api") as api:
            for event_name in ("pull_request_target", "pull_request"):
                with patch.dict(os.environ, GITHUB_EVENT_NAME=event_name), self.assertRaises(ValueError):
                    review.prepare(self.root)
            api.assert_not_called()

    def test_live_mode_supplies_scope_and_skill_without_collecting_context(self):
        self.event["pull_request"]["body"] = "untrusted prose marker"
        self.event_path.write_text(json.dumps(self.event))
        with patch.dict(os.environ, REVIEW_CONTEXT_MODE="mcp"), patch.object(review, "api") as api:
            review.prepare(self.root)
            api.assert_not_called()
        prompt = (self.root / "prompt.txt").read_text()
        self.assertIn("Use only the configured MCP tools", prompt)
        self.assertIn("Sourcegraph MCP", prompt)
        self.assertNotIn("untrusted prose marker", prompt)
        self.assertIn(self.pr["head"]["sha"], prompt)

    def test_provider_failure_or_invalid_result_keeps_only_trusted_evidence(self):
        trace = self.root / "trace.json"
        summary = self.root / "summary"
        context = {"reviewed_scope": {"head": self.pr["head"]["sha"]}, "coverage_gaps": ["Initial gap"],
                   "quint": {"status": "executed", "result": "counterexample"}}
        (self.root / "context.json").write_text(json.dumps(context))
        incomplete = {"schema_version": 1, "verdict": "material_findings", "inquiries": [],
                      "shipping_judgment": "Check saved edits.", "findings": [{"summary_line": "Edits vanish."}],
                      **context}
        (self.root / "citation-ids.json").write_text("{}")
        for outcome, trace_data in [
            ("failure", "sensitive provider error"),
            ("skipped", ""),
            ("success", '[{"type":"result","subtype":"error_max_turns","result":"sensitive text"}]'),
            ("success", '[{"type":"result","subtype":"success","result":"malformed"}]'),
            ("success", json.dumps([{"type": "result", "subtype": "success", "result": json.dumps(incomplete)}])),
        ]:
            trace.write_text(trace_data)
            with patch.dict(os.environ, REVIEW_OUTCOME=outcome, EXECUTION_FILE=str(trace),
                            GITHUB_STEP_SUMMARY=str(summary)):
                review.finish_review(self.root)
            saved = json.loads((self.root / "report.json").read_text())
            self.assertEqual(saved["verdict"], "insufficient_evidence")
            self.assertTrue(saved["review_unavailable"])
            self.assertEqual(saved["findings"], [])
            self.assertEqual(saved["quint"], context["quint"])
            self.assertIn("unavailable", summary.read_text())
            self.assertNotIn("sensitive", summary.read_text() + json.dumps(saved))

    def test_empty_compare_preserves_pinned_scope(self):
        with patch.object(review, "api", return_value={"files": []}), self.assertRaises(review.EvidenceUnavailable):
            review.prepare(self.root)
        context = json.loads((self.root / "context.json").read_text())
        self.assertEqual(context["reviewed_scope"]["head"], self.pr["head"]["sha"])

    def test_external_evidence_validates_scope_and_ordered_citations(self):
        scope = {"base": self.pr["base"]["sha"], "head": self.pr["head"]["sha"], "target": self.repo + "#3"}
        first = {"id": "E1", "revision": "v1", "scope": "current release", "text": "Keep existing versions."}
        second = dict(first, id="T2", revision="v2")
        bundle = {"schema_version": 1, "reviewed_scope": scope, "sources": [first, second],
                  "coverage_gaps": ["Backlog scan stopped after the configured budget."]}
        path = self.root / "bundle.json"
        path.write_text(json.dumps(bundle))
        with patch.dict(os.environ, EVIDENCE_BUNDLE_PATH=str(path)):
            sources, gaps, searched = review.external_evidence(scope)
            self.assertEqual(searched, [])
            self.assertEqual([s["id"] for s in sources], ["E1", "T2"])
            self.assertEqual(gaps, bundle["coverage_gaps"])
            with self.assertRaises(ValueError):
                review.external_evidence(dict(scope, head="c" * 40))
            for invalid in (first, dict(second, id="https://example.com")):
                path.write_text(json.dumps(dict(bundle, sources=[first, invalid])))
                with self.assertRaises(ValueError):
                    review.external_evidence(scope)

    def test_reconcile_native_records_and_conflicting_indexed_versions(self):
        shared = {"canonical_id": "jira:tenant:310", "revision": "2", "updated_at": "2026-12-03T00:00:00Z",
                  "scope": "current releases", "text": "Manual activation required", "status": "accepted"}
        indexed = dict(shared, id="G1", provider="glean", indexed_at="2026-12-04T00:00:00Z")
        live = dict(shared, id="J2", provider="atlassian", observed_at="2026-12-06T00:00:00Z")
        old = dict(indexed, id="G3", revision="1", text="No action required")
        other = dict(indexed, id="G4", canonical_id="jira:other:310")
        unbound = dict(indexed, id="G5")
        del unbound["canonical_id"]
        versions, gaps = review.reconcile_sources([indexed, live, old, other, unbound])
        self.assertEqual([v["id"] for v in versions], ["G1", "G3", "G4", "G5"])
        seen = versions[0]["observations"]
        self.assertEqual([s["provider"] for s in seen], ["glean", "atlassian"])
        self.assertEqual(seen[0]["indexed_at"], indexed["indexed_at"])
        self.assertEqual(seen[1]["observed_at"], live["observed_at"])
        self.assertEqual(versions[1]["text"], "No action required")
        self.assertIn("2 source record(s)", gaps[0])

    def test_slack_edits_and_reply_coverage_survive_reconciliation(self):
        first = {"canonical_id": "slack:T1:C2:100.25", "revision": "1", "scope": "rollout",
                 "text": "Enable", "provider": "glean", "id": "G1"}
        revised = dict(first, revision="2", text="Hold activation", provider="slack", id="S1",
                       reply_coverage="Latest page could not be fetched")
        versions, gaps = review.reconcile_sources([first, revised])
        self.assertEqual([v["revision"] for v in versions], ["1", "2"])
        self.assertEqual(versions[1]["observations"][0]["reply_coverage"], revised["reply_coverage"])
        self.assertFalse(gaps)

    def test_runner_rejects_external_citation_with_wrong_revision(self):
        context = {"reviewed_scope": {"head": "b" * 40}, "coverage_gaps": []}
        (self.root / "context.json").write_text(json.dumps(context))
        (self.root / "citation-ids.json").write_text(json.dumps({"external:E1": "v2"}))
        trace = self.root / "trace.json"
        response = {"schema_version": 1, "shipping_judgment": "The upgrade check covers new accounts only.", "verdict": "material_findings", "inquiries": [], **context}
        for key, revision in [("external:E1", "v1"), ("external:missing", "v2")]:
            response["findings"] = [{**self.finding, "summary_line": "Users lose their saved changes on reload.",
                                     "evidence": [{"source": key, "revision": revision}]}]
            trace.write_text(json.dumps([{"type": "result", "subtype": "success", "result": json.dumps(response)}]))
            with patch.dict(os.environ, EXECUTION_FILE=str(trace)), self.assertRaises(ValueError):
                review.report(self.root)

    def test_report_requires_the_agents_own_summary_line(self):
        context = {"reviewed_scope": {"head": "b" * 40}, "coverage_gaps": []}
        (self.root / "context.json").write_text(json.dumps(context))
        (self.root / "citation-ids.json").write_text("{}")
        trace = self.root / "trace.json"
        response = {"schema_version": 1, "shipping_judgment": "The upgrade check covers new accounts only.", "verdict": "material_findings", "inquiries": [], **context}
        for summary in (None, "", "a" * 221, "two\nlines", "Editors lose unsaved changes on reload."):
            response["findings"] = [{**self.finding, "summary_line": summary}]
            trace.write_text(json.dumps([{"type": "result", "subtype": "success", "result": json.dumps(response)}]))
            with patch.dict(os.environ, EXECUTION_FILE=str(trace)):
                if summary == "Editors lose unsaved changes on reload.":
                    response["review_unavailable"] = True
                    trace.write_text(json.dumps([{"type": "result", "subtype": "success", "result": json.dumps(response)}]))
                    with patch.dict(os.environ, REVIEW_OUTCOME="success"):
                        review.finish_review(self.root)
                    saved = json.loads((self.root / "report.json").read_text())
                    self.assertEqual(saved["findings"], response["findings"])
                    self.assertNotIn("review_unavailable", saved)
                else:
                    with self.assertRaisesRegex(ValueError, "standalone summary"):
                        review.report(self.root)

    def test_model_status_survives_agent_text(self):
        record = {"status": "executed", "head": self.pr["head"]["sha"], "result": "evaluation_failed",
                  "command": "quint verify sample.qnt", "bounds": "1 step",
                  "source_mapping": "sample.py:1 at reviewed head", "detail": "Evaluation failed"}
        path = self.root / "model.json"
        path.write_text(json.dumps(record))
        with patch.dict(os.environ, MODEL_RESULT_PATH=str(path), QUINT_AVAILABLE="true",
                        QUINT_VERSION="0.32.0", QUINT_REASON="installed"), patch.object(
                review, "api", return_value={"files": [{"filename": "sample.py", "status": "added"}]}
        ), patch.object(review, "read_blob", return_value=b"print(1)"):
            review.prepare(self.root)
        context = json.loads((self.root / "context.json").read_text())
        response = {"schema_version": 1, "shipping_judgment": "The upgrade check covers new accounts only.", "verdict": "insufficient_evidence", "findings": [], "inquiries": [],
                    "coverage_gaps": [], "reviewed_scope": context["reviewed_scope"], "quint": {"status": "off"}}
        trace = self.root / "trace.json"
        trace.write_text(json.dumps([{"type": "result", "subtype": "success", "result": json.dumps(response)}]))
        with patch.dict(os.environ, EXECUTION_FILE=str(trace)):
            review.report(self.root)
        self.assertEqual(json.loads((self.root / "report.json").read_text())["quint"]["result"], "evaluation_failed")


if __name__ == "__main__":
    unittest.main()
