import json
import sys

from worker.knowledge_base.extract import ExtractionError
from worker.knowledge_base.pipeline import run_knowledge_base_text_pipeline
from worker.knowledge_base.validate import OutputValidationError


def main() -> int:
    configure_stdio()
    request = json.load(sys.stdin)

    request_id = request.get("request_id", "")
    source = request.get("source", {})
    source_type = source.get("type")
    content = source.get("content")

    if source_type != "text" or not isinstance(content, str) or not content.strip():
        return write_error(
            request_id=request_id,
            code="INVALID_INPUT",
            message="Worker input must include a non-empty text source",
            stage="load",
        )

    try:
        data = run_knowledge_base_text_pipeline(content)
    except OutputValidationError as error:
        return write_error(
            request_id=request_id,
            code="VALIDATION_ERROR",
            message=str(error),
            stage="validate",
        )
    except ExtractionError:
        return write_error(
            request_id=request_id,
            code="EXTRACTION_ERROR",
            message="Worker extraction failed",
            stage="extract",
        )
    except Exception:
        return write_error(
            request_id=request_id,
            code="INTERNAL_ERROR",
            message="Worker processing failed",
            stage="process",
        )

    json.dump(
        {
          "request_id": request_id,
          "status": "ok",
          "data": data,
        },
        sys.stdout,
    )
    return 0


def write_error(*, request_id: str, code: str, message: str, stage: str) -> int:
    json.dump(
        {
            "request_id": request_id,
            "status": "error",
            "error": {
                "code": code,
                "message": message,
                "stage": stage,
            },
        },
        sys.stdout,
    )
    return 0

def configure_stdio() -> None:
    sys.stdin.reconfigure(encoding="utf-8")
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")


if __name__ == "__main__":
    raise SystemExit(main())
