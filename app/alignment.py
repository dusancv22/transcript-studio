from __future__ import annotations

import re
from difflib import SequenceMatcher

from app.models import TranscriptSegment, Word

MIN_WORD_DURATION = 0.05


def tokenize(text: str) -> list[str]:
    return re.findall(r"\S+", text.strip())


def normalize_token(token: str) -> str:
    return re.sub(r"[^a-z0-9']+", "", token.lower())


def normalize_text(text: str) -> str:
    lines = [" ".join(tokenize(line)) for line in text.splitlines()]
    normalized_lines = [line for line in lines if line]
    return "\n".join(normalized_lines)


def average_duration(words: list[Word]) -> float:
    if not words:
        return 0.18
    durations = [max(word.end - word.start, MIN_WORD_DURATION) for word in words]
    return sum(durations) / len(durations)


def token_weight(token: str) -> int:
    alnum_count = sum(character.isalnum() for character in token)
    return max(alnum_count, 1)


def distribute_tokens(
    tokens: list[str],
    start: float,
    end: float,
    segment_id: str,
    start_index: int,
    template_words: list[Word] | None = None,
) -> list[Word]:
    if not tokens:
        return []

    if template_words and len(template_words) == len(tokens):
        return [
            Word(
                id=f"{segment_id}_w{start_index + index:04d}",
                text=token,
                start=round(template_words[index].start, 3),
                end=round(template_words[index].end, 3),
                confidence=template_words[index].confidence,
            )
            for index, token in enumerate(tokens)
        ]

    start = float(start)
    end = float(end)
    minimum_total = MIN_WORD_DURATION * len(tokens)
    if end <= start:
        end = start + max(minimum_total, 0.12 * len(tokens))

    total_duration = end - start
    weights = [token_weight(token) for token in tokens]
    weight_sum = sum(weights)
    cursor = start
    words: list[Word] = []

    for index, token in enumerate(tokens):
        remaining_tokens = len(tokens) - index
        if index == len(tokens) - 1:
            word_end = end
        else:
            raw_duration = total_duration * (weights[index] / weight_sum)
            max_duration = end - cursor - (MIN_WORD_DURATION * (remaining_tokens - 1))
            duration = min(raw_duration, max_duration)
            duration = max(duration, MIN_WORD_DURATION)
            word_end = cursor + duration

        words.append(
            Word(
                id=f"{segment_id}_w{start_index + index:04d}",
                text=token,
                start=round(cursor, 3),
                end=round(word_end, 3),
            )
        )
        cursor = word_end

    return words


def normalize_word_boundaries(
    words: list[Word],
    segment_start: float,
    segment_end: float,
) -> list[Word]:
    if not words:
        return []

    available_end = max(segment_end, segment_start + (MIN_WORD_DURATION * len(words)))
    cursor = segment_start
    normalized: list[Word] = []

    for index, word in enumerate(words):
        remaining_words = len(words) - index - 1
        latest_end = available_end - (MIN_WORD_DURATION * remaining_words)
        start = max(cursor, word.start)
        end = max(word.end, start + MIN_WORD_DURATION)
        end = min(end, latest_end)
        if index == len(words) - 1:
            end = max(start + MIN_WORD_DURATION, available_end)

        normalized.append(
            word.model_copy(
                update={
                    "start": round(start, 3),
                    "end": round(end, 3),
                }
            )
        )
        cursor = end

    return normalized


def realign_words(
    existing_words: list[Word],
    edited_text: str,
    segment_id: str,
    segment_start: float,
    segment_end: float,
) -> list[Word]:
    edited_tokens = tokenize(edited_text)
    if not edited_tokens:
        return []

    if not existing_words:
        return normalize_word_boundaries(
            distribute_tokens(
                edited_tokens,
                segment_start,
                segment_end,
                segment_id,
                0,
            ),
            segment_start,
            segment_end,
        )

    existing_tokens = [word.text for word in existing_words]
    matcher = SequenceMatcher(
        None,
        [normalize_token(token) for token in existing_tokens],
        [normalize_token(token) for token in edited_tokens],
        autojunk=False,
    )

    aligned_words: list[Word | None] = [None] * len(edited_tokens)
    avg_word_duration = average_duration(existing_words)

    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            for offset in range(j2 - j1):
                original = existing_words[i1 + offset]
                aligned_words[j1 + offset] = Word(
                    id=f"{segment_id}_w{j1 + offset:04d}",
                    text=edited_tokens[j1 + offset],
                    start=round(original.start, 3),
                    end=round(original.end, 3),
                    confidence=original.confidence,
                )
            continue

        if j1 == j2:
            continue

        if i1 < i2:
            window_start = existing_words[i1].start
            window_end = existing_words[i2 - 1].end
            templates = existing_words[i1:i2]
        else:
            previous_word = aligned_words[j1 - 1] if j1 > 0 else None
            window_start = previous_word.end if previous_word else segment_start
            next_start = existing_words[i2].start if i2 < len(existing_words) else segment_end
            if next_start <= window_start:
                next_start = window_start + max(
                    avg_word_duration * (j2 - j1),
                    MIN_WORD_DURATION * (j2 - j1),
                )
            window_end = min(next_start, max(segment_end, next_start))
            templates = None

        distributed = distribute_tokens(
            edited_tokens[j1:j2],
            window_start,
            window_end,
            segment_id,
            j1,
            templates,
        )
        for offset, word in enumerate(distributed):
            aligned_words[j1 + offset] = word

    fallback_words = distribute_tokens(
        edited_tokens,
        segment_start,
        segment_end,
        segment_id,
        0,
    )

    resolved_words = [
        aligned_words[index] if aligned_words[index] is not None else fallback_words[index]
        for index in range(len(edited_tokens))
    ]
    return normalize_word_boundaries(resolved_words, segment_start, segment_end)


def update_segment_text(segment: TranscriptSegment, new_text: str) -> TranscriptSegment:
    clean_text = normalize_text(new_text)
    if not clean_text:
        return segment.model_copy(update={"text": "", "words": []})

    segment_start = segment.start
    segment_end = segment.end
    if segment.words:
        segment_start = segment.words[0].start
        segment_end = segment.words[-1].end

    words = realign_words(
        existing_words=segment.words,
        edited_text=clean_text,
        segment_id=segment.id,
        segment_start=segment_start,
        segment_end=segment_end,
    )

    return segment.model_copy(
        update={
            "text": clean_text,
            "words": words,
            "start": round(words[0].start, 3) if words else segment.start,
            "end": round(words[-1].end, 3) if words else segment.end,
        }
    )
