import unittest

from integrations.enip_research import collect_research


class FakeResearch:
    def __init__(self):
        self.searched = []
        self.fetched = []

    def search(self, query, limit=5):
        self.searched.append((query, limit))
        return [
            {"title": "Official source", "url": "https://example.gov.eg/report", "snippet": "A search snippet"},
            {"title": "Duplicate source", "url": "https://example.gov.eg/report", "snippet": "Duplicate"},
        ]

    def fetch_markdown(self, url, max_chars=20000):
        self.fetched.append((url, max_chars))
        return "This official source contains a substantive description of the published programme, its scope, relevant definitions, and public information for independent review. The extracted text is sufficiently detailed to support a traceable source excerpt."


class EnipResearchTests(unittest.TestCase):
    def task(self):
        return {
            "objective": "Assess Egypt digital infrastructure",
            "module_id": "digital-infrastructure",
            "evidence": [{"label": "Provided NTRA reference", "url": "https://www.tra.gov.eg/"}],
        }

    def test_fetches_bounded_unique_sources_and_preserves_provenance(self):
        research = FakeResearch()
        result = collect_research(self.task(), research=research)

        self.assertLessEqual(len(research.searched), 2)
        self.assertLessEqual(len(research.fetched), 4)
        self.assertEqual(len(result["sources"]), 2)
        fetched = [source for source in result["sources"] if source["status"] == "fetched"]
        self.assertEqual(len(fetched), 2)
        self.assertTrue(all(source["excerpt"] for source in fetched))
        self.assertEqual(len({source["url"] for source in result["sources"]}), 2)

    def test_failed_fetch_is_a_limitation_not_a_crash(self):
        class BrokenResearch(FakeResearch):
            def fetch_markdown(self, url, max_chars=20000):
                raise TimeoutError("timeout")

        result = collect_research(self.task(), research=BrokenResearch())
        self.assertEqual(result["fetched_count"], 0)
        self.assertTrue(result["limitations"])

    def test_failed_fetch_preserves_safe_network_reason_for_diagnosis(self):
        from urllib.error import URLError

        class DiagnosticResearch(FakeResearch):
            def fetch_markdown(self, url, max_chars=20000):
                raise URLError("TLS handshake was rejected")

        result = collect_research(self.task(), research=DiagnosticResearch())
        self.assertTrue(
            any("TLS handshake was rejected" in item for item in result["limitations"]),
            result["limitations"],
        )

    def test_rejects_access_denied_pages_as_unverified_sources(self):
        class BlockedResearch(FakeResearch):
            def fetch_markdown(self, url, max_chars=20000):
                return "Security gateway response: Request Rejected. The requested URL was rejected. Please consult with your administrator. Support ID: abc123. Contact your administrator for further access details."

        result = collect_research(self.task(), research=BlockedResearch())
        self.assertEqual(result["sources"][0]["status"], "provided_unverified")
        self.assertEqual(result["sources"][0]["excerpt"], "")
        self.assertTrue(any("blocked or insufficient" in item.lower() for item in result["limitations"]))

    def test_rejects_title_only_pages_as_unverified_sources(self):
        class TitleOnlyResearch(FakeResearch):
            def fetch_markdown(self, url, max_chars=20000):
                return "الجهاز المركزي للتعبئة العامة والإحصاء"

        result = collect_research(self.task(), research=TitleOnlyResearch())
        self.assertEqual(result["sources"][0]["status"], "provided_unverified")
        self.assertEqual(result["fetched_count"], 0)

    def test_research_limits_are_hard_bounded(self):
        class ManyResearch(FakeResearch):
            def search(self, query, limit=5):
                return [
                    {"title": f"Source {i}", "url": f"https://source{i}.example/page", "snippet": ""}
                    for i in range(20)
                ]

        research = ManyResearch()
        result = collect_research(self.task(), research=research)
        self.assertLessEqual(len(result["sources"]), 4)
        self.assertTrue(all(size <= 2000 for _, size in research.fetched))


if __name__ == "__main__":
    unittest.main()
