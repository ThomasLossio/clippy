def normalize_text(raw_text: str) -> str:
    lines = raw_text.splitlines()
    paragraphs: list[str] = []
    current_paragraph: list[str] = []

    for line in lines:
        stripped = line.strip()

        if not stripped:
            if current_paragraph:
                paragraphs.append(" ".join(current_paragraph))
                current_paragraph = []
            continue

        current_paragraph.append(" ".join(stripped.split()))

    if current_paragraph:
        paragraphs.append(" ".join(current_paragraph))

    return "\n\n".join(paragraphs)
