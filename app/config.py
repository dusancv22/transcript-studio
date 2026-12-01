from __future__ import annotations

import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
PROJECTS_DIR = DATA_DIR / "projects"
STATIC_DIR = BASE_DIR / "app" / "static"

# The second prefix is the project's old name. It still works as a fallback.
ENV_PREFIXES = ("TRANSCRIPT_STUDIO_", "DESCRIPT_CLONE_")


def read_env(name: str, default: str = "") -> str:
    """Return the first value set for *name* under ``ENV_PREFIXES``, else *default*."""
    for prefix in ENV_PREFIXES:
        value = os.getenv(f"{prefix}{name}")
        if value is not None:
            return value
    return default


DEFAULT_HOST = read_env("HOST", "127.0.0.1")
DEFAULT_PORT = int(read_env("PORT", "8008"))

DEFAULT_MODEL_SIZE = read_env("MODEL", "small")
DEFAULT_MODEL_PATH = read_env("MODEL_PATH") or None

PROJECTS_DIR.mkdir(parents=True, exist_ok=True)
