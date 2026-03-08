# Descript Clone Prototype

This is a small local prototype for the workflow you described:

1. Import a video.
2. Extract audio and transcribe it with word-level timestamps.
3. Edit the transcript while keeping it mapped to the original audio timeline.
4. Preview stylized captions with an active-word highlight.
5. Export `SRT`, `ASS`, or a burned-in captioned `MP4`.

## What It Copies From The Existing Stack

The existing `Video Transcriber App` already proved the right backbone:

- `ffmpeg` for media conversion
- `faster-whisper` for transcription
- word-level timestamps for subtitle timing

This prototype keeps that architecture, but shifts the output target from `plain transcript text` to `editable transcript + caption timeline + styled exports`.

## Current Architecture

- `app/transcription.py`
  Uses `ffmpeg` plus `faster-whisper` with `word_timestamps=True`.
- `app/alignment.py`
  Keeps transcript edits synced to the original audio timeline by preserving timings for matching words and interpolating only the changed spans.
- `app/captions.py`
  Groups timed words into caption chunks, writes `SRT` and `ASS` files, and renders captions using **Pillow** (PIL). The same Pillow/FreeType rendering engine is used for both the live preview and the burned-in export, guaranteeing pixel-identical output.
- `app/main.py`
  Exposes a small FastAPI app for importing, editing, previewing, and exporting.
- `app/static/`
  Browser UI with a live caption overlay preview and click-to-seek transcript words.

### Caption Rendering Pipeline

The app uses a **single rendering engine** (Pillow/FreeType) for all caption visuals:

- **During playback**: The browser requests Pillow-rendered transparent PNG frames from the server on each `timeupdate` event (~150ms debounce). These are displayed as an `<img>` overlay on the video. The CSS overlay layer remains in the DOM for drag/toolbar interactions but its text is always invisible.
- **When paused**: Same Pillow-rendered PNG frames (faster 50ms debounce).
- **Export**: Same Pillow renderer produces RGBA frames that are piped to FFmpeg's `overlay` filter for compositing onto the source video.

This eliminates visual differences between preview and export. A server-side cache keyed by `(chunk_id, active_word_index, style)` ensures that frames within the same word are returned instantly.

Key rendering details:
- `render_caption_frame_pil()` — Renders captions using `ImageDraw.text()` with `stroke_width` for outlines, `rounded_rectangle` for the active word highlight box, and `GaussianBlur` on a separate layer for shadows.
- `layout_positioned_words()` — Computes per-word positions using the font's actual space width (`font.getlength(" ")`) for natural word spacing.
- `burn_captions()` — Pipes Pillow RGBA frames to FFmpeg stdin with a background thread draining stderr to prevent pipe deadlock.

### Font Resolution

Fonts are resolved from the Windows font registry by family name. The `_is_family_match()` function prevents false matches against sub-families (e.g., "Roboto Condensed" won't match a query for "Roboto"). Bold/italic variants are selected via font flags, not registry display names.

## Important Limitation

Transcript edits are aligned heuristically.

That means:

- If you correct small words or punctuation, timings stay very stable.
- If you heavily rewrite a segment, the app redistributes the new words inside the original audio span.

That is a good first Descript-style step, but it is not true forced alignment yet.

## The Next Step After This Prototype

If we want edits to stay accurate even after stronger rewrites, the next upgrade should be forced alignment:

1. Keep the original transcription words as the reference timeline.
2. When transcript text changes, run a forced aligner on the edited text against the original audio segment.
3. Replace the heuristic interpolation in `app/alignment.py` with true phoneme or token alignment for the changed range only.

That is the step that closes the gap between this prototype and a more production-grade Descript workflow.

## Running It

Double-click `start_server.bat`, or run manually:

```powershell
.\.venv\Scripts\python.exe run.py
```

Then open:

```text
http://127.0.0.1:8008
```

## Basic Flow

1. Import a video by local path or upload.
2. Wait for transcription to finish.
3. Click words in the transcript to seek the video.
4. Edit a segment and save it.
5. Adjust the caption style (font, colors, outline, shadow, position).
6. Export `ASS + SRT` or burn captions into a new `MP4`.

## Tests

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```
