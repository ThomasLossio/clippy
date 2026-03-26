import re
import unicodedata

MAX_TITLE_LENGTH = 60
MAX_SUMMARY_LENGTH = 220
MAX_TAG_COUNT = 3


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
            if current_section == "tags" and not is_tag_list_paragraph(paragraph):
                current_section = "unlabeled"
                sections.setdefault(current_section, []).append(paragraph)
                continue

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

    title_index, title_paragraph = find_unlabeled_title_candidate(sections.get("unlabeled", []))

    if title_paragraph is None:
        raise ExtractionError("knowledge-base text must include a title")

    if is_title_like(title_paragraph):
        return clean_title(title_paragraph)

    return derive_title_from_text(title_paragraph)


def extract_body_paragraphs(sections: dict[str, list[str]]) -> list[str]:
    if sections.get("body"):
        return [clean_body_paragraph(paragraph) for paragraph in sections["body"]]

    title_index, title_paragraph = find_unlabeled_title_candidate(sections.get("unlabeled", []))

    if title_paragraph is None:
        return []

    if is_title_like(title_paragraph):
        body_candidates = sections.get("unlabeled", [])[title_index + 1 :]
        return [
            clean_body_paragraph(paragraph)
            for paragraph in body_candidates
            if is_meaningful_body_paragraph(paragraph)
        ]

    return [
        clean_body_paragraph(paragraph)
        for paragraph in sections.get("unlabeled", [])[title_index:]
        if is_meaningful_body_paragraph(paragraph)
    ]


def extract_tags(
    sections: dict[str, list[str]], title: str, body_paragraphs: list[str]
) -> list[str]:
    if sections.get("tags"):
        raw_tags = ",".join(sections["tags"])
        explicit_tags = [normalize_tag_phrase(tag) for tag in raw_tags.split(",")]
        filtered_tags = deduplicate_tags(explicit_tags)

        if filtered_tags:
            return filtered_tags

    return derive_tags(title, body_paragraphs)


def derive_tags(title: str, body_paragraphs: list[str]) -> list[str]:
    candidates: dict[str, tuple[int, int, int, int]] = {}
    position_offset = 0

    position_offset += add_tag_candidates(
        candidates,
        title,
        score_weight=2,
        allow_compounds=False,
        position_offset=position_offset,
    )

    for paragraph in body_paragraphs:
        position_offset += add_tag_candidates(
            candidates,
            paragraph,
            score_weight=2,
            allow_compounds=True,
            position_offset=position_offset,
        )

    sorted_tokens = sorted(
        candidates,
        key=lambda token: (
            -candidates[token][0],
            -candidates[token][1],
            -candidates[token][2],
            candidates[token][3],
            token,
        ),
    )
    tags: list[str] = []

    for candidate in sorted_tokens:
        if should_skip_tag_candidate(candidate, tags, candidates):
            continue

        tags.append(candidate)

        if len(tags) == MAX_TAG_COUNT:
            break

    if not tags:
        raise ExtractionError("knowledge-base text must include explicit tags or derivable keywords")

    return tags


def normalize_tag_token(token: str) -> str:
    normalized = unicodedata.normalize("NFKD", token)
    ascii_token = normalized.encode("ascii", "ignore").decode("ascii")

    return ascii_token.strip("-")


def normalize_tag_phrase(value: str) -> str:
    words = extract_normalized_tag_words(value)

    if not words:
        return ""

    return "-".join(words)


