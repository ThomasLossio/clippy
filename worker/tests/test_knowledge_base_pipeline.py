import json
import unittest
from pathlib import Path

from worker.knowledge_base.extract import extract_knowledge_base_entry
from worker.knowledge_base.load import load_text_fixture
from worker.knowledge_base.normalize import normalize_text
from worker.knowledge_base.pipeline import run_knowledge_base_pipeline
from worker.knowledge_base.validate import OutputValidationError, validate_output_schema


FIXTURES_DIR = Path(__file__).parent / "fixtures"


class KnowledgeBasePipelineTest(unittest.TestCase):
    def test_load_text_fixture_returns_raw_fixture_contents(self) -> None:
        fixture_path = FIXTURES_DIR / "knowledge_base_article.txt"

        loaded = load_text_fixture(fixture_path)

        self.assertIn("Getting Started With Clippy", loaded)
        self.assertIn("Tags: onboarding, knowledge-base, internal-tools", loaded)

    def test_normalize_text_collapses_extra_whitespace_without_losing_structure(self) -> None:
        raw_text = "  Title  \n\nFirst line.\nSecond line. \n\n Tags: one, two  \n"

        normalized = normalize_text(raw_text)

        self.assertEqual(normalized, "Title\n\nFirst line. Second line.\n\nTags: one, two")

    def test_extract_knowledge_base_entry_returns_structured_fields(self) -> None:
        normalized_text = (
            "Getting Started With Clippy\n\n"
            "Clippy helps teams organize reusable knowledge.\n\n"
            "Tags: onboarding, knowledge-base"
        )

        extracted = extract_knowledge_base_entry(normalized_text)

        self.assertEqual(
            extracted,
            {
                "title": "Getting Started With Clippy",
                "summary": "Clippy helps teams organize reusable knowledge.",
                "tags": ["onboarding", "knowledge-base"],
            },
        )

    def test_validate_output_schema_rejects_invalid_output(self) -> None:
        with self.assertRaises(OutputValidationError) as context:
            validate_output_schema(
                {
                    "title": "Valid title",
                    "summary": "",
                    "tags": ["valid-tag", ""],
                }
            )

        self.assertEqual(
            str(context.exception),
            "summary must be a non-empty string",
        )

    def test_run_knowledge_base_pipeline_returns_validated_output_from_fixture(self) -> None:
        fixture_path = FIXTURES_DIR / "knowledge_base_article.txt"
        expected_path = FIXTURES_DIR / "knowledge_base_article.expected.json"
        expected_output = json.loads(expected_path.read_text(encoding="utf-8"))

        result = run_knowledge_base_pipeline(fixture_path)

        self.assertEqual(result, expected_output)


if __name__ == "__main__":
    unittest.main()
