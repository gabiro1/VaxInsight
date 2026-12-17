"""Database-free question disclosure tests. Run with python -IB tests/offline_question_provider.py."""
import os
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch
from uuid import UUID


class QuestionProviderTests(unittest.TestCase):
    def setUp(self):
        from app.services import llm, questions

        self.question = SimpleNamespace(
            id=UUID(int=101), asked_by_user_id=UUID(int=202),
            language="rw", topic="Synthetic topic", content="Contact   example@example.invalid",
            status="private-status-marker",
        )
        self.fake = Mock(model="synthetic-model")
        self.fake.name = "synthetic-provider"
        self.fake.generate.return_value = '{"answer":"Fixture answer","explanation":"Fixture reason"}'
        self.factory = self.enterContext(patch.object(llm, "OpenAICompatibleProvider", return_value=self.fake))
        self.settings = self.enterContext(patch.multiple(
            llm.settings, APP_ENV="development", LLM_ENABLED=True,
            LLM_PROVIDER_ORDER="openai", OPENAI_API_KEY="synthetic-key",
        ))
        self.db = Mock()
        self.db.scalars.return_value = []
        self.analyze = questions._analysis_from_provider

    def test_prompt_fields(self):
        self.assert_local_ready()
        self.factory.assert_not_called()
        self.fake.generate.assert_not_called()

    def assert_local_ready(self):
        result = self.analyze(self.db, self.question)
        self.assertEqual(result.status, "ready")
        self.assertEqual(result.answer.count("### "), 5)
        self.assertIn("No verified source used", result.answer)
        self.fake.generate.assert_not_called()

    def test_sources_are_confined_to_selected_snapshot(self):
        from app.services.assistant_sections import compose
        faq = dict(id=str(UUID(int=1)), version=1, kind="health", locale="en",
                   question="Synthetic example?", answer="Fixture text.",
                   citations=[dict(title="Fixture", publisher="Example", url="https://example.invalid/fixture")])
        for invalid in [dict(faq, question="Different?"), dict(faq, locale="rw"),
                        dict(faq, kind="support"), dict(faq, citations=[])]:
            self.assertIn("No verified source used", compose("Synthetic example?", "en", [invalid]))
        answer = compose("Synthetic example?", "en", [faq, dict(faq, question="Other?",answer="Unused")])
        self.assertIn("Example, Fixture, https://example.invalid/fixture", answer)
        self.assertNotIn("Unused", answer)

    def test_fallback_and_emergency(self):
        from app.services.assistant_sections import compose, HEADINGS
        for locale in ("en", "rw", "fr"):
            answer = compose("Synthetic?", locale, [])
            self.assertEqual([s[4:] for s in answer.splitlines() if s.startswith("### ")], list(HEADINGS))
            self.assertEqual(answer.count("?"), 1)
            urgent = compose("emergency", locale, [])
            self.assertNotIn("?", urgent)
            self.assertNotEqual(answer.splitlines()[1], urgent.splitlines()[1])

    def test_disabled_with_key(self):
        from app.services.llm import settings
        with patch.object(settings, "LLM_ENABLED", False):
            self.assert_local_ready()

    def test_enabled_without_key(self):
        from app.services.llm import settings
        with patch.object(settings, "OPENAI_API_KEY", None):
            self.assert_local_ready()


if __name__ == "__main__":
    def deny_io(event, args):
        if event in {"socket.connect", "socket.getaddrinfo", "socket.sendto"}:
            raise AssertionError("Unexpected network operation")
        if event == "open" and isinstance(args[0], (str, bytes)):
            if Path(os.fsdecode(args[0])).name.casefold() == ".env":
                raise AssertionError("Unexpected dotenv access")

    sys.addaudithook(deny_io)
    import psycopg
    from pydantic_settings import DotEnvSettingsSource

    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
    env = {"APP_ENV": "test", "DB_PASSWORD": "synthetic",
           "SECRET_KEY": "synthetic-test-only-signing-key-00000000"}
    with (patch.dict(os.environ, env, clear=True),
          patch.object(DotEnvSettingsSource, "_read_env_files", return_value={}),
          patch.object(psycopg, "connect", side_effect=AssertionError("Unexpected DB access"))):
        unittest.main(verbosity=2)
