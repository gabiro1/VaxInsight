import json
import math
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.main import app
from app.schemas.vaccine_content import VaccineContentCreate
from app.services import vaccine_articles as service

ROOT = Path(__file__).parents[1] / "backend/app/articles"
BASE = "/api/v1/vaxinfo/articles"


def draft(slug):
    return json.loads((ROOT / f"{slug}.json").read_text(encoding="utf8"))


@pytest.mark.parametrize("slug", service.SLUGS)
def test_private_edition(slug):
    payload = draft(slug)
    row = VaccineContentCreate.model_validate(payload)
    assert row.category == service.PREFIX + slug
    assert row.status == "draft"
    edition = service.validate_edition(row)
    assert 2430 <= edition.words() <= 2800
    assert [s.key for s in edition.sections] == service.ORDER
    assert {s.figure for s in edition.sections if s.figure} == {"memory","protection","calendar","alert"}
    assert all(ref.url.scheme == "https" for ref in edition.references.values())
    assert len(edition.sections[5].table) >= 2
    assert len(dict(edition.sections[-1].faq)) == 10
    assert 250 <= sum(len(x.split()) for pair in edition.sections[-1].faq for x in pair) <= 400
    with pytest.raises(ValidationError, match="medical review"):
        VaccineContentCreate.model_validate(dict(payload, status="published"))
    payload["body"]["sections"].reverse()
    with pytest.raises(ValidationError):
        VaccineContentCreate.model_validate(payload)


def test_other_and_wrong_locale():
    client = TestClient(app)
    assert client.get(BASE + "/other").status_code == 404
    assert client.get(BASE + "?language=es").status_code == 422
    assert client.get("/api/v1/admin/vaccine-content").status_code in (401,403)


@pytest.mark.integration
def test_review_bound_to_edition(monkeypatch):
    from app.api.dependencies import get_current_user
    from app.database.database import SessionLocal
    from app.models.user import User
    from app.models.vaccine_content import VaccineContent, VaccineSource
    from uuid import uuid4

    client = TestClient(app)
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    admin = "/api/v1/admin/vaccine-content"
    with SessionLocal() as db:
        user = User(id=uuid4(), role="administrator", email=f"{uuid4()}@example.org",
                    hashed_password="test", is_active=True, status="active")
        db.add(user)
        db.commit()
        app.dependency_overrides[get_current_user] = lambda: user
        records = []
        try:
            for slug in service.SLUGS:
                payload = draft(slug)
                payload["source"]["name"] += str(uuid4())
                created = client.post(admin, json=payload)
                assert created.status_code == 201, created.text
                record = created.json()
                records.append(record)
                assert client.get(BASE + "/" + slug).status_code == 404
                payload["status"] = "published"
                path = admin + "/" + record["id"]
                assert client.put(path, json=payload).status_code == 422
                row = VaccineContentCreate.model_validate(dict(payload, status="draft"))
                monkeypatch.setitem(service.REVIEWS, service.digest(row), ("Test reviewer", "2026-12-30"))
                assert client.put(path, json=payload).status_code == 200
                assert client.post(admin, json=payload).status_code == 409
                article = client.get(BASE + "/" + slug).json()
                assert article["id"] == f"article-{slug}-en"
                figures = [s for s in article["sections"] if s["figure"]]
                assert len(figures) == 4
                for s in figures:
                    assert len(s["paths"]) == 3
                    assert all(path.startswith("M") for path in s["paths"])
                assert article["content_id"] == record["id"]
                parts = [p for s in article["sections"] for p in s["paragraphs"]]
                parts += [p for s in article["sections"] for pair in s["table"] + s["faq"] for p in pair]
                assert article["word_count"] == len(" ".join(parts).split())
                assert article["reading_minutes"] == math.ceil(article["word_count"]/185)
                for lang in ("fr","rw"):
                    assert client.get(BASE + "/" + slug + "?language=" + lang).status_code == 404
                    assert client.put(path, json=dict(payload, language=lang)).status_code == 422
                assert client.put(path, json=dict(payload, title="Changed")).status_code == 422
                assert client.get("/api/v1/vaccine-content/" + record["id"]).status_code == 404
            entries = client.get(BASE).json()
            assert {entry["slug"] for entry in entries} == set(service.SLUGS)
            assert len({entry["vaccine_id"] for entry in entries}) == len(entries) == 11
        finally:
            app.dependency_overrides.pop(get_current_user, None)
            from uuid import UUID
            for record in records:
                db.delete(db.get(VaccineContent, UUID(record["id"])))
                db.flush()
                db.delete(db.get(VaccineSource, UUID(record["source"]["id"])))
            from app.models.auth import AuditEvent
            db.query(AuditEvent).filter_by(actor_user_id=user.id).delete()
            db.delete(user)
            db.commit()


def test_product_specific_records_and_retrieval():
    from app.services.vaxinfo_qa import public_knowledge, retrieve_context

    topic = "Administration procedures"
    products = {"OPV", "Rotavirus", "IPV", "DTP-HepB-Hib", "PCV13", "BCG", "HPV", "Measles-Rubella"}
    rows = public_knowledge(topic=topic)
    assert {r["vaccine"] for r in rows} == products
    assert len(rows) == len(products)
    for vaccine in products:
        records = public_knowledge(topic=topic, vaccine=vaccine)
        assert len(records) == 1 and records[0]["vaccine"] == vaccine
        matches = retrieve_context(f"How is {vaccine} administered?", topic=topic, vaccine=vaccine)
        assert [m["vaccine"] for m in matches if m["topic"] == topic] == [vaccine]
    assert {r["vaccine"] for r in public_knowledge(topic="Polio vaccine safety")} == {"IPV", "OPV"}


def test_oral_products_have_distinct_evidence_and_schedules():
    polio = draft("opv")["body"]
    rota = draft("rotavirus")["body"]
    assert len(polio["sections"][5]["table"]) == 5
    assert len(rota["sections"][5]["table"]) == 3
    assert {"P02", "P03"} <= polio["references"].keys()
    assert {"P06", "P07"} <= rota["references"].keys()
    assert not {"P02", "P03"}.intersection(rota["references"])
    assert not {"P06", "P07"}.intersection(polio["references"])
    assert "same visit" in rota["sections"][-1]["faq"][3][1]
    assert "Sanofi" in polio["sections"][-1]["faq"][3][1]
