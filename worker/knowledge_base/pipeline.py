from pathlib import Path

from worker.knowledge_base.extract import extract_knowledge_base_entry
from worker.knowledge_base.load import load_text_fixture
from worker.knowledge_base.normalize import normalize_text
from worker.knowledge_base.output import build_output
from worker.knowledge_base.validate import validate_output_schema


def run_knowledge_base_text_pipeline(raw_text: str) -> dict[str, object]:
    normalized_text = normalize_text(raw_text)
    extracted_output = extract_knowledge_base_entry(normalized_text)
    validated_output = validate_output_schema(extracted_output)

    return build_output(validated_output)


def run_knowledge_base_pipeline(path: Path) -> dict[str, object]:
    raw_text = load_text_fixture(path)
    return run_knowledge_base_text_pipeline(raw_text)
