class OutputValidationError(ValueError):
    pass


def validate_output_schema(output: dict[str, object]) -> dict[str, object]:
    title = output.get("title")
    summary = output.get("summary")
    tags = output.get("tags")

    if not isinstance(title, str) or not title.strip():
        raise OutputValidationError("title must be a non-empty string")

    if not isinstance(summary, str) or not summary.strip():
        raise OutputValidationError("summary must be a non-empty string")

    if not isinstance(tags, list) or not tags:
        raise OutputValidationError("tags must be a non-empty list")

    for tag in tags:
        if not isinstance(tag, str) or not tag.strip():
            raise OutputValidationError("tags must contain only non-empty strings")

    return {
        "title": title.strip(),
        "summary": summary.strip(),
        "tags": [tag.strip() for tag in tags],
    }
