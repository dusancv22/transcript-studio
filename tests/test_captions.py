from __future__ import annotations

import unittest
from pathlib import Path
import shutil

from app.captions import build_caption_chunks, write_ass, write_srt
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

        self.assertIn("Style: ActiveWord", ass_text)
        self.assertIn("Style: FutureWord", ass_text)
        self.assertIn("&HFF", ass_text)
        self.assertIn(r"{\rActiveWord\bord0\xshad0\yshad0\blur0}", ass_text)
        self.assertIn(r"\xshad4\yshad6\blur12", ass_text)
        self.assertIn("&H33332211", ass_text)
        self.assertIn("Dialogue: 0", ass_text)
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


if __name__ == "__main__":
    unittest.main()
