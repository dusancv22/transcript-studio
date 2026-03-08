from __future__ import annotations

import shutil
import unittest
from pathlib import Path

from app.models import CaptionStyle, TranscriptProject
from app.project_store import ProjectStore


class StylePersistenceTests(unittest.TestCase):
    def test_caption_style_round_trips_through_project_store(self) -> None:
        base_dir = Path("tests") / "_tmp_style_persistence"
        shutil.rmtree(base_dir, ignore_errors=True)
        base_dir.mkdir(parents=True, exist_ok=True)

        style = CaptionStyle(
            font_family="Roboto",
            font_size=32,
            text_color="#FFFFFF",
            active_color="#FF4F9A",
            future_color="#FFFFFF",
            future_opacity=0,
            outline_color="#1B1020",
            outline_size=2,
            shadow_x=4,
            shadow_y=4,
            shadow_blur=4,
            shadow_color="#000000",
            shadow_opacity=42,
            position="top",
            box_width_pct=61.5,
            anchor_x_pct=43.5,
            anchor_y_pct=19.5,
        )

        store = ProjectStore(base_dir)
        project = TranscriptProject(
            id="proj_style_persist",
            title="Style Persistence",
            source_video_name="clip.mp4",
            source_video_path="source/clip.mp4",
            caption_style=style,
        )

        try:
            store.save(project)
            loaded = store.load(project.id)
        finally:
            shutil.rmtree(base_dir, ignore_errors=True)

        self.assertEqual(loaded.caption_style.font_family, "Roboto")
        self.assertEqual(loaded.caption_style.font_size, 32)
        self.assertEqual(loaded.caption_style.future_opacity, 0)
        self.assertEqual(loaded.caption_style.shadow_x, 4)
        self.assertEqual(loaded.caption_style.shadow_y, 4)
        self.assertEqual(loaded.caption_style.shadow_blur, 4)
        self.assertEqual(loaded.caption_style.shadow_color, "#000000")
        self.assertEqual(loaded.caption_style.shadow_opacity, 42)
        self.assertEqual(loaded.caption_style.position, "top")
        self.assertEqual(loaded.caption_style.box_width_pct, 61.5)
        self.assertEqual(loaded.caption_style.anchor_x_pct, 43.5)
        self.assertEqual(loaded.caption_style.anchor_y_pct, 19.5)


if __name__ == "__main__":
    unittest.main()
