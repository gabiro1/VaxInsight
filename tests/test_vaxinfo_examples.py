from types import SimpleNamespace
from app.services import vaxinfo_qa as qa
from app.services.llm import LLMAnalysisResult
from app.services.router_xai import routing_note

import pytest


cases = [
    ('Are vaccines really safe?', 'Vaccine safety'),
    ('Can vaccines cause serious health problems?', 'Serious adverse events'),
    ('Can vaccines cause infertility?', None),
    ('Can vaccines cause autism?', 'Vaccines and autism'),
    ('What happens if I experience side effects after vaccination?', 'Expected side effects'),
    ('Can vaccines cause long-term health complications?', None),
    ('Are vaccine ingredients harmful to the human body?', 'Vaccine ingredients'),
    ('Can someone die from receiving a vaccine?', 'Serious adverse events'),
    ('Why do vaccines cause fever?', 'Expected side effects'),
    ('Is it normal for a child to cry after vaccination?', 'Post-vaccination care'),
    ('Why does the injection site become swollen or painful?', 'Expected side effects'),
    ('How long do vaccine side effects last?', 'Expected side effects'),
    ('What should I do if my child develops a fever after vaccination?', 'Post-vaccination care'),
    ('Are some people more likely to experience vaccine side effects?', 'Expected side effects'),
    ('When should I seek medical attention after vaccination?', 'Warning signs'),
    ('Do vaccines actually prevent diseases?', 'Vaccine effectiveness'),
    ('Can I still get a disease after being vaccinated?', 'Vaccine failure'),
    ('How long does vaccine protection last?', 'Duration of protection'),
    ('Why do some vaccines require multiple doses?', 'Duration of protection'),
    ('Do vaccinated people still spread diseases?', 'Natural and herd immunity'),
    ('How do vaccines work inside the human body?', 'Vaccine basics'),
    ('Why should I vaccinate my child if children can naturally develop immunity?', 'Natural and herd immunity'),
    ('What happens if I decide not to vaccinate my child?', 'Vaccine effectiveness'),
    ('Why do babies need so many vaccines?', 'Vaccine effectiveness'),
    ("Can I delay my child's vaccination?", 'Catch-up vaccination'),
    ('Is vaccination necessary if a disease is no longer common in my community?', 'Natural and herd immunity'),
    ('At what age should my child receive their first vaccine?', 'Dosage and schedules'),
    ('What happens if my child misses a scheduled vaccine?', 'Missed doses'),
    ('Can someone receive several vaccines during the same visit?', 'Vaccine combinations'),
    ('Who should not receive certain vaccines?', 'Contraindications'),
    ('Can vaccines transmit HIV/AIDS?', None),
    ('Can the polio vaccine cause polio?', 'Polio vaccine safety'),
    ('How do I know that a vaccine is working?', 'Vaccine effectiveness'),
    ('What substances are used to manufacture vaccines?', 'Vaccine ingredients'),
    ('Are vaccines compatible with religious beliefs?', None),
]


@pytest.mark.parametrize(("text", "expected_topic"), cases)
def test_examples(text, expected_topic):
    class Writer:
        def analyze(self, question, context):
            assert expected_topic is not None, "Unsupported question reached the writer"
            assert context[0]["topic"] == expected_topic
            assert context[0]["source"].startswith("https://")
            return LLMAnalysisResult("fake", "fake", None, "test", "test", None, None)

    result = qa.VaxInfoQuestionAnalysisProvider(Writer()).analyze(
        SimpleNamespace(content=text, language="en", topic=None), []
    )
    if expected_topic is None:
        assert result.provider == "vaxinfo-local"
        assert "no verified answer" in result.answer
    else:
        assert result.provider == "fake"


def test_pipeline():
    model = qa._load_classifier("vaccine_identification_pipeline.joblib")
    if model is None:
        pytest.skip("Local model not installed")
    assert "hpv +" in routing_note(model, "What is HPV vaccination?", "HPV", "en")
    assert not routing_note(model, "zzzzzzzzzz", "HPV", "en")
