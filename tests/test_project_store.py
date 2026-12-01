from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from app.models import TranscriptProject
from app.project_store import ProjectStore


class ProjectIdTests(unittest.TestCase):
    def setUp(self) -> None:
        temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(temp_dir.cleanup)
        self.root = Path(temp_dir.name)
        self.store = ProjectStore(self.root / "projects")
        self.project = TranscriptProject(
            id="proj_0123456789ab",
            title="Project",
            source_video_name="clip.mp4",
            source_video_path="source/clip.mp4",
        )

    def test_normal_project_can_be_saved_and_loaded(self) -> None:
        self.store.save(self.project)
        self.assertEqual(self.store.load(self.project.id).title, "Project")

    def test_ids_outside_the_projects_folder_are_not_found(self) -> None:
        # A valid project file outside the store, which must not be loaded.
        outside = self.root / "outside"
        outside.mkdir()
        (outside / "project.json").write_text(self.project.model_dump_json(), encoding="utf-8")

        ids = ["../outside", "..\\outside", str(outside), "\\\\server\\share", "C:outside", "..", ".", "", "proj\n"]
        for project_id in ids:
            with self.subTest(project_id=project_id):
                with self.assertRaisesRegex(FileNotFoundError, "Project not found"):
                    self.store.load(project_id)


if __name__ == "__main__":
    unittest.main()
