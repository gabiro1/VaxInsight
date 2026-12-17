"""Source-grounded question answering over the authoritative VaxInfo package.

The service is deliberately retrieval-first.  It never treats a participant's
belief as medical truth: answers are grounded in the medical-knowledge CSVs and
include the source URLs used to build the response.  An optional configured LLM
can rewrite the bounded context in the requested language, while the local
answerer remains available when no provider key is configured.
"""

from __future__ import annotations

import csv
import re
import unicodedata
from functools import lru_cache
from pathlib import Path
from typing import Any

import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.core.config import PROJECT_ROOT, settings
from app.services.llm import (
    AllLLMProvidersFailed,
    LLMAnalysisResult,
    TextGenerationProvider,
    build_configured_provider,
)

UNKNOWN_RESPONSE = "Nta makuru mfiteho."

TOPIC_ALIASES: dict[str, tuple[str, ...]] = {
    "Administration procedures": ("administer", "route", "inject", "oral", "uburyo bwo gutanga", "gutera urukingo"),
    "Expected side effects": ("side effect", "reaction", "effect", "ingaruka", "nyuma yo gufata", "nyuma yo gukingirwa"),
    "Serious adverse events": ("serious", "severe reaction", "adverse event", "ingaruka zikomeye", "aefi"),
    "Warning signs": ("warning", "urgent", "emergency", "ibimenyetso", "byihutirwa", "kwa muganga"),
    "Contraindications": ("contraindication", "should not", "not give", "ntigomba gutangwa"),
    "Precautions": ("precaution", "caution", "kwitondera", "ubwirinzi"),
    "Dosage and schedules": ("dose", "schedule", "interval", "dose", "igihe", "inshuro"),
    "Missed doses": (
        "missed",
        "miss",
        "miss a dose",
        "miss a vaccine dose",
        "missed dose",
        "yasibye",
        "yakererewe",
    ),
    "Catch-up vaccination": (
        "catch-up",
        "catch up",
        "delayed",
        "overdue",
        "incomplete",
        "gukomeza gahunda",
    ),
    "Vaccine combinations": ("same visit", "together", "combination", "icyarimwe"),
    "Post-vaccination care": ("after vaccination", "post vaccination", "care after", "kwiyitaho nyuma"),
    "AEFI monitoring": ("monitor", "monitoring", "aefi monitoring", "gukurikirana ingaruka"),
    "AEFI reporting": ("report", "reporting", "aefi reporting", "gutanga raporo"),
    "Vaccine effectiveness": ("effective", "effectiveness", "protect", "irinda", "kurinda"),
    "Duration of protection": ("how long", "duration", "booster", "igihe irinda", "ongera urukingo"),
    "Vaccine failure": ("failure", "still get", "despite vaccination", "arwaye nubwo yakingiwe"),
    "Vaccine ingredients": ("ingredient", "component", "contains", "ibigize urukingo"),
    "Storage and handling": ("storage", "cold chain", "temperature", "kubika", "ubushyuhe"),
    "Special populations": ("pregnant", "breastfeeding", "underlying condition", "umugore utwite", "onsa"),
    "Allergies": ("allergy", "allergic", "anaphylaxis", "allergie", "kuyitera allergy"),
    "Drug interactions": ("interaction", "medicine", "drug", "imiti"),
    "Vaccine development": ("developed", "tested", "approved", "ubushakashatsi", "kwemezwa"),
    "Natural and herd immunity": ("natural immunity", "herd immunity", "community protection", "ubudahangarwa bw'abaturage"),
    "Availability and accessibility": ("available", "where", "access", "kuboneka", "aho ziboneka"),
    "Travel vaccination": ("travel", "travelling", "urugendo", "gutembera"),
    "Vaccine costs": ("cost", "price", "free", "igiciro", "ubuntu"),
}

