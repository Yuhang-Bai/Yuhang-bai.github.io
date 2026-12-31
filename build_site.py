from collections import Counter, defaultdict
from datetime import date
from html import escape
from pathlib import Path
from urllib.parse import urlsplit
import re
import unicodedata

BIB_FILE = "publications.bib"
INDEX_FILE = "index.html"
TARGET_AUTHOR = "Yuhang Bai"


def split_entries(text):
    entries = []
    i = 0
    n = len(text)
    while i < n:
        at = text.find("@", i)
        if at == -1:
            break

        brace = text.find("{", at)
        if brace == -1:
            break

        entry_type = text[at + 1:brace].strip()
        depth = 1
        j = brace + 1
        while j < n and depth > 0:
            if text[j] == "{":
                depth += 1
            elif text[j] == "}":
                depth -= 1
            j += 1

        raw_body = text[brace + 1:j - 1].strip()
        if raw_body:
            entries.append((entry_type, raw_body))
        i = j
    return entries


def parse_value(body, pos):
    while pos < len(body) and body[pos].isspace():
        pos += 1

    if pos >= len(body):
        return "", pos

    if body[pos] == "{":
        depth = 1
        pos += 1
        start = pos
        while pos < len(body) and depth > 0:
            if body[pos] == "{":
                depth += 1
            elif body[pos] == "}":
                depth -= 1
            pos += 1
        value = body[start:pos - 1]
    elif body[pos] == '"':
        pos += 1
        start = pos
        while pos < len(body):
            if body[pos] == '"' and body[pos - 1] != "\\":
                break
            pos += 1
        value = body[start:pos]
        pos += 1
    else:
        start = pos
        while pos < len(body) and body[pos] not in ",\n":
            pos += 1
        value = body[start:pos].strip()

    while pos < len(body) and body[pos].isspace():
        pos += 1
    if pos < len(body) and body[pos] == ",":
        pos += 1

    return value.strip(), pos


def parse_entry(entry_type, raw_body):
    if "," not in raw_body:
        return None

    entry_id, body = raw_body.split(",", 1)
    entry = {"ENTRYTYPE": entry_type.strip(), "ID": entry_id.strip()}
    pos = 0

    while pos < len(body):
        while pos < len(body) and body[pos] in " \t\r\n,":
            pos += 1
        if pos >= len(body):
            break

        eq = body.find("=", pos)
        if eq == -1:
            break

        field = body[pos:eq].strip().lower()
        pos = eq + 1
        value, pos = parse_value(body, pos)
        if field:
            entry[field] = value

    return entry


def load_bib_entries(path):
    with open(path, "r", encoding="utf-8") as f:
        text = f.read()

    entries = []
    for entry_type, raw_body in split_entries(text):
        entry = parse_entry(entry_type, raw_body)
        if entry:
            entries.append(entry)
    return entries


def normalize_spaces(text):
    return re.sub(r"\s+", " ", text).strip()


def strip_braces(text):
    return text.replace("{", "").replace("}", "")


def normalize_name(name):
    return normalize_spaces(strip_braces(name)).lower()


def fold_text(text):
    folded = unicodedata.normalize("NFKD", text)
    folded = "".join(ch for ch in folded if not unicodedata.combining(ch))
    return folded.casefold()


def format_authors(names):
    return ", ".join(
        f"<strong>{escape(name)}</strong>"
        if normalize_name(name) == normalize_name(TARGET_AUTHOR)
        else escape(name)
        for name in names
    )


def extract_authors(authors_str):
    if not authors_str:
        return []

    authors = [a.strip() for a in authors_str.replace("\n", " ").split(" and ") if a.strip()]
    normalized = []
    for author in authors:
        if "," in author:
            parts = author.split(",", 1)
            author = f"{parts[1].strip()} {parts[0].strip()}"
        normalized.append(normalize_spaces(strip_braces(author)))
    return normalized


def surname_sort_key(name):
    parts = normalize_spaces(strip_braces(name)).split()
    if not parts:
        return ("", "")
    surname = fold_text(parts[-1])
    given_names = fold_text(" ".join(parts[:-1]))
    return surname, given_names


def title_key(title):
    cleaned = fold_text(normalize_spaces(strip_braces(title))).replace("-", " ")
    return normalize_spaces(cleaned)


def work_key(entry):
    authors = tuple(sorted(fold_text(author) for author in extract_authors(entry.get("author", ""))))
    return authors, title_key(entry.get("title", ""))


