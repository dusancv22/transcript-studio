from __future__ import annotations

import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
PROJECTS_DIR = DATA_DIR / "projects"
STATIC_DIR = BASE_DIR / "app" / "static"

DEFAULT_HOST = os.getenv("DESCRIPT_CLONE_HOST", "127.0.0.1")
DEFAULT_PORT = int(os.getenv("DESCRIPT_CLONE_PORT", "8008"))

DEFAULT_MODEL_SIZE = os.getenv("DESCRIPT_CLONE_MODEL", "small")
DEFAULT_MODEL_PATH = os.getenv("DESCRIPT_CLONE_MODEL_PATH") or None

PROJECTS_DIR.mkdir(parents=True, exist_ok=True)
