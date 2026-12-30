"""Turn a MediaWiki XML dump into clean article text (JSON lines).

usage: python -I extract_wiki.py <dump.xml.bz2> <out.jsonl> [max_pages]

Each line is {"t": title, "x": text, "n": incoming link count} or
{"r": redirect title, "to": target title}. Section headings stay as "== Name ==".
"""
import bz2
import collections
import html
import json
import multiprocessing as mp
import os
import re
import sys
import time

MAX_CHARS = 9000
SKIP_SECTIONS = re.compile(
    r"^(references?|other websites?|related pages|see also|external links?|notes?|gallery|"
    r"further reading|sources?|bibliography|footnotes|citations|more reading)$", re.I)

COMMENT = re.compile(r"<!--.*?-->", re.S)
REF = re.compile(r"<ref\b[^>]*?/>|<ref\b[^>]*>.*?</ref\s*>", re.S | re.I)
DROP_TAGS = re.compile(
    r"<(gallery|timeline|imagemap|score|syntaxhighlight|source|chem|table)\b[^>]*>.*?</\1\s*>", re.S | re.I)
TAG = re.compile(r"</?[a-zA-Z][^<>]*>")
INNER_TEMPLATE = re.compile(r"\{\{([^{}]*)\}\}")
TABLE = re.compile(r"\{\|(?:(?!\{\|).)*?\|\}", re.S)
INNER_LINK = re.compile(r"\[\[((?:[^\[\]]|\[(?!\[)[^\[\]]*\])*)\]\]")
MATH = re.compile(r"<math\b[^>]*>(.*?)</math\s*>", re.S | re.I)
EXT_LINK = re.compile(r"\[(?:https?:)?//[^\s\]]+\s*([^\]]*)\]")
HEADING = re.compile(r"^(={2,6})\s*(.*?)\s*\1\s*$")
PAGE = re.compile(r"<page>(.*?)</page>", re.S)
TITLE = re.compile(r"<title>(.*?)</title>")
NS = re.compile(r"<ns>(\d+)</ns>")
REDIRECT = re.compile(r'<redirect title="(.*?)"')
TEXT = re.compile(r"<text\b[^>]*>(.*?)</text>", re.S)
BAD_LINK = re.compile(r"^:?(file|image|category|media|template|wikipedia|help|portal|[a-z]{2,3}):", re.I)


# Fact box fields worth keeping, with the name they are shown under.
FACTS = [(re.compile(p, re.I), n) for p, n in [
    (r"^(population|population_(total|estimate|census|urban))$", "Population"), (r"^(area_km2|area_total_km2|area)$", "Area in square km"),
    (r"^capital$", "Capital"), (r"^official_languages?$|^languages?$", "Languages"), (r"^currency$", "Currency"),
    (r"^(elevation_m|elevation|height_m|height)$", "Height"), (r"^(length_km|length|river_length)$", "Length"), (r"^(depth|max[-_]depth)$", "Depth"),
    (r"^birth_?date$", "Born"), (r"^birth_?place$", "Place of birth"), (r"^death_?date$", "Died"), (r"^death_?place$", "Place of death"),
    (r"^(occupation|profession)$", "Occupation"), (r"^known_?for$", "Known for"), (r"^spouse$", "Spouse"), (r"^nationality$", "Nationality"),
    (r"^(founded|established|foundation|formed)$", "Founded"), (r"^(founders?|founded_by)$", "Founder"), (r"^(semimajor|orbit_semimajor|avg_distance)$", "Average orbit distance"),
    (r"^(mean_radius|radius)$", "Radius"), (r"^mass$", "Mass"), (r"^(discoverer|discovered_by|discovery_by|discoverers)$", "Discovered by"), (r"^(discovered|discovery_date)$", "Discovered"),
    (r"^(inventor|invented_by)$", "Inventor"), (r"^(author|writer)$", "Author"), (r"^artist$", "Artist"), (r"^director$", "Director"), (r"^(result)$", "Result"), (r"^(date|year)$", "Date"),
    (r"^(period|orbital_period)$", "Orbital period"), (r"^(casualties|deaths|fatalities)$", "Deaths"), (r"^(location|country)$", "Location"), (r"^(fate)$", "Fate"), (r"^(melting_point_c|boiling_point_c)$", None)]]