def build_summary(body_paragraphs: list[str]) -> str:
    sentences = collect_summary_sentences(body_paragraphs)

    if not sentences:
        return ""

    ranked_sentences = sorted(
        sentences,
        key=lambda item: (-item["score"], item["index"]),
    )
    selected_sentences: list[dict[str, int | str]] = [ranked_sentences[0]]
    best_additional_sentence: dict[str, int | str] | None = None
    best_additional_score: int | None = None

    for sentence in ranked_sentences[1:]:
        combined_sentences = sorted(
            [*selected_sentences, sentence],
            key=lambda item: item["index"],
        )
        candidate = " ".join(str(item["text"]) for item in combined_sentences).strip()

        if len(candidate) > MAX_SUMMARY_LENGTH:
            continue

        if is_redundant_summary_sentence(selected_sentences, sentence):
            continue

        if not should_include_additional_sentence(selected_sentences, sentence):
            continue

        candidate_score = score_additional_summary_sentence(selected_sentences, sentence)

        if best_additional_sentence is None or candidate_score > int(best_additional_score):
            best_additional_sentence = sentence
            best_additional_score = candidate_score

    if best_additional_sentence is not None and should_append_additional_summary_sentence(
        selected_sentences,
        best_additional_sentence,
        int(best_additional_score),
    ):
        selected_sentences.append(best_additional_sentence)

    summary = " ".join(
        str(item["text"]) for item in sorted(selected_sentences, key=lambda item: item["index"])
    ).strip()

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


def find_unlabeled_title_candidate(unlabeled_paragraphs: list[str]) -> tuple[int, str | None]:
    for index, paragraph in enumerate(unlabeled_paragraphs):
        if not is_valid_title_candidate(paragraph):
            continue

        return index, paragraph

    return -1, None


def is_valid_title_candidate(paragraph: str) -> bool:
    cleaned = paragraph.strip()

    if not cleaned:
        return False

    section_name, _ = match_section_label(cleaned)

    if section_name is not None:
        return False

    if is_metadata_paragraph(cleaned):
        return False

    if is_tag_list_paragraph(cleaned):
        return False

    return True


def is_meaningful_body_paragraph(paragraph: str) -> bool:
    cleaned = paragraph.strip()

    if not cleaned:
        return False

    if is_metadata_paragraph(cleaned):
        return False

    section_name, _ = match_section_label(cleaned)

    return section_name is None


def is_title_like(paragraph: str) -> bool:
    cleaned = re.sub(r"^#{1,6}\s*", "", paragraph).strip()
    word_count = len(cleaned.split())

    return word_count <= 10 and len(cleaned) <= 80 and not re.search(r"[.!?]\s*$", cleaned)


def derive_title_from_text(text: str) -> str:
    sentences = split_sentences(text)

    if not sentences:
        raise ExtractionError("knowledge-base text must include a title")

    first_sentence = sentences[0]
    normalized_sentence = re.sub(r"\s+", " ", first_sentence).strip()

    if len(normalized_sentence) <= MAX_TITLE_LENGTH:
        return normalized_sentence

    return truncate_text(normalized_sentence, MAX_TITLE_LENGTH)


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


def is_metadata_paragraph(paragraph: str) -> bool:
    return bool(
        re.fullmatch(
            r"(?i)(source|updated|update|author|date|status|owner|created|reference)\s*:\s*.+",
            paragraph.strip(),
        )
    )


def is_tag_list_paragraph(paragraph: str) -> bool:
    cleaned = paragraph.strip()

    if not cleaned or re.search(r"[.!?]\s*$", cleaned):
        return False

    if "," not in cleaned:
        return False

    parts = [part.strip() for part in cleaned.split(",")]

    if len(parts) < 2:
        return False

    return all(0 < len(part.split()) <= 4 for part in parts)


def deduplicate_tags(tags: list[str]) -> list[str]:
    unique_tags: list[str] = []
    seen: set[str] = set()

    for tag in tags:
        if not tag or tag in seen:
            continue

        seen.add(tag)
        unique_tags.append(tag)

        if len(unique_tags) == MAX_TAG_COUNT:
            break

    return unique_tags


