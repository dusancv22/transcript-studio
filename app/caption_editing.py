from __future__ import annotations

from difflib import SequenceMatcher

from app.alignment import MIN_WORD_DURATION, distribute_tokens, normalize_text, normalize_token, tokenize
from app.captions import build_caption_chunks, reflow_caption_chunks
from app.models import CaptionChunk, CaptionStyle, TranscriptProject, TranscriptSegment, Word, make_id, utc_now


def flatten_segment_words(segments: list[TranscriptSegment]) -> list[Word]:
    return [word for segment in segments for word in segment.words]


def flatten_chunk_words(chunks: list[CaptionChunk]) -> list[Word]:
    return [word for chunk in chunks for word in chunk.words]


def ensure_word_bank(project: TranscriptProject) -> TranscriptProject:
    if project.word_bank:
        return project

    bank = []
    seen: set[str] = set()
    for word in flatten_segment_words(project.segments) + flatten_chunk_words(project.caption_chunks):
        if word.id in seen:
            continue
        seen.add(word.id)
        bank.append(word)
    return project.model_copy(update={"word_bank": bank})


def _word_bank_with(project: TranscriptProject, words: list[Word]) -> list[Word]:
    bank_by_id = {word.id: word for word in ensure_word_bank(project).word_bank}
    for word in words:
        bank_by_id[word.id] = word
    return sorted(bank_by_id.values(), key=lambda word: (word.start, word.end, word.id))


def _line_counts_from_text(text: str, fallback_count: int) -> list[int]:
    lines = [tokenize(line) for line in text.splitlines()]
    counts = [len(line) for line in lines if line]
    if counts and sum(counts) == fallback_count and len(counts) <= 2:
        return counts
    return []


def _synthetic_word_id(chunk_id: str, index: int) -> str:
    return f"{chunk_id}_manual_{make_id('word')}_{index:04d}"


def _realign_chunk_words(existing_words: list[Word], edited_text: str, chunk_id: str) -> list[Word]:
    tokens = tokenize(edited_text)
    if not tokens:
        return []

    if not existing_words:
        return distribute_tokens(tokens, 0, max(0.12 * len(tokens), MIN_WORD_DURATION * len(tokens)), chunk_id, 0)

    existing_tokens = [word.text for word in existing_words]
    matcher = SequenceMatcher(
        None,
        [normalize_token(token) for token in existing_tokens],
        [normalize_token(token) for token in tokens],
        autojunk=False,
    )
    aligned: list[Word | None] = [None] * len(tokens)

    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal" or (tag == "replace" and (i2 - i1) == (j2 - j1)):
            for offset in range(j2 - j1):
                original = existing_words[i1 + offset]
                aligned[j1 + offset] = original.model_copy(
                    update={
                        "text": tokens[j1 + offset],
                        "start": round(original.start, 3),
                        "end": round(max(original.end, original.start + MIN_WORD_DURATION), 3),
                    }
                )
            continue

        if j1 == j2:
            continue

        if i1 < i2:
            window_start = existing_words[i1].start
            window_end = existing_words[i2 - 1].end
        else:
            previous_word = aligned[j1 - 1] if j1 > 0 else None
            next_word = existing_words[i2] if i2 < len(existing_words) else None
            window_start = previous_word.end if previous_word else existing_words[0].start
            window_end = next_word.start if next_word else existing_words[-1].end
            if window_end <= window_start:
                window_end = window_start + max(0.12 * (j2 - j1), MIN_WORD_DURATION * (j2 - j1))

        distributed = distribute_tokens(tokens[j1:j2], window_start, window_end, chunk_id, j1)
        for offset, word in enumerate(distributed):
            aligned[j1 + offset] = word.model_copy(update={"id": _synthetic_word_id(chunk_id, j1 + offset)})

    fallback = distribute_tokens(tokens, existing_words[0].start, existing_words[-1].end, chunk_id, 0)
    resolved = [
        aligned[index]
        if aligned[index] is not None
        else fallback[index].model_copy(update={"id": _synthetic_word_id(chunk_id, index)})
        for index in range(len(tokens))
    ]
    return resolved


