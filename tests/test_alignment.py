from __future__ import annotations

import unittest

from app.alignment import update_segment_text
from app.models import TranscriptSegment, Word


class AlignmentTests(unittest.TestCase):
    def test_replace_preserves_matching_word_timing(self) -> None:
        segment = TranscriptSegment(
            id="seg_0001",
            start=0.0,
            end=1.2,
            text="hello world again",
            words=[
                Word(id="w1", text="hello", start=0.0, end=0.3),
                Word(id="w2", text="world", start=0.3, end=0.7),
                Word(id="w3", text="again", start=0.7, end=1.2),
            ],
        )

        updated = update_segment_text(segment, "hello there again")

        self.assertEqual([word.text for word in updated.words], ["hello", "there", "again"])
        self.assertEqual(updated.words[0].start, 0.0)
        self.assertEqual(updated.words[0].end, 0.3)
        self.assertEqual(updated.words[2].start, 0.7)
        self.assertEqual(updated.words[2].end, 1.2)
        self.assertGreaterEqual(updated.words[1].start, 0.3)
        self.assertLessEqual(updated.words[1].end, 0.7)

    def test_insert_distributes_new_word_inside_neighbor_gap(self) -> None:
        segment = TranscriptSegment(
            id="seg_0002",
            start=0.0,
            end=0.9,
            text="we edit text",
            words=[
                Word(id="w1", text="we", start=0.0, end=0.2),
                Word(id="w2", text="edit", start=0.35, end=0.62),
                Word(id="w3", text="text", start=0.62, end=0.9),
            ],
        )

        updated = update_segment_text(segment, "we can edit text")

        self.assertEqual([word.text for word in updated.words], ["we", "can", "edit", "text"])
        self.assertGreaterEqual(updated.words[1].start, updated.words[0].end)
        self.assertLessEqual(updated.words[1].end, updated.words[2].start)
        self.assertTrue(all(a.end <= b.start for a, b in zip(updated.words, updated.words[1:])))

    def test_update_preserves_manual_line_breaks(self) -> None:
        segment = TranscriptSegment(
            id="seg_0003",
            start=0.0,
            end=1.2,
            text="send the phrase honeybee now",
            words=[
                Word(id="w1", text="send", start=0.0, end=0.2),
                Word(id="w2", text="the", start=0.2, end=0.35),
                Word(id="w3", text="phrase", start=0.35, end=0.58),
                Word(id="w4", text="honeybee", start=0.58, end=0.92),
                Word(id="w5", text="now", start=0.92, end=1.2),
            ],
        )

        updated = update_segment_text(segment, "send the phrase\nhoneybee\nnow")

        self.assertEqual(updated.text, "send the phrase\nhoneybee\nnow")
        self.assertEqual([word.text for word in updated.words], ["send", "the", "phrase", "honeybee", "now"])


if __name__ == "__main__":
    unittest.main()