def add_tag_candidates(
    candidates: dict[str, tuple[int, int, int, int]],
    text: str,
    score_weight: int,
    allow_compounds: bool,
    position_offset: int,
) -> int:
    words = build_tag_word_items(text)

    for start_index, item in enumerate(words):
        if item["kind"] != "meaningful":
            continue

        phrase_tokens = [str(item["token"])]
        phrase_length = 1
        register_tag_candidate(
            candidates,
            phrase_tokens[0],
            score_weight,
            phrase_length,
            position_offset + start_index,
        )

        if not allow_compounds:
            continue

        pending_connector = False

        for next_index in range(start_index + 1, len(words)):
            next_item = words[next_index]
            item_kind = str(next_item["kind"])

            if item_kind == "barrier":
                break

            if item_kind == "connector":
                if pending_connector:
                    break

                pending_connector = True
                continue

            if item_kind != "meaningful":
                break

            phrase_tokens.append(str(next_item["token"]))
            phrase_length += 1
            pending_connector = False

            if phrase_length > 2:
                break

            register_tag_candidate(
                candidates,
                "-".join(phrase_tokens),
                score_weight + (phrase_length * 2),
                phrase_length,
                position_offset + start_index,
            )

    return len(words)


def register_tag_candidate(
    candidates: dict[str, tuple[int, int, int, int]],
    candidate: str,
    score: int,
    token_count: int,
    position: int,
) -> None:
    current = candidates.get(candidate)

    if current is None:
        candidates[candidate] = (score, token_count, 1, position)
        return

    candidates[candidate] = (
        current[0] + score,
        max(current[1], token_count),
        current[2] + 1,
        min(current[3], position),
    )


def should_skip_tag_candidate(
    candidate: str, selected_tags: list[str], candidates: dict[str, tuple[int, int, int, int]]
) -> bool:
    candidate_score, candidate_token_count, _, _ = candidates[candidate]

    if candidate_token_count == 1:
        if is_generic_single_word_tag(candidate):
            return True

        for selected_tag in selected_tags:
            if candidate in selected_tag.split("-"):
                return True

        for other_tag, other_values in candidates.items():
            other_score, other_token_count, _, _ = other_values

            if other_token_count <= 1 or other_tag == candidate:
                continue

            if candidate in other_tag.split("-") and other_score >= candidate_score:
                return True

    return False


def is_generic_single_word_tag(candidate: str) -> bool:
    return candidate in {"api", "apis", "service", "services"}


def build_tag_word_items(text: str) -> list[dict[str, str]]:
    items: list[dict[str, str]] = []
    last_match_end = 0

    for match in re.finditer(r"[0-9A-Za-zÀ-ÿ]+", text.lower()):
        between_text = text[last_match_end : match.start()]

        if between_text and not re.fullmatch(r"[\s/-]+", between_text):
            items.append({"token": "", "kind": "barrier"})

        normalized_token = normalize_tag_token(match.group(0).lower())
        last_match_end = match.end()

        if not normalized_token:
            continue

        if normalized_token in get_tag_connector_words():
            items.append({"token": normalized_token, "kind": "connector"})
            continue

        if is_meaningful_tag_token(normalized_token):
            items.append({"token": normalized_token, "kind": "meaningful"})
            continue

        items.append({"token": normalized_token, "kind": "ignored"})

    return items


def extract_normalized_tag_words(value: str) -> list[str]:
    words: list[str] = []

    for raw_token in re.findall(r"[0-9A-Za-zÀ-ÿ]+", value.lower()):
        normalized_token = normalize_tag_token(raw_token.lower())

        if not normalized_token or normalized_token in get_tag_connector_words():
            continue

        words.append(normalized_token)

    return words[:3]


def get_tag_connector_words() -> set[str]:
    return {"a", "as", "da", "das", "de", "do", "dos", "o", "os"}


