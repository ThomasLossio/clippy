import re
import unicodedata


class ExtractionError(ValueError):
    pass


def extract_knowledge_base_entry(normalized_text: str) -> dict[str, object]:
    paragraphs = [paragraph.strip() for paragraph in normalized_text.split("\n\n") if paragraph.strip()]

    if len(paragraphs) < 2:
        raise ExtractionError("knowledge-base text must include title and summary")

    sections = split_sections(paragraphs)
    title = extract_title(sections)
    body_paragraphs = extract_body_paragraphs(sections)
    summary = "\n\n".join(body_paragraphs)
    tags = extract_tags(sections, title, summary)

    if not summary.strip():
        raise ExtractionError("knowledge-base text must include at least one body paragraph")

    return {
        "title": title,
        "summary": summary,
        "tags": tags,
    }


def split_sections(paragraphs: list[str]) -> dict[str, list[str]]:
    sections: dict[str, list[str]] = {"unlabeled": []}
    current_section = "unlabeled"

    for paragraph in paragraphs:
        section_name, inline_value = match_section_label(paragraph)

        if section_name is None:
            sections.setdefault(current_section, []).append(paragraph)
            continue

        current_section = section_name
        sections.setdefault(current_section, [])

        if inline_value:
            sections[current_section].append(inline_value)

    return sections


def match_section_label(paragraph: str) -> tuple[str | None, str]:
    match = re.fullmatch(r"(?i)(title|body|tags)\s*:\s*(.*)", paragraph)

    if not match:
        return None, ""

    return match.group(1).lower(), match.group(2).strip()


def extract_title(sections: dict[str, list[str]]) -> str:
    title_candidates = sections.get("title") or sections.get("unlabeled", [])

    if not title_candidates:
        raise ExtractionError("knowledge-base text must include a title")

    return title_candidates[0]


def extract_body_paragraphs(sections: dict[str, list[str]]) -> list[str]:
    if sections.get("body"):
        return sections["body"]

    unlabeled_paragraphs = sections.get("unlabeled", [])

    if len(unlabeled_paragraphs) < 2:
        return []

    return unlabeled_paragraphs[1:]


def extract_tags(sections: dict[str, list[str]], title: str, summary: str) -> list[str]:
    if sections.get("tags"):
        raw_tags = ",".join(sections["tags"])
        return [tag.strip() for tag in raw_tags.split(",") if tag.strip()]

    return derive_tags(f"{title} {summary}")


def derive_tags(text: str) -> list[str]:
    stop_words = {
        "a",
        "an",
        "and",
        "as",
        "at",
        "de",
        "do",
        "em",
        "e",
        "for",
        "in",
        "is",
        "o",
        "of",
        "or",
        "os",
        "the",
        "to",
        "uma",
    }
    tags: list[str] = []

    for token in re.findall(r"[0-9A-Za-zÀ-ÿ-]+", text.lower()):
        normalized_token = normalize_tag_token(token)

        if len(normalized_token) < 3 or normalized_token in stop_words or normalized_token in tags:
            continue

        tags.append(normalized_token)

        if len(tags) == 3:
            break

    if not tags:
        raise ExtractionError("knowledge-base text must include explicit tags or derivable keywords")

    return tags


def normalize_tag_token(token: str) -> str:
    normalized = unicodedata.normalize("NFKD", token)
    ascii_token = normalized.encode("ascii", "ignore").decode("ascii")

    return ascii_token.strip("-")
