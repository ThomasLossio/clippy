import re
import unicodedata

MAX_TITLE_LENGTH = 60
MAX_SUMMARY_LENGTH = 220


class ExtractionError(ValueError):
    pass


def extract_knowledge_base_entry(normalized_text: str) -> dict[str, object]:
    paragraphs = [paragraph.strip() for paragraph in normalized_text.split("\n\n") if paragraph.strip()]

    if len(paragraphs) < 2:
        raise ExtractionError("knowledge-base text must include title and summary")

    sections = split_sections(paragraphs)
    title = extract_title(sections)
    body_paragraphs = extract_body_paragraphs(sections)
    summary = build_summary(body_paragraphs)
    tags = extract_tags(sections, title, body_paragraphs)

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
    title_candidates = sections.get("title")

    if title_candidates:
        return clean_title(title_candidates[0])

    unlabeled_paragraphs = sections.get("unlabeled", [])

    if not unlabeled_paragraphs:
        raise ExtractionError("knowledge-base text must include a title")

    first_paragraph = unlabeled_paragraphs[0]

    if is_title_like(first_paragraph):
        return clean_title(first_paragraph)

    return derive_title_from_text(first_paragraph)


def extract_body_paragraphs(sections: dict[str, list[str]]) -> list[str]:
    if sections.get("body"):
        return [clean_body_paragraph(paragraph) for paragraph in sections["body"]]

    unlabeled_paragraphs = sections.get("unlabeled", [])

    if not unlabeled_paragraphs:
        return []

    if is_title_like(unlabeled_paragraphs[0]):
        return [clean_body_paragraph(paragraph) for paragraph in unlabeled_paragraphs[1:]]

    return [clean_body_paragraph(paragraph) for paragraph in unlabeled_paragraphs]


def extract_tags(
    sections: dict[str, list[str]], title: str, body_paragraphs: list[str]
) -> list[str]:
    if sections.get("tags"):
        raw_tags = ",".join(sections["tags"])
        return [tag.strip() for tag in raw_tags.split(",") if tag.strip()]

    return derive_tags(title, body_paragraphs)


def derive_tags(title: str, body_paragraphs: list[str]) -> list[str]:
    stop_words = {
        "across",
        "also",
        "and",
        "body",
        "clarifies",
        "different",
        "document",
        "documentation",
        "entry",
        "explains",
        "first",
        "frequently",
        "helps",
        "important",
        "knowledge",
        "makes",
        "need",
        "notes",
        "often",
        "project",
        "questions",
        "recurring",
        "reduces",
        "review",
        "scattered",
        "should",
        "systems",
        "tasks",
        "teams",
        "their",
        "this",
        "threads",
        "title",
        "trust",
        "when",
    }
    title_tokens = tokenize_for_tags(title)
    body_tokens = tokenize_for_tags(" ".join(body_paragraphs))
    token_scores: dict[str, int] = {}
    first_seen_order: dict[str, int] = {}

    for index, token in enumerate(title_tokens):
        if token in stop_words:
            continue
        token_scores[token] = token_scores.get(token, 0) + 3
        first_seen_order.setdefault(token, index)

    for index, token in enumerate(body_tokens, start=len(title_tokens)):
        if token in stop_words:
            continue
        token_scores[token] = token_scores.get(token, 0) + 1
        first_seen_order.setdefault(token, index)

    sorted_tokens = sorted(
        token_scores,
        key=lambda token: (-token_scores[token], -len(token), first_seen_order[token]),
    )
    tags = sorted_tokens[:3]

    if not tags:
        raise ExtractionError("knowledge-base text must include explicit tags or derivable keywords")

    return tags


def normalize_tag_token(token: str) -> str:
    normalized = unicodedata.normalize("NFKD", token)
    ascii_token = normalized.encode("ascii", "ignore").decode("ascii")

    return ascii_token.strip("-")


def build_summary(body_paragraphs: list[str]) -> str:
    sentences = split_sentences(" ".join(body_paragraphs))

    if not sentences:
        return ""

    summary_parts: list[str] = []

    for sentence in sentences:
        candidate = " ".join(summary_parts + [sentence]).strip()

        if summary_parts and len(candidate) > MAX_SUMMARY_LENGTH:
            break

        summary_parts.append(sentence)

        if len(candidate) >= MAX_SUMMARY_LENGTH:
            break

    summary = " ".join(summary_parts).strip()

    if len(summary) <= MAX_SUMMARY_LENGTH:
        return summary

    return truncate_text(summary, MAX_SUMMARY_LENGTH)


def clean_title(value: str) -> str:
    cleaned = re.sub(r"^#{1,6}\s*", "", value).strip()
    cleaned = cleaned.rstrip(":").strip()

    if not cleaned:
        raise ExtractionError("knowledge-base text must include a title")

    return truncate_text(cleaned, MAX_TITLE_LENGTH)


def clean_body_paragraph(value: str) -> str:
    return value.strip()


def is_title_like(paragraph: str) -> bool:
    cleaned = re.sub(r"^#{1,6}\s*", "", paragraph).strip()
    word_count = len(cleaned.split())

    return word_count <= 10 and len(cleaned) <= 80 and not re.search(r"[.!?]\s*$", cleaned)


def derive_title_from_text(text: str) -> str:
    sentences = split_sentences(text)

    if not sentences:
        raise ExtractionError("knowledge-base text must include a title")

    return truncate_text(sentences[0], MAX_TITLE_LENGTH)


def split_sentences(text: str) -> list[str]:
    return [sentence.strip() for sentence in re.split(r"(?<=[.!?])\s+", text.strip()) if sentence.strip()]


def truncate_text(text: str, max_length: int) -> str:
    if len(text) <= max_length:
        return text

    truncated = text[: max_length + 1]
    last_space = truncated.rfind(" ")

    if last_space > 0:
        return truncated[:last_space].rstrip(" ,.;:-")

    return truncated[:max_length].rstrip(" ,.;:-")


def tokenize_for_tags(text: str) -> list[str]:
    tokens: list[str] = []

    for token in re.findall(r"[0-9A-Za-zÀ-ÿ-]+", text.lower()):
        normalized_token = normalize_tag_token(token)

        if len(normalized_token) < 4:
            continue

        tokens.append(normalized_token)

    return tokens