VACCINE_ALIASES: dict[str, tuple[str, ...]] = {
    "TT": ("tt", "tetanus", "tetanusi", "tetanus toxoid", "urukingo rwa tetanusi"),
    "BCG": ("bcg", "tuberculosis", "igituntu"),
    "OPV": ("opv", "polio", "poliomyelitis"),
    "IPV": ("ipv", "polio injection"),
    "Pentavalent": ("pentavalent", "penta", "dtp-hepb-hib"),
    "PCV": ("pcv", "pneumococcal"),
    "Measles-Rubella": ("measles", "rubella", "mr", "measles-rubella", "mvar"),
    "HPV": ("hpv", "human papillomavirus"),
    "Rotavirus": ("rotavirus", "rota"),
    "Yellow fever": ("yellow fever", "umuhondo"),
    "COVID-19": ("covid", "covid-19", "corona"),
}

RELATED_TOPIC_BOOSTS: dict[str, tuple[str, ...]] = {
    "Administration procedures": ("Dosage and schedules", "Storage and handling"),
    "Expected side effects": ("Serious adverse events", "Warning signs", "AEFI monitoring"),
    "Serious adverse events": ("Warning signs", "AEFI reporting", "AEFI monitoring"),
    "Warning signs": ("Serious adverse events", "AEFI reporting", "Post-vaccination care"),
    "Contraindications": ("Precautions", "Allergies", "Special populations"),
    "Precautions": ("Contraindications", "Special populations", "Allergies"),
    "Dosage and schedules": ("Missed doses", "Catch-up vaccination", "Vaccine combinations"),
    "Missed doses": ("Catch-up vaccination", "Dosage and schedules"),
    "Catch-up vaccination": ("Missed doses", "Dosage and schedules"),
    "Vaccine combinations": ("Dosage and schedules", "Administration procedures"),
    "Post-vaccination care": ("Expected side effects", "Warning signs"),
    "AEFI monitoring": ("AEFI reporting", "Serious adverse events", "Warning signs"),
    "AEFI reporting": ("AEFI monitoring", "Serious adverse events", "Warning signs"),
    "Vaccine effectiveness": ("Duration of protection", "Vaccine failure", "Natural and herd immunity"),
    "Duration of protection": ("Vaccine effectiveness", "Dosage and schedules"),
    "Vaccine failure": ("Vaccine effectiveness", "Natural and herd immunity"),
    "Vaccine ingredients": ("Allergies", "Drug interactions", "Contraindications"),
    "Storage and handling": ("Administration procedures", "Availability and accessibility"),
    "Special populations": ("Precautions", "Contraindications", "Dosage and schedules"),
    "Allergies": ("Contraindications", "Serious adverse events", "Special populations"),
    "Drug interactions": ("Special populations", "Contraindications", "Vaccine ingredients"),
    "Vaccine development": ("Vaccine effectiveness", "Vaccine ingredients"),
    "Natural and herd immunity": ("Vaccine effectiveness", "Vaccine failure"),
    "Availability and accessibility": ("Vaccine costs", "Catch-up vaccination", "Storage and handling"),
    "Travel vaccination": ("Availability and accessibility", "Dosage and schedules"),
    "Vaccine costs": ("Availability and accessibility", "Catch-up vaccination"),
}

STRUCTURED_LOCAL_TOPICS = frozenset({"Missed doses", "Catch-up vaccination"})