def _normalize_caption_chunks(chunks: list[CaptionChunk], style: CaptionStyle) -> list[CaptionChunk]:
    normalized: list[CaptionChunk] = []
    seen_word_ids: set[str] = set()

    for index, chunk in enumerate(chunks):
        words = []
        for word in chunk.words:
            if not word.text.strip() or word.id in seen_word_ids:
                continue
            seen_word_ids.add(word.id)
            words.append(word)
        if not words:
            continue
        normalized.append(
            CaptionChunk(
                id=chunk.id or f"cap_{len(normalized):04d}",
                start=round(words[0].start, 3),
                end=round(words[-1].end, 3),
                text=" ".join(word.text for word in words),
                lines=list(chunk.lines),
                line_word_counts=list(chunk.line_word_counts),
                words=words,
            )
        )

    return reflow_caption_chunks(normalized, style, preserve_line_counts=True)


def _update_segments_from_chunks(
    segments: list[TranscriptSegment],
    chunks: list[CaptionChunk],
) -> list[TranscriptSegment]:
    active_words = flatten_chunk_words(chunks)
    segment_by_word_id = {
        word.id: segment.id
        for segment in segments
        for word in segment.words
    }
    words_by_segment_id: dict[str, list[Word]] = {segment.id: [] for segment in segments}

    for word in active_words:
        segment_id = segment_by_word_id.get(word.id)
        if segment_id is None:
            segment_id = next(
                (
                    segment.id
                    for segment in segments
                    if segment.start <= word.start <= max(segment.end, segment.start)
                ),
                segments[-1].id if segments else "",
            )
        if segment_id:
            words_by_segment_id.setdefault(segment_id, []).append(word)

    updated_segments: list[TranscriptSegment] = []
    for segment in segments:
        words = sorted(words_by_segment_id.get(segment.id, []), key=lambda word: (word.start, word.end, word.id))
        if not words:
            updated_segments.append(segment.model_copy(update={"text": "", "words": []}))
            continue
        updated_segments.append(
            segment.model_copy(
                update={
                    "start": round(words[0].start, 3),
                    "end": round(words[-1].end, 3),
                    "text": " ".join(word.text for word in words),
                    "words": words,
                }
            )
        )
    return updated_segments


def save_caption_plan(project: TranscriptProject, chunks: list[CaptionChunk]) -> TranscriptProject:
    project = ensure_word_bank(project)
    caption_chunks = _normalize_caption_chunks(chunks, project.caption_style)
    active_words = flatten_chunk_words(caption_chunks)
    return project.model_copy(
        update={
            "word_bank": _word_bank_with(project, active_words),
            "segments": _update_segments_from_chunks(project.segments, caption_chunks),
            "caption_chunks": caption_chunks,
            "updated_at": utc_now(),
        }
    )


def update_caption_cue_text(project: TranscriptProject, chunk_id: str, text: str) -> TranscriptProject:
    clean_text = normalize_text(text)
    updated_chunks: list[CaptionChunk] = []
    for chunk in project.caption_chunks:
        if chunk.id != chunk_id:
            updated_chunks.append(chunk)
            continue
        words = _realign_chunk_words(chunk.words, clean_text, chunk.id) if clean_text else []
        updated_chunks.append(
            chunk.model_copy(
                update={
                    "text": clean_text,
                    "words": words,
                    "line_word_counts": _line_counts_from_text(clean_text, len(words)),
                }
            )
        )
    return save_caption_plan(project, updated_chunks)


def reflow_all_captions(project: TranscriptProject) -> TranscriptProject:
    project = ensure_word_bank(project)
    caption_chunks = build_caption_chunks(project.segments, project.caption_style)
    return project.model_copy(
        update={
            "caption_chunks": caption_chunks,
            "word_bank": _word_bank_with(project, flatten_chunk_words(caption_chunks)),
            "updated_at": utc_now(),
        }
    )
