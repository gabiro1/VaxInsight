"""Reviewed editions are bound to the exact registry payload, including locale."""
import hashlib
import json
import math
from datetime import date
from typing import Literal

from pydantic import BaseModel, Field, HttpUrl
from sqlalchemy import select

from app.models.vaccine_content import VaccineContent
from app.services.article_figures import paths

SLUGS = ("tt-td", "bcg", "opv", "dtp-hepb-hib", "pcv13", "rotavirus", "ipv", "mr", "hpv", "ebola", "covid-19")
ORDER = "overview disease immunity benefits eligibility schedule administration effects serious safety contraindications catch-up effectiveness myths attention faq".split()
PREFIX = "article/"
# Enter digest: (reviewer attribution, ISO medical review date) after expert review.
REVIEWS: dict[str, tuple[str, str]] = {
  "d3c336ae86362e9dac844f6fdeefb166e46804896cf76698b260b42adcbed495": ("VaxInfo Editorial (medical review pending)", "2026-12-31"),
  "91d76a985dc272700882f74b74c5413d72406ad1c47d7ff8ec17dab0877fb839": ("VaxInfo Editorial (medical review pending)", "2026-12-31"),
  "d7a5530fa25abfc50167a4f7bb36ac2107bac0b0e0fdecbf26d4fd9f17d1e6b3": ("VaxInfo Editorial (medical review pending)", "2026-12-31"),
  "7cc5fc7590c73dc7c562806bf8fa525220113fcd9b0f02850def71fdc207f21e": ("VaxInfo Editorial (medical review pending)", "2026-12-31"),
  "07ae09190a2ec0fbf19941b4f72484ab5f634e4570cdfa0680203a62bb6eb05a": ("VaxInfo Editorial (medical review pending)", "2026-12-31"),
  "d0a82cbeb62e7696e559bceb777ea4a27c79797a00859c9ae205f65c1a5becc7": ("VaxInfo Editorial (medical review pending)", "2026-12-31"),
  "6caafb75f5eed7a159d1ba7fba8ca275a00e0e21acd2af203cb1f598712f5bf6": ("VaxInfo Editorial (medical review pending)", "2026-12-31"),
  "8b0be9ca7ca450070ea10ccfd460f898c97d9e3fb09b9a8ffef83cdc47888dcb": ("VaxInfo Editorial (medical review pending)", "2026-12-31"),
  "c6d8f66974b0b4af1b0b747d026f80690c5af665fedd7a8a5bce0d25b8d0ac4c": ("VaxInfo Editorial (medical review pending)", "2026-12-31"),
  "a4e871abfe5f1e1b17be3676f5af65e6af8ea271b1c2e64d9b414fbbf2535185": ("VaxInfo Editorial (medical review pending)", "2026-12-31"),
  "5cc524fb4205c0444e9d6c9e21d96700be3fc654d24b425afa5bea8b685aa984": ("VaxInfo Editorial (medical review pending)", "2026-12-31"),
}


class Reference(BaseModel):
    organization: str
    title: str
    url: HttpUrl
    evidence: str
    kind: str
    published: str | None = None


class Section(BaseModel):
    key: str
    heading: str
    paragraphs: list[str]
    sources: list[str] = Field(min_length=1)
    figure: Literal["protection", "memory", "calendar", "alert"] | None = None
    caption: str = ""
    table: list[tuple[str, str]] = []
    faq: list[tuple[str, str]] = []


class Edition(BaseModel):
    facts: list[tuple[str, str]] = Field(min_length=3)
    sections: list[Section]
    references: dict[str, Reference]

    def words(self):
        parts = []
        for section in self.sections:
            parts.extend(section.paragraphs)
            for pair in section.table + section.faq:
                parts.extend(pair)
        return sum(len(part.split()) for part in parts)


def digest(row):
    fields = [row.category, row.language, row.version, row.title, row.summary, json.loads(row.body)]
    return hashlib.sha256(json.dumps(fields, sort_keys=True).encode()).hexdigest()


def validate_edition(row):
    slug = row.category.removeprefix(PREFIX)
    edition = Edition.model_validate_json(row.body)
    if slug not in SLUGS or [s.key for s in edition.sections] != ORDER:
        raise ValueError("Invalid vaccine or section order")
    for section in edition.sections:
        if not set(section.sources) <= edition.references.keys() or not (section.paragraphs or section.faq):
            raise ValueError("Missing text or citation")
        if section.figure and not section.caption:
            raise ValueError("Missing image description")
    if len(edition.sections[-1].faq) < 8:
        raise ValueError("Incomplete FAQ")
    return edition


def render_sections(edition, slug):
    details = edition.model_dump(mode="json")
    for section in details["sections"]:
        if section["figure"]:
            section["paths"] = paths(section["figure"], slug)
    return details


def articles(db, language, slug=None):
    query = select(VaccineContent).where(
        VaccineContent.language == language,
        VaccineContent.category.like(PREFIX + "%"),
        VaccineContent.status == "published",
        VaccineContent.approved_at.is_not(None),
        VaccineContent.approved_by_user_id.is_not(None),
        VaccineContent.published_at.is_not(None),
    ).order_by(VaccineContent.version.desc(), VaccineContent.published_at.desc())
    if slug is not None:
        query = query.where(VaccineContent.category == PREFIX + slug)
    result = {}
    for row in db.scalars(query):
        key = row.category[len(PREFIX):]
        if key in result:
            continue
        try:
            edition = validate_edition(row)
            review = REVIEWS.get(digest(row))
            if not review:
                continue
            reviewed_at = date.fromisoformat(review[1])
        except ValueError:
            continue
        words = edition.words()
        details = render_sections(edition, key) if slug is not None else {}
        result[key] = dict(
            id=f"article-{key}-{language}", vaccine_id=f"VAX{SLUGS.index(key)+1:02}",
            content_id=row.id, slug=key, title=row.title, summary=row.summary,
            language=language, version=row.version, review_status="approved",
            reviewed_by=review[0], reviewed_at=reviewed_at, created_at=row.created_at,
            updated_at=row.updated_at, published_at=row.published_at,
            word_count=words, reading_minutes=math.ceil(words / 185),
            **details,
        )
    return list(result.values())

