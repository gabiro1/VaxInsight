"""Render only exact, locale-matched, human-reviewed FAQ snapshots."""
import re
from dataclasses import dataclass
from uuid import UUID
from pydantic import BaseModel, Field, ValidationError
from app.schemas.questions import ExpertCitation

HEADINGS = ("Direct Answer", "Explanation", "What You Should Do", "Important Considerations", "Sources and References")
COPY = {
    "en": ("A qualified health professional can help you check this.", "I have no verified answer for these details.", "Contact your health centre.", "What specific information would you like to check?", "This answer comes from a reviewed FAQ.", "Individual circumstances may affect the answer.", "Seek urgent medical help now."),
    "fr": ("Un professionnel de santé qualifié peut vous aider à vérifier ce point.", "Je n’ai pas de réponse vérifiée pour ces détails.", "Contactez votre centre de santé.", "Quelle information souhaitez-vous vérifier ?", "Cette réponse provient d’une FAQ relue.", "Votre situation individuelle peut influer sur la réponse.", "Demandez une aide médicale d’urgence maintenant."),
    "rw": ("Umukozi w’ubuzima ubifitiye ubushobozi ashobora kugufasha kubisuzuma.", "Nta gisubizo cyemejwe mfite kuri ibi bisobanuro.", "Baza ku kigo nderabuzima.", "Ni ayahe makuru wifuza gusobanuza?", "Iki gisubizo cyavuye mu bibazo bikunze kubazwa byasuzumwe.", "Igisubizo gishobora guterwa n’uko umuntu ameze.", "Shaka ubufasha bw’abaganga byihutirwa."),
}

class Snapshot(BaseModel):
    id: UUID
    version: int = Field(ge=1)
    locale: str
    kind: str
    question: str
    answer: str
    citations: list[ExpertCitation] = Field(min_length=1, max_length=5)

@dataclass(frozen=True)
class SourceID:
    record: UUID
    version: int
    index: int

@dataclass(frozen=True)
class Answer:
    direct: str
    explanation: str
    steps: tuple[str, ...]
    considerations: str
    sources: tuple[SourceID, ...]

    def render(self, retrieved):
        lines = []
        for key in self.sources:
            source = retrieved[key]
            lines.append(f"{source.publisher}, {source.title}, {source.url}")
        bodies = (self.direct, self.explanation, "\n".join(f"{i}. {step}" for i, step in enumerate(self.steps, 1)), self.considerations, "\n".join(lines) or "No verified source used")
        return "\n\n".join(f"### {heading}\n{body}" for heading, body in zip(HEADINGS, bodies, strict=True))

def compose(question, locale, snapshots):
    handoff, uncertainty, step, followup, reviewed, caution, urgent = COPY.get(locale, COPY["en"])
    normalized = " ".join(question.casefold().split())
    emergency = re.search(r"\b(emergency|urgence|byihutirwa)\b|cannot breathe|can.t breathe|struggling to breathe|difficulty breathing|trouble breathing|throat is swelling|tongue is swelling|ne peux pas respirer|sinshobora guhumeka", normalized)
    if emergency or re.search(
        r"\b(?:gasping for air|not breathing|unable to breathe|shortness of breath|"
        r"(?:swollen|swelling of (?:my |the )?)(?: ?lips| ?tongue| ?throat)|"
        r"(?:lips|throat|tongue) (?:are |is |suddenly )?(?:swollen|swelling)|"
        r"difficultés? à respirer|du mal à respirer|guhumeka biragoye)\b", normalized
    ):
        return Answer(urgent, uncertainty, (urgent,), caution, ()).render({})
    fallback = Answer(handoff, uncertainty, (step, followup), caution, ()).render({})
    # Individual schedules need an applicable jurisdiction and a clinical history.
    if re.search(r"catch[ -]?up|rattrapage|schedule|calendrier|gahunda|dose|doze", normalized):
        followup = {
            "en": "Which vaccine, age and previous dose dates should the health centre check?",
            "fr": "Quels vaccin, âge et dates des doses précédentes le centre de santé doit-il vérifier ?",
            "rw": "Ni uruhe rukingo, imyaka ingahe n’amatariki y’inkingo zabanje ikigo nderabuzima gikwiye gusuzuma?",
        }[locale]
        return Answer(handoff, uncertainty, (step, followup), caution, ()).render({})
    matches = []
    for raw in snapshots:
        try:
            item = Snapshot.model_validate(raw)
        except ValidationError:
            continue
        if item.locale == locale and item.kind == "health" and " ".join(item.question.casefold().split()) == normalized:
            matches.append(item)
    if len(matches) != 1:
        return fallback
    item = matches[0]
    paragraphs = item.answer.strip().split("\n\n")
    if not item.answer.strip() or len(paragraphs) > 2 or len(item.answer) > 800 or re.search(r"(?m)^\s*#|https?://", item.answer, re.I):
        return fallback
    if item.answer.lower().startswith(("the available source context mentions", "i cannot provide", "sources do not contain")):
        return fallback
    records = {}
    for index, citation in enumerate(item.citations):
        if any(c in citation.publisher + citation.title for c in "\r\n"):
            return fallback
        records[SourceID(item.id, item.version, index)] = citation
    return Answer(item.answer.strip(), reviewed, (step,), caution, tuple(records)).render(records)
