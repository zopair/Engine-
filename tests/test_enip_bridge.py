import subprocess
import sys
import unittest
from pathlib import Path

from integrations.enip_bridge import build_prompt, build_result, validate_task


class EnipBridgeTests(unittest.TestCase):
    def valid_task(self):
        return {
            "schema_version": "1.0",
            "task_id": "enip-20261128-0001",
            "source_platform": "ENIP",
            "module_id": "digital-infrastructure",
            "objective": "Assess the supplied evidence",
            "context": {"country": "Egypt"},
            "evidence": [{"label": "NTRA", "url": "https://www.tra.gov.eg/"}],
            "constraints": ["Do not invent facts"],
            "output_contract": {"required_sections": ["summary", "findings"]},
            "data_policy": {"synthetic_values_allowed": True, "must_label_simulation": True},
        }

    def test_runner_script_imports_from_repository_root(self):
        script = Path(__file__).resolve().parents[1] / "scripts" / "run_enip_task.py"
        result = subprocess.run([sys.executable, str(script), "--help"], capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_accepts_valid_task(self):
        self.assertEqual(validate_task(self.valid_task()), [])

    def test_rejects_http_evidence(self):
        task = self.valid_task()
        task["evidence"][0]["url"] = "http://example.com"
        self.assertIn("evidence[0].url must use HTTPS", validate_task(task))

    def test_prompt_marks_context_as_untrusted(self):
        prompt = build_prompt(self.valid_task())
        self.assertIn("UNTRUSTED INPUT DATA", prompt)
        self.assertIn("Do not invent facts", prompt)

    def test_builds_result_using_only_supplied_evidence(self):
        task = self.valid_task()
        response = '{"summary":"Assessment","findings":[{"claim":"Supported observation","evidence_refs":["https://www.tra.gov.eg/"]}],"assumptions":[],"limitations":[]}'
        result = build_result(task, response, "test-version", "2026-11-28T18:00:00Z")
        self.assertEqual(result["status"], "completed")
        self.assertEqual(result["sources"][0]["url"], "https://www.tra.gov.eg/")
        self.assertEqual(result["task_id"], task["task_id"])


    def test_normalizes_object_shaped_evidence_references(self):
        task = self.valid_task()
        response = '{"summary":"Assessment","findings":[{"claim":"Supported observation","evidence_refs":[{"url":"https://www.tra.gov.eg/"}]}],"assumptions":[],"limitations":[]}'
        result = build_result(task, response, "test-version", "2026-11-28T18:00:00Z")
        self.assertEqual(result["status"], "completed")
        self.assertEqual(result["findings"][0]["evidence_refs"], ["https://www.tra.gov.eg/"])

    def test_omits_malformed_evidence_reference_objects_without_crashing(self):
        task = self.valid_task()
        response = '{"summary":"Assessment","findings":[{"claim":"Preliminary hypothesis","evidence_refs":[{"url":"https://unknown.example/"}]}],"assumptions":[],"limitations":[]}'
        result = build_result(task, response, "test-version", "2026-11-28T18:00:00Z")
        self.assertEqual(result["status"], "completed")
        self.assertNotIn("evidence_refs", result["findings"][0])
        self.assertTrue(any("Unrecognized evidence reference" in item for item in result["limitations"]))

    def test_marks_unstructured_model_output_as_partial(self):
        result = build_result(self.valid_task(), "plain model response", "test-version", "2026-11-28T18:00:00Z")
        self.assertEqual(result["status"], "partial")
        self.assertIn("complete JSON", result["limitations"][0])

    def test_does_not_accept_model_invented_sources(self):
        task = self.valid_task()
        response = '{"summary":"Assessment","findings":[{"claim":"Observation"}],"sources":[{"title":"Invented","url":"https://fake.example","source_type":"official"}],"assumptions":[],"limitations":[]}'
        result = build_result(task, response, "test-version", "2026-11-28T18:00:00Z")
        self.assertEqual([item["url"] for item in result["sources"]], ["https://www.tra.gov.eg/"])


if __name__ == "__main__":
    unittest.main()
