import sys
import unittest
from pathlib import Path
from urllib.parse import urlsplit, parse_qs

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import slack_reader


class SlackReaderTest(unittest.TestCase):
    def run_reader(self, request, **settings):
        config = {"SLACK_CHANNEL_IDS": "C100", "SLACK_WORKSPACE": "example.slack.com",
                  "SEARCH_TERMS": "catalog", "SLACK_TOKEN": "synthetic", **settings}
        records, gaps, scopes = [], [], []
        slack_reader.collect(config, request, records.append, gaps.append, scopes.append)
        return records, gaps, scopes

    def test_old_unmatched_root_has_relevant_edited_reply(self):
        root = {"ts": "100.000001", "text": "Decision", "reply_count": 1, "latest_reply": "200.000002"}
        reply = {"ts": "200.000002", "thread_ts": root["ts"], "text": "Delay catalog launch",
                 "edited": {"ts": "300.000003"}}
        def request(url, token):
            self.assertEqual(urlsplit(url).hostname, "slack.com")
            self.assertEqual(token, "synthetic")
            return {"ok": True, "messages": [root] if "history?" in url else [root, reply]}
        records, gaps, _ = self.run_reader(request)
        self.assertFalse(gaps)
        self.assertEqual(records[1]["revision"], "300.000003")
        self.assertEqual(records[1]["canonical_id"], "https://example.slack.com/archives/C100/p200000002")

    def test_partial_pagination_keeps_hits_and_attempts_latest_reply(self):
        root = {"ts": "123.000001", "text": "catalog approval", "reply_count": 2, "latest_reply": "234.000002"}
        reply = {"ts": "234.000002", "text": "Hold launch"}
        def request(url, token):
            query = parse_qs(urlsplit(url).query)
            if query["channel"] == ["C200"]:
                raise OSError("private error")
            if "history?" in url:
                return {"ok": True, "messages": [root]}
            if "oldest" in query:
                return {"ok": True, "messages": [reply]}
            if "cursor" in query:
                return {"ok": False, "error": "ratelimited"}
            return {"ok": True, "messages": [root], "response_metadata": {"next_cursor": "c1"}}
        records, gaps, _ = self.run_reader(request, SLACK_CHANNEL_IDS="C200,C100")
        self.assertEqual([s["text"] for s in records], ["catalog approval", "Hold launch"])
        self.assertTrue(any("C200" in g for g in gaps))
        self.assertTrue(any("thread" in g for g in gaps))
        self.assertTrue(all("private error" not in g for g in gaps))

    def test_requires_scoped_configuration(self):
        records, gaps, _ = self.run_reader(lambda *args: self.fail("unexpected request"), SEARCH_TERMS="")
        self.assertFalse(records)
        self.assertTrue(gaps)
