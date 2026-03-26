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
        return [normalize_tag_phrase(tag) for tag in raw_tags.split(",") if normalize_tag_phrase(tag)]

    return derive_tags(title, body_paragraphs)


def derive_tags(title: str, body_paragraphs: list[str]) -> list[str]:
    candidates: dict[str, tuple[int, int, int]] = {}

    add_tag_candidates(candidates, title, score_weight=2, allow_compounds=False)

    for paragraph in body_paragraphs:
        add_tag_candidates(candidates, paragraph, score_weight=1, allow_compounds=True)

    sorted_tokens = sorted(
        candidates,
        key=lambda token: (
            -candidates[token][0],
            -candidates[token][1],
            candidates[token][2],
            token,
        ),
    )
    tags = sorted_tokens[:3]

    if not tags:
        raise ExtractionError("knowledge-base text must include explicit tags or derivable keywords")

    return tags


def normalize_tag_token(token: str) -> str:
    normalized = unicodedata.normalize("NFKD", token)
    ascii_token = normalized.encode("ascii", "ignore").decode("ascii")

    return ascii_token.strip("-")


def normalize_tag_phrase(value: str) -> str:
    normalized = normalize_tag_token(value.lower())
    normalized = re.sub(r"[^a-z0-9]+", "-", normalized)

    return normalized.strip("-")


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


def add_tag_candidates(
    candidates: dict[str, tuple[int, int, int]], text: str, score_weight: int, allow_compounds: bool
) -> None:
    matches = list(re.finditer(r"[0-9A-Za-zÀ-ÿ-]+", text.lower()))
    normalized_tokens = [normalize_tag_token(match.group(0)) for match in matches]

    for index, token in enumerate(normalized_tokens):
        if not is_meaningful_tag_token(token):
            continue

        register_tag_candidate(candidates, token, score_weight, 1, index)

        if not allow_compounds:
            continue

        next_token_index = find_next_compound_token_index(matches, normalized_tokens, index, text.lower())

        if next_token_index is None:
            continue

        compound = f"{token}-{normalized_tokens[next_token_index]}"
        register_tag_candidate(candidates, compound, score_weight + 2, 2, index)


def register_tag_candidate(
    candidates: dict[str, tuple[int, int, int]],
    candidate: str,
    score: int,
    token_count: int,
    position: int,
) -> None:
    current = candidates.get(candidate)

    if current is None:
        candidates[candidate] = (score, token_count, position)
        return

    candidates[candidate] = (current[0] + score, token_count, min(current[2], position))


def find_next_compound_token_index(
    matches: list[re.Match[str]], tokens: list[str], index: int, raw_text: str
) -> int | None:
    if index + 1 >= len(tokens):
        return None

    between_text = raw_text[matches[index].end() : matches[index + 1].start()]
    next_token = tokens[index + 1]

    if re.fullmatch(r"\s+", between_text) and is_meaningful_tag_token(next_token):
        return index + 1

    if (
        re.fullmatch(r"\s+", between_text)
        and next_token in {"de", "da", "do", "das", "dos"}
        and index + 2 < len(tokens)
    ):
        linked_token = tokens[index + 2]
        second_between_text = raw_text[matches[index + 1].end() : matches[index + 2].start()]

        if re.fullmatch(r"\s+", second_between_text) and is_meaningful_tag_token(linked_token):
            return index + 2

    return None


def is_meaningful_tag_token(token: str) -> bool:
    stop_words = {
        "across",
        "also",
        "and",
        "architecture",
        "arquitetura",
        "access",
        "changes",
        "body",
        "clarifies",
        "como",
        "continuous",
        "current",
        "capacity",
        "consistent",
        "depende",
        "different",
        "document",
        "documentation",
        "easier",
        "entry",
        "entries",
        "equipes",
        "engineers",
        "exigem",
        "exige",
        "explains",
        "falhas",
        "first",
        "frequently",
        "helps",
        "important",
        "instructions",
        "knowledge",
        "keep",
        "lose",
        "madura",
        "makes",
        "need",
        "notes",
        "often",
        "operacao",
        "organize",
        "ownership",
        "personal",
        "producao",
        "production",
        "project",
        "questions",
        "recurring",
        "regularly",
        "reduces",
        "reduzir",
        "review",
        "scattered",
        "shared",
        "should",
        "systems",
        "structured",
        "tasks",
        "tambem",
        "teams",
        "their",
        "this",
        "threads",
        "templates",
        "title",
        "trust",
        "when",
        "improve",
        "reuse",
    }

    return len(token) >= 4 and token not in stop_words
