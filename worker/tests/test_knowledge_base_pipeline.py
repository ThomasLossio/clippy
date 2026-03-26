import json
import unittest
from pathlib import Path

from worker.knowledge_base.extract import build_summary, extract_knowledge_base_entry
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
                    "de informacoes."
                ),
                "tags": ["conhecimento", "documentacao", "produtividade"],
            },
        )

    def test_extract_knowledge_base_entry_normalizes_explicit_tags(self) -> None:
        normalized_text = (
            "Arquitetura resiliente\n\n"
            "Sistemas distribuídos exigem monitoramento e operação previsível.\n\n"
            "Tags: Sistemas Distribuídos, Alta Disponibilidade, Observabilidade"
        )

        extracted = extract_knowledge_base_entry(normalized_text)

        self.assertEqual(
            extracted,
            {
                "title": "Arquitetura resiliente",
                "summary": "Sistemas distribuídos exigem monitoramento e operação previsível.",
                "tags": [
                    "sistemas-distribuidos",
                    "alta-disponibilidade",
                    "observabilidade",
                ],
            },
        )

    def test_extract_knowledge_base_entry_deduplicates_and_limits_explicit_tags(self) -> None:
        normalized_text = (
            "Guia de documentacao interna\n\n"
            "Padroes simples de escrita melhoram a reutilizacao do conhecimento entre equipes.\n\n"
            "Tags: Documentacao Interna, Base de Conhecimento, documentacao-interna, Produtividade, Guias"
        )

        extracted = extract_knowledge_base_entry(normalized_text)

        self.assertEqual(
            extracted,
            {
                "title": "Guia de documentacao interna",
                "summary": "Padroes simples de escrita melhoram a reutilizacao do conhecimento entre equipes.",
                "tags": [
                    "documentacao-interna",
                    "base-conhecimento",
                    "produtividade",
                ],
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
                    "Teams need a consistent way to organize operational knowledge. "
                    "Structured templates improve reuse and review quality."
                ),
                "tags": [
                    "operational-knowledge",
                    "structured-templates",
                    "review-quality",
                ],
            },
        )

    def test_extract_knowledge_base_entry_prefers_semantic_tags_without_tags_line(self) -> None:
        normalized_text = (
            "Runbooks for operational knowledge\n\n"
            "Teams need a consistent way to organize operational knowledge for recurring incidents.\n\n"
            "Structured templates improve review quality and keep recovery steps easier to reuse."
        )

        extracted = extract_knowledge_base_entry(normalized_text)

        self.assertEqual(
            extracted,
            {
                "title": "Runbooks for operational knowledge",
                "summary": (
                    "Teams need a consistent way to organize operational knowledge for "
                    "recurring incidents. Structured templates improve review quality "
                    "and keep recovery steps easier to reuse."
                ),
                "tags": [
                    "operational-knowledge",
                    "structured-templates",
                    "review-quality",
                ],
            },
        )

    def test_extract_knowledge_base_entry_prefers_compound_tags_when_tags_are_missing(
        self,
    ) -> None:
        normalized_text = (
            "Sistemas distribuídos em produção\n\n"
            "Sistemas distribuídos exigem observabilidade, balanceamento de carga e alta "
            "disponibilidade para reduzir falhas em produção.\n\n"
            "Uma arquitetura madura também depende de resposta a incidentes e revisão "
            "contínua de capacidade."
        )

        extracted = extract_knowledge_base_entry(normalized_text)

        self.assertEqual(
            extracted,
            {
                "title": "Sistemas distribuídos em produção",
                "summary": (
                    "Sistemas distribuídos exigem observabilidade, balanceamento de carga "
                    "e alta disponibilidade para reduzir falhas em produção."
                ),
                "tags": [
                    "sistemas-distribuidos",
                    "balanceamento-carga",
                    "alta-disponibilidade",
                ],
            },
        )

    def test_extract_knowledge_base_entry_prefers_domain_specific_compound_tags(self) -> None:
        normalized_text = (
            "Arquitetura orientada a eventos\n\n"
            "Uma arquitetura orientada a eventos exige filas de mensagens, service "
            "discovery e tolerancia a falhas para manter sistemas distribuidos estaveis.\n\n"
            "Tambem exige observabilidade e balanceamento de carga para sustentar a operacao."
        )

        extracted = extract_knowledge_base_entry(normalized_text)

        self.assertEqual(
            extracted,
            {
                "title": "Arquitetura orientada a eventos",
                "summary": (
                    "Uma arquitetura orientada a eventos exige filas de mensagens, "
                    "service discovery e tolerancia a falhas para manter sistemas "
                    "distribuidos estaveis."
                ),
                "tags": [
                    "orientada-eventos",
                    "filas-mensagens",
                    "tolerancia-falhas",
                ],
            },
        )

    def test_extract_knowledge_base_entry_rejects_verb_heavy_and_unnatural_tags(self) -> None:
        normalized_text = (
            "Contratos de API sustentaveis\n\n"
            "APIs precisam evoluir sem quebrar consumidores existentes, o que exige "
            "versionamento de contratos e compatibilidade retroativa.\n\n"
            "Equipes tambem precisam revisar esquemas e documentacao para manter a "
            "integracao previsivel entre servicos."
        )

        extracted = extract_knowledge_base_entry(normalized_text)

        self.assertEqual(
            extracted,
            {
                "title": "Contratos de API sustentaveis",
                "summary": (
                    "APIs precisam evoluir sem quebrar consumidores existentes, o que "
                    "exige versionamento de contratos e compatibilidade retroativa."
                ),
                "tags": [
                    "versionamento-contratos",
                    "compatibilidade-retroativa",
                    "documentacao",
                ],
            },
        )

    def test_extract_knowledge_base_entry_avoids_adjective_based_compound_tags(self) -> None:
        normalized_text = (
            "Versionamento de APIs\n\n"
            "Uma abordagem cuidadosa para versionamento de APIs exige contratos estaveis, "
            "documentacao consistente e monitoramento confiavel.\n\n"
            "Equipes tambem precisam revisar mudancas de contrato para manter integracoes previsiveis."
        )

        extracted = extract_knowledge_base_entry(normalized_text)

        self.assertEqual(
            extracted,
            {
                "title": "Versionamento de APIs",
                "summary": (
                    "Uma abordagem cuidadosa para versionamento de APIs exige contratos "
                    "estaveis, documentacao consistente e monitoramento confiavel. "
                    "Equipes tambem precisam revisar mudancas de contrato para manter "
                    "integracoes previsiveis."
                ),
                "tags": [
                    "versionamento-apis",
                    "mudancas-contrato",
                    "contratos",
                ],
            },
        )

    def test_extract_knowledge_base_entry_keeps_valid_noun_based_compound_tags(self) -> None:
        normalized_text = (
            "Arquitetura de plataforma\n\n"
            "Sistemas distribuidos dependem de service discovery, balanceamento de carga "
            "e observabilidade para manter a operacao previsivel.\n\n"
            "Esses componentes reduzem falhas e facilitam a evolucao da plataforma."
        )

        extracted = extract_knowledge_base_entry(normalized_text)

        self.assertEqual(
            extracted,
            {
                "title": "Arquitetura de plataforma",
                "summary": (
                    "Sistemas distribuidos dependem de service discovery, "
                    "balanceamento de carga e observabilidade para manter a operacao "
                    "previsivel. Esses componentes reduzem falhas e facilitam a "
                    "evolucao da plataforma."
                ),
                "tags": [
                    "sistemas-distribuidos",
                    "balanceamento-carga",
                    "observabilidade",
                ],
            },
        )

    def test_extract_knowledge_base_entry_falls_back_to_single_word_tags_when_compounds_are_weak(
        self,
    ) -> None:
        normalized_text = (
            "Governanca de APIs\n\n"
            "APIs confiaveis exigem governanca, padronizacao e catalogos atualizados.\n\n"
            "Boas praticas reduzem retrabalho e melhoram a reutilizacao entre equipes."
        )

        extracted = extract_knowledge_base_entry(normalized_text)

        self.assertEqual(
            extracted,
            {
                "title": "Governanca de APIs",
                "summary": (
                    "APIs confiaveis exigem governanca, padronizacao e catalogos "
                    "atualizados. Boas praticas reduzem retrabalho e melhoram a "
                    "reutilizacao entre equipes."
                ),
                "tags": ["governanca", "padronizacao", "catalogos"],
            },
        )

    def test_extract_knowledge_base_entry_supports_markdown_heading_titles(self) -> None:
        normalized_text = (
            "# Platform onboarding guide\n\n"
            "This guide explains how new engineers access shared systems and document "
            "recurring operational tasks.\n\n"
            "It also clarifies review expectations for production changes."
        )

        extracted = extract_knowledge_base_entry(normalized_text)

        self.assertEqual(
            extracted,
            {
                "title": "Platform onboarding guide",
                "summary": (
                    "This guide explains how new engineers access shared systems and "
                    "document recurring operational tasks. It also clarifies review "
                    "expectations for production changes."
                ),
                "tags": ["review-expectations", "platform", "onboarding"],
            },
        )

    def test_extract_knowledge_base_entry_ignores_metadata_before_real_title(self) -> None:
        normalized_text = (
            "Source: internal-notes\n\n"
            "Updated: 2026-03-20\n\n"
            "Incident response checklist\n\n"
            "Clear escalation paths reduce coordination delays during production incidents.\n\n"
            "Teams should review ownership regularly after each incident."
        )

        extracted = extract_knowledge_base_entry(normalized_text)

        self.assertEqual(
            extracted,
            {
                "title": "Incident response checklist",
                "summary": (
                    "Clear escalation paths reduce coordination delays during "
                    "production incidents. Teams should review ownership regularly "
                    "after each incident."
                ),
                "tags": ["escalation-paths", "coordination-delays", "review-ownership"],
            },
        )

    def test_extract_knowledge_base_entry_never_uses_tags_line_as_title(self) -> None:
        normalized_text = (
            "Tags: runbooks, incidents\n\n"
            "Operational handoff guide\n\n"
            "Teams need clear ownership and review steps to keep operational handoffs consistent."
        )

        extracted = extract_knowledge_base_entry(normalized_text)

        self.assertEqual(extracted["title"], "Operational handoff guide")

    def test_extract_knowledge_base_entry_derives_title_and_limited_summary_from_body_text(
        self,
    ) -> None:
        normalized_text = (
            "Distributed teams often lose important operational context when project notes "
            "are scattered across chat threads and personal documents. A shared "
            "knowledge-base entry makes onboarding easier and reduces repeated questions. "
            "Teams should review entries regularly to keep instructions current.\n\n"
            "Consistent ownership helps teams trust the documentation."
        )

        extracted = extract_knowledge_base_entry(normalized_text)

        self.assertEqual(
            extracted,
            {
                "title": "Distributed teams often lose important operational context",
                "summary": (
                    "Distributed teams often lose important operational context when "
                    "project notes are scattered across chat threads and personal "
                    "documents."
                ),
                "tags": ["operational-context", "knowledge-base", "distributed"],
            },
        )

    def test_build_summary_prefers_meaningful_sentences_over_noisy_intro(self) -> None:
        body_paragraphs = [
            "In this document, we provide a quick overview of the topic and a brief introduction.",
            "Clear ownership of operational runbooks reduces incident response time and improves handoffs between teams.",
            "Regular review cycles keep instructions current and prevent stale recovery steps from spreading.",
        ]

        summary = build_summary(body_paragraphs)

        self.assertEqual(
            summary,
            "Clear ownership of operational runbooks reduces incident response time and improves handoffs between teams. Regular review cycles keep instructions current and prevent stale recovery steps from spreading.",
        )

    def test_build_summary_prefers_complementary_sentences_over_repetition(self) -> None:
        body_paragraphs = [
            "Teams often share reliability updates informally across chat threads and scattered notes.",
            "Shared alert playbooks reduce response time during production incidents and keep handoffs consistent across rotations.",
            "Alert playbooks also make handoffs more consistent during incidents by standardizing response steps.",
            "Regular failure reviews reveal recurring gaps in monitoring and improve recovery decisions.",
        ]

        summary = build_summary(body_paragraphs)

        self.assertEqual(
            summary,
            "Shared alert playbooks reduce response time during production incidents and keep handoffs consistent across rotations. Regular failure reviews reveal recurring gaps in monitoring and improve recovery decisions.",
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

    def test_run_knowledge_base_pipeline_returns_derived_title_and_summary_for_unstructured_fixture(
        self,
    ) -> None:
        fixture_path = FIXTURES_DIR / "knowledge_base_unstructured.txt"
        expected_path = FIXTURES_DIR / "knowledge_base_unstructured.expected.json"
        expected_output = json.loads(expected_path.read_text(encoding="utf-8"))

        result = run_knowledge_base_pipeline(fixture_path)

        self.assertEqual(result, expected_output)

    def test_run_knowledge_base_pipeline_returns_expected_output_for_clean_title_fixture(
        self,
    ) -> None:
        fixture_path = FIXTURES_DIR / "knowledge_base_title_clean.txt"
        expected_path = FIXTURES_DIR / "knowledge_base_title_clean.expected.json"
        expected_output = json.loads(expected_path.read_text(encoding="utf-8"))

        result = run_knowledge_base_pipeline(fixture_path)

        self.assertEqual(result, expected_output)

    def test_run_knowledge_base_pipeline_skips_noisy_intro_before_real_title_fixture(
        self,
    ) -> None:
        fixture_path = FIXTURES_DIR / "knowledge_base_title_noisy_intro.txt"
        expected_path = FIXTURES_DIR / "knowledge_base_title_noisy_intro.expected.json"
        expected_output = json.loads(expected_path.read_text(encoding="utf-8"))

        result = run_knowledge_base_pipeline(fixture_path)

        self.assertEqual(result, expected_output)

    def test_run_knowledge_base_pipeline_derives_title_from_paragraph_only_fixture(
        self,
    ) -> None:
        fixture_path = FIXTURES_DIR / "knowledge_base_title_paragraph_only.txt"
        expected_path = FIXTURES_DIR / "knowledge_base_title_paragraph_only.expected.json"
        expected_output = json.loads(expected_path.read_text(encoding="utf-8"))

        result = run_knowledge_base_pipeline(fixture_path)

        self.assertEqual(result, expected_output)

    def test_run_knowledge_base_pipeline_returns_compound_tags_for_realistic_fixture(
        self,
    ) -> None:
        fixture_path = FIXTURES_DIR / "knowledge_base_compound_tags.txt"
        expected_path = FIXTURES_DIR / "knowledge_base_compound_tags.expected.json"
        expected_output = json.loads(expected_path.read_text(encoding="utf-8"))

        result = run_knowledge_base_pipeline(fixture_path)

        self.assertEqual(result, expected_output)

    def test_run_knowledge_base_pipeline_returns_expected_tags_for_explicit_tags_fixture(
        self,
    ) -> None:
        fixture_path = FIXTURES_DIR / "knowledge_base_explicit_tags_quality.txt"
        expected_path = FIXTURES_DIR / "knowledge_base_explicit_tags_quality.expected.json"
        expected_output = json.loads(expected_path.read_text(encoding="utf-8"))

        result = run_knowledge_base_pipeline(fixture_path)

        self.assertEqual(result, expected_output)

    def test_run_knowledge_base_pipeline_returns_expected_tags_for_missing_tags_fixture(
        self,
    ) -> None:
        fixture_path = FIXTURES_DIR / "knowledge_base_semantic_tags.txt"
        expected_path = FIXTURES_DIR / "knowledge_base_semantic_tags.expected.json"
        expected_output = json.loads(expected_path.read_text(encoding="utf-8"))

        result = run_knowledge_base_pipeline(fixture_path)

        self.assertEqual(result, expected_output)

    def test_run_knowledge_base_pipeline_returns_expected_tags_for_technical_fixture(
        self,
    ) -> None:
        fixture_path = FIXTURES_DIR / "knowledge_base_technical_tags.txt"
        expected_path = FIXTURES_DIR / "knowledge_base_technical_tags.expected.json"
        expected_output = json.loads(expected_path.read_text(encoding="utf-8"))

        result = run_knowledge_base_pipeline(fixture_path)

        self.assertEqual(result, expected_output)

    def test_run_knowledge_base_pipeline_rejects_bad_compound_tags_in_fixture(
        self,
    ) -> None:
        fixture_path = FIXTURES_DIR / "knowledge_base_bad_tags_filtering.txt"
        expected_path = FIXTURES_DIR / "knowledge_base_bad_tags_filtering.expected.json"
        expected_output = json.loads(expected_path.read_text(encoding="utf-8"))

        result = run_knowledge_base_pipeline(fixture_path)

        self.assertEqual(result, expected_output)

    def test_run_knowledge_base_pipeline_filters_adjective_based_compounds_in_fixture(
        self,
    ) -> None:
        fixture_path = FIXTURES_DIR / "knowledge_base_adjective_compounds.txt"
        expected_path = FIXTURES_DIR / "knowledge_base_adjective_compounds.expected.json"
        expected_output = json.loads(expected_path.read_text(encoding="utf-8"))

        result = run_knowledge_base_pipeline(fixture_path)

        self.assertEqual(result, expected_output)

    def test_run_knowledge_base_pipeline_keeps_valid_compound_tags_in_fixture(
        self,
    ) -> None:
        fixture_path = FIXTURES_DIR / "knowledge_base_valid_compound_tags.txt"
        expected_path = FIXTURES_DIR / "knowledge_base_valid_compound_tags.expected.json"
        expected_output = json.loads(expected_path.read_text(encoding="utf-8"))

        result = run_knowledge_base_pipeline(fixture_path)

        self.assertEqual(result, expected_output)

    def test_run_knowledge_base_pipeline_returns_single_word_tags_when_compounds_are_weak(
        self,
    ) -> None:
        fixture_path = FIXTURES_DIR / "knowledge_base_single_word_tags.txt"
        expected_path = FIXTURES_DIR / "knowledge_base_single_word_tags.expected.json"
        expected_output = json.loads(expected_path.read_text(encoding="utf-8"))

        result = run_knowledge_base_pipeline(fixture_path)

        self.assertEqual(result, expected_output)

    def test_run_knowledge_base_pipeline_returns_expected_summary_for_short_text_fixture(
        self,
    ) -> None:
        fixture_path = FIXTURES_DIR / "knowledge_base_short_text.txt"
        expected_path = FIXTURES_DIR / "knowledge_base_short_text.expected.json"
        expected_output = json.loads(expected_path.read_text(encoding="utf-8"))

        result = run_knowledge_base_pipeline(fixture_path)

        self.assertEqual(result, expected_output)

    def test_run_knowledge_base_pipeline_returns_expected_summary_for_multi_paragraph_fixture(
        self,
    ) -> None:
        fixture_path = FIXTURES_DIR / "knowledge_base_multi_paragraph_summary.txt"
        expected_path = FIXTURES_DIR / "knowledge_base_multi_paragraph_summary.expected.json"
        expected_output = json.loads(expected_path.read_text(encoding="utf-8"))

        result = run_knowledge_base_pipeline(fixture_path)

        self.assertEqual(result, expected_output)

    def test_run_knowledge_base_pipeline_skips_noisy_intro_in_summary_fixture(
        self,
    ) -> None:
        fixture_path = FIXTURES_DIR / "knowledge_base_noisy_intro.txt"
        expected_path = FIXTURES_DIR / "knowledge_base_noisy_intro.expected.json"
        expected_output = json.loads(expected_path.read_text(encoding="utf-8"))

        result = run_knowledge_base_pipeline(fixture_path)

        self.assertEqual(result, expected_output)


if __name__ == "__main__":
    unittest.main()
