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

    def test_extract_knowledge_base_entry_supports_labeled_multiline_sections(self) -> None:
        normalized_text = (
            "Title:\n\n"
            "Como organizar conhecimento em equipes\n\n"
            "Body:\n\n"
            "Equipes de tecnologia frequentemente acumulam conhecimento em diferentes "
            "ferramentas e formatos, o que dificulta a reutilizacao de informacoes.\n\n"
            "Uma abordagem eficiente e estruturar conteudos em formato padronizado, com "
            "titulos claros, resumos objetivos e tags relevantes.\n\n"
            "Tags:\n\n"
            "conhecimento, documentacao, produtividade"
        )

        extracted = extract_knowledge_base_entry(normalized_text)

        self.assertEqual(
            extracted,
            {
                "title": "Como organizar conhecimento em equipes",
                "summary": (
                    "Equipes de tecnologia frequentemente acumulam conhecimento em "
                    "diferentes ferramentas e formatos, o que dificulta a reutilizacao "
                    "de informacoes.\n\nUma abordagem eficiente e estruturar conteudos em "
                    "formato padronizado, com titulos claros, resumos objetivos e tags "
                    "relevantes."
                ),
                "tags": ["conhecimento", "documentacao", "produtividade"],
            },
        )

    def test_extract_knowledge_base_entry_derives_tags_when_tags_line_is_missing(self) -> None:
        normalized_text = (
            "Deterministic extraction for team knowledge\n\n"
            "Teams need a consistent way to organize operational knowledge.\n\n"
            "Structured templates improve reuse and review quality."
        )

        extracted = extract_knowledge_base_entry(normalized_text)

        self.assertEqual(
            extracted,
            {
                "title": "Deterministic extraction for team knowledge",
                "summary": (
                    "Teams need a consistent way to organize operational knowledge.\n\n"
                    "Structured templates improve reuse and review quality."
                ),
                "tags": ["deterministic", "extraction", "team"],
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

    def test_run_knowledge_base_pipeline_returns_validated_output_for_labeled_multiline_fixture(
        self,
    ) -> None:
        fixture_path = FIXTURES_DIR / "knowledge_base_multiline_labeled.txt"
        expected_path = FIXTURES_DIR / "knowledge_base_multiline_labeled.expected.json"
        expected_output = json.loads(expected_path.read_text(encoding="utf-8"))

        result = run_knowledge_base_pipeline(fixture_path)

        self.assertEqual(result, expected_output)

    def test_run_knowledge_base_pipeline_returns_validated_output_without_tags_fixture(
        self,
    ) -> None:
        fixture_path = FIXTURES_DIR / "knowledge_base_without_tags.txt"
        expected_path = FIXTURES_DIR / "knowledge_base_without_tags.expected.json"
        expected_output = json.loads(expected_path.read_text(encoding="utf-8"))

        result = run_knowledge_base_pipeline(fixture_path)

        self.assertEqual(result, expected_output)


if __name__ == "__main__":
    unittest.main()