RW_TOPIC_RESPONSES: dict[str, str] = {
    "Expected side effects": "Ingaruka zisanzwe nyuma yo gukingirwa ni ububabare, gutukura cyangwa kubyimba aho bateye urukingo, umunaniro, kurakara cyangwa umuriro muke. Akenshi ziroroha kandi zikamara igihe gito.",
    "Serious adverse events": "Ingaruka zikomeye nyuma yo gukingirwa ni imbonekarimwe, ariko harimo allergie ikomeye, kujyanwa mu bitaro, ubumuga, urupfu cyangwa ibibazo bikomeye by'imyakura. Ibyo bisaba isuzuma ry'umukozi w'ubuzima.",
    "Warning signs": "Jya kwa muganga cyangwa ku kigo nderabuzima byihutirwa niba habaye guhumeka nabi, kubyimba mu maso cyangwa mu muhogo, gucika intege cyane, kurwara cyane, gufatwa n'ibinya cyangwa ibindi bimenyetso bikomeye.",
    "Post-vaccination care": "Nyuma yo gukingirwa, kurikirana uko umuntu ameze, umuhe amazi n'ikiruhuko, kandi ukurikize amabwiriza y'umukozi w'ubuzima. Niba ibimenyetso bikomeye cyangwa bimara igihe kidasanzwe, saba isuzuma.",
    "Vaccine effectiveness": "Inkingo zigabanya cyane ibyago byo kurwara no kugira ibibazo bikomeye, ariko nta rukingo rurinda buri muntu ku kigero cya 100%. Kurindwa biterwa n'urukingo, indwara, imyaka, gahunda yuzuye n'ubudahangarwa bw'umuntu.",
    "Allergies": "Niba umuntu yarigeze kugira allergie ikomeye nyuma y'urukingo cyangwa ku kintu kirugize, abibwire umukozi w'ubuzima mbere yo gukingirwa. Allergie ikomeye isaba ubufasha bwihutirwa.",
    "Storage and handling": "Inkingo zigomba kubikwa no gutwarwa hakurikijwe ubushyuhe n'amabwiriza y'uruganda ndetse na gahunda y'igihugu. Ntukoreshe urukingo rutabitswe neza; baza umukozi w'ubuzima.",
}


def _clean(value: object) -> str:
    if value is None:
        return ""
    text = unicodedata.normalize("NFKC", str(value))
    return " ".join(text.split()).strip()


def _tokens(value: str) -> set[str]:
    return set(re.findall(r"[\wÀ-ÿ]+", _clean(value).casefold()))


def _resolve_dataset_root() -> Path:
    value = Path(settings.VAXINFO_DATASET_ROOT).expanduser()
    return value if value.is_absolute() else PROJECT_ROOT / value


@lru_cache(maxsize=1)
def load_medical_records() -> tuple[dict[str, str], ...]:
    root = _resolve_dataset_root() / "03_MEDICAL_KNOWLEDGE"
    records: list[dict[str, str]] = []
    for path in sorted(root.glob("*.csv")):
        if path.name in {"medical_sources.csv", "medical_research_sources.csv", "medical_research_index.csv"}:
            continue
        with path.open(encoding="utf-8-sig", newline="") as handle:
            for row in csv.DictReader(handle):
                detail = _clean(row.get("Research_detail", ""))
                note = _clean(row.get("Practical_note", ""))
                if not detail:
                    continue
                records.append(
                    {
                        "topic": _clean(row.get("Topic", "")),
                        "vaccine": _clean(row.get("Vaccine_or_context", "")),
                        "detail": detail,
                        "note": note,
                        "source": _clean(row.get("Source_URLs", "")),
                        "source_ids": _clean(row.get("Source_IDs", "")),
                        "evidence_status": _clean(row.get("Evidence_status", "")),
                    }
                )
    return tuple(records)


@lru_cache(maxsize=1)
def _local_retriever() -> tuple[TfidfVectorizer, Any]:
    model_dir = Path(settings.VAXINFO_MODEL_DIR).expanduser()
    retriever_path = model_dir / "qa_retriever.joblib"
    if retriever_path.is_file():
        artifact = joblib.load(retriever_path)
        if isinstance(artifact, dict) and "vectorizer" in artifact and "matrix" in artifact:
            return artifact["vectorizer"], artifact["matrix"]
    records = load_medical_records()
    texts = [f"{r['topic']} {r['vaccine']} {r['detail']} {r['note']}" for r in records]
    vectorizer = TfidfVectorizer(ngram_range=(1, 2), min_df=1, sublinear_tf=True)
    return vectorizer, vectorizer.fit_transform(texts)


