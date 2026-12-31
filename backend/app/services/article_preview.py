"""Private Expo review of the on-disk English drafts. No registry writes."""
import hashlib
import math
import secrets
import time
from pathlib import Path

from fastapi import HTTPException

from app.core.config import settings
from app.schemas.vaccine_content import VaccineContentCreate
from app.services.vaccine_articles import SLUGS, validate_edition, render_sections

DRAFTS = Path(__file__).resolve().parents[1] / "articles"
GRANT = Path.home() / ".vaxinfo" / "article-preview.sha256"
LIFETIME = 12 * 60 * 60


def preview_bundle(code: str):
    if settings.APP_ENV != "development":
        raise HTTPException(404)
    try:
        expires = GRANT.stat().st_mtime + LIFETIME
        expected = GRANT.read_text(encoding="ascii").strip()
    except OSError:
        raise HTTPException(404) from None
    if time.time() >= expires or not secrets.compare_digest(
        hashlib.sha256(code.encode()).hexdigest(), expected
    ):
        raise HTTPException(403, "Invalid or expired preview code")
    articles = []
    for slug in SLUGS:
        row = VaccineContentCreate.model_validate_json((DRAFTS / f"{slug}.json").read_bytes())
        if row.category != f"article/{slug}" or row.status != "draft" or row.language != "en":
            raise HTTPException(409, "Unexpected preview edition")
        edition = validate_edition(row)
        words = edition.words()
        articles.append(dict(
            id=f"preview-{slug}", slug=slug, language="en", title=row.title,
            version=row.version, summary=row.summary, review_status="draft",
            word_count=words, reading_minutes=math.ceil(words / 185),
            **render_sections(edition, slug),
        ))
    return {"articles": articles, "expires_at": int(expires)}

