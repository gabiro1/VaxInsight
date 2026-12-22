"""Offline coverage for the source-grounded VaxInfo question flow."""

from types import SimpleNamespace

import pytest

from app.services.vaxinfo_qa import (
    UNKNOWN_RESPONSE,
    TOPIC_ALIASES,
    VaxInfoQuestionAnalysisProvider,
    detect_topic,
    local_answer,
    retrieve_context,
)
from app.services.llm import LLMAnalysisResult


@pytest.mark.parametrize(
    "topic, alias",
    [(topic, aliases[0]) for topic, aliases in TOPIC_ALIASES.items()],
)
def test_every_medical_topic_returns_an_explainable_answer(topic, alias):
    question = SimpleNamespace(
        content=f"What should I know about {alias} for TT vaccination?",
        language="en",
        topic=None,
    )
    context = retrieve_context(question.content)
    result = local_answer(question, context)

    assert result.answer.strip()
    assert result.explanation.strip()
    assert result.category
    assert "Sources:" in result.explanation
    assert result.provider == "vaxinfo-local"


def test_kinyarwanda_tt_side_effect_question_has_a_localized_answer():
    question = SimpleNamespace(
        content="Nizihe ngaruka umuntu ahura nazo nyuma yo gufata urukingo rwa TT?",
        language="rw",
        topic=None,
    )
    result = local_answer(question, retrieve_context(question.content))

    assert "Ingaruka" in result.answer
    assert "TT" in result.explanation
    assert "who.int" in result.explanation


def test_explicit_unknown_response_is_never_left_blank():
    question = SimpleNamespace(content="Nta makuru mfiteho.", language="rw", topic=None)
    result = local_answer(question, [])

    assert result.answer == UNKNOWN_RESPONSE
    assert result.category == "unknown_vaccine_information"
    assert result.explanation.strip()


def test_unmatched_question_returns_safe_explanation_instead_of_blank():
    question = SimpleNamespace(
        content="Can this app tell me something it has not verified yet?",
        language="en",
        topic=None,
    )
    result = local_answer(question, [])

    assert result.answer.strip()
    assert result.limitations
    assert "diagnosis" in result.limitations


def test_missed_dose_question_routes_to_catch_up_evidence_and_action_steps():
    content = "What should I do if I miss a vaccine dose?"
    assert detect_topic(content) == "Missed doses"

    context = retrieve_context(content)
    assert context[0]["topic"] == "Missed doses"
    assert "Catch-up vaccination" in {item["topic"] for item in context}

    result = local_answer(
        SimpleNamespace(content=content, language="en", topic=None),
        context,
    )

    assert "do not panic" in result.answer.lower()
    assert "What you should do:" in result.answer
    assert "1. Locate" in result.answer
    assert "continue from where you stopped" in result.answer
    assert "current national" in result.limitations


def test_unsupported_external_answer_falls_back_to_source_grounded_local_answer():
    class UnsupportedProvider:
        def analyze(self, _question, _context):
            return LLMAnalysisResult(
                provider="test",
                model="test-model",
                category="Expected side effects",
                answer="The provided sources do not contain enough information to answer.",
                explanation="The provided sources do not support a complete answer.",
                confidence=None,
                limitations="Human review is required.",
            )

    question = SimpleNamespace(
        content="What side effects are common after vaccination?",
        language="en",
        topic=None,
    )
    result = VaxInfoQuestionAnalysisProvider(UnsupportedProvider()).analyze(question, [])

    assert result.provider == "vaxinfo-local"
    assert "Sources:" in result.explanation
    assert "What you can do:" in result.answer


def test_unmatched_vaccine_question_gets_an_immediate_local_ai_answer():
    question = SimpleNamespace(
        content="What should I do if I miss a vaccine dose?",
        language="en",
        topic=None,
    )

    result = VaxInfoQuestionAnalysisProvider().analyze(question, [])

    assert result.provider == "vaxinfo-local"


def test_general_local_answer_is_detailed_and_structured():
    question = SimpleNamespace(
        content="What side effects are common after vaccination?",
        language="en",
        topic=None,
    )
    result = local_answer(question, retrieve_context(question.content))

    assert result.answer.startswith("### Direct Answer\n")
    assert "### Detailed Explanation\n" in result.answer
    assert "### Scientific Background\n" in result.answer
    assert "### Safety and Precautions\n" in result.answer
    assert "### Evidence and References\n" in result.answer
    assert len(result.answer) > 700
