from __future__ import annotations

import json
import logging
import os
import re
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path

try:
    import winreg
except ImportError:  # pragma: no cover - non-Windows fallback
    winreg = None

from PIL import Image, ImageDraw, ImageFilter, ImageFont

from app.models import CaptionChunk, CaptionStyle, TranscriptProject, TranscriptSegment, Word

BREAK_PUNCTUATION = (".", "?", "!", ";", ":")
DEFAULT_PLAYRES_X = 1080
DEFAULT_PLAYRES_Y = 1920
BASE_BOX_WIDTH_PCT = 78.0
EXPORT_PRESETS = {
    "source_max": {
        "target_long_edge": None,
        "crf": 15,
        "preset": "slow",
        "label": "Source Max Quality",
    },
    "2160p": {
        "target_long_edge": 2160,
        "crf": 16,
        "preset": "slow",
        "label": "2160p High Quality",
    },
    "1440p": {
        "target_long_edge": 1440,
        "crf": 17,
        "preset": "slow",
        "label": "1440p Smaller",
    },
    "1080p": {
        "target_long_edge": 1080,
        "crf": 18,
        "preset": "slow",
        "label": "1080p Smaller",
    },
    "720p": {
        "target_long_edge": 720,
        "crf": 19,
        "preset": "medium",
        "label": "720p Smaller",
    },
}


@dataclass
class PositionedCaptionWord:
    index: int
    token: str
    left: float
    top: float
    width: float
    height: float
    center_x: float
    center_y: float


def ffmpeg_filter_escape(value: str) -> str:
    return value.replace("\\", "/").replace(":", r"\:").replace("'", r"\'")


def system_fonts_dir() -> Path | None:
    windir = os.environ.get("WINDIR")
    if not windir:
        return None
    fonts_dir = Path(windir) / "Fonts"
    if fonts_dir.exists():
        return fonts_dir
    return None


def normalized_font_family(font_family: str) -> str:
    primary = str(font_family or "").split(",")[0].strip().strip("'\"")
    return primary.lower()


_FONT_STYLE_KEYWORDS = frozenset({
    "bold", "italic", "light", "medium", "thin", "black", "semibold",
    "extrabold", "extralight", "demibold", "regular", "heavy", "book",
    "oblique", "narrow", "wide",
})


def _is_family_match(cleaned_lower: str, family_name: str) -> bool:
    """Return True if *cleaned_lower* belongs to exactly *family_name*.

    E.g. family_name="roboto" must match "roboto", "roboto bold",
    "roboto bold italic" but NOT "roboto condensed" or "roboto slab bold".
    After stripping the family prefix, the remainder must be empty or
    consist only of known style keywords (bold, italic, light, etc.).
    """
    if cleaned_lower == family_name:
        return True
    if not cleaned_lower.startswith(family_name + " "):
        return False
    suffix_words = cleaned_lower[len(family_name) + 1:].split()
    return all(w in _FONT_STYLE_KEYWORDS for w in suffix_words)


def font_registry_entries_for_family(font_family: str) -> list[tuple[str, Path]]:
    fonts_dir = system_fonts_dir()
    if fonts_dir is None or winreg is None:
        return []

    family_name = normalized_font_family(font_family)
    if not family_name:
        return []

    entries: list[tuple[str, Path]] = []
    seen: set[tuple[str, Path]] = set()

    with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts") as key:
        index = 0
        while True:
            try:
                value_name, value_data, _ = winreg.EnumValue(key, index)
            except OSError:
                break
            index += 1

            cleaned_name = str(value_name).replace(" (TrueType)", "").strip()
            cleaned_lower = cleaned_name.lower()
            if not _is_family_match(cleaned_lower, family_name):
                continue

            font_path = Path(value_data)
            if not font_path.is_absolute():
                font_path = fonts_dir / font_path
            if not font_path.exists():
                continue

            key_value = (cleaned_lower, font_path)
            if key_value in seen:
                continue
            seen.add(key_value)
            entries.append((cleaned_name, font_path))

    return entries


def font_files_for_family(font_family: str) -> list[Path]:
    return [path for _, path in font_registry_entries_for_family(font_family)]


def registered_font_names_for_family(font_family: str) -> list[str]:
    return [name for name, _ in font_registry_entries_for_family(font_family)]


def resolve_font_assets(style: CaptionStyle) -> tuple[str, int, int, Path | None]:
    preferred_family = str(style.font_family or "").split(",")[0].strip().strip("'\"") or "Trebuchet MS"
    variant = str(getattr(style, "font_variant", "") or "").strip()
    entries = font_registry_entries_for_family(preferred_family)
    if not entries:
        return preferred_family, -1 if style.bold else 0, -1 if style.italic else 0, None

    # If explicit variant is set, look for exact match by full name
    if variant and variant.lower() != "regular":
        full_name = f"{preferred_family} {variant}".lower()
        exact = next(((name, path) for name, path in entries if name.lower() == full_name), None)
        if exact:
            return exact[0], 0, 0, exact[1]

    # Fall back to bold/italic suffix logic
    suffix = ""
    if style.bold and style.italic:
        suffix = " bold italic"
    elif style.bold:
        suffix = " bold"
    elif style.italic:
        suffix = " italic"

    preferred = f"{preferred_family}{suffix}".lower()
    exact = next(((name, path) for name, path in entries if name.lower() == preferred), None)
    if exact:
        return exact[0], 0, 0, exact[1]

    base = next(((name, path) for name, path in entries if name.lower() == preferred_family.lower()), None)
    if base:
        return base[0], -1 if style.bold else 0, -1 if style.italic else 0, base[1]

    first_name, first_path = entries[0]
    return first_name, -1 if style.bold else 0, -1 if style.italic else 0, first_path