def warmup_vaxinfo() -> bool:
    """Load local QA artifacts before the first user request when available."""

    try:
        load_medical_records()
        _local_retriever()
    except Exception:  # noqa: BLE001 - startup must not depend on optional artifacts
        return False
    return True


def _contains_any(text: str, phrases: tuple[str, ...]) -> bool:
    lowered = _clean(text).casefold()
    return any(phrase.casefold() in lowered for phrase in phrases)


@lru_cache(maxsize=4)
def _load_classifier(filename: str) -> Any | None:
    path = Path(settings.VAXINFO_MODEL_DIR).expanduser() / filename
    if not path.is_file():
        return None
    try:
        return joblib.load(path)
    except Exception:  # noqa: BLE001 - fail closed to deterministic routing
        return None


def detect_vaccine(text: str) -> str | None:
    for vaccine, aliases in VACCINE_ALIASES.items():
        if _contains_any(text, aliases):
            return vaccine
    model = _load_classifier("vaccine_identification_pipeline.joblib")
    if model is not None:
        try:
            label = str(model.predict([text])[0])
            return None if label == "Other vaccine" else label
        except Exception:  # noqa: BLE001 - routing must remain available offline
            return None
    return None


def detect_topic(text: str, explicit_topic: str | None = None) -> str | None:
    if explicit_topic:
        for topic in TOPIC_ALIASES:
            if topic.casefold() == explicit_topic.casefold():
                return topic
    normalized = _clean(text).casefold()
    tokens = _tokens(normalized)
    scores = {
        topic: sum(
            3 if " " in alias or "-" in alias else 2
            for alias in aliases
            if (
                alias.casefold() in normalized
                if " " in alias or "-" in alias
                else re.search(rf"(?<!\w){re.escape(alias.casefold())}(?!\w)", normalized)
            )
        )
        for topic, aliases in TOPIC_ALIASES.items()
    }

    # A generic word such as "dose" must not override the user's intent to
    # recover a missed or delayed dose.
    if (
        tokens.intersection({"miss", "missed", "late", "overdue", "delayed"})
        and tokens.intersection({"dose", "doses", "vaccine", "vaccination"})
    ):
        scores["Missed doses"] += 4
    if "catch-up" in normalized or "catch up" in normalized:
        scores["Catch-up vaccination"] += 4
    best = max(scores, key=scores.get)
    if scores[best]:
        return best
    model = _load_classifier("topic_routing_pipeline.joblib")
    if model is not None:
        try:
            return str(model.predict([text])[0])
        except Exception:  # noqa: BLE001 - routing must remain available offline
            return None
    return None


def retrieve_context(question: str, topic: str | None = None, vaccine: str | None = None, limit: int = 4) -> list[dict[str, str]]:
    records = load_medical_records()
    vectorizer, matrix = _local_retriever()
    scores = cosine_similarity(vectorizer.transform([question]), matrix)[0]
    detected_vaccine = vaccine or detect_vaccine(question)
    detected_topic = topic or detect_topic(question)
    ranked: list[tuple[float, int]] = []
    query_tokens = _tokens(question)
    related_topics = set(RELATED_TOPIC_BOOSTS.get(detected_topic or "", ()))
    for index, record in enumerate(records):
        score = float(scores[index])
        if detected_topic and record["topic"] == detected_topic:
            score += 0.25
        elif record["topic"] in related_topics:
            score += 0.12
        if detected_vaccine and (detected_vaccine.casefold() in record["vaccine"].casefold() or "all vaccines" in record["vaccine"].casefold()):
            score += 0.25
        score += min(0.10, len(query_tokens & _tokens(record["vaccine"])) * 0.05)
        ranked.append((score, index))
    ranked.sort(reverse=True)
    preferred_topics = (
        (detected_topic, *RELATED_TOPIC_BOOSTS.get(detected_topic or "", ()))
        if detected_topic
        else ()
    )
    preferred = [
        (score, index)
        for preferred_topic in preferred_topics
        for score, index in ranked
        if records[index]["topic"] == preferred_topic
    ]
    preferred_indexes = {index for _, index in preferred}
    ordered = preferred + [
        (score, index) for score, index in ranked if index not in preferred_indexes
    ]
    selected = [
        records[index]
        for score, index in ordered
        if score >= settings.VAXINFO_MIN_RETRIEVAL_SCORE
    ][:limit]
    return [
        {
            "title": f"{record['topic']} — {record['vaccine']}",
            "summary": record["detail"],
            "body": record["note"],
            "source": record["source"],
            "source_ids": record["source_ids"],
            "evidence_status": record["evidence_status"],
            "topic": record["topic"],
            "vaccine": record["vaccine"],
        }
        for record in selected
    ]


