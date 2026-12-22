"""Shared length and evidence contract for educational answers."""

import re

HEADINGS = (
    "Direct Answer",
    "Detailed Explanation",
    "Scientific Background",
    "Benefits",
    "Possible Side Effects",
    "Safety and Precautions",
    "Evidence and References",
)
RANGES = {
    "simple": (80, 120),
    "moderate": (120, 200),
    "detailed": (200, 300),
    "complex": (250, 400),
    "safety": (200, 350),
}


def complexity(question):
    q = question.casefold()
    if re.search(
        r"\b(safe|safety|risks?|dangerous|harmful|precautions?|allerg\w*|side effects?|reactions?|adverse|fever|swollen|swelling|painful|medical attention|serious|die|death|contraindication\w*|pregnan\w*|immunocompromised|umuriro|ingaruka|umutekano|gutwita|fièvre|sécurité|effets secondaires)\b",
        q,
    ):
        return "safety"
    if (
        q.count("?") > 1
        or len(q.split()) >= 35
        or re.search(
            r"autism|infertil|ubugumba|long.term|misinformation|myth|conflicting|religio|hiv|sida|multiple conditions",
            q,
        )
    ):
        return "complex"
    if (
        re.search(
            r"in detail|detailed|mechanism|scientific|compare|step.by.step|how .*work|inside the body|mu buryo burambuye|en détail",
            q,
        )
        or len(q.split()) >= 20
    ):
        return "detailed"
    if len(q.split()) <= 8 and not re.search(
        r"\b(why|how|miss\w*|delay\w*|schedule|kuki|gute|pourquoi|comment)\b", q
    ):
        return "simple"
    return "moderate"


def guidance(question):
    kind = complexity(question)
    low, high = RANGES[kind]
    return (
        f"For a {kind} question, write {low}–{high} words total across the first six bodies, aiming for {(low + high) // 2}. "
        "Exclude headings and references. Keep source names, citations and links out of the visible text, explanation and limitations. Within the answer string use these exact headings in order, each on its own line followed by a nonempty body on the next line. Use JSON newline escapes.\n"
        + "\n".join("### " + h for h in HEADINGS)
        + "\nGive a direct answer, explain why, then relevant science, benefits, possible reactions, and precautions including when to get help. "
        "Use plain language. Do not imply a reaction is caused by vaccination merely because it occurred afterward. "
        "Use only the numbered sources provided. Under Evidence and References write only source numbers actually used, separated by commas. Never write URLs. "
        "If evidence is limited, state the specific gap briefly. Never invent or pad. For an emergency give immediate urgent guidance first, without waiting to complete sections."
    )


def render(parts, refs):
    return "\n\n".join(
        "### " + h + "\n" + v for h, v in zip(HEADINGS, [*parts, refs], strict=True)
    )


def links(records):
    urls = []
    for item in records:
        for url in item.get("source", "").split("|"):
            url = url.strip()
            if re.fullmatch(r"https?://[^\s<>]+", url) and url not in urls:
                urls.append(url)
    return "\n".join(urls)


def checked_answer(answer, question, records):
    chunks = re.split(r"(?m)^### ", answer.strip())
    if len(chunks) != 8 or chunks[0]:
        raise ValueError("sections")
    parts = []
    for h, chunk in zip(HEADINGS, chunks[1:]):
        title, _, body = chunk.partition("\n")
        if (
            title.strip() != h
            or not body.strip()
            or re.search(r"https?://", body, re.IGNORECASE)
        ):
            raise ValueError("section content")
        parts.append(body.strip())
    ids = parts.pop()
    if not re.fullmatch(r"[1-8](?:\s*,\s*[1-8])*", ids):
        raise ValueError("source list")
    selected = [int(i) - 1 for i in ids.split(",")]
    if max(selected) >= len(records):
        raise ValueError("unknown reference")
    refs = links([records[i] for i in selected])
    low, high = RANGES[complexity(question)]
    if not refs or not low <= sum(len(p.split()) for p in parts) <= high:
        raise ValueError("length or evidence")
    return render(parts, refs)
