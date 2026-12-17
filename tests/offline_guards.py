import unittest
from pathlib import Path
from unittest.mock import patch

import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
import offline_backend as profile


class OfflineGuards(unittest.TestCase):
    def test_missing_marker_stops_before_provisioning(self):
        with patch("offline_backend.socket.socket", side_effect=AssertionError):
            with self.assertRaises(SystemExit):
                profile.main([])

    def test_reject_unsafe_configuration(self):
        name = "offline_test_" + "a" * 32
        good = ["disposable", "127.0.0.1", 49152, name, name]
        profile.validate_target(*good)
        for index, value in enumerate(["", "example.invalid", 0, "production", "postgres"]):
            args = good.copy()
            args[index] = value
            with self.subTest(index=index), self.assertRaises(ValueError):
                profile.validate_target(*args)

    def test_settings_ignore_inherited_config_and_dotenv(self):
        import os
        import sys
        from pydantic_settings import DotEnvSettingsSource
        with patch.dict(os.environ, {"DATABASE_URL": "forbidden", "OPENAI_API_KEY": "forbidden"}):
            env = profile.isolated_environment(49152, "offline_test_" + "a"*32,
                                               "synthetic", Path.cwd())
        self.assertNotIn("DATABASE_URL", env)
        self.assertNotIn("OPENAI_API_KEY", env)
        def inspect_config(*args):
            import socket
            from app.core.config import settings
            with self.assertRaisesRegex(RuntimeError, "Outbound"):
                socket.getaddrinfo("example.invalid", 443)
            self.assertIsNone(settings.DATABASE_URL)
            self.assertFalse(settings.LLM_ENABLED)
        with patch.dict(os.environ, env, clear=True), patch("alembic.command.upgrade", inspect_config), patch.object(profile, "synthetic_artifacts"), patch("pytest.main", return_value=0), patch.object(DotEnvSettingsSource, "_read_env_file", side_effect=AssertionError):
            self.assertEqual(profile.run_tests(), 0)


if __name__ == "__main__":
    unittest.main()