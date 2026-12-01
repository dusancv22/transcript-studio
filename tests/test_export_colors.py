from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path
from subprocess import CompletedProcess
from unittest.mock import MagicMock, patch

from app.captions import burn_captions, probe_color_info, untagged_source_color_filter
from app.models import TranscriptProject

BT709 = "setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709"
BT601 = "setparams=colorspace=smpte170m:color_primaries=smpte170m:color_trc=smpte170m"
BT709_TAGS = {"color_space": "bt709", "color_primaries": "bt709", "color_transfer": "bt709"}


class ColorFilterTests(unittest.TestCase):
    def test_untagged_video_uses_the_720_line_rule(self) -> None:
        self.assertEqual(untagged_source_color_filter({"pix_fmt": "yuv420p"}, 720), BT709)
        self.assertEqual(untagged_source_color_filter({"pix_fmt": "yuv420p"}, 719), BT601)
        self.assertEqual(untagged_source_color_filter({"pix_fmt": "nv12"}, 1920), BT709)

    def test_unknown_counts_as_untagged(self) -> None:
        color_info = {"pix_fmt": "yuv420p", **dict.fromkeys(BT709_TAGS, "unknown")}
        self.assertEqual(untagged_source_color_filter(color_info, 1920), BT709)

    def test_any_real_tag_leaves_the_source_unchanged(self) -> None:
        real_tags = {
            "color_space": "bt2020nc",
            "color_primaries": "bt2020",
            "color_transfer": "arib-std-b67",
        }
        for tag, value in real_tags.items():
            with self.subTest(tag=tag):
                self.assertIsNone(untagged_source_color_filter({"pix_fmt": "yuv420p10le", tag: value}, 1920))

    def test_non_yuv_or_unreadable_sources_are_left_unchanged(self) -> None:
        self.assertIsNone(untagged_source_color_filter({"pix_fmt": "gbrp"}, 1920))
        self.assertIsNone(untagged_source_color_filter({}, 1920))


class ProbeColorInfoTests(unittest.TestCase):
    def probe(self, stdout: str) -> dict[str, str]:
        with patch("app.captions.subprocess.run", return_value=CompletedProcess([], 0, stdout=stdout)):
            return probe_color_info("clip.mp4", Path("."))

    def test_reported_values_are_returned_by_name(self) -> None:
        stream = {"pix_fmt": "yuv420p", **BT709_TAGS}
        self.assertEqual(self.probe(json.dumps({"streams": [stream]})), stream)

    def test_missing_tags_are_left_out(self) -> None:
        self.assertEqual(self.probe('{"streams": [{"pix_fmt": "yuv420p"}]}'), {"pix_fmt": "yuv420p"})

    def test_unusable_output_gives_an_empty_result(self) -> None:
        for stdout in ("", "not json", "{}", '{"streams": []}'):
            with self.subTest(stdout=stdout):
                self.assertEqual(self.probe(stdout), {})


class BurnCaptionsFilterTests(unittest.TestCase):
    """Check the filter graph that burn_captions() passes to ffmpeg."""

    def filter_graph(self, stream: dict[str, str], height: int = 1920) -> str:
        def fake_run(command: list[str], **_: object) -> CompletedProcess:
            entries = command[command.index("-show_entries") + 1]
            if "r_frame_rate" in entries:
                return CompletedProcess(command, 0, stdout="30/1\n")
            # Like ffprobe, only return the values that were asked for.
            requested = entries.removeprefix("stream=").split(",")
            reported = {key: value for key, value in stream.items() if key in requested}
            return CompletedProcess(command, 0, stdout=json.dumps({"streams": [reported]}))

        process = MagicMock(returncode=0)
        process.stderr.read.return_value = b""
        project = TranscriptProject(
            id="proj_colors",
            title="Colors",
            source_video_name="clip.mp4",
            source_video_path="source/clip.mp4",
            video_width=16,
            video_height=height,
        )
        with (
            tempfile.TemporaryDirectory() as temp_dir,
            patch("app.captions.subprocess.run", side_effect=fake_run),
            patch("app.captions.subprocess.Popen", return_value=process) as popen,
        ):
            burn_captions(project, Path(temp_dir), Path(temp_dir) / "captions.ass")
        command = popen.call_args.args[0]
        return command[command.index("-filter_complex") + 1]

    def test_tagged_source_keeps_the_plain_overlay(self) -> None:
        graph = self.filter_graph({"pix_fmt": "yuv420p", **BT709_TAGS})
        self.assertEqual(graph, "[0:v][1:v]overlay=format=auto,format=yuv420p")

    def test_partly_tagged_source_keeps_the_plain_overlay(self) -> None:
        for tag, value in BT709_TAGS.items():
            with self.subTest(tag=tag):
                graph = self.filter_graph({"pix_fmt": "yuv420p", tag: value})
                self.assertEqual(graph, "[0:v][1:v]overlay=format=auto,format=yuv420p")

    def test_untagged_source_is_tagged_before_the_overlay(self) -> None:
        for height, color_filter in ((1920, BT709), (480, BT601)):
            with self.subTest(height=height):
                graph = self.filter_graph({"pix_fmt": "yuv420p"}, height)
                self.assertEqual(
                    graph,
                    f"[0:v]{color_filter}[base];[base][1:v]overlay=format=auto,format=yuv420p",
                )


if __name__ == "__main__":
    unittest.main()