def resolve_ass_font(style: CaptionStyle) -> tuple[str, int, int]:
    """Return (font_family_name, bold_flag, italic_flag) for use in ASS styles.

    libass matches fonts by their **internal** family name (e.g. "Trebuchet MS"),
    not by the Windows registry display name (e.g. "Trebuchet MS Bold").  We must
    always use the base family name and signal weight/style through the ASS
    Bold (-1) / Italic (-1) flags so libass selects the correct variant.
    """
    preferred_family = str(style.font_family or "").split(",")[0].strip().strip("'\"") or "Trebuchet MS"
    variant = str(getattr(style, "font_variant", "") or "").strip().lower()

    if variant and variant != "regular":
        is_italic = "italic" in variant or "oblique" in variant
        is_bold = any(w in variant for w in ("bold", "black", "heavy", "extrabold", "ultrabold", "semibold", "demibold"))
        bold = -1 if is_bold else 0
        italic = -1 if is_italic else 0
        return preferred_family, bold, italic

    bold = -1 if style.bold else 0
    italic = -1 if style.italic else 0
    return preferred_family, bold, italic


def resolve_font_path(style: CaptionStyle) -> Path | None:
    _, _, _, font_path = resolve_font_assets(style)
    return font_path


def prepare_export_fonts_dir(font_family: str, project_dir: Path) -> Path | None:
    font_files = font_files_for_family(font_family)
    if not font_files:
        return None

    safe_family = re.sub(r"[^a-z0-9]+", "_", normalized_font_family(font_family)).strip("_") or "font"
    fonts_dir = project_dir / "exports" / "_fonts" / safe_family
    if fonts_dir.exists():
        shutil.rmtree(fonts_dir, ignore_errors=True)
    fonts_dir.mkdir(parents=True, exist_ok=True)

    for font_file in font_files:
        shutil.copy2(font_file, fonts_dir / font_file.name)

    return fonts_dir


def display_token(token: str, style: CaptionStyle) -> str:
    return token.upper() if style.uppercase else token


def effective_max_chars(style: CaptionStyle) -> int:
    scale = max(style.box_width_pct, 24.0) / BASE_BOX_WIDTH_PCT
    return max(10, round(style.max_chars_per_line * scale))


def layout_tokens(tokens: list[str], max_chars_per_line: int) -> list[list[int]]:
    lines: list[list[int]] = [[]]
    current_length = 0

    for index, token in enumerate(tokens):
        token_length = len(token)
        extra = token_length if not lines[-1] else token_length + 1
        if lines[-1] and current_length + extra > max_chars_per_line:
            lines.append([index])
            current_length = token_length
        else:
            lines[-1].append(index)
            current_length += extra

    return lines


def collapse_to_two_lines(tokens: list[str]) -> list[list[int]]:
    if len(tokens) <= 1:
        return [list(range(len(tokens)))]

    lengths = [len(token) for token in tokens]
    best_split = 1
    best_score: tuple[int, int] | None = None

    for split in range(1, len(tokens)):
        first = sum(lengths[:split]) + max(split - 1, 0)
        second_count = len(tokens) - split
        second = sum(lengths[split:]) + max(second_count - 1, 0)
        score = (max(first, second), abs(first - second))
        if best_score is None or score < best_score:
            best_score = score
            best_split = split

    return [list(range(0, best_split)), list(range(best_split, len(tokens)))]


def avoid_lonely_second_line(line_indexes: list[list[int]], token_count: int) -> list[list[int]]:
    if (
        len(line_indexes) == 2
        and len(line_indexes[1]) == 1
        and len(line_indexes[0]) > 1
        and token_count > 2
    ):
        split = len(line_indexes[0]) - 1
        return [list(range(0, split)), list(range(split, token_count))]
    return line_indexes


def finalize_chunk(
    chunk_words: list[Word],
    style: CaptionStyle,
    index: int,
) -> CaptionChunk:
    tokens = [display_token(word.text, style) for word in chunk_words]
    line_indexes = layout_tokens(tokens, effective_max_chars(style))
    if len(line_indexes) > 2:
        line_indexes = collapse_to_two_lines(tokens)
    line_indexes = avoid_lonely_second_line(line_indexes, len(tokens))
    lines = [" ".join(tokens[token_index] for token_index in line) for line in line_indexes]
    return CaptionChunk(
        id=f"cap_{index:04d}",
        start=round(chunk_words[0].start, 3),
        end=round(chunk_words[-1].end, 3),
        text=" ".join(tokens),
        lines=lines,
        line_word_counts=[len(line) for line in line_indexes],
        words=chunk_words,
    )


def valid_line_word_counts(counts: list[int], word_count: int) -> bool:
    return bool(counts) and all(count > 0 for count in counts) and sum(counts) == word_count and len(counts) <= 2


def reflow_caption_chunk(
    chunk: CaptionChunk,
    style: CaptionStyle,
    index: int,
    preserve_line_counts: bool = True,
) -> CaptionChunk | None:
    chunk_words = [word for word in chunk.words if word.text.strip()]
    if not chunk_words:
        return None

    if preserve_line_counts and valid_line_word_counts(chunk.line_word_counts, len(chunk_words)):
        tokens = [display_token(word.text, style) for word in chunk_words]
        lines = []
        cursor = 0
        for count in chunk.line_word_counts:
            lines.append(" ".join(tokens[cursor:cursor + count]))
            cursor += count
        return CaptionChunk(
            id=chunk.id or f"cap_{index:04d}",
            start=round(chunk_words[0].start, 3),
            end=round(chunk_words[-1].end, 3),
            text=" ".join(tokens),
            lines=lines,
            line_word_counts=list(chunk.line_word_counts),
            words=chunk_words,
        )

    return finalize_chunk(chunk_words, style, index).model_copy(update={"id": chunk.id or f"cap_{index:04d}"})


def apply_chunk_hold_extensions(chunks: list[CaptionChunk]) -> list[CaptionChunk]:
    if not chunks:
        return []

    hold_extension = 0.18
    extended = list(chunks)
    for index, chunk in enumerate(extended):
        next_start = extended[index + 1].start if index + 1 < len(extended) else chunk.end + hold_extension
        safe_end = min(chunk.end + hold_extension, max(chunk.end, next_start - 0.02))
        extended[index] = chunk.model_copy(update={"end": round(safe_end, 3)})
    return extended


def reflow_caption_chunks(
    chunks: list[CaptionChunk],
    style: CaptionStyle,
    preserve_line_counts: bool = True,
) -> list[CaptionChunk]:
    reflowed = [
        reflowed_chunk
        for index, chunk in enumerate(chunks)
        if (reflowed_chunk := reflow_caption_chunk(chunk, style, index, preserve_line_counts)) is not None
    ]
    return apply_chunk_hold_extensions(reflowed)


