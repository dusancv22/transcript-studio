from __future__ import annotations

from datetime import datetime, timezone
from typing import Literal
from uuid import uuid4

from pydantic import BaseModel, Field


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def make_id(prefix: str) -> str:
    return f"{prefix}_{uuid4().hex[:12]}"


class Word(BaseModel):
    id: str
    text: str
    start: float
    end: float
    confidence: float | None = None


class TranscriptSegment(BaseModel):
    id: str
    start: float
    end: float
    text: str
    words: list[Word] = Field(default_factory=list)


class CaptionStyle(BaseModel):
    font_family: str = "Trebuchet MS"
    font_variant: str = ""
    font_size: int = 56
    text_color: str = "#FFFFFF"
    active_color: str = "#FF4F9A"
    future_color: str = "#FDECF5"
    future_opacity: int = 100
    outline_color: str = "#1B1020"
    outline_size: int = 3
    shadow_size: int = 0
    shadow_x: int = 0
    shadow_y: int = 0
    shadow_blur: int = 0
    shadow_color: str = "#000000"
    shadow_opacity: int = 42
    position: Literal["top", "middle", "bottom"] = "bottom"
    bold: bool = True
    italic: bool = False
    uppercase: bool = False
    max_words_per_caption: int = 6
    max_chars_per_line: int = 24
    max_duration: float = 2.8
    gap_threshold: float = 0.35
    padding_v: int = 60
    box_width_pct: float = 78.0
    anchor_x_pct: float = 50.0
    anchor_y_pct: float = 86.0


class CaptionChunk(BaseModel):
    id: str
    start: float
    end: float
    text: str
    lines: list[str] = Field(default_factory=list)
    line_word_counts: list[int] = Field(default_factory=list)
    words: list[Word] = Field(default_factory=list)


class TranscriptProject(BaseModel):
    id: str
    title: str
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)
    source_video_name: str
    source_video_path: str
    extracted_audio_path: str | None = None
    language: str = "unknown"
    duration: float = 0.0
    video_width: int = 1080
    video_height: int = 1920
    preferred_video_export_dir: str | None = None
    preferred_video_export_name: str | None = None
    caption_style: CaptionStyle = Field(default_factory=CaptionStyle)
    word_bank: list[Word] = Field(default_factory=list)
    segments: list[TranscriptSegment] = Field(default_factory=list)
    caption_chunks: list[CaptionChunk] = Field(default_factory=list)


class ProjectSummary(BaseModel):
    id: str
    title: str
    updated_at: datetime
    duration: float
    language: str


class PathImportRequest(BaseModel):
    video_path: str
    title: str | None = None


class SegmentTextUpdate(BaseModel):
    segment_id: str
    text: str


class TranscriptUpdateRequest(BaseModel):
    updates: list[SegmentTextUpdate]


class CaptionPlanUpdateRequest(BaseModel):
    caption_chunks: list[CaptionChunk]


class CaptionCueTextUpdateRequest(BaseModel):
    text: str


class StyleUpdateRequest(BaseModel):
    caption_style: CaptionStyle


class CaptionExportResponse(BaseModel):
    ass_url: str
    srt_url: str


class VideoExportResponse(BaseModel):
    video_url: str
    local_path: str | None = None
    download_name: str | None = None


class VideoExportRequest(BaseModel):
    preset: Literal["source_max", "2160p", "1440p", "1080p", "720p"] = "source_max"
    output_dir: str | None = None
    output_name: str | None = None
    output_path: str | None = None
    caption_style: CaptionStyle | None = None
