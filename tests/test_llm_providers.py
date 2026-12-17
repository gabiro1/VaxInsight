from types import SimpleNamespace

import pytest
from app.core.config import settings
from app.services.llm import (
    AllLLMProvidersFailed,
    FailoverQuestionAnalysisProvider,
    LLMProviderError,
    OpenAICompatibleProvider,
    build_configured_provider,
    build_prompts,
    parse_analysis_response,
)


class FakeProvider:
    def __init__(self, name, response=None, error=None):
        self.name = name
        self.model = f"{name}-test-model"
        self.response = response
        self.error = error
        self.calls = 0

    def generate(self, _system_prompt, _user_prompt):
        self.calls += 1
        if self.error:
            raise self.error
        return self.response


def question():
    return SimpleNamespace(
        content="Can vaccines cause side effects?",
        language="en",
        topic="general",
    )


def valid_response(answer="Use approved information and seek professional advice."):
    return (
        '{"category":"side-effects",'
        f'"answer":"{answer}",'
        '"explanation":"This answer is limited to the approved context.",'
        '"confidence":0.8,"limitations":"Human review remains required."}'
    )


def test_failover_uses_next_provider_after_failure():
    first = FakeProvider("openai", error=LLMProviderError("down"))
    second = FakeProvider("gemini", response=valid_response())
    provider = FailoverQuestionAnalysisProvider([first, second])

    result = provider.analyze(question(), [])

    assert result.provider == "gemini"
    assert first.calls == 1
    assert second.calls == 1


def test_failover_uses_next_provider_after_invalid_json():
    first = FakeProvider("openai", response="not json")
    second = FakeProvider("groq", response=valid_response())
    provider = FailoverQuestionAnalysisProvider([first, second])

    result = provider.analyze(question(), [])

    assert result.provider == "groq"
    assert first.calls == 1
    assert second.calls == 1


def test_failover_reports_all_provider_failure():
    provider = FailoverQuestionAnalysisProvider(
        [
            FakeProvider("openai", error=LLMProviderError("down")),
            FakeProvider("groq", response="{}"),
        ]
    )

    with pytest.raises(AllLLMProvidersFailed):
        provider.analyze(question(), [])


def test_parser_rejects_out_of_range_confidence():
    with pytest.raises(LLMProviderError):
        parse_analysis_response(
            '{"answer":"A","explanation":"B","confidence":2}',
            provider="test",
            model="test",
        )


def test_prompt_requires_safe_action_steps_for_missed_doses():
    system, user = build_prompts(
        question="What should I do if I miss a vaccine dose?",
        language="en",
        topic="Missed doses",
        approved_context=[
            {
                "title": "Interrupted routine series",
                "summary": "Continue rather than restart when guidance permits.",
                "body": "Review the vaccination record and schedule remaining doses.",
                "source": "https://www.who.int/example",
            }
        ],
    )

    assert "practical, safe next steps" in system
    assert "vaccine-specific interval" in system
    assert "What should I do if I miss a vaccine dose?" in user


class FakeResponse:
    status_code = 200

    def json(self):
        return {"choices": [{"message": {"content": valid_response()}}]}


class FakeClient:
    def __init__(self, **_kwargs):
        self.requests = []

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return None

    def post(self, url, headers, json):
        self.requests.append((url, headers, json))
        return FakeResponse()


def test_openai_compatible_provider_parses_chat_completion():
    provider = OpenAICompatibleProvider(
        name="openai",
        api_key="test-key",
        base_url="https://example.test/v1",
        model="test-model",
        timeout_seconds=1,
        client_factory=FakeClient,
    )

    response = provider.generate("system", "user")

    assert '"answer"' in response


def test_provider_chain_is_built_from_configured_keys(monkeypatch):
    monkeypatch.setattr(settings, "LLM_ENABLED", True)
    monkeypatch.setattr(settings, "APP_ENV", "development")
    monkeypatch.setattr(
        settings,
        "LLM_PROVIDER_ORDER",
        "nvidia,openai,gemini,groq,openrouter",
    )
    monkeypatch.setattr(settings, "NVIDIA_API_KEY", "nvidia-key")
    monkeypatch.setattr(settings, "OPENAI_API_KEY", "openai-key")
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "gemini-key")
    monkeypatch.setattr(settings, "GROQ_API_KEY", "groq-key")
    monkeypatch.setattr(settings, "OPENROUTER_API_KEY", "router-key")

    provider = build_configured_provider()

    assert provider is not None
    assert provider.provider_names == ("nvidia", "openai", "gemini", "groq", "openrouter")


def test_provider_chain_includes_nvidia_nim_when_configured(monkeypatch):
    monkeypatch.setattr(settings, "LLM_ENABLED", True)
    monkeypatch.setattr(settings, "APP_ENV", "development")
    monkeypatch.setattr(settings, "LLM_PROVIDER_ORDER", "nvidia")
    monkeypatch.setattr(settings, "NVIDIA_API_KEY", "nvidia-key")

    provider = build_configured_provider()

    assert provider is not None
    assert provider.provider_names == ("nvidia",)