def segment_line_word_groups(segment: TranscriptSegment) -> list[list[Word]] | None:
    lines = [" ".join(re.findall(r"\S+", raw_line)) for raw_line in segment.text.splitlines()]
    normalized_lines = [line for line in lines if line]
    if len(normalized_lines) <= 1:
        return None

    counts = [len(re.findall(r"\S+", line)) for line in normalized_lines]
    if sum(counts) != len(segment.words):
        return None

    groups: list[list[Word]] = []
    cursor = 0
    for count in counts:
        groups.append(segment.words[cursor:cursor + count])
        cursor += count
    return groups


def build_auto_chunks(words: list[Word], style: CaptionStyle, start_index: int = 0) -> list[CaptionChunk]:
    if not words:
        return []

    chunks: list[CaptionChunk] = []
    current: list[Word] = []

    for word in words:
        if not current:
            current = [word]
            continue

        candidate = current + [word]
        candidate_tokens = [display_token(item.text, style) for item in candidate]
        candidate_lines = layout_tokens(candidate_tokens, effective_max_chars(style))
        gap = word.start - current[-1].end
        duration = word.end - current[0].start
        should_break = (
            gap >= style.gap_threshold
            or len(candidate) > style.max_words_per_caption
            or duration > style.max_duration
            or len(candidate_lines) > 2
            or (
                current[-1].text.endswith(BREAK_PUNCTUATION)
                and len(current) >= 3
            )
        )

        if should_break:
            chunks.append(finalize_chunk(current, style, start_index + len(chunks)))
            current = [word]
        else:
            current.append(word)

    if current:
        chunks.append(finalize_chunk(current, style, start_index + len(chunks)))

    return chunks


def build_caption_chunks(
    segments: list[TranscriptSegment],
    style: CaptionStyle,
) -> list[CaptionChunk]:
    chunks: list[CaptionChunk] = []
    auto_words: list[Word] = []

    for segment in segments:
        filtered_words = [word for word in segment.words if word.text.strip()]
        manual_groups = segment_line_word_groups(segment)
        if manual_groups:
            if auto_words:
                chunks.extend(build_auto_chunks(auto_words, style, len(chunks)))
                auto_words = []
            for group in manual_groups:
                if not group:
                    continue
                # Split manual groups that exceed max_words_per_caption
                # so they don't produce oversized chunks.
                remaining = list(group)
                while len(remaining) > style.max_words_per_caption:
                    sub = remaining[: style.max_words_per_caption]
                    chunks.append(finalize_chunk(sub, style, len(chunks)))
                    remaining = remaining[style.max_words_per_caption :]
                if remaining:
                    chunks.append(finalize_chunk(remaining, style, len(chunks)))
            continue

        auto_words.extend(filtered_words)

    if auto_words:
        chunks.extend(build_auto_chunks(auto_words, style, len(chunks)))

    return apply_chunk_hold_extensions(chunks)


def project_caption_chunks(project: TranscriptProject, style: CaptionStyle | None = None) -> list[CaptionChunk]:
    export_style = style or project.caption_style
    if project.caption_chunks:
        return reflow_caption_chunks(project.caption_chunks, export_style, preserve_line_counts=True)
    return build_caption_chunks(project.segments, export_style)


