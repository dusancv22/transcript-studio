from __future__ import annotations

import os
import runpy
import unittest
from unittest.mock import patch

from app import config
from app.config import read_env


class ReadEnvTests(unittest.TestCase):
    def test_new_name_wins_over_old_name(self) -> None:
        env = {"TRANSCRIPT_STUDIO_PORT": "9001", "DESCRIPT_CLONE_PORT": "9002"}
        with patch.dict(os.environ, env, clear=True):
            self.assertEqual(read_env("PORT", "8008"), "9001")

    def test_old_name_still_works(self) -> None:
        with patch.dict(os.environ, {"DESCRIPT_CLONE_PORT": "9002"}, clear=True):
            self.assertEqual(read_env("PORT", "8008"), "9002")

    def test_default_is_used_when_neither_name_is_set(self) -> None:
        with patch.dict(os.environ, {}, clear=True):
            self.assertEqual(read_env("PORT", "8008"), "8008")

    def test_settings_use_the_documented_names(self) -> None:
        env = {
            "TRANSCRIPT_STUDIO_HOST": "127.0.0.2",
            "TRANSCRIPT_STUDIO_PORT": "9001",
            "TRANSCRIPT_STUDIO_MODEL": "tiny",
            "TRANSCRIPT_STUDIO_MODEL_PATH": "models/tiny",
        }
        with patch.dict(os.environ, env):
            settings = runpy.run_path(config.__file__)
        self.assertEqual(settings["DEFAULT_HOST"], "127.0.0.2")
        self.assertEqual(settings["DEFAULT_PORT"], 9001)
        self.assertEqual(settings["DEFAULT_MODEL_SIZE"], "tiny")
        self.assertEqual(settings["DEFAULT_MODEL_PATH"], "models/tiny")


if __name__ == "__main__":
    unittest.main()
