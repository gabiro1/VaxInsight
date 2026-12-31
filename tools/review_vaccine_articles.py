"""Render private drafts for human review. No network requests or database writes."""
import json
import math
import sys
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.schemas.vaccine_content import VaccineContentCreate
from app.services.article_figures import paths
from app.services.vaccine_articles import SLUGS, digest, validate_edition


def render(slug):
    source = ROOT / "backend/app/articles" / f"{slug}.json"
    row = VaccineContentCreate.model_validate_json(source.read_text(encoding="utf-8"))
    edition = validate_edition(row)
    words = edition.words()
    print(slug, words, math.ceil(words / 185), digest(row))
    out = [
        f'<article id="{slug}"><small>EN · VERSION {row.version} · {words:,} WORDS · {math.ceil(words / 185)} MIN</small>',
        f"<h1>{escape(row.title)}</h1><p>{escape(row.summary)}</p>",
        "<h2>Quick facts</h2><table>",
    ]
    for key, value in edition.facts:
        out.append(f"<tr><th>{escape(key)}</th><td>{escape(value)}</td></tr>")
    out.append("</table><h2>In this article</h2><ol>")
    for s in edition.sections:
        out.append(f'<li><a href="#{slug}-{s.key}">{escape(s.heading)}</a></li>')
    out.append("</ol>")
    for index, s in enumerate(edition.sections, 1):
        out.append(f'<section id="{slug}-{s.key}"><h2>{index:02} · {escape(s.heading)}</h2>')
        if s.figure:
            icons = [f'<svg aria-hidden="true" viewBox="0 0 72 72"><path d="{p}"/></svg>'
                     for p in paths(s.figure, slug)]
            out.append("<figure>" + " → ".join(icons) + f"<figcaption>{escape(s.caption)}</figcaption></figure>")
        out.extend(f"<p>{escape(p)}</p>" for p in s.paragraphs)
        if s.table:
            out.append("<table>")
            for left, right in s.table:
                out.append(f"<tr><th>{escape(left)}</th><td>{escape(right)}</td></tr>")
            out.append("</table>")
        for question, answer in s.faq:
            out.append(f"<details><summary>{escape(question)}</summary><p>{escape(answer)}</p></details>")
        for key in s.sources:
            out.append(f'<a href="#{slug}-ref-{escape(key)}">[{escape(key)}]</a> ')
        out.append("</section>")
    out.append("<h2>References</h2>")
    for key, ref in edition.references.items():
        out.append(f'<p id="{slug}-ref-{escape(key)}">[{escape(key)}] {escape(ref.organization)} · '
                   f'<a href="{escape(str(ref.url))}" rel="noreferrer">{escape(ref.title)}</a> '
                   f'{escape(ref.published or "")}<br>{escape(ref.kind)} · {escape(ref.evidence)}</p>')
    out.append(f"<small>Edition fingerprint<br>{digest(row)}</small></article>")
    return "".join(out)


if __name__ == "__main__":
    destination = Path(sys.argv[1])
    header = """<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>VaxInfo · Private clinical review</title>
<style>
*{box-sizing:border-box;scroll-margin-top:75px}body{margin:0;background:#f3eee3;color:#111;font:18px/1.65 system-ui}
nav{position:sticky;top:0;display:flex;gap:24px;padding:13px 5%;overflow:auto;background:#111;color:white;white-space:nowrap}
nav a{color:#f3eee3}nav b{color:#ffad83}main{max-width:760px;margin:auto;padding:24px;overflow-wrap:anywhere}
article{padding:50px 0;border-top:3px solid #d9541e}h1,h2{line-height:1.18}h1{font-size:clamp(32px,5vw,48px)}
a,small{color:#95350f}section{margin:44px 0}figure{margin:20px 0;padding:24px;text-align:center;background:#fff9ef}
svg{width:20%;vertical-align:middle;stroke:#ae3d12;stroke-width:3;fill:none;stroke-linecap:round;stroke-linejoin:round}
figcaption{margin-top:16px;font-size:15px}p{white-space:pre-line}table{width:100%;border-collapse:collapse}
th,td{padding:12px;text-align:left;border:1px solid #ccc1ae}details{padding:12px 0}summary{cursor:pointer;font-weight:bold}
section[id$="-attention"],section[id$="-serious"]{border-left:4px solid #d9541e;padding:8px 20px;background:#fff9ef}
</style><nav><b>PRIVATE DRAFTS</b>"""
    links = "".join(f'<a href="#{slug}">{slug.upper()}</a>' for slug in SLUGS)
    intro = """</nav><main><h1>VaxInfo clinical review</h1>
<p>These eleven English drafts await expert review. Do not use them for patient care or public distribution.
Check the programme dates, product labels, risk statements, source coverage and illustrations before sign-off.</p>"""
    destination.write_text(header + links + intro + "".join(map(render, SLUGS)) + "</main></html>", encoding="utf8")
