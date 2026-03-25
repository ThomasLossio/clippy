class ExtractionError(ValueError):
    pass


def extract_knowledge_base_entry(normalized_text: str) -> dict[str, object]:
    sections = normalized_text.split("\n\n")

    if len(sections) < 3:
        raise ExtractionError("knowledge-base text must include title, summary, and tags")

    title = sections[0]
    summary = sections[1]
    tags_line = sections[2]

    if ":" not in tags_line:
        raise ExtractionError("tags line must include a colon separator")

    _, raw_tags = tags_line.split(":", maxsplit=1)
    tags = [tag.strip() for tag in raw_tags.split(",")]

    return {
        "title": title,
        "summary": summary,
        "tags": tags,
    }
