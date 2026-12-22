import unittest

from collect import available, canonical, glean


class Routing(unittest.TestCase):
    def test_available_provider_combinations(self):
        def ok(config, request, emit, gap, status):
            emit({"text": "same applicable decision"})

        def denied(*args):
            raise OSError()

        for a, b, expected in [
            (True, False, 1),
            (False, True, 1),
            (True, True, 2),
            (False, False, 0),
        ]:
            bundle = {"sources": [], "coverage_gaps": [], "scope_status": []}
            available(
                {"A": a, "B": b}, [("Index", "A", ok), ("Direct", "B", ok)], bundle
            )
            self.assertEqual(len(bundle["sources"]), expected)
        for adapters in [[denied, ok], [ok, denied]]:
            bundle = {"sources": [], "coverage_gaps": [], "scope_status": []}
            available(
                {"A": 1, "B": 1},
                [("Index", "A", adapters[0]), ("Direct", "B", adapters[1])],
                bundle,
            )
            self.assertEqual(len(bundle["sources"]), 1)
            self.assertEqual(len(bundle["coverage_gaps"]), 1)

    def test_search_then_read_allowed_document(self):
        cfg = {
            "GLEAN_HOST": "example-be.glean.com",
            "GLEAN_TOKEN": "test",
            "APPROVED_URL_PREFIXES": "https://example.atlassian.net/wiki/spaces/TEST",
            "SEARCH_TERMS": "release compatibility",
        }
        url = "https://example.atlassian.net/wiki/spaces/TEST/pages/42/title"

        def request(endpoint, token, data):
            if endpoint.endswith("/search"):
                return {
                    "results": [
                        {"document": {"id": "42", "url": url}},
                        {
                            "document": {
                                "id": "unapproved",
                                "url": url.replace("/TEST/", "/OTHER/"),
                            }
                        },
                    ]
                }
            self.assertEqual(data["documentSpecs"], [{"id": "42"}])
            return {
                "documents": {
                    "42": {
                        "content": {
                            "fullTextList": ["Approved compatibility decision."]
                        }
                    }
                }
            }

        records = []
        glean(cfg, request, records.append, self.fail, lambda x: None)
        self.assertEqual(len(records), 1)
        self.assertEqual(
            records[0]["canonical_id"], "https://example.atlassian.net/wiki/pages/42"
        )
        self.assertIsNone(
            canonical("https://example.atlassian.net.evil.invalid/browse/ABC-1")
        )