def _unknown_statement(text: str) -> bool:
    normalized = _clean(text).casefold()
    return any(phrase in normalized for phrase in ("nta makuru mfiteho", "nta makuru mfite", "sinzi", "ntabyo nzi", "i do not know"))


def _source_text(context: list[dict[str, str]]) -> str:
    urls: list[str] = []
    for item in context:
        for url in item.get("source", "").split("|"):
            url = url.strip()
            if url and url not in urls:
                urls.append(url)
    return " | ".join(urls[:6])


STRUCTURED_TOPIC_COPY: dict[str, dict[str, str]] = {
    "Missed doses": {
        "answer_en": (
            "If you or your child miss a vaccine dose, do not panic. Visit your "
            "nearest health facility or contact a qualified health professional "
            "at the earliest safe opportunity. In many vaccination programmes, "
            "you can continue from where you stopped rather than restarting the "
            "entire series, when the applicable guidance permits.\n\n"
            "What you should do:\n"
            "1. Locate the vaccination card or immunization record.\n"
            "2. Identify the missed vaccine and dose.\n"
            "3. Share the previous vaccination history with a healthcare provider.\n"
            "4. Follow the person-specific catch-up plan and update the record."
        ),
        "answer_rw": (
            "Niba wowe cyangwa umwana wawe mwarakererewe dose y'urukingo, ntugire "
            "ubwoba. Jya ku kigo nderabuzima cyangwa ubaze umukozi w'ubuzima "
            "ubifitiye ubumenyi vuba bishoboka. Muri gahunda nyinshi zo gukingira, "
            "ushobora gukomeza aho wari ugeze aho gusubira kuri dose ya mbere, "
            "iyo amabwiriza abikwemerera.\n\n"
            "Ibyo wakora:\n"
            "1. Shaka ikarita cyangwa inyandiko y'inkingo.\n"
            "2. Menya urukingo na dose byasibwe.\n"
            "3. Sangiza umukozi w'ubuzima amateka y'inkingo zabanje.\n"
            "4. Kurikiza gahunda yo gukomeza inkingo kandi uvugurure inyandiko."
        ),
        "explanation_en": (
            "Vaccines are given according to schedules designed to provide protection. "
            "The next step depends on the vaccine, age, valid previous doses, the date "
            "of the last dose, minimum intervals, health status, and the current national "
            "immunization policy."
        ),
        "explanation_rw": (
            "Inkingo zitangwa hakurikijwe gahunda zigamije gutanga uburinzi. Intambwe "
            "ikurikira iterwa n'urukingo, imyaka, dose zatanzwe neza, itariki ya dose "
            "ya nyuma, intera ntoya hagati ya dose, ubuzima bw'umuntu n'amabwiriza "
            "y'igihugu ariho ubu."
        ),
        "limitations_en": (
            "Do not assume that every vaccine follows the same catch-up schedule. "
            "A healthcare professional should review the vaccination history before "
            "recommending the next dose and should verify current national and product-specific guidance."
        ),
        "limitations_rw": (
            "Ntukibwire ko buri rukingo rukurikiza gahunda imwe yo gukomeza inkingo. "
            "Umukozi w'ubuzima agomba gusuzuma amateka y'inkingo mbere yo gutanga "
            "inama kuri dose ikurikira kandi akagenzura amabwiriza y'igihugu n'ibicuruzwa."
        ),
    },
    "Catch-up vaccination": {
        "answer_en": (
            "Catch-up vaccination helps a person who is overdue receive the remaining "
            "recommended doses safely. Visit a health facility or contact a qualified "
            "health professional for a person-specific plan. Use valid previous doses "
            "and continue rather than restart when the applicable guidance permits."
        ),
        "answer_rw": (
            "Gukomeza inkingo bifasha umuntu watinze kubona dose zisigaye mu buryo "
            "bwizewe. Jya ku kigo nderabuzima cyangwa ubaze umukozi w'ubuzima kugira "
            "ngo ategure gahunda ijyanye n'uwo muntu. Koresha dose zatanzwe neza kandi "
            "ukomeze aho gusubira kuri dose ya mbere iyo amabwiriza abikwemerera."
        ),
        "explanation_en": (
            "The plan depends on age, the vaccine and product, previous doses, minimum "
            "intervals, medical conditions, and national policy. Health facilities and "
            "outreach services may help recover missed appointments."
        ),
        "explanation_rw": (
            "Gahunda iterwa n'imyaka, urukingo n'igicuruzwa, dose zatanzwe mbere, intera "
            "ntoya, uburwayi cyangwa ibindi bibazo by'ubuzima n'amabwiriza y'igihugu. "
            "Ibigo nderabuzima n'uburyo bwo kwegera abaturage bishobora gufasha gukemura "
            "appointments zasibwe."
        ),
        "limitations_en": (
            "Do not infer a dose volume or a vaccine-specific interval from this general "
            "answer. A healthcare professional must verify the current national and product-specific guidance."
        ),
        "limitations_rw": (
            "Ntukavane muri iki gisubizo rusange ingano ya dose cyangwa intera yihariye "
            "y'urukingo. Umukozi w'ubuzima agomba kugenzura amabwiriza y'igihugu n'ibicuruzwa ariho ubu."
        ),
    },
}


