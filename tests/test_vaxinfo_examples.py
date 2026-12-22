from types import SimpleNamespace
from app.services import vaxinfo_qa as qa
from app.services.llm import LLMAnalysisResult
from app.services.router_xai import routing_note

questions = """Are vaccines really safe?
Can vaccines cause serious health problems?
Can vaccines cause infertility?
Can vaccines cause autism?
What happens if I experience side effects after vaccination?
Can vaccines cause long-term health complications?
Are vaccine ingredients harmful to the human body?
Can someone die from receiving a vaccine?
Why do vaccines cause fever?
Is it normal for a child to cry after vaccination?
Why does the injection site become swollen or painful?
How long do vaccine side effects last?
What should I do if my child develops a fever after vaccination?
Are some people more likely to experience vaccine side effects?
When should I seek medical attention after vaccination?
Do vaccines actually prevent diseases?
Can I still get a disease after being vaccinated?
How long does vaccine protection last?
Why do some vaccines require multiple doses?
Do vaccinated people still spread diseases?
How do vaccines work inside the human body?
Why should I vaccinate my child if children can naturally develop immunity?
What happens if I decide not to vaccinate my child?
Why do babies need so many vaccines?
Can I delay my child's vaccination?
Is vaccination necessary if a disease is no longer common in my community?
At what age should my child receive their first vaccine?
What happens if my child misses a scheduled vaccine?
Can someone receive several vaccines during the same visit?
Who should not receive certain vaccines?
Can vaccines transmit HIV/AIDS?
Can the polio vaccine cause polio?
How do I know that a vaccine is working?
What substances are used to manufacture vaccines?
Are vaccines compatible with religious beliefs?""".splitlines()


class Mock:
    def analyze(self, question, context):
        assert context
        return LLMAnalysisResult("fake", "fake", None, "test", "test", None, None)


def test_examples():
    provider = qa.VaxInfoQuestionAnalysisProvider(Mock())
    for i, text in enumerate(questions, 1):
        result = provider.analyze(
            SimpleNamespace(content=text, language="en", topic=None), []
        )
        assert result.provider == "fake", (i, result.category)


def test_pipeline():
    model = qa._load_classifier("vaccine_identification_pipeline.joblib")
    if model is None:
        import pytest

        pytest.skip("Local model not installed")
    assert "hpv +" in routing_note(model, "What is HPV vaccination?", "HPV", "en")
    assert not routing_note(model, "zzzzzzzzzz", "HPV", "en")