def srt_timestamp(seconds: float) -> str:
    total_ms = int(round(seconds * 1000))
    hours, remainder = divmod(total_ms, 3_600_000)
    minutes, remainder = divmod(remainder, 60_000)
    secs, milliseconds = divmod(remainder, 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{milliseconds:03d}"


def ass_timestamp(seconds: float) -> str:
    centiseconds = int(round(seconds * 100))
    hours, remainder = divmod(centiseconds, 360_000)
    minutes, remainder = divmod(remainder, 6_000)
    secs, cs = divmod(remainder, 100)
    return f"{hours}:{minutes:02d}:{secs:02d}.{cs:02d}"


def ass_color(hex_color: str, opacity_pct: int = 100) -> str:
    clean = hex_color.lstrip("#")
    if len(clean) != 6:
        raise ValueError(f"Expected #RRGGBB color, got {hex_color}")
    opacity = max(0, min(100, int(opacity_pct)))
    alpha = round(255 * (1 - (opacity / 100)))
    red = clean[0:2]
    green = clean[2:4]
    blue = clean[4:6]
    return f"&H{alpha:02X}{blue}{green}{red}"


def ass_escape(text: str) -> str:
    return (
        text.replace("\\", r"\\")
        .replace("{", r"\{")
        .replace("}", r"\}")
    )


def active_word_metrics(style: CaptionStyle) -> dict[str, int]:
    scaled_font_size = max(int(style.font_size), 8)
    return {
        "pad_x": max(3, round(scaled_font_size * 0.14)),
        "pad_y": max(1, round(scaled_font_size * 0.07)),
        "radius": max(4, round(scaled_font_size * 0.16)),
        "word_gap": max(4, round(scaled_font_size * 0.08)),
        "line_gap": max(2, round(scaled_font_size * 0.06)),
        "line_height": max(1, round(scaled_font_size * 1.03)),
    }


def resolved_shadow(style: CaptionStyle) -> tuple[int, int, int, str, int]:
    if any((style.shadow_x, style.shadow_y, style.shadow_blur)):
        return (
            max(style.shadow_x, 0),
            max(style.shadow_y, 0),
            max(style.shadow_blur, 0),
            style.shadow_color,
            max(0, min(100, style.shadow_opacity)),
        )

    legacy_size = max(style.shadow_size, 0)
    return (
        0,
        legacy_size,
        legacy_size * 5 + 6 if legacy_size else 0,
        style.shadow_color,
        max(0, min(100, style.shadow_opacity)),
    )


def ass_alignment(style: CaptionStyle) -> int:
    if style.position == "top":
        return 8
    if style.position == "middle":
        return 5
    return 2


def resolved_anchor_y_pct(style: CaptionStyle) -> float:
    if style.anchor_y_pct != 86.0:
        return style.anchor_y_pct
    if style.position == "top":
        return 18.0
    if style.position == "middle":
        return 50.0
    return 86.0


def project_resolution(project: TranscriptProject | None) -> tuple[int, int]:
    if project is None:
        return DEFAULT_PLAYRES_X, DEFAULT_PLAYRES_Y
    return max(project.video_width, 1), max(project.video_height, 1)


def export_profile(preset: str) -> dict:
    return EXPORT_PRESETS.get(preset, EXPORT_PRESETS["source_max"])


def scale_filter_for_preset(video_width: int, video_height: int, preset: str) -> str | None:
    profile = export_profile(preset)
    target_long_edge = profile["target_long_edge"]
    if target_long_edge is None:
        return None

    source_long_edge = max(video_width, video_height)
    if source_long_edge <= target_long_edge:
        return None

    return (
        "scale="
        f"w='if(gte(iw,ih),min(iw,{target_long_edge}),-2)':"
        f"h='if(gte(ih,iw),min(ih,{target_long_edge}),-2)'"
    )


def copy_export_to_directory(source_path: Path, output_dir: str | None) -> Path | None:
    if not output_dir:
        return None

    destination_dir = Path(output_dir).expanduser()
    destination_dir.mkdir(parents=True, exist_ok=True)
    destination_path = destination_dir / source_path.name
    shutil.copy2(source_path, destination_path)
    return destination_path


def sanitized_export_name(output_name: str | None, fallback_name: str) -> str:
    if not output_name:
        return fallback_name

    candidate = output_name.strip()
    if not candidate:
        return fallback_name

    candidate = Path(candidate).name
    safe = "".join(char for char in candidate if char not in '<>:"/\\|?*').strip().rstrip(".")
    if not safe:
        return fallback_name
    if not safe.lower().endswith(".mp4"):
        safe = f"{safe}.mp4"
    return safe


def project_video_export_name(project: TranscriptProject) -> str:
    source_fallback = f"{Path(project.source_video_name).stem}.mp4"
    return sanitized_export_name(project.title, source_fallback)


def copy_export_to_named_destination(
    source_path: Path,
    output_dir: str | None,
    output_name: str | None,
) -> Path | None:
    if not output_dir:
        return None

    destination_dir = Path(output_dir).expanduser()
    destination_dir.mkdir(parents=True, exist_ok=True)
    destination_path = destination_dir / sanitized_export_name(output_name, source_path.name)
    shutil.copy2(source_path, destination_path)
    return destination_path


def copy_export_to_output_path(source_path: Path, output_path: str | None) -> Path | None:
    if not output_path:
        return None

    requested_path = Path(output_path).expanduser()
    destination_dir = requested_path.parent
    destination_dir.mkdir(parents=True, exist_ok=True)
    destination_name = sanitized_export_name(requested_path.name, source_path.name)
    destination_path = destination_dir / destination_name
    shutil.copy2(source_path, destination_path)
    return destination_path


def caption_anchor(style: CaptionStyle, video_width: int, video_height: int) -> tuple[int, int]:
    anchor_x = round(video_width * (style.anchor_x_pct / 100))
    anchor_y = round(video_height * (resolved_anchor_y_pct(style) / 100))
    return anchor_x, anchor_y


def load_measurement_font(style: CaptionStyle) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    font_path = resolve_font_path(style)
    candidates: list[str] = []
    if font_path is not None:
        candidates.append(str(font_path))

    preferred_family = str(style.font_family or "").split(",")[0].strip().strip("'\"")
    if preferred_family:
        candidates.append(preferred_family)

    for candidate in candidates:
        try:
            return ImageFont.truetype(candidate, style.font_size)
        except OSError:
            continue

    return ImageFont.load_default()


def measure_text(font: ImageFont.FreeTypeFont | ImageFont.ImageFont, text: str) -> tuple[int, int]:
    bbox = font.getbbox(text)
    # Use advance width for horizontal layout; bbox width overestimates italic words
    # and causes artificial gaps between positioned words.
    if hasattr(font, "getlength"):
        width = max(1, int(round(float(font.getlength(text)))))
    else:
        width = max(1, int(round(bbox[2] - bbox[0])))
    height = max(1, int(round(bbox[3] - bbox[1])))
    return width, height


def layout_positioned_words(
    chunk: CaptionChunk,
    style: CaptionStyle,
    anchor_x: int,
    anchor_y: int,
    metrics_override: dict[str, int] | None = None,
    max_width: int | None = None,
) -> tuple[list[PositionedCaptionWord], dict[str, int]]:
    font = load_measurement_font(style)
    metrics = metrics_override if metrics_override is not None else active_word_metrics(style)
    # Use the font's actual space width instead of the arbitrary multiplier
    space_width = max(4, int(round(float(font.getlength(" "))))) if hasattr(font, "getlength") else metrics["word_gap"]
    metrics = {**metrics, "word_gap": max(metrics["word_gap"], space_width)}
    cursor = 0
    line_specs: list[tuple[list[tuple[int, str, int, int]], int, int]] = []

    for line_count in chunk.line_word_counts:
        measured_words: list[tuple[int, str, int, int]] = []
        for index in range(cursor, cursor + line_count):
            token = display_token(chunk.words[index].text, style)
            width, height = measure_text(font, token)
            measured_words.append((index, token, width, height))
        cursor += line_count

        line_height = max(
            metrics["line_height"],
            max((height for _, _, _, height in measured_words), default=metrics["line_height"]),
        )
        total_width = sum(width for _, _, width, _ in measured_words) + metrics["word_gap"] * max(len(measured_words) - 1, 0)
        line_specs.append((measured_words, line_height, total_width))

    block_height = sum(line_height for _, line_height, _ in line_specs) + metrics["line_gap"] * max(len(line_specs) - 1, 0)
    current_top = anchor_y - (block_height / 2)
    positioned_words: list[PositionedCaptionWord] = []

    for measured_words, line_height, total_width in line_specs:
        line_left = anchor_x - (total_width / 2)
        current_left = line_left
        center_y = current_top + (line_height / 2)

        for index, token, width, _ in measured_words:
            positioned_words.append(
                PositionedCaptionWord(
                    index=index,
                    token=token,
                    left=current_left,
                    top=current_top,
                    width=width,
                    height=line_height,
                    center_x=current_left + (width / 2),
                    center_y=center_y,
                )
            )
            current_left += width + metrics["word_gap"]

        current_top += line_height + metrics["line_gap"]

    # Post-layout: if any line exceeds max_width, uniformly scale all
    # x-positions and widths toward anchor_x so the widest line fits.
    if max_width and max_width > 0 and positioned_words:
        min_left = min(w.left for w in positioned_words)
        max_right = max(w.left + w.width for w in positioned_words)
        actual_width = max_right - min_left
        if actual_width > max_width:
            scale = max_width / actual_width
            scaled = []
            for w in positioned_words:
                # Scale offset from anchor_x
                new_left = anchor_x + (w.left - anchor_x) * scale
                new_width = w.width * scale
                scaled.append(PositionedCaptionWord(
                    index=w.index,
                    token=w.token,
                    left=new_left,
                    top=w.top,
                    width=new_width,
                    height=w.height,
                    center_x=new_left + new_width / 2,
                    center_y=w.center_y,
                ))
            positioned_words = scaled

    return positioned_words, metrics


def build_chunk_layout_map(
    chunks: list[CaptionChunk],
    style: CaptionStyle,
    video_width: int,
    video_height: int,
) -> dict[str, dict]:
    anchor_x, anchor_y = caption_anchor(style, video_width, video_height)
    box_max_width = round(video_width * style.box_width_pct / 100)
    layouts: dict[str, dict] = {}
    for chunk in chunks:
        positioned_words, metrics = layout_positioned_words(
            chunk, style, anchor_x, anchor_y, max_width=box_max_width,
        )
        words_payload = [
            {
                "index": word.index,
                "token": word.token,
                "left": round(word.left, 3),
                "top": round(word.top, 3),
                "width": round(word.width, 3),
                "height": round(word.height, 3),
                "center_x": round(word.center_x, 3),
                "center_y": round(word.center_y, 3),
            }
            for word in positioned_words
        ]
        layouts[chunk.id] = {
            "metrics": metrics,
            "words": words_payload,
        }
    return layouts


def rounded_rect_path(width: int, height: int, radius: int) -> str:
    width = max(int(round(width)), 1)
    height = max(int(round(height)), 1)
    radius = max(0, min(int(round(radius)), width // 2, height // 2))
    if radius <= 0:
        return f"m 0 0 l {width} 0 l {width} {height} l 0 {height}"

    curve = radius * 0.5522847498
    right = width
    bottom = height

    parts = [
        f"m {radius} 0",
        f"l {right - radius} 0",
        f"b {right - radius + curve:.2f} 0 {right:.2f} {radius - curve:.2f} {right} {radius}",
        f"l {right} {bottom - radius}",
        f"b {right:.2f} {bottom - radius + curve:.2f} {right - radius + curve:.2f} {bottom:.2f} {right - radius} {bottom}",
        f"l {radius} {bottom}",
        f"b {radius - curve:.2f} {bottom:.2f} 0 {bottom - radius + curve:.2f} 0 {bottom - radius}",
        "l 0 {0}".format(radius),
        f"b 0 {radius - curve:.2f} {radius - curve:.2f} 0 {radius} 0",
    ]
    return " ".join(parts)


def render_ass_chunk_events(
    chunk: CaptionChunk,
    active_word_index: int,
    style: CaptionStyle,
    anchor_x: int,
    anchor_y: int,
    max_width: int | None = None,
) -> list[str]:
    shadow_x, shadow_y, shadow_blur, _, _ = resolved_shadow(style)
    positioned_words, metrics = layout_positioned_words(
        chunk, style, anchor_x, anchor_y, max_width=max_width,
    )

    active_word = next((word for word in positioned_words if word.index == active_word_index), None)
    events: list[str] = []
    if active_word is not None:
        box_left = round(active_word.left - metrics["pad_x"])
        box_top = round(active_word.top - metrics["pad_y"])
        box_width = round(active_word.width + metrics["pad_x"] * 2)
        box_height = round(active_word.height + metrics["pad_y"] * 2)
        box_path = rounded_rect_path(box_width, box_height, metrics["radius"])
        events.append(
            "Dialogue: 0,{start},{end},ActiveBox,,0,0,0,,{{\\an7\\pos({x},{y})\\bord0\\shad0\\blur0\\p1}}{path}{{\\p0}}".format(
                start=ass_timestamp(chunk.words[active_word_index].start),
                end=ass_timestamp(
                    chunk.words[active_word_index + 1].start
                    if active_word_index + 1 < len(chunk.words)
                    else chunk.end
                ),
                x=box_left,
                y=box_top,
                path=box_path,
            )
        )

    shadow_tags = ""
    if shadow_x or shadow_y or shadow_blur:
        shadow_tags = fr"\xshad{shadow_x}\yshad{shadow_y}\blur{shadow_blur}"

    event_start = chunk.words[active_word_index].start
    if active_word_index + 1 < len(chunk.words):
        event_end = chunk.words[active_word_index + 1].start
    else:
        event_end = chunk.end
    if event_end <= event_start:
        event_end = max(chunk.words[active_word_index].end, event_start + 0.05)

    for word in positioned_words:
        if word.index < active_word_index:
            style_name = "Caption"
            extra_tags = shadow_tags
        elif word.index == active_word_index:
            style_name = "ActiveWordText"
            extra_tags = ""
        else:
            style_name = "FutureWord"
            extra_tags = shadow_tags

        events.append(
            "Dialogue: 1,{start},{end},{style_name},,0,0,0,,{{\\an5\\pos({x},{y}){tags}}}{text}".format(
                start=ass_timestamp(event_start),
                end=ass_timestamp(event_end),
                style_name=style_name,
                x=round(word.center_x),
                y=round(word.center_y),
                tags=extra_tags,
                text=ass_escape(word.token),
            )
        )

    return events


def write_srt(chunks: list[CaptionChunk], style: CaptionStyle, output_path: Path) -> Path:
    lines: list[str] = []
    for index, chunk in enumerate(chunks, start=1):
        formatted_lines = [
            " ".join(display_token(word.text, style) for word in chunk.words[cursor:cursor + count])
            for cursor, count in _cursor_counts(chunk.line_word_counts)
        ]
        lines.extend(
            [
                str(index),
                f"{srt_timestamp(chunk.start)} --> {srt_timestamp(chunk.end)}",
                "\n".join(formatted_lines),
                "",
            ]
        )

    output_path.write_text("\n".join(lines).strip() + "\n", encoding="utf-8")
    return output_path


def _cursor_counts(line_word_counts: list[int]) -> list[tuple[int, int]]:
    cursor = 0
    counts: list[tuple[int, int]] = []
    for count in line_word_counts:
        counts.append((cursor, count))
        cursor += count
    return counts


def build_ass_content(
    chunks: list[CaptionChunk],
    style: CaptionStyle,
    video_width: int = DEFAULT_PLAYRES_X,
    video_height: int = DEFAULT_PLAYRES_Y,
) -> str:
    ass_font_name, bold, italic = resolve_ass_font(style)
    caption_color = ass_color(style.text_color)
    future_color = ass_color(style.future_color, style.future_opacity)
    future_outline_color = ass_color(style.outline_color, style.future_opacity)
    active_text_color = ass_color(style.text_color)
    active_box_color = ass_color(style.active_color)
    outline_color = ass_color(style.outline_color)
    _, _, _, shadow_color, shadow_opacity = resolved_shadow(style)
    caption_shadow_color = ass_color(shadow_color, shadow_opacity)
    future_shadow_color = ass_color(shadow_color, round(shadow_opacity * (style.future_opacity / 100)))
    alignment = 5
    anchor_x, anchor_y = caption_anchor(style, video_width, video_height)
    box_max_width = round(video_width * style.box_width_pct / 100)

    header = [
        "[Script Info]",
        "ScriptType: v4.00+",
        "WrapStyle: 2",
        "ScaledBorderAndShadow: yes",
        f"PlayResX: {video_width}",
        f"PlayResY: {video_height}",
        "",
        "[V4+ Styles]",
        "Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,"
        "Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,"
        "Alignment,MarginL,MarginR,MarginV,Encoding",
        f"Style: Caption,{ass_font_name},{style.font_size},{caption_color},{caption_color},{outline_color},"
        f"{caption_shadow_color},{bold},{italic},0,0,100,100,0,0,1,{style.outline_size},0,"
        f"{alignment},60,60,{style.padding_v},1",
        f"Style: ActiveWordText,{ass_font_name},{style.font_size},{active_text_color},{active_text_color},{active_box_color},"
        f"{active_box_color},{bold},{italic},0,0,100,100,0,0,1,0,0,"
        f"{alignment},60,60,{style.padding_v},1",
        f"Style: ActiveBox,{ass_font_name},{style.font_size},{active_box_color},{active_box_color},{active_box_color},"
        f"{active_box_color},0,0,0,0,100,100,0,0,1,0,0,"
        f"{alignment},60,60,{style.padding_v},1",
        f"Style: FutureWord,{ass_font_name},{style.font_size},{future_color},{future_color},{future_outline_color},"
        f"{future_shadow_color},{bold},{italic},0,0,100,100,0,0,1,{style.outline_size},0,"
        f"{alignment},60,60,{style.padding_v},1",
        "",
        "[Events]",
        "Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text",
    ]

    events: list[str] = []
    for chunk in chunks:
        for active_word_index, word in enumerate(chunk.words):
            _ = word
            events.extend(render_ass_chunk_events(chunk, active_word_index, style, anchor_x, anchor_y, max_width=box_max_width))

    return "\n".join(header + events) + "\n"


def write_ass(
    chunks: list[CaptionChunk],
    style: CaptionStyle,
    output_path: Path,
    video_width: int = DEFAULT_PLAYRES_X,
    video_height: int = DEFAULT_PLAYRES_Y,
) -> Path:
    content = build_ass_content(chunks, style, video_width, video_height)
    output_path.write_text(content, encoding="utf-8")
    return output_path


def _hex_to_rgba(hex_color: str, opacity: float = 100) -> tuple[int, int, int, int]:
    """Convert a hex color string like '#ff4f9a' to an RGBA tuple."""
    hex_color = hex_color.lstrip("#")
    if len(hex_color) == 3:
        hex_color = "".join(c * 2 for c in hex_color)
    r = int(hex_color[0:2], 16)
    g = int(hex_color[2:4], 16)
    b = int(hex_color[4:6], 16)
    a = max(0, min(255, round(opacity * 255 / 100)))
    return (r, g, b, a)


def render_caption_frame_pil(
    chunks: list[CaptionChunk],
    style: CaptionStyle,
    time: float,
    video_width: int,
    video_height: int,
) -> bytes:
    """Render captions at *time* using Pillow, returning a transparent PNG.

    Uses the same word-positioning logic as the ASS pipeline but renders
    with Pillow's FreeType engine + ``stroke_width``, which produces
    outlines very similar to CSS ``-webkit-text-stroke``.
    """
    from io import BytesIO

    img = Image.new("RGBA", (video_width, video_height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Find the active chunk at the given time
    active_chunk: CaptionChunk | None = None
    for chunk in chunks:
        if chunk.start <= time < chunk.end:
            active_chunk = chunk
            break

    if active_chunk is None:
        buf = BytesIO()
        img.save(buf, format="PNG")
        return buf.getvalue()

    # Determine active word index within the chunk
    active_word_index = 0
    for i, word in enumerate(active_chunk.words):
        if word.start <= time:
            active_word_index = i

    font = load_measurement_font(style)
    metrics = active_word_metrics(style)
    # Pillow's stroke extends beyond the text bounding box on both sides,
    # so we need extra word gap to prevent outline overlap.
    outline_gap = max(int(style.outline_size), 0)
    metrics = {**metrics, "word_gap": metrics["word_gap"] + outline_gap}
    anchor_x, anchor_y = caption_anchor(style, video_width, video_height)
    box_max_width = round(video_width * style.box_width_pct / 100)
    positioned_words, _ = layout_positioned_words(
        active_chunk, style, anchor_x, anchor_y, metrics_override=metrics,
        max_width=box_max_width,
    )

    text_color = _hex_to_rgba(style.text_color)
    outline_color = _hex_to_rgba(style.outline_color)
    active_color = _hex_to_rgba(style.active_color)
    future_color = _hex_to_rgba(style.future_color, style.future_opacity)
    future_outline = _hex_to_rgba(style.outline_color, style.future_opacity)
    shadow_x, shadow_y, shadow_blur, shadow_hex, shadow_opacity = resolved_shadow(style)
    shadow_color = _hex_to_rgba(shadow_hex, shadow_opacity)
    future_shadow = _hex_to_rgba(
        shadow_hex,
        round(shadow_opacity * (style.future_opacity / 100)),
    )
    outline_size = max(int(style.outline_size), 0)

    # Draw the active word highlight box
    active_pw = next((w for w in positioned_words if w.index == active_word_index), None)
    if active_pw is not None:
        pad_x = metrics["pad_x"]
        pad_y = metrics["pad_y"]
        radius = metrics["radius"]
        box = [
            round(active_pw.left - pad_x),
            round(active_pw.top - pad_y),
            round(active_pw.left + active_pw.width + pad_x),
            round(active_pw.top + active_pw.height + pad_y),
        ]
        draw.rounded_rectangle(box, radius=radius, fill=active_color)

    # Draw shadow pass on a separate layer, then blur and composite
    has_shadow = shadow_x or shadow_y or shadow_blur
    if has_shadow:
        shadow_layer = Image.new("RGBA", (video_width, video_height), (0, 0, 0, 0))
        shadow_draw = ImageDraw.Draw(shadow_layer)
        for pw in positioned_words:
            if pw.index == active_word_index:
                continue
            sc = shadow_color if pw.index < active_word_index else future_shadow
            if sc[3] == 0:
                continue
            sx = round(pw.center_x - pw.width / 2) + shadow_x
            sy = round(pw.center_y - pw.height / 2) + shadow_y
            # Shadow follows the outlined text shape (same as CSS text-shadow)
            shadow_draw.text(
                (sx, sy), pw.token, fill=sc, font=font,
                stroke_width=outline_size, stroke_fill=sc,
            )
        if shadow_blur > 0:
            shadow_layer = shadow_layer.filter(
                ImageFilter.GaussianBlur(radius=shadow_blur)
            )
        img = Image.alpha_composite(img, shadow_layer)
        draw = ImageDraw.Draw(img)

    # Draw each word
    for pw in positioned_words:
        x = round(pw.center_x - pw.width / 2)
        y = round(pw.center_y - pw.height / 2)

        if pw.index == active_word_index:
            # Active word: text on top of pink box, no outline
            draw.text((x, y), pw.token, fill=text_color, font=font)
        elif pw.index > active_word_index:
            # Future word: with opacity
            if future_color[3] == 0:
                continue
            draw.text(
                (x, y), pw.token, fill=future_color, font=font,
                stroke_width=outline_size, stroke_fill=future_outline,
            )
        else:
            # Past word: normal styling
            draw.text(
                (x, y), pw.token, fill=text_color, font=font,
                stroke_width=outline_size, stroke_fill=outline_color,
            )

    buf = BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


_preview_cache: dict[tuple, bytes] = {}
_preview_cache_max = 64


def _preview_cache_key(
    chunks: list[CaptionChunk], style: CaptionStyle, time: float,
) -> tuple:
    """Return (chunk_id, chunk_text, lines, active_word_index, style_json) for cache lookup."""
    active_chunk = None
    for chunk in chunks:
        if chunk.start <= time < chunk.end:
            active_chunk = chunk
            break
    if active_chunk is None:
        return ("__none__", "", (), 0, style.model_dump_json())
    active_word_index = 0
    for i, word in enumerate(active_chunk.words):
        if word.start <= time:
            active_word_index = i
    return (
        active_chunk.id,
        active_chunk.text,
        tuple(active_chunk.line_word_counts),
        active_word_index,
        style.model_dump_json(),
    )


def render_preview_frame(
    project: TranscriptProject,
    project_dir: Path,
    time: float,
    style: CaptionStyle | None = None,
) -> bytes:
    """Render caption overlay on a transparent background using Pillow.

    Uses the same word positioning as the ASS pipeline but renders with
    Pillow's FreeType engine, which produces outlines much closer to the
    CSS ``-webkit-text-stroke`` used in the browser preview.

    Results are cached by (chunk_id, active_word_index, style) so repeated
    requests within the same word are instant.
    """
    export_style = style or project.caption_style
    chunks = project_caption_chunks(project, export_style)
    video_width, video_height = project_resolution(project)
    key = _preview_cache_key(chunks, export_style, time)
    cached = _preview_cache.get(key)
    if cached is not None:
        return cached
    result = render_caption_frame_pil(chunks, export_style, time, video_width, video_height)
    if len(_preview_cache) >= _preview_cache_max:
        _preview_cache.clear()
    _preview_cache[key] = result
    return result


def export_captions(project: TranscriptProject, project_dir: Path) -> tuple[Path, Path]:
    exports_dir = project_dir / "exports"
    exports_dir.mkdir(parents=True, exist_ok=True)
    chunks = project_caption_chunks(project, project.caption_style)
    srt_path = write_srt(chunks, project.caption_style, exports_dir / "captions.srt")
    video_width, video_height = project_resolution(project)
    ass_path = write_ass(
        chunks,
        project.caption_style,
        exports_dir / "captions.ass",
        video_width=video_width,
        video_height=video_height,
    )
    return srt_path, ass_path


def _build_caption_timeline(
    chunks: list[CaptionChunk],
    duration: float,
) -> list[tuple[float, float, CaptionChunk | None, int]]:
    """Return a list of (start, end, chunk, active_word_index) spans covering
    the full video duration.  Gaps between chunks produce (start, end, None, 0)."""
    spans: list[tuple[float, float, CaptionChunk | None, int]] = []
    for chunk in chunks:
        for i, word in enumerate(chunk.words):
            w_start = word.start
            if i + 1 < len(chunk.words):
                w_end = chunk.words[i + 1].start
            else:
                w_end = chunk.end
            if w_end > w_start:
                spans.append((w_start, w_end, chunk, i))
    spans.sort(key=lambda s: s[0])
    return spans


COLOR_TAGS = ("color_space", "color_primaries", "color_transfer")


def probe_color_info(relative_video: str, project_dir: Path) -> dict[str, str]:
    """Return ``pix_fmt`` and any ``COLOR_TAGS`` ffprobe reports for the video stream.

    Returns an empty dict if ffprobe gives no usable answer.
    """
    result = subprocess.run(
        [
            "ffprobe", "-v", "error",
            "-select_streams", "v:0",
            "-show_entries", "stream=" + ",".join(("pix_fmt", *COLOR_TAGS)),
            "-of", "json",
            relative_video,
        ],
        cwd=project_dir, capture_output=True, text=True,
    )
    try:
        stream = json.loads(result.stdout)["streams"][0]
    except (ValueError, KeyError, IndexError):
        return {}
    return {key: stream[key] for key in ("pix_fmt", *COLOR_TAGS) if key in stream}


def untagged_source_color_filter(color_info: dict[str, str], video_height: int) -> str | None:
    """Return a ``setparams`` filter for YUV video with no color tags, else ``None``.

    FFmpeg converts colors when it overlays the captions. Without tags it uses
    BT.601, but browsers decode untagged HD video as BT.709, so the exported
    colors would not match the preview. Tagging the source makes the conversion,
    the exported file and the preview agree.

    The 720-line rule must match the browser that shows the preview. Chrome
    only looks at the height: untagged 480x854 video is decoded as BT.709 and
    1280x536 as BT.601.

    Partly tagged sources are left unchanged so real tags, such as HLG, are kept.
    """
    if not color_info.get("pix_fmt", "").startswith(("yuv", "nv")):
        return None
    if any(color_info.get(tag, "unknown") != "unknown" for tag in COLOR_TAGS):
        return None
    standard = "bt709" if video_height >= 720 else "smpte170m"
    return f"setparams=colorspace={standard}:color_primaries={standard}:color_trc={standard}"


def burn_captions(
    project: TranscriptProject,
    project_dir: Path,
    ass_path: Path,
    preset: str = "source_max",
) -> Path:
    """Burn captions into video using Pillow-rendered overlay frames.

    Instead of the ASS filter (which uses libass and produces different-looking
    text), this renders each caption state with Pillow and pipes RGBA overlay
    frames to FFmpeg for compositing.  The result matches the CSS preview.
    """
    from io import BytesIO

    profile = export_profile(preset)
    output_path = project_dir / "exports" / project_video_export_name(project)
    source_video = project_dir / project.source_video_path
    relative_video = source_video.relative_to(project_dir).as_posix()
    relative_output = output_path.relative_to(project_dir).as_posix()
    video_width, video_height = project_resolution(project)
    style = project.caption_style
    chunks = project_caption_chunks(project, style)

    # Get video framerate
    probe_cmd = [
        "ffprobe", "-v", "error",
        "-select_streams", "v:0",
        "-show_entries", "stream=r_frame_rate",
        "-of", "csv=p=0",
        relative_video,
    ]
    probe_result = subprocess.run(
        probe_cmd, cwd=project_dir, capture_output=True, text=True,
    )
    fps_str = probe_result.stdout.strip()
    if "/" in fps_str:
        num, den = fps_str.split("/")
        fps = float(num) / float(den) if float(den) else 25.0
    else:
        fps = float(fps_str) if fps_str else 25.0
    fps = max(fps, 1.0)

    duration = project.duration or 0
    total_frames = int(duration * fps) + 1

    # Build caption timeline for quick lookup
    timeline = _build_caption_timeline(chunks, duration)

    # Pre-render unique caption states into a cache
    # Key: (chunk_id, active_word_index) -> raw RGBA bytes
    frame_cache: dict[tuple[str | None, int], bytes] = {}
    blank_rgba = b"\x00" * (video_width * video_height * 4)
    frame_cache[(None, 0)] = blank_rgba

    scale_filter = scale_filter_for_preset(video_width, video_height, preset)

    # Build FFmpeg command: source video + piped RGBA overlay
    color_info = probe_color_info(relative_video, project_dir)
    color_filter = untagged_source_color_filter(color_info, video_height)
    if color_filter:
        vf_parts = [f"[0:v]{color_filter}[base];[base][1:v]overlay=format=auto"]
    else:
        vf_parts = ["[0:v][1:v]overlay=format=auto"]
    if scale_filter:
        vf_parts.append(scale_filter)
    vf_parts.append("format=yuv420p")

    command = [
        "ffmpeg",
        "-y",
        "-i", relative_video,
        "-f", "rawvideo",
        "-pix_fmt", "rgba",
        "-s", f"{video_width}x{video_height}",
        "-r", str(fps),
        "-i", "pipe:0",
        "-filter_complex", ",".join(vf_parts),
        "-map_metadata", "0",
        "-c:v", "libx264",
        "-preset", str(profile["preset"]),
        "-crf", str(profile["crf"]),
        "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
        "-c:a", "aac",
        "-b:a", "320k",
        "-shortest",
        relative_output,
    ]

    proc = subprocess.Popen(
        command,
        cwd=project_dir,
        stdin=subprocess.PIPE,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )

    # Drain stderr in a background thread to prevent pipe deadlock.
    # FFmpeg writes progress/errors to stderr; if the buffer fills while
    # we're writing frames to stdin, both processes block forever.
    import threading
    stderr_chunks: list[bytes] = []

    def _drain_stderr():
        stderr_chunks.append(proc.stderr.read())

    stderr_thread = threading.Thread(target=_drain_stderr, daemon=True)
    stderr_thread.start()

    try:
        for frame_idx in range(total_frames):
            t = frame_idx / fps

            # Find active caption state at time t
            active_chunk = None
            active_word = 0
            for span_start, span_end, chunk, word_idx in timeline:
                if span_start <= t < span_end:
                    active_chunk = chunk
                    active_word = word_idx
                    break

            cache_key = (
                active_chunk.id if active_chunk else None,
                active_word,
            )

            if cache_key not in frame_cache:
                png_bytes = render_caption_frame_pil(
                    chunks, style, t, video_width, video_height,
                )
                # Convert PNG to raw RGBA
                overlay_img = Image.open(BytesIO(png_bytes))
                frame_cache[cache_key] = overlay_img.tobytes("raw", "RGBA")

            proc.stdin.write(frame_cache[cache_key])

        proc.stdin.close()
        stderr_thread.join(timeout=120)
        proc.wait(timeout=120)
        if proc.returncode != 0:
            err = (stderr_chunks[0] if stderr_chunks else b"")[:500]
            raise RuntimeError(f"FFmpeg burn failed: {err}")
    except Exception:
        proc.kill()
        proc.wait()
        raise

    return output_path