def _structured_local_answer(
    topic: str,
    requested_language: str,
    context: list[dict[str, str]],
) -> LLMAnalysisResult:
    copy = STRUCTURED_TOPIC_COPY[topic]
    language_suffix = "rw" if requested_language == "rw" else "en"
    explanation = copy[f"explanation_{language_suffix}"]
    source = _source_text(context)
    if source:
        explanation += f"\n\nSources: {source}"
    return LLMAnalysisResult(
        provider="vaxinfo-local",
        model="vaxinfo-qa-structured-v1",
        category=topic,
        answer=copy[f"answer_{language_suffix}"],
        explanation=explanation,
        confidence=None,
        limitations=copy[f"limitations_{language_suffix}"],
    )


def local_answer(question: Any, context: list[dict[str, str]]) -> LLMAnalysisResult:
    requested_language = getattr(question, "language", "rw")
    content = _clean(getattr(question, "content", ""))
    topic = detect_topic(content, getattr(question, "topic", None))
    vaccine = detect_vaccine(content)
    if _unknown_statement(content):
        return LLMAnalysisResult(
            provider="vaxinfo-local",
            model="vaxinfo-qa-tfidf-v1",
            category="unknown_vaccine_information",
            answer=UNKNOWN_RESPONSE,
            explanation="Igisubizo cyashyizweho nk'igisubizo gisanzwe ku muntu wavuze ko nta makuru afite ku rukingo.",
            confidence=None,
            limitations="Nta makuru yihariye ku rukingo yatanzwe.",
        )
    context = context or retrieve_context(content, topic=topic, vaccine=vaccine)
    if not context:
        answer = ("Nta makuru yizewe ahagije mfite kuri iki kibazo. Baza umukozi w'ubuzima ubifitiye ubushobozi." if requested_language == "rw" else "I do not have enough verified information to answer this question. Please ask a qualified health professional.")
        return LLMAnalysisResult("vaxinfo-local", "vaxinfo-qa-tfidf-v1", topic, answer, "No sufficiently similar approved medical record was retrieved.", None, "This is not a diagnosis or a substitute for clinical care.")
    if topic in STRUCTURED_LOCAL_TOPICS:
        return _structured_local_answer(topic, requested_language, context)
    primary = context[0]
    rw_answer = RW_TOPIC_RESPONSES.get(primary.get("topic", ""))
    if requested_language == "rw" and rw_answer:
        answer = rw_answer
    else:
        answer = primary["summary"]
        if primary.get("body"):
            answer += "\n\nWhat you can do:\n" + primary["body"]
    source = _source_text(context)
    explanation = f"Ikibazo cyashyizwe ku ngingo: {primary.get('topic', 'general vaccine information')}." if requested_language == "rw" else f"The question was routed to: {primary.get('topic', 'general vaccine information' )}."
    if vaccine:
        explanation += f" Vaccine detected: {vaccine}." if requested_language != "rw" else f" Urukingo rwagaragaye: {vaccine}."
    if source:
        explanation += f" Sources: {source}"
    return LLMAnalysisResult("vaxinfo-local", "vaxinfo-qa-tfidf-v1", primary.get("topic"), answer, explanation, None, "Source-grounded general information; not a diagnosis or individualized treatment advice.")


