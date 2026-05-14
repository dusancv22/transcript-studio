from __future__ import annotations

import unittest

from app.caption_editing import save_caption_plan, update_caption_cue_text
from app.captions import build_caption_chunks, project_caption_chunks
from app.models import CaptionChunk, CaptionStyle, TranscriptProject, TranscriptSegment, Word


def word(id: str, text: str, start: float, end: float) -> Word:
    return Word(id=id, text=text, start=start, end=end)


def sample_project() -> TranscriptProject:
    segments = [
        TranscriptSegment(
            id="seg_0001",
            start=0.0,
            end=1.2,
            text="one two three four",
            words=[
                word("w1", "one", 0.0, 0.2),
                word("w2", "two", 0.2, 0.4),
                word("w3", "three", 0.4, 0.8),
                word("w4", "four", 0.8, 1.2),
            ],
        )
    ]
    style = CaptionStyle(max_words_per_caption=2, max_chars_per_line=18)
    chunks = build_caption_chunks(segments, style)
    return TranscriptProject(
        id="proj_test",
        title="Test",
        source_video_name="test.mp4",
        source_video_path="source/test.mp4",
        caption_style=style,
        word_bank=[item for segment in segments for item in segment.words],
        segments=segments,
        caption_chunks=chunks,
    )


class CaptionEditingTests(unittest.TestCase):
    def test_moving_word_between_cues_preserves_word_timing(self) -> None:
        project = sample_project()
        chunks = project.caption_chunks
        moved = chunks[1].words.pop(0)
        chunks[0].words.append(moved)
        chunks[0].line_word_counts = [2, 1]
        chunks[1].line_word_counts = []

        updated = save_caption_plan(project, chunks)

        moved_word = next(item for chunk in updated.caption_chunks for item in chunk.words if item.id == "w3")
        self.assertEqual(moved_word.text, "three")
        self.assertEqual(moved_word.start, 0.4)
        self.assertEqual(moved_word.end, 0.8)
        self.assertEqual([item.id for item in updated.caption_chunks[0].words], ["w1", "w2", "w3"])

    def test_deleted_word_is_removed_from_segments_and_caption_plan(self) -> None:
        project = sample_project()
        chunks = project.caption_chunks
        chunks[0].words = [item for item in chunks[0].words if item.id != "w2"]

        updated = save_caption_plan(project, chunks)

        exported_words = [item.text for chunk in updated.caption_chunks for item in chunk.words]
        segment_words = [item.text for segment in updated.segments for item in segment.words]
        self.assertNotIn("two", exported_words)
        self.assertNotIn("two", segment_words)

    def test_manual_line_counts_survive_style_reflow(self) -> None:
        project = sample_project()
        chunk = CaptionChunk(
            id="cap_manual",
            start=0.0,
            end=1.2,
            text="one two three four",
            line_word_counts=[3, 1],
            words=project.segments[0].words,
        )
        project = project.model_copy(update={"caption_chunks": [chunk]})

        reflowed = project_caption_chunks(project, CaptionStyle(max_chars_per_line=12))

        self.assertEqual(reflowed[0].line_word_counts, [3, 1])
        self.assertEqual(reflowed[0].lines, ["one two three", "four"])

    def test_cue_text_edit_preserves_matching_word_ids_and_timings(self) -> None:
        project = sample_project()

        updated = update_caption_cue_text(project, project.caption_chunks[0].id, "one TWO")

        first_chunk = updated.caption_chunks[0]
        self.assertEqual([item.id for item in first_chunk.words], ["w1", "w2"])
        self.assertEqual([item.text for item in first_chunk.words], ["one", "TWO"])
        self.assertEqual(first_chunk.words[1].start, 0.2)
        self.assertEqual(first_chunk.words[1].end, 0.4)


if __name__ == "__main__":
    unittest.main()