def is_meaningful_tag_token(token: str) -> bool:
    stop_words = {
        "across",
        "also",
        "and",
        "architecture",
        "arquitetura",
        "access",
        "abordagem",
        "abordagens",
        "atualizada",
        "atualizadas",
        "atualizado",
        "atualizados",
        "boa",
        "boas",
        "bom",
        "bons",
        "changes",
        "body",
        "brief",
        "between",
        "clarifies",
        "clear",
        "como",
        "componentes",
        "confiavel",
        "confiaveis",
        "consumidor",
        "consumidores",
        "continuous",
        "collect",
        "consistente",
        "consistentes",
        "current",
        "capacity",
        "consistent",
        "cuidadosa",
        "cuidadosas",
        "cuidadoso",
        "cuidadosos",
        "depende",
        "dependem",
        "depender",
        "discovery",
        "depende",
        "different",
        "document",
        "during",
        "easier",
        "entry",
        "entries",
        "entre",
        "equipes",
        "engineers",
        "esses",
        "estaveis",
        "existente",
        "existentes",
        "exige",
        "exigem",
        "explains",
        "first",
        "from",
        "frequently",
        "general",
        "guide",
        "harder",
        "helps",
        "important",
        "introduction",
        "instructions",
        "keep",
        "lose",
        "madura",
        "manter",
        "makes",
        "multiple",
        "need",
        "notes",
        "often",
        "operacao",
        "organize",
        "overview",
        "para",
        "personal",
        "places",
        "precisa",
        "precisam",
        "precisar",
        "previsivel",
        "previsiveis",
        "pratica",
        "praticas",
        "practices",
        "producao",
        "production",
        "project",
        "provide",
        "plataforma",
        "plataformas",
        "questions",
        "quick",
        "regular",
        "recurring",
        "reduzem",
        "reduce",
        "reduces",
        "reduzir",
        "revisa",
        "revisam",
        "revisar",
        "short",
        "scattered",
        "esquema",
        "esquemas",
        "shared",
        "should",
        "suporta",
        "suportam",
        "suportar",
        "sustentavel",
        "sustentaveis",
        "systems",
        "sustentar",
        "tasks",
        "tambem",
        "teams",
        "their",
        "this",
        "threads",
        "title",
        "topic",
        "trust",
        "updates",
        "when",
        "melhora",
        "melhoram",
        "melhorar",
        "quebra",
        "quebram",
        "quebrar",
        "evolui",
        "evoluem",
        "evoluir",
        "improve",
        "guias",
        "reuse",
    }

    return len(token) >= 4 and token not in stop_words and not is_probable_verb_tag_token(token)


def is_probable_verb_tag_token(token: str) -> bool:
    return token in {
        "adota",
        "adotam",
        "adotar",
        "ajuda",
        "ajudam",
        "ajudar",
        "cria",
        "criam",
        "criar",
        "define",
        "definem",
        "definir",
        "evolui",
        "evoluem",
        "evoluir",
        "facilita",
        "facilitam",
        "facilitar",
        "executa",
        "executam",
        "executar",
        "manter",
        "mantem",
        "mapeia",
        "mapeiam",
        "mapear",
        "melhora",
        "melhoram",
        "melhorar",
        "migra",
        "migram",
        "migrar",
        "precisa",
        "precisam",
        "precisar",
        "quebra",
        "quebram",
        "quebrar",
        "reduzem",
        "revisa",
        "revisam",
        "revisar",
        "suporta",
        "suportam",
        "suportar",
    }


def collect_summary_sentences(body_paragraphs: list[str]) -> list[dict[str, int | str]]:
    all_sentences: list[dict[str, int | str]] = []
    token_frequency = build_summary_token_frequency(body_paragraphs)

    for index, sentence in enumerate(split_sentences(" ".join(body_paragraphs))):
        all_sentences.append(
            {
                "index": index,
                "text": sentence,
                "score": score_summary_sentence(sentence, token_frequency, index),
            }
        )

    return all_sentences


def build_summary_token_frequency(body_paragraphs: list[str]) -> dict[str, int]:
    token_frequency: dict[str, int] = {}

    for token in tokenize_for_summary(" ".join(body_paragraphs)):
        token_frequency[token] = token_frequency.get(token, 0) + 1

    return token_frequency