def fact_box(body):
    body = INNER_LINK.sub(lambda m: "" if BAD_LINK.match(m.group(1)) else m.group(1).split("|")[-1], body)
    seen, out = set(), []
    for part in re.split(r"\n\s*\||\|(?=\s*[\w ]+\s*=)", body)[1:]:
        key, eq, value = part.partition("=")
        key = key.strip().replace(" ", "_")
        value = re.sub(r"\s+", " ", TAG.sub(" ", value)).replace("'''", "").replace("''", "").strip(" ,;|")
        if not eq or not 2 <= len(value) <= 110 or "=" in value or "{" in value:
            continue
        for pattern, name in FACTS:
            if name and name not in seen and pattern.match(key):
                seen.add(name)
                out.append(f"\n\x01{name}: {value}")
                break
    return "".join(out) + "\n"


def template(match):
    """Keep the few templates that carry words of the sentence, drop the rest."""
    if re.match(r"\s*(infobox|geobox|taxobox)", match.group(1), re.I):
        return fact_box(match.group(1))
    parts = [p.strip() for p in match.group(1).split("|")]
    name = parts[0].lower().replace("_", " ")
    args = [p for p in parts[1:] if not re.match(r"^[\w -]+=", p)]
    if name in ("convert", "cvt") and len(args) >= 2:
        if args[1] in ("-", "to", "and", "x") and len(args) >= 4:
            return f"{args[0]} {args[1]} {args[2]} {args[3]}"
        return f"{args[0]} {args[1]}"
    if (name == "lang" or name.startswith("lang-") or name == "transl") and args:
        return args[-1]
    if name in ("nowrap", "nobr", "small", "big", "abbr", "sic", "math", "mvar", "chem", "chem2", "sub", "sup") and args:
        return args[0]
    if name in ("circa", "c.", "ca") and args:
        return "c. " + args[0]
    if name in ("frac", "fraction", "sfrac") and args:
        return "/".join(args[:2])
    if name in ("spaced ndash", "snd", "ndash", "–"):
        return " – "
    if name in ("'", "'s"):
        return name
    if name in ("bce", "ce", "bc", "ad") and args:
        return f"{args[0]} {name.upper()}"
    if name in ("birth date and age", "birth date", "death date", "death date and age", "start date") and len(args) >= 3:
        months = "January February March April May June July August September October November December".split()
        if args[1].isdigit() and 1 <= int(args[1]) <= 12 and args[2].isdigit():
            return f"{int(args[2])} {months[int(args[1]) - 1]} {args[0]}"
        return "-".join(args[:3])
    return ""


def formula(match):
    """Write simple LaTeX as plain text: E=mc^2, (a)/(b), sqrt(x)."""
    t = match.group(1)
    for _ in range(3):
        t = re.sub(r"\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}", r"(\1)/(\2)", t)
        t = re.sub(r"\\sqrt\s*\{([^{}]*)\}", r"sqrt(\1)", t)
        t = re.sub(r"\\(?:text|mathrm|mathbf|mathit|operatorname|vec|hat|bar|displaystyle|textstyle)\s*\{([^{}]*)\}", r"\1", t)
    t = re.sub(r"\\(?:cdot|times)\b", "×", t)
    t = re.sub(r"\\(?:left|right|displaystyle|textstyle|quad|qquad)\b|\\[,;:! ]", " ", t)
    t = re.sub(r"\\([a-zA-Z]+)", r"\1", t)
    t = re.sub(r"\^\{([^{}]{1,3})\}", r"^\1", t)
    t = re.sub(r"_\{([^{}]{1,3})\}", r"_\1", t)
    t = re.sub(r"\s+", " ", t.replace("{", "(").replace("}", ")").replace("\\", "")).strip()
    return f" {t} " if len(t) <= 160 else ""


