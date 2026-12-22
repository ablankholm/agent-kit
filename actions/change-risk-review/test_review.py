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

    def test_empty_compare_preserves_pinned_scope(self):
        with patch.object(review, "api", return_value={"files": []}), self.assertRaises(review.EvidenceUnavailable):
            review.prepare(self.root)
        context = json.loads((self.root / "context.json").read_text())
        self.assertEqual(context["reviewed_scope"]["head"], self.pr["head"]["sha"])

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
        response = {"schema_version": 1, "verdict": "insufficient_evidence", "findings": [], "inquiries": [],
                    "coverage_gaps": [], "reviewed_scope": context["reviewed_scope"], "quint": {"status": "off"}}
        trace = self.root / "trace.json"
        trace.write_text(json.dumps([{"type": "result", "subtype": "success", "result": json.dumps(response)}]))
        with patch.dict(os.environ, EXECUTION_FILE=str(trace)):
            review.report(self.root)
        self.assertEqual(json.loads((self.root / "report.json").read_text())["quint"]["result"], "evaluation_failed")


if __name__ == "__main__":
    unittest.main()
