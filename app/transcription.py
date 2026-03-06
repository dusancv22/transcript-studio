from __future__ import annotations

import logging
from pathlib import Path
from threading import Lock

import ffmpeg
import torch
from faster_whisper import WhisperModel

from app.models import TranscriptSegment, Word

logger = logging.getLogger(__name__)


def clean_text(text: str) -> str:
    return " ".join(text.strip().split())


class TranscriptionService:
    def __init__(self, model_size: str, model_path: str | None = None):
        self.model_size = model_size
        self.model_path = model_path
        self._model: WhisperModel | None = None
        self._lock = Lock()

    def extract_audio(self, video_path: Path, audio_path: Path) -> None:
        audio_path.parent.mkdir(parents=True, exist_ok=True)
        (
            ffmpeg.input(str(video_path))
            .output(
                str(audio_path),
                ac=1,
                ar=16000,
                format="wav",
            )
            .overwrite_output()
            .run(capture_stdout=True, capture_stderr=True)
        )

    def probe_media_info(self, media_path: Path) -> tuple[float, int, int]:
        probe = ffmpeg.probe(str(media_path))
        duration = float(probe["format"].get("duration", 0.0))
        width = 1080
        height = 1920

        for stream in probe.get("streams", []):
            if stream.get("codec_type") == "video":
                width = int(stream.get("width") or width)
                height = int(stream.get("height") or height)
                stream_duration = stream.get("duration")
                if stream_duration:
                    duration = float(stream_duration)
                break

        return duration, width, height

    def _get_model(self) -> WhisperModel:
        if self._model is not None:
            return self._model

        with self._lock:
            if self._model is not None:
                return self._model

            device = "cuda" if torch.cuda.is_available() else "cpu"
            compute_type = "float16" if device == "cuda" else "int8"
            model_source = self.model_path or self.model_size
            logger.info("Loading faster-whisper model %s on %s", model_source, device)
            self._model = WhisperModel(
                model_source,
                device=device,
                compute_type=compute_type,
            )

        return self._model

    def transcribe_video(
        self,
        video_path: Path,
        audio_path: Path,
    ) -> tuple[list[TranscriptSegment], str, float, int, int]:
        self.extract_audio(video_path, audio_path)
        duration, video_width, video_height = self.probe_media_info(video_path)
        model = self._get_model()

        segments_generator, info = model.transcribe(
            str(audio_path),
            beam_size=5,
            best_of=5,
            word_timestamps=True,
            vad_filter=True,
            condition_on_previous_text=True,
        )

        segments: list[TranscriptSegment] = []
        for segment_index, segment in enumerate(segments_generator):
            words: list[Word] = []
            for word_index, word in enumerate(segment.words or []):
                token = clean_text(word.word)
                if not token:
                    continue
                words.append(
                    Word(
                        id=f"seg_{segment_index:04d}_w{word_index:04d}",
                        text=token,
                        start=round(word.start, 3),
                        end=round(word.end, 3),
                        confidence=word.probability,
                    )
                )

            text = clean_text(segment.text)
            if not words and text:
                tokens = text.split()
                segment_duration = max(segment.end - segment.start, 0.12 * len(tokens))
                slice_duration = segment_duration / max(len(tokens), 1)
                for word_index, token in enumerate(tokens):
                    start = segment.start + (slice_duration * word_index)
                    end = segment.start + (slice_duration * (word_index + 1))
                    words.append(
                        Word(
                            id=f"seg_{segment_index:04d}_w{word_index:04d}",
                            text=token,
                            start=round(start, 3),
                            end=round(end, 3),
                        )
                    )

            if not text and words:
                text = " ".join(word.text for word in words)

            if not text:
                continue

            segments.append(
                TranscriptSegment(
                    id=f"seg_{segment_index:04d}",
                    start=round(words[0].start if words else segment.start, 3),
                    end=round(words[-1].end if words else segment.end, 3),
                    text=text,
                    words=words,
                )
            )

        return segments, info.language, duration, video_width, video_height
