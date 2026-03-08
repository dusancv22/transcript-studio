from __future__ import annotations

import unittest
from pathlib import Path
import shutil

from app.captions import (
    build_caption_chunks,
    copy_export_to_directory,
    copy_export_to_named_destination,
    copy_export_to_output_path,
    scale_filter_for_preset,
    write_ass,
    write_srt,
)
from app.models import CaptionStyle, TranscriptSegment, Word


class CaptionTests(unittest.TestCase):
    def test_chunk_builder_splits_on_pause(self) -> None:
        style = CaptionStyle(gap_threshold=0.3, max_words_per_caption=6, max_chars_per_line=24)
        segment = TranscriptSegment(
            id="seg_1",
            start=0.0,
            end=2.0,
            text="one two three four",
            words=[
                Word(id="w1", text="one", start=0.0, end=0.2),
                Word(id="w2", text="two", start=0.2, end=0.4),
                Word(id="w3", text="three", start=0.9, end=1.2),
                Word(id="w4", text="four", start=1.2, end=1.5),
            ],
        )

        chunks = build_caption_chunks([segment], style)

        self.assertEqual(len(chunks), 2)
        self.assertEqual(chunks[0].text, "one two")
        self.assertEqual(chunks[1].text, "three four")

    def test_ass_and_srt_exports_are_written(self) -> None:
        style = CaptionStyle(
            future_opacity=0,
            shadow_x=4,
            shadow_y=6,
            shadow_blur=12,
            shadow_color="#112233",
            shadow_opacity=80,
        )
        segment = TranscriptSegment(
            id="seg_2",
            start=0.0,
            end=1.2,
            text="caption export",
            words=[
                Word(id="w1", text="caption", start=0.0, end=0.55),
                Word(id="w2", text="export", start=0.55, end=1.1),
            ],
        )
        chunks = build_caption_chunks([segment], style)

        temp_dir = Path("tests") / "_tmp_exports"
        temp_dir.mkdir(parents=True, exist_ok=True)
        try:
            ass_path = write_ass(chunks, style, temp_dir / "captions.ass")
            srt_path = write_srt(chunks, style, temp_dir / "captions.srt")

            ass_text = ass_path.read_text(encoding="utf-8")
            srt_text = srt_path.read_text(encoding="utf-8")
        finally:
            shutil.rmtree(temp_dir, ignore_errors=True)

        self.assertIn("Style: ActiveWordText", ass_text)
        self.assertIn("Style: ActiveBox", ass_text)
        self.assertIn("Style: FutureWord", ass_text)
        self.assertIn("&HFF", ass_text)
        self.assertIn(r"{\an7\pos(", ass_text)
        self.assertIn(r"{\an5\pos(", ass_text)
        self.assertIn(r"{\an7\pos(", ass_text)
        self.assertIn(r"\p1", ass_text)
        self.assertNotIn(r"{\rActiveWord\xshad0\yshad0\blur0}", ass_text)
        self.assertRegex(ass_text, r"Style: ActiveWordText,[^\n]*,1,0,0,")
        self.assertIn(r"\xshad4\yshad6\blur12", ass_text)
        self.assertIn("&H33332211", ass_text)
        self.assertIn("Dialogue: 0", ass_text)
        self.assertIn("Dialogue: 1", ass_text)
        self.assertIn("00:00:00,000 -->", srt_text)
        self.assertIn("caption export", srt_text)

    def test_manual_line_breaks_create_forced_caption_chunks(self) -> None:
        style = CaptionStyle()
        segment = TranscriptSegment(
            id="seg_3",
            start=0.0,
            end=2.2,
            text="send us a message\n\"HONEYBEE\"\nand we will reply",
            words=[
                Word(id="w1", text="send", start=0.0, end=0.2),
                Word(id="w2", text="us", start=0.2, end=0.35),
                Word(id="w3", text="a", start=0.35, end=0.45),
                Word(id="w4", text="message", start=0.45, end=0.8),
                Word(id="w5", text='"HONEYBEE"', start=0.8, end=1.2),
                Word(id="w6", text="and", start=1.2, end=1.45),
                Word(id="w7", text="we", start=1.45, end=1.65),
                Word(id="w8", text="will", start=1.65, end=1.9),
                Word(id="w9", text="reply", start=1.9, end=2.2),
            ],
        )

        chunks = build_caption_chunks([segment], style)

        self.assertEqual([chunk.text for chunk in chunks], ["send us a message", '"HONEYBEE"', "and we will reply"])

    def test_export_preset_only_downscales_when_source_is_larger(self) -> None:
        self.assertIsNone(scale_filter_for_preset(1080, 1920, "source_max"))
        self.assertIsNone(scale_filter_for_preset(1080, 1920, "2160p"))
        self.assertIn("1440", scale_filter_for_preset(2160, 3840, "1440p"))

    def test_export_copy_to_directory_writes_mp4_copy(self) -> None:
        base_dir = Path("tests") / "_tmp_export_copy"
        source_dir = base_dir / "source"
        output_dir = base_dir / "output"
        shutil.rmtree(base_dir, ignore_errors=True)
        source_dir.mkdir(parents=True, exist_ok=True)
        source_file = source_dir / "video.mp4"
        source_file.write_bytes(b"fake-mp4")

        try:
            copied = copy_export_to_directory(source_file, str(output_dir))
            self.assertIsNotNone(copied)
            self.assertTrue(copied.exists())
            self.assertEqual(copied.read_bytes(), b"fake-mp4")
        finally:
            shutil.rmtree(base_dir, ignore_errors=True)

    def test_export_copy_to_named_destination_uses_custom_name(self) -> None:
        base_dir = Path("tests") / "_tmp_export_named_copy"
        source_dir = base_dir / "source"
        output_dir = base_dir / "output"
        shutil.rmtree(base_dir, ignore_errors=True)
        source_dir.mkdir(parents=True, exist_ok=True)
        source_file = source_dir / "video.mp4"
        source_file.write_bytes(b"fake-mp4")

        try:
            copied = copy_export_to_named_destination(source_file, str(output_dir), "final_cut_v2")
            self.assertIsNotNone(copied)
            self.assertEqual(copied.name, "final_cut_v2.mp4")
            self.assertTrue(copied.exists())
            self.assertEqual(copied.read_bytes(), b"fake-mp4")
        finally:
            shutil.rmtree(base_dir, ignore_errors=True)

    def test_export_copy_to_output_path_uses_full_save_path(self) -> None:
        base_dir = Path("tests") / "_tmp_export_save_path"
        source_dir = base_dir / "source"
        shutil.rmtree(base_dir, ignore_errors=True)
        source_dir.mkdir(parents=True, exist_ok=True)
        source_file = source_dir / "video.mp4"
        source_file.write_bytes(b"fake-mp4")
        output_path = base_dir / "chosen" / "my export"

        try:
            copied = copy_export_to_output_path(source_file, str(output_path))
            self.assertIsNotNone(copied)
            self.assertEqual(copied.name, "my export.mp4")
            self.assertTrue(copied.exists())
            self.assertEqual(copied.read_bytes(), b"fake-mp4")
        finally:
            shutil.rmtree(base_dir, ignore_errors=True)


if __name__ == "__main__":
    unittest.main()