def clean(raw):
    text = html.unescape(html.unescape(raw))
    text = MATH.sub(formula, text)
    text = COMMENT.sub("", text)
    text = REF.sub("", text)
    text = DROP_TAGS.sub("", text)
    for _ in range(12):
        text, n = INNER_TEMPLATE.subn(template, text)
        if not n:
            break
    for _ in range(4):
        text, n = TABLE.subn("", text)
        if not n:
            break
    links = []

    def link(m):
        body = m.group(1)
        if BAD_LINK.match(body):
            return ""
        target, _, label = body.partition("|")
        target = target.split("#")[0].strip()
        if target:
            links.append(target[0].upper() + target[1:].replace("_", " "))
        return (label or body).strip().lstrip(":")

    for _ in range(4):
        text, n = INNER_LINK.subn(link, text)
        if not n:
            break
    text = EXT_LINK.sub(r"\1", text)
    text = TAG.sub("", text)
    text = text.replace("'''", "").replace("''", "").replace("\u00a0", " ")

    out, facts, size, skip = [], [], 0, False
    for line in text.split("\n"):
        line = re.sub(r"[ \t]+", " ", line).strip()
        if not line:
            continue
        if line.startswith("\x01"):
            facts.append("- " + line[1:].strip())
            continue
        h = HEADING.match(line)
        if h:
            name = h.group(2).strip()
            if len(h.group(1)) == 2 or SKIP_SECTIONS.match(name):
                skip = bool(SKIP_SECTIONS.match(name))
            if not skip:
                if out and out[-1].startswith("== "):
                    out.pop()
                out.append(f"== {name} ==")
            continue
        if skip or line[0] in "|!{}" or line.startswith("__"):
            continue
        line = re.sub(r"\(\s*[;,:]?\s*\)", "", line)
        line = re.sub(r"\(\s*[;,]\s*", "(", line)
        line = re.sub(r"\s+([,.;:)])", r"\1", line)
        line = re.sub(r"^[*#;:]+\s*", "- ", line)
        if len(line) < 3 or not re.search(r"\w", line):
            continue
        out.append(line)
        size += len(line)
        if size > MAX_CHARS:
            break
    while out and out[-1].startswith("== "):
        out.pop()
    return "\n".join(out), "\n".join(facts[:12]), links


def work(pages):
    rows, counts = [], collections.Counter()
    for page in pages:
        ns = NS.search(page)
        title = TITLE.search(page)
        if not ns or ns.group(1) != "0" or not title:
            continue
        title = html.unescape(title.group(1))
        redirect = REDIRECT.search(page)
        if redirect:
            rows.append({"r": title, "to": html.unescape(redirect.group(1))})
            continue
        body = TEXT.search(page)
        if not body:
            continue
        text, facts, links = clean(body.group(1))
        counts.update(set(links))
        if len(text) >= 40:
            rows.append({"t": title, "x": text, "f": facts} if facts else {"t": title, "x": text})
    return rows, counts


def batches(path, limit, size=300):
    batch, seen, tail = [], 0, ""
    with bz2.open(path, "rt", encoding="utf-8") as f:
        while True:
            chunk = f.read(1 << 22)
            if not chunk:
                break
            tail += chunk
            end = 0
            for m in PAGE.finditer(tail):
                batch.append(m.group(1))
                end = m.end()
                seen += 1
                if len(batch) == size:
                    yield batch
                    batch = []
                if limit and seen >= limit:
                    yield batch
                    return
            tail = tail[end:]
    if batch:
        yield batch


def main():
    src, dst = sys.argv[1], sys.argv[2]
    limit = int(sys.argv[3]) if len(sys.argv) > 3 else 0
    start = time.time()
    links, articles, redirects = collections.Counter(), [], []
    with mp.Pool(int(os.environ.get("TIDE_WORKERS", max(2, min(8, mp.cpu_count() - 4))))) as pool:
        for rows, counts in pool.imap(work, batches(src, limit), chunksize=2):
            links.update(counts)
            for row in rows:
                (redirects if "r" in row else articles).append(row)
    target = {r["r"]: r["to"] for r in redirects}
    for name, to in target.items():
        if name in links:
            links[to] += links[name]
    with open(dst, "w", encoding="utf-8", newline="\n") as out:
        for a in articles:
            a["n"] = links.get(a["t"], 0)
            out.write(json.dumps(a, ensure_ascii=False) + "\n")
        for r in redirects:
            out.write(json.dumps(r, ensure_ascii=False) + "\n")
    chars = sum(len(a["x"]) for a in articles)
    print(f"articles={len(articles)} redirects={len(redirects)} chars={chars / 1e6:.1f}M seconds={time.time() - start:.0f}")


if __name__ == "__main__":
    main()
