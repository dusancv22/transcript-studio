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
  Groups timed words into caption chunks, writes `SRT`, writes word-highlighted `ASS`, and burns the captions into video through `ffmpeg`.
- `app/main.py`
  Exposes a small FastAPI app for importing, editing, previewing, and exporting.
- `app/static/`
  Browser UI with a live caption overlay preview and click-to-seek transcript words.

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

Use the project virtual environment interpreter:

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
5. Adjust the caption style.
6. Export `ASS + SRT` or burn captions into a new `MP4`.

## Tests

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```
