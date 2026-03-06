from __future__ import annotations

import re
import subprocess
from pathlib import Path

from app.models import CaptionChunk, CaptionStyle, TranscriptProject, TranscriptSegment, Word

BREAK_PUNCTUATION = (".", "?", "!", ";", ":")
DEFAULT_PLAYRES_X = 1080
DEFAULT_PLAYRES_Y = 1920
BASE_BOX_WIDTH_PCT = 78.0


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


def finalize_chunk(
    chunk_words: list[Word],
    style: CaptionStyle,
    index: int,
) -> CaptionChunk:
    tokens = [display_token(word.text, style) for word in chunk_words]
    line_indexes = layout_tokens(tokens, effective_max_chars(style))
    if len(line_indexes) > 2:
        line_indexes = collapse_to_two_lines(tokens)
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
                if group:
                    chunks.append(finalize_chunk(group, style, len(chunks)))
            continue

        auto_words.extend(filtered_words)

    if auto_words:
        chunks.extend(build_auto_chunks(auto_words, style, len(chunks)))

    if not chunks:
        return []

    hold_extension = 0.18
    for index, chunk in enumerate(chunks):
        next_start = chunks[index + 1].start if index + 1 < len(chunks) else chunk.end + hold_extension
        safe_end = min(chunk.end + hold_extension, max(chunk.end, next_start - 0.02))
        chunks[index] = chunk.model_copy(update={"end": round(safe_end, 3)})

    return chunks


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


def caption_anchor(style: CaptionStyle, video_width: int, video_height: int) -> tuple[int, int]:
    anchor_x = round(video_width * (style.anchor_x_pct / 100))
    anchor_y = round(video_height * (resolved_anchor_y_pct(style) / 100))
    return anchor_x, anchor_y


def render_ass_chunk_text(
    chunk: CaptionChunk,
    active_word_index: int,
    style: CaptionStyle,
    anchor_x: int,
    anchor_y: int,
) -> str:
    shadow_x, shadow_y, shadow_blur, _, _ = resolved_shadow(style)
    cursor = 0
    lines: list[str] = []

    for line_count in chunk.line_word_counts:
        parts: list[str] = []
        for index in range(cursor, cursor + line_count):
            token = ass_escape(display_token(chunk.words[index].text, style))
            if index < active_word_index:
                parts.append(token)
            elif index == active_word_index:
                parts.append(r"{\rActiveWord\bord0\xshad0\yshad0\blur0}" + token + r"{\rCaption}")
            else:
                parts.append(r"{\rFutureWord}" + token + r"{\rCaption}")
        lines.append(" ".join(parts))
        cursor += line_count

    shadow_tags = ""
    if shadow_x or shadow_y or shadow_blur:
        shadow_tags = fr"\xshad{shadow_x}\yshad{shadow_y}\blur{shadow_blur}"
    return fr"{{\an5\pos({anchor_x},{anchor_y})\q2{shadow_tags}}}" + r"\N".join(lines)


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


def write_ass(
    chunks: list[CaptionChunk],
    style: CaptionStyle,
    output_path: Path,
    video_width: int = DEFAULT_PLAYRES_X,
    video_height: int = DEFAULT_PLAYRES_Y,
) -> Path:
    bold = -1 if style.bold else 0
    italic = -1 if style.italic else 0
    caption_color = ass_color(style.text_color)
    future_color = ass_color(style.future_color, style.future_opacity)
    future_outline_color = ass_color(style.outline_color, style.future_opacity)
    active_color = ass_color(style.active_color)
    outline_color = ass_color(style.outline_color)
    _, _, _, shadow_color, shadow_opacity = resolved_shadow(style)
    caption_shadow_color = ass_color(shadow_color, shadow_opacity)
    future_shadow_color = ass_color(shadow_color, round(shadow_opacity * (style.future_opacity / 100)))
    alignment = 5
    anchor_x, anchor_y = caption_anchor(style, video_width, video_height)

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
        f"Style: Caption,{style.font_family},{style.font_size},{caption_color},{caption_color},{outline_color},"
        f"{caption_shadow_color},{bold},{italic},0,0,100,100,0,0,1,{style.outline_size},0,"
        f"{alignment},60,60,{style.padding_v},1",
        f"Style: ActiveWord,{style.font_family},{style.font_size},{active_color},{active_color},{outline_color},"
        f"{caption_shadow_color},-1,{italic},0,0,100,100,0,0,1,0,0,"
        f"{alignment},60,60,{style.padding_v},1",
        f"Style: FutureWord,{style.font_family},{style.font_size},{future_color},{future_color},{future_outline_color},"
        f"{future_shadow_color},{bold},{italic},0,0,100,100,0,0,1,{style.outline_size},0,"
        f"{alignment},60,60,{style.padding_v},1",
        "",
        "[Events]",
        "Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text",
    ]

    events: list[str] = []
    for chunk in chunks:
        for active_word_index, word in enumerate(chunk.words):
            event_start = word.start
            if active_word_index + 1 < len(chunk.words):
                event_end = chunk.words[active_word_index + 1].start
            else:
                event_end = chunk.end

            if event_end <= event_start:
                event_end = max(word.end, event_start + 0.05)

            events.append(
                "Dialogue: 0,"
                f"{ass_timestamp(event_start)},{ass_timestamp(event_end)},Caption,,0,0,0,,"
                f"{render_ass_chunk_text(chunk, active_word_index, style, anchor_x, anchor_y)}"
            )

    output_path.write_text("\n".join(header + events) + "\n", encoding="utf-8")
    return output_path


def export_captions(project: TranscriptProject, project_dir: Path) -> tuple[Path, Path]:
    exports_dir = project_dir / "exports"
    exports_dir.mkdir(parents=True, exist_ok=True)
    srt_path = write_srt(project.caption_chunks, project.caption_style, exports_dir / "captions.srt")
    video_width, video_height = project_resolution(project)
    ass_path = write_ass(
        project.caption_chunks,
        project.caption_style,
        exports_dir / "captions.ass",
        video_width=video_width,
        video_height=video_height,
    )
    return srt_path, ass_path


def burn_captions(project: TranscriptProject, project_dir: Path, ass_path: Path) -> Path:
    output_path = project_dir / "exports" / f"{Path(project.source_video_name).stem}_captions.mp4"
    source_video = project_dir / project.source_video_path
    relative_ass = ass_path.relative_to(project_dir).as_posix()
    relative_video = source_video.relative_to(project_dir).as_posix()
    relative_output = output_path.relative_to(project_dir).as_posix()

    command = [
        "ffmpeg",
        "-y",
        "-i",
        relative_video,
        "-vf",
        f"ass={relative_ass}",
        "-c:a",
        "copy",
        relative_output,
    ]
    subprocess.run(
        command,
        cwd=project_dir,
        check=True,
        capture_output=True,
        text=True,
    )
    return output_path