# Stable fragment identifiers and topics for existing entries. New papers can
# set "topic" and optionally "slug" in the .bib file without editing Python.
TOPICS = {
    "matroids": "Matroid optimization",
    "random": "Random graph theory",
    "extremal": "Extremal graph theory",
}
TOPIC_ALIASES = {"approximation": "matroids", "algorithms": "matroids"}
PAPER_DEFAULTS = {
    "bai2026basis_sequences": ("exchange", "matroids"),
    "bai2026joins": ("joins", "matroids"),
    "bai2026above_guarantee": ("trees", "matroids"),
    "bai2026most_journal": ("triangles", "random"),
    "bai2026average_color_degree": ("average", "extremal"),
    "bai2025approximating_degree_journal": ("degree", "matroids"),
    "bai2024properly_thresholds": ("thresholds", "random"),
    "zhao2026turan_journal": ("berge", "extremal"),
    "wang2025turan_journal": ("turan", "extremal"),
    "bai2026approximating_journal": ("forests", "matroids"),
    "bai2024parameterized": ("parameterized", "matroids"),
    "dong2024complexity": ("spanning", "matroids"),
    "bai2023linear": ("euler", "matroids"),
}


def category(entry):
    kind = entry["ENTRYTYPE"].lower()
    journal = entry.get("journal", "")
    note = entry.get("note", "")
    if kind in ("inproceedings", "conference") or entry.get("booktitle"):
        return "conferences"
    if kind == "unpublished" or "arxiv" in (journal + " " + note).lower():
        return "preprints"
    if journal and note.lower() != "submitted":
        return "journals"
    return "manuscripts"


def unique_slug(text, used):
    base = re.sub(r"[^a-z0-9]+", "-", fold_text(text)).strip("-") or "item"
    slug = base
    n = 2
    while slug in used:
        slug = f"{base}-{n}"
        n += 1
    used.add(slug)
    return slug


def first_value(entries, field, default=""):
    return next((e[field].strip() for e in entries if e.get(field, "").strip()), default)


def paper_info(versions, used):
    # Prefer the most recent record of each type. Keep all original records
    # in publications.bib, including those superseded by journal publication.
    ordered = sorted(versions, key=lambda e: (e.get("year", ""), e["_index"]), reverse=True)
    variants = {}
    for entry in ordered:
        variants.setdefault(category(entry), entry)
    ranked = [variants[k] for k in ("journals", "conferences", "preprints", "manuscripts")
              if k in variants]
    primary = ranked[0]
    # Only unpublished work uses a precise date. Preserve journal and conference years.
    raw_date = ""
    if "journals" not in variants and "conferences" not in variants:
        raw_date = first_value([variants.get("manuscripts", {}), variants.get("preprints", {})], "date")
    posted = date.fromisoformat(raw_date) if raw_date else None
    year = str(posted.year) if posted else strip_braces(primary.get("year", "")).strip()
    slug, topic = next(
        (PAPER_DEFAULTS[e["ID"]] for e in versions if e["ID"] in PAPER_DEFAULTS),
        (versions[0]["ID"], ""),
    )
    topic = first_value(ranked + ordered, "topic", topic).lower()
    topic = TOPIC_ALIASES.get(topic, topic)
    return {
        "slug": unique_slug(first_value(ranked + ordered, "slug", slug), used),
        "topic": topic if topic in TOPICS else "",
        "names": extract_authors(primary.get("author", "")),
        "variants": variants,
        "accepted": variants.get("journals", {}).get("note", "").lower() == "accepted",
        "title": normalize_spaces(strip_braces(primary["title"])),
        "url": first_value(ranked + ordered, "url"),
        "year": year if re.fullmatch(r"[1-9][0-9]{3}", year) else "",
        "date": posted,
        "index": primary["_index"],
    }


def safe_url(value):
    parts = urlsplit(value.strip())
    return escape(value.strip()) if parts.scheme in {"http", "https"} and parts.netloc else ""


def venue_html(entry, kind):
    conference = kind == "conferences"
    name = entry.get("booktitle" if conference else "journal", "")
    if conference:
        match = re.search(r"\(([^()]+)\)$", name)
        if match and re.search(r"\d{4}", match[1]):
            name = match[1]
    year = entry.get("year", "")
    volume = entry.get("volume", "")
    if entry.get("number"):
        volume += f'({entry["number"]})'
    pages = re.sub(r"-+", "–", entry.get("pages", ""))
    text = f"<em>{escape(strip_braces(name))}</em>"
    if volume:
        if conference:
            series = entry.get("series", "")
            if not series and "lipics" in entry.get("doi", "").lower():
                series = "LIPIcs"
            text += ", " + escape(f"{series} {volume}".strip())
        else:
            text += " " + escape(volume)
    if year and year not in name:
        text += f" ({escape(year)})"
    if pages:
        text += ", " + escape(pages)
    return text


def conference_label(entry):
    if entry.get("acronym"):
        return strip_braces(entry["acronym"]).strip()
    name = normalize_spaces(strip_braces(entry.get("booktitle", "")))
    # A proceedings title often ends with the short name, e.g. "(ESA 2024)".
    suffix = re.search(r"\(([^()]+)\)$", name)
    label = re.sub(r"\b\d{4}\b", "", suffix[1] if suffix else name).strip()
    return label if label and " " not in label else "Conference"


