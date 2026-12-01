from __future__ import annotations

import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException

from app import main
from app.models import TranscriptProject
from app.project_store import ProjectStore


class ExportDownloadTests(unittest.TestCase):
    def setUp(self) -> None:
        temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(temp_dir.cleanup)
        store = ProjectStore(Path(temp_dir.name))
        self.project = TranscriptProject(
            id="proj_download",
            title="Download",
            source_video_name="clip.mp4",
            source_video_path="source/clip.mp4",
        )
        store.save(self.project)
        self.exports_dir = store.project_dir(self.project.id) / "exports"

        store_patch = patch.object(main, "store", store)
        store_patch.start()
        self.addCleanup(store_patch.stop)

    def test_export_files_are_served(self) -> None:
        for name in ("My clip.mp4", "Žuti šešir.mp4"):
            with self.subTest(name=name):
                (self.exports_dir / name).write_bytes(b"video")
                response = main.get_export(self.project.id, name)
                self.assertEqual(Path(response.path), self.exports_dir / name)

    def assert_not_found(self, name: str) -> None:
        with self.assertRaises(HTTPException) as caught:
            main.get_export(self.project.id, name)
        self.assertEqual(caught.exception.status_code, 404)

    def test_names_outside_the_exports_folder_are_rejected(self) -> None:
        project_file = self.exports_dir.parent / "project.json"
        self.assertTrue(project_file.exists())
        for name in ["../project.json", "..\\project.json", str(project_file), "..", ".", "missing.mp4"]:
            with self.subTest(name=name):
                self.assert_not_found(name)

    @unittest.skipUnless(os.name == "nt", "These names are only paths on Windows")
    def test_windows_paths_are_rejected_without_checking_the_disk(self) -> None:
        for name in ["..\\clip.mp4", "C:\\clip.mp4", "D:clip.mp4", "\\\\server\\share\\clip.mp4"]:
            with self.subTest(name=name), patch.object(Path, "is_file", return_value=True) as is_file:
                self.assert_not_found(name)
                is_file.assert_not_called()


if __name__ == "__main__":
    unittest.main()
