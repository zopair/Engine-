import unittest

from integrations.enip_bridge import build_result


class EnipResultParsingTests(unittest.TestCase):
    def valid_task(self):
        return {
            "task_id": "enip-20261128-0001",
            "evidence": [{"label": "NTRA", "url": "https://www.tra.gov.eg/"}],
        }

    def test_extracts_json_from_cli_banner_and_markdown_fence(self):
        response = (
            "Loading model...\n> echoed prompt\n"
            ' ```json\n{"summary":"Assessment","findings":[{"claim":"Potential opportunity","evidence_refs":["NTRA"],"confidence":0.8}],"assumptions":[],"limitations":[]}\n```\n'
            "Exiting..."
        )
        result = build_result(self.valid_task(), response, "test-version", "2026-11-28T18:00:00Z")
        self.assertEqual(result["status"], "completed")
        self.assertEqual(result["summary"], "Assessment")
        self.assertEqual(result["findings"][0]["confidence"], "medium")
        self.assertEqual(result["findings"][0]["evidence_refs"], ["https://www.tra.gov.eg/"])

    def test_truncated_json_remains_partial(self):
        result = build_result(
            self.valid_task(),
            ' ```json\n{"summary":"Assessment","findings":[{"claim":"unfinished',
            "test-version",
            "2026-11-28T18:00:00Z",
        )
        self.assertEqual(result["status"], "partial")
        self.assertTrue(result["limitations"])

    def test_model_cannot_inject_unprovided_source_urls(self):
        response = '{"summary":"Assessment","findings":[{"claim":"Observation","evidence_refs":["https://fake.example"],"confidence":"high"}],"assumptions":[],"limitations":[]}'
        result = build_result(self.valid_task(), response, "test-version", "2026-11-28T18:00:00Z")
        self.assertEqual(result["status"], "partial")
        self.assertEqual(result["findings"], [])
        self.assertEqual(result["sources"][0]["url"], "https://www.tra.gov.eg/")


if __name__ == "__main__":
    unittest.main()
