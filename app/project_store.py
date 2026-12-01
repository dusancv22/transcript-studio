from __future__ import annotations

import json
import re
from pathlib import Path

from app.models import ProjectSummary, TranscriptProject

SAFE_PROJECT_ID = re.compile(r"[A-Za-z0-9_-]+")


class ProjectStore:
    def __init__(self, base_dir: Path):
        self.base_dir = base_dir
        self.base_dir.mkdir(parents=True, exist_ok=True)

    def project_dir(self, project_id: str) -> Path:
        """Return the folder for *project_id*.

        IDs come from URLs, so only simple folder names are accepted. Otherwise
        "..\\", a drive letter or a UNC path could point outside ``base_dir``.
        Raises ``FileNotFoundError`` for any other ID.
        """
        if not SAFE_PROJECT_ID.fullmatch(project_id):
            raise FileNotFoundError(f"Project not found: {project_id!r}")
        return self.base_dir / project_id

    def project_file(self, project_id: str) -> Path:
        return self.project_dir(project_id) / "project.json"

    def ensure_layout(self, project_id: str) -> Path:
        project_dir = self.project_dir(project_id)
        (project_dir / "source").mkdir(parents=True, exist_ok=True)
        (project_dir / "derived").mkdir(parents=True, exist_ok=True)
        (project_dir / "exports").mkdir(parents=True, exist_ok=True)
        return project_dir

    def save(self, project: TranscriptProject) -> None:
        self.ensure_layout(project.id)
        payload = project.model_dump(mode="json")
        self.project_file(project.id).write_text(
            json.dumps(payload, indent=2),
            encoding="utf-8",
        )

    def load(self, project_id: str) -> TranscriptProject:
        return TranscriptProject.model_validate_json(
            self.project_file(project_id).read_text(encoding="utf-8")
        )

    def resolve(self, project: TranscriptProject, relative_path: str) -> Path:
        return self.project_dir(project.id) / relative_path

    def list_projects(self) -> list[ProjectSummary]:
        projects: list[ProjectSummary] = []
        for project_file in self.base_dir.glob("*/project.json"):
            project = TranscriptProject.model_validate_json(
                project_file.read_text(encoding="utf-8")
            )
            projects.append(
                ProjectSummary(
                    id=project.id,
                    title=project.title,
                    updated_at=project.updated_at,
                    duration=project.duration,
                    language=project.language,
                )
            )
        return sorted(projects, key=lambda item: item.updated_at, reverse=True)