def version_links(versions):
    links = []
    if "journals" in versions and "conferences" in versions:
        conference = versions["conferences"]
        url = safe_url(conference.get("url", ""))
        label = escape(conference_label(conference))
        links.append(f'<a href="{url}">{label}</a>' if url else label)

    preprint = versions.get("preprints", {})
    preprint_url = safe_url(preprint.get("url", ""))
    if preprint_url:
        source = " ".join(preprint.get(field, "") for field in ("note", "journal", "url"))
        label = "arXiv" if "arxiv" in source.lower() else "Preprint"
        links.append(f'<a href="{preprint_url}">{label}</a>')
    return f' <span class="versions">{" ".join(links)}</span>' if links else ""


def paper_html(paper):
    versions = paper["variants"]
    url = safe_url(paper["url"])
    title = escape(paper["title"])
    if url:
        title = f'<a href="{url}">{title}</a>'
    authors = format_authors(paper["names"])
    citation = f'<span class="by">{authors}</span>, <span class="title">{title}</span>'
    primary = "journals" if "journals" in versions else "conferences"
    if primary in versions:
        venue = venue_html(versions[primary], primary)
        citation += f', <span class="venue">{venue}</span>'
        if paper["accepted"]:
            citation += '<span class="status"> (Accepted)</span>'
    else:
        submitted = versions.get("manuscripts", {}).get("note", "").lower() == "submitted"
        when = paper["year"]
        day = paper["date"]
        if day:
            when = f'<time datetime="{day}">{day.day} {day:%b %Y}</time>'
        status = " · ".join(filter(None, (when, "Submitted" if submitted else "")))
        if status:
            citation += f' <span class="status">({status})</span>'
    citation += "." + version_links(versions)
    people = escape("|".join(paper["names"]))
    return (
        f'    <li class="paper" id="paper-{paper["slug"]}" '
        f'data-subject="{paper["topic"]}" data-year="{paper["year"]}" data-authors="{people}">\n'
        f'      {citation}\n'
        "    </li>"
    )


def collaborators_html(counts):
    items = []
    used = set()
    for name in sorted(counts, key=surname_sort_key):
        slug = unique_slug(name, used)
        label = escape(name)
        items.append(
            f'<span class="person"><a id="with-{slug}" href="#with-{slug}" '
            f'aria-label="Papers with {label}">{label}</a> <small>({counts[name]})</small></span>'
        )
    return " ".join(items)


def render(entries):
    grouped = defaultdict(list)
    for index, entry in enumerate(entries):
        if not entry.get("title") or not entry.get("author"):
            raise ValueError(f'Missing title or author in {entry["ID"]}')
        grouped[work_key(entry)].append(dict(entry, _index=index))

    used = set()
    counts = Counter()
    unpublished = []
    accepted = []
    papers_by_year = defaultdict(list)
    topics_with_papers = set()
    for versions in grouped.values():
        paper = paper_info(versions, used)
        if paper["accepted"]:
            accepted.append(paper)
        elif {"journals", "conferences"}.intersection(paper["variants"]):
            papers_by_year[paper["year"]].append(paper)
        else:
            unpublished.append(paper)
        topics_with_papers.add(paper["topic"])
        counts.update(name for name in set(paper["names"])
                      if normalize_name(name) != normalize_name(TARGET_AUTHOR))

    groups = [
        (f'year-{year or "undated"}', year or "Undated", papers)
        for year, papers in sorted(papers_by_year.items(), reverse=True)
    ]
    if accepted:
        groups.insert(0, ("accepted", "Accepted papers", accepted))
    if unpublished:
        groups.insert(0, ("unpublished", "Preprints and submitted manuscripts", unpublished))

    sections = []
    first_number = len(grouped)
    for group_id, label, papers in groups:
        papers.sort(key=lambda paper: (paper["year"], paper["date"] or date.min, paper["index"]), reverse=True)
        rows = "\n".join(paper_html(paper) for paper in papers)
        sections.append(
            f'<section class="pub-group" id="{group_id}">\n'
            f'  <h3>{label}</h3>\n'
            f'  <ol class="paperlist" reversed start="{first_number}">\n'
            f"{rows}\n"
            "  </ol>\n"
            "</section>"
        )
        first_number -= len(papers)

    topics = "".join(f'<a href="#{key}">{escape(label)}</a>'
                     for key, label in TOPICS.items() if key in topics_with_papers)
    return {
        "PUBS": "\n" + "\n".join(sections) + "\n",
        "COLLAB": collaborators_html(counts),
        "TOPICS": topics,
    }


def main():
    original = Path(INDEX_FILE).read_text(encoding="utf-8")
    html = original
    for name, fragment in render(load_bib_entries(BIB_FILE)).items():
        start, end = f"<!-- {name}_START -->", f"<!-- {name}_END -->"
        if html.count(start) != 1 or html.count(end) != 1:
            raise ValueError(f"Expected one pair of {name} markers in {INDEX_FILE}")
        left = html.index(start) + len(start)
        right = html.index(end, left)
        html = html[:left] + fragment + html[right:]
    if html != original:
        with open(INDEX_FILE, "w", encoding="utf-8", newline="\n") as output:
            output.write(html)
    print("Successfully updated index.html")


if __name__ == "__main__":
    main()