def score_summary_sentence(sentence: str, token_frequency: dict[str, int], index: int) -> int:
    normalized_sentence = sentence.lower()
    tokens = tokenize_for_summary(sentence)
    score = 0

    if index == 0:
        score += 2
    elif index == 1:
        score += 1

    if 60 <= len(sentence) <= 180:
        score += 4
    elif len(sentence) < 45:
        score -= 2

    if is_noisy_intro_sentence(normalized_sentence):
        score -= 6

    score += sum(token_frequency.get(token, 0) for token in tokens[:8])
    score += len(tokens)

    return score


def should_include_additional_sentence(
    selected_sentences: list[dict[str, int | str]], candidate_sentence: dict[str, int | str]
) -> bool:
    first_sentence = str(selected_sentences[0]["text"])
    first_score = int(selected_sentences[0]["score"])
    candidate_score = int(candidate_sentence["score"])

    if first_score < 4:
        return True

    if len(first_sentence) < 140 and candidate_score >= 4:
        return True

    if candidate_score >= first_score - 3 and len(first_sentence) < 120:
        return True

    return False


def is_redundant_summary_sentence(
    selected_sentences: list[dict[str, int | str]], candidate_sentence: dict[str, int | str]
) -> bool:
    selected_tokens: set[str] = set()

    for sentence in selected_sentences:
        selected_tokens.update(tokenize_for_summary(str(sentence["text"])))

    candidate_tokens = set(tokenize_for_summary(str(candidate_sentence["text"])))

    if not candidate_tokens:
        return False

    overlapping_tokens = candidate_tokens & selected_tokens
    new_tokens = candidate_tokens - selected_tokens

    return len(overlapping_tokens) >= 5 and len(new_tokens) <= 4


def score_additional_summary_sentence(
    selected_sentences: list[dict[str, int | str]], candidate_sentence: dict[str, int | str]
) -> int:
    selected_tokens: set[str] = set()

    for sentence in selected_sentences:
        selected_tokens.update(tokenize_for_summary(str(sentence["text"])))

    candidate_tokens = set(tokenize_for_summary(str(candidate_sentence["text"])))
    overlapping_tokens = candidate_tokens & selected_tokens
    new_tokens = candidate_tokens - selected_tokens
    score = int(candidate_sentence["score"]) + (len(new_tokens) * 2) - len(overlapping_tokens)

    first_selected_index = int(selected_sentences[0]["index"])
    candidate_index = int(candidate_sentence["index"])
    first_selected_score = int(selected_sentences[0]["score"])

    if candidate_index < first_selected_index and int(candidate_sentence["score"]) <= first_selected_score - 3:
        score -= 5

    return score


def should_append_additional_summary_sentence(
    selected_sentences: list[dict[str, int | str]],
    candidate_sentence: dict[str, int | str],
    candidate_score: int,
) -> bool:
    first_sentence = str(selected_sentences[0]["text"])

    if len(first_sentence) >= 120 and candidate_score < 24:
        return False

    if len(first_sentence) >= 145 and candidate_score < 28:
        return False

    return True


def tokenize_for_summary(text: str) -> list[str]:
    tokens: list[str] = []
    stop_words = {
        "also",
        "and",
        "brief",
        "collect",
        "document",
        "general",
        "guide",
        "harder",
        "intro",
        "introduction",
        "instructions",
        "keep",
        "makes",
        "multiple",
        "overview",
        "places",
        "provide",
        "quick",
        "regularly",
        "review",
        "short",
        "that",
        "the",
        "this",
        "topic",
        "updates",
        "we",
    }

    for token in re.findall(r"[0-9A-Za-zÀ-ÿ-]+", text.lower()):
        normalized_token = normalize_tag_token(token)

        if len(normalized_token) < 4 or normalized_token in stop_words:
            continue

        tokens.append(normalized_token)

    return tokens


def is_noisy_intro_sentence(normalized_sentence: str) -> bool:
    noisy_patterns = (
        "in this document",
        "in this guide",
        "in this article",
        "quick overview",
        "brief introduction",
        "general overview",
    )

    return any(pattern in normalized_sentence for pattern in noisy_patterns)