UNSUPPORTED_ANSWER_MARKERS = (
    "i do not have enough verified information",
    "i don't have enough information",
    "the provided sources do not",
    "not enough information to answer",
    "insufficient information to answer",
    "i cannot answer from the available",
)


def _needs_safe_fallback(result: LLMAnalysisResult) -> bool:
    answer = f"{result.answer}\n{result.explanation}".casefold()
    return any(marker in answer for marker in UNSUPPORTED_ANSWER_MARKERS)


class VaxInfoQuestionAnalysisProvider:
    """Use the configured multilingual LLM when available, then local retrieval."""

    def __init__(self, external: TextGenerationProvider | None = None) -> None:
        self.external = external

    def analyze(self, question: Any, approved_context: list[dict[str, str]]) -> LLMAnalysisResult:
        from app.services.assistant_sections import compose
        answer = compose(question.content, question.language, approved_context)
        return LLMAnalysisResult("vaxinfo-local", "reviewed-faq-v1", question.topic, answer, "", None, None)

def get_vaxinfo_provider() -> VaxInfoQuestionAnalysisProvider:
    return VaxInfoQuestionAnalysisProvider()


def dataset_status() -> dict[str, Any]:
    root = _resolve_dataset_root()
    records = load_medical_records()
    return {
        "dataset_root_configured": str(root),
        "dataset_exists": root.is_dir(),
        "medical_record_count": len(records),
        "topic_count": len({record["topic"] for record in records}),
        "qa_model": "vaxinfo-qa-tfidf-v1",
    }


def public_knowledge(*, topic: str | None = None, limit: int = 100) -> list[dict[str, str]]:
    """Return the bounded source-backed library used by the public UI."""

    records = load_medical_records()
    selected = [record for record in records if not topic or record["topic"] == topic]
    return [
        {
            "id": f"vaxinfo-{index + 1:04d}",
            "topic": record["topic"],
            "vaccine": record["vaccine"],
            "detail": record["detail"],
            "practical_note": record["note"],
            "source_urls": record["source"],
            "evidence_status": record["evidence_status"],
        }
        for index, record in enumerate(selected[:limit])
    ]
