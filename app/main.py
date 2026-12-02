from __future__ import annotations

import asyncio
import base64
import json
import logging
import shutil
from pathlib import Path
import tkinter as tk
from tkinter import filedialog
from urllib.parse import quote

from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse, PlainTextResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.base import BaseHTTPMiddleware
from pydantic import BaseModel

from app.alignment import update_segment_text
from app.caption_editing import (
    ensure_word_bank,
    flatten_chunk_words,
    reflow_all_captions,
    save_caption_plan,
    update_caption_cue_text,
)
from app.captions import (
    build_caption_chunks,
    build_chunk_layout_map,
    burn_captions,
    copy_export_to_output_path,
    export_captions,
    project_caption_chunks,
    project_video_export_name,
    render_preview_frame,
)
from app.config import DEFAULT_MODEL_PATH, DEFAULT_MODEL_SIZE, PROJECTS_DIR, STATIC_DIR
from app.models import (
    CaptionCueTextUpdateRequest,
    CaptionExportResponse,
    CaptionPlanUpdateRequest,
    CaptionStyle,
    PathImportRequest,
    StyleUpdateRequest,
    TranscriptProject,
    TranscriptUpdateRequest,
    VideoExportRequest,
    VideoExportResponse,
    make_id,
    utc_now,
)
from app.project_store import ProjectStore
from app.transcription import TranscriptionService

logging.basicConfig(level=logging.INFO)

app = FastAPI(title="Transcript Studio")


def no_store_headers() -> dict[str, str]:
    return {"Cache-Control": "no-store, no-cache, must-revalidate, max-age=0"}


def export_url(project_id: str, filename: str, version: int | None = None) -> str:
    encoded_filename = quote(filename)
    url = f"/api/projects/{project_id}/exports/{encoded_filename}"
    if version is not None:
        url = f"{url}?v={version}"
    return url


class NoCacheStaticMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        response = await call_next(request)
        if request.url.path == "/" or request.url.path.startswith("/static"):
            response.headers.update(no_store_headers())
        return response


app.add_middleware(NoCacheStaticMiddleware)
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

store = ProjectStore(PROJECTS_DIR)
transcriber = TranscriptionService(
    model_size=DEFAULT_MODEL_SIZE,
    model_path=DEFAULT_MODEL_PATH,
)

# ---------------------------------------------------------------------------
# Global style presets
# ---------------------------------------------------------------------------
GLOBAL_STYLES_FILE = PROJECTS_DIR / "global_styles.json"


def _load_global_styles() -> dict[str, dict]:
    if GLOBAL_STYLES_FILE.exists():
        return json.loads(GLOBAL_STYLES_FILE.read_text(encoding="utf-8"))
    return {}


def _save_global_styles(styles: dict[str, dict]) -> None:
    GLOBAL_STYLES_FILE.write_text(
        json.dumps(styles, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )


class SavePresetRequest(BaseModel):
    name: str
    caption_style: CaptionStyle


@app.get("/api/styles")
def list_global_styles() -> dict:
    return _load_global_styles()


@app.post("/api/styles")
def save_global_style(payload: SavePresetRequest) -> dict:
    styles = _load_global_styles()
    styles[payload.name] = payload.caption_style.model_dump(mode="json")
    _save_global_styles(styles)
    return styles


@app.delete("/api/styles/{name}")
def delete_global_style(name: str) -> dict:
    styles = _load_global_styles()
    styles.pop(name, None)
    _save_global_styles(styles)
    return styles


GLOBAL_COLORS_FILE = PROJECTS_DIR / "global_colors.json"


def _load_global_colors() -> list[str]:
    if GLOBAL_COLORS_FILE.exists():
        return json.loads(GLOBAL_COLORS_FILE.read_text(encoding="utf-8"))
    return []


def _save_global_colors(colors: list[str]) -> None:
    GLOBAL_COLORS_FILE.write_text(
        json.dumps(colors, ensure_ascii=False),
        encoding="utf-8",
    )


class SaveColorsRequest(BaseModel):
    colors: list[str]


@app.get("/api/colors")
def list_global_colors() -> list[str]:
    return _load_global_colors()


@app.put("/api/colors")
def update_global_colors(payload: SaveColorsRequest) -> list[str]:
    _save_global_colors(payload.colors)
    return payload.colors


def load_project(project_id: str) -> TranscriptProject:
    """Load a project, or raise a 404 if the ID is invalid or the project does not exist."""
    try:
        return store.load(project_id)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail="Project not found.") from exc


def build_project(video_path: Path, title: str | None = None) -> TranscriptProject:
    project_id = make_id("proj")
    project_dir = store.ensure_layout(project_id)
    source_relative = Path("source") / video_path.name
    copied_video = project_dir / source_relative
    shutil.copy2(video_path, copied_video)

    audio_relative = Path("derived") / f"{video_path.stem}.wav"
    segments, language, duration, video_width, video_height = transcriber.transcribe_video(
        copied_video,
        project_dir / audio_relative,
    )

    project = TranscriptProject(
        id=project_id,
        title=title or video_path.stem,
        source_video_name=video_path.name,
        source_video_path=source_relative.as_posix(),
        extracted_audio_path=audio_relative.as_posix(),
        language=language,
        duration=round(duration, 3),
        video_width=video_width,
        video_height=video_height,
        word_bank=[word for segment in segments for word in segment.words],
        segments=segments,
    )
    project.caption_chunks = build_caption_chunks(project.segments, project.caption_style)
    return project


@app.get("/")
def index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/system/pick-folder")
def pick_folder(initial_dir: str | None = Query(default=None)) -> dict[str, str | None]:
    initial_path = Path(initial_dir).expanduser() if initial_dir else PROJECTS_DIR
    if not initial_path.exists():
        initial_path = PROJECTS_DIR

    root = tk.Tk()
    root.withdraw()
    root.attributes("-topmost", True)

    try:
        selected = filedialog.askdirectory(initialdir=str(initial_path), mustexist=False)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not open folder picker: {exc}") from exc
    finally:
        root.destroy()

    return {"path": selected or None}


@app.get("/api/system/pick-save-video")
def pick_save_video(
    initial_dir: str | None = Query(default=None),
    initial_name: str | None = Query(default=None),
) -> dict[str, str | None]:
    initial_path = Path(initial_dir).expanduser() if initial_dir else PROJECTS_DIR
    if not initial_path.exists():
        initial_path = PROJECTS_DIR

    root = tk.Tk()
    root.withdraw()
    root.attributes("-topmost", True)

    try:
        selected = filedialog.asksaveasfilename(
            initialdir=str(initial_path),
            initialfile=initial_name or "captioned-video.mp4",
            defaultextension=".mp4",
            filetypes=[("MP4 Video File", "*.mp4")],
            title="Export MP4",
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not open save dialog: {exc}") from exc
    finally:
        root.destroy()

    return {"path": selected or None}


@app.get("/api/projects")
def list_projects() -> list[dict]:
    return [project.model_dump(mode="json") for project in store.list_projects()]


@app.post("/api/projects/import-path")
def import_from_path(payload: PathImportRequest) -> dict:
    video_path = Path(payload.video_path).expanduser()
    if not video_path.exists() or not video_path.is_file():
        raise HTTPException(status_code=404, detail="Video path was not found.")

    try:
        project = build_project(video_path, payload.title)
        store.save(project)
        return project.model_dump(mode="json")
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/api/projects/import-file")
async def import_file(video: UploadFile = File(...)) -> dict:
    suffix = Path(video.filename or "upload.mp4").suffix or ".mp4"
    temp_project_id = make_id("upload")
    temp_dir = PROJECTS_DIR / temp_project_id
    temp_dir.mkdir(parents=True, exist_ok=True)
    temp_path = temp_dir / f"uploaded{suffix}"

    with temp_path.open("wb") as handle:
        while chunk := await video.read(1024 * 1024):
            handle.write(chunk)

    try:
        project = build_project(temp_path, Path(video.filename or temp_path.name).stem)
        store.save(project)
        return project.model_dump(mode="json")
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    finally:
        shutil.rmtree(temp_dir, ignore_errors=True)


@app.post("/api/projects/import-file-stream")
async def import_file_stream(video: UploadFile = File(...)) -> StreamingResponse:
    """Upload a video and transcribe it, streaming progress via SSE."""
    suffix = Path(video.filename or "upload.mp4").suffix or ".mp4"
    filename = video.filename or f"upload{suffix}"
    temp_id = make_id("upload")
    temp_dir = PROJECTS_DIR / temp_id
    temp_dir.mkdir(parents=True, exist_ok=True)
    temp_path = temp_dir / f"uploaded{suffix}"

    with temp_path.open("wb") as handle:
        while chunk := await video.read(1024 * 1024):
            handle.write(chunk)

    def sse(data: dict) -> str:
        return f"data: {json.dumps(data)}\n\n"

    async def event_stream():
        try:
            yield sse({"phase": "uploading", "progress": 100})

            project_id = make_id("proj")
            project_dir = store.ensure_layout(project_id)
            source_relative = Path("source") / temp_path.name
            copied_video = project_dir / source_relative
            shutil.copy2(temp_path, copied_video)

            yield sse({"phase": "extracting_audio", "progress": 0})
            audio_relative = Path("derived") / f"{temp_path.stem}.wav"
            audio_path = project_dir / audio_relative

            loop = asyncio.get_event_loop()
            await loop.run_in_executor(
                None, transcriber.extract_audio, copied_video, audio_path,
            )

            yield sse({"phase": "probing", "progress": 0})
            duration, video_width, video_height = await loop.run_in_executor(
                None, transcriber.probe_media_info, copied_video,
            )

            yield sse({"phase": "transcribing", "progress": 0})

            queue: asyncio.Queue = asyncio.Queue()

            def _transcribe_worker():
                model = transcriber._get_model()
                segments_generator, info = model.transcribe(
                    str(audio_path),
                    beam_size=5, best_of=5,
                    word_timestamps=True, vad_filter=True,
                    condition_on_previous_text=True,
                )
                for seg_idx, segment in enumerate(segments_generator):
                    queue.put_nowait(("segment", seg_idx, segment))
                queue.put_nowait(("info", info))

            thread = loop.run_in_executor(None, _transcribe_worker)

            from app.transcription import clean_text
            from app.models import TranscriptSegment, Word

            segments: list[TranscriptSegment] = []
            language = "unknown"

            while True:
                try:
                    item = await asyncio.wait_for(queue.get(), timeout=0.5)
                except asyncio.TimeoutError:
                    if thread.done():
                        break
                    continue

                if item[0] == "info":
                    language = item[1].language
                    break

                _, seg_idx, segment = item
                words: list[Word] = []
                for wi, w in enumerate(segment.words or []):
                    token = clean_text(w.word)
                    if not token:
                        continue
                    words.append(Word(
                        id=f"seg_{seg_idx:04d}_w{wi:04d}",
                        text=token,
                        start=round(w.start, 3),
                        end=round(w.end, 3),
                        confidence=w.probability,
                    ))

                text = clean_text(segment.text)
                if not words and text:
                    tokens = text.split()
                    seg_dur = max(segment.end - segment.start, 0.12 * len(tokens))
                    slice_dur = seg_dur / max(len(tokens), 1)
                    for wi, token in enumerate(tokens):
                        s = segment.start + slice_dur * wi
                        e = segment.start + slice_dur * (wi + 1)
                        words.append(Word(
                            id=f"seg_{seg_idx:04d}_w{wi:04d}",
                            text=token, start=round(s, 3), end=round(e, 3),
                        ))
                if not text and words:
                    text = " ".join(w.text for w in words)
                if not text:
                    continue

                segments.append(TranscriptSegment(
                    id=f"seg_{seg_idx:04d}",
                    start=round(words[0].start if words else segment.start, 3),
                    end=round(words[-1].end if words else segment.end, 3),
                    text=text, words=words,
                ))

                pct = min(99, int((segment.end / max(duration, 0.1)) * 100))
                yield sse({"phase": "transcribing", "progress": pct, "segments": len(segments)})

            await thread

            project = TranscriptProject(
                id=project_id,
                title=Path(filename).stem,
                source_video_name=temp_path.name,
                source_video_path=source_relative.as_posix(),
                extracted_audio_path=audio_relative.as_posix(),
                language=language,
                duration=round(duration, 3),
                video_width=video_width,
                video_height=video_height,
                word_bank=[word for segment in segments for word in segment.words],
                segments=segments,
            )
            project.caption_chunks = build_caption_chunks(
                project.segments, project.caption_style,
            )
            store.save(project)

            yield sse({
                "phase": "complete",
                "progress": 100,
                "project_id": project.id,
            })
        except Exception as exc:
            logging.exception("Streaming import failed")
            yield sse({"phase": "error", "detail": str(exc)})
        finally:
            shutil.rmtree(temp_dir, ignore_errors=True)

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@app.get("/api/projects/{project_id}")
def get_project(project_id: str) -> dict:
    return ensure_word_bank(load_project(project_id)).model_dump(mode="json")


@app.get("/api/projects/{project_id}/video")
def get_project_video(project_id: str) -> FileResponse:
    project = load_project(project_id)
    return FileResponse(store.resolve(project, project.source_video_path))


@app.put("/api/projects/{project_id}/transcript")
def update_transcript(project_id: str, payload: TranscriptUpdateRequest) -> dict:
    project = ensure_word_bank(load_project(project_id))
    updates = {item.segment_id: item.text for item in payload.updates}

    updated_segments = []
    for segment in project.segments:
        if segment.id in updates:
            updated_segments.append(update_segment_text(segment, updates[segment.id]))
        else:
            updated_segments.append(segment)

    project = project.model_copy(
        update={
            "segments": updated_segments,
            "caption_chunks": build_caption_chunks(updated_segments, project.caption_style),
            "word_bank": [word for segment in updated_segments for word in segment.words],
            "updated_at": utc_now(),
        }
    )
    store.save(project)
    return project.model_dump(mode="json")


@app.put("/api/projects/{project_id}/captions/plan")
def update_caption_plan(project_id: str, payload: CaptionPlanUpdateRequest) -> dict:
    project = load_project(project_id)
    project = save_caption_plan(project, payload.caption_chunks)
    store.save(project)
    return project.model_dump(mode="json")


@app.put("/api/projects/{project_id}/captions/{chunk_id}/text")
def update_caption_cue(project_id: str, chunk_id: str, payload: CaptionCueTextUpdateRequest) -> dict:
    project = load_project(project_id)
    if not any(chunk.id == chunk_id for chunk in project.caption_chunks):
        raise HTTPException(status_code=404, detail="Caption cue not found")
    project = update_caption_cue_text(project, chunk_id, payload.text)
    store.save(project)
    return project.model_dump(mode="json")


@app.post("/api/projects/{project_id}/captions/reflow")
def reflow_caption_plan(project_id: str) -> dict:
    project = reflow_all_captions(load_project(project_id))
    store.save(project)
    return project.model_dump(mode="json")


@app.put("/api/projects/{project_id}/style")
def update_style(project_id: str, payload: StyleUpdateRequest) -> dict:
    project = load_project(project_id)
    caption_chunks = project_caption_chunks(project, payload.caption_style)
    project = project.model_copy(
        update={
            "caption_style": payload.caption_style,
            "caption_chunks": caption_chunks,
            "updated_at": utc_now(),
        }
    )
    store.save(project)
    return project.model_dump(mode="json")


@app.post("/api/projects/{project_id}/preview-layout")
def preview_layout(project_id: str, payload: StyleUpdateRequest) -> dict:
    project = load_project(project_id)
    chunks = project_caption_chunks(project, payload.caption_style)
    layouts = build_chunk_layout_map(chunks, payload.caption_style, project.video_width, project.video_height)
    return {
        "caption_chunks": [chunk.model_dump(mode="json") for chunk in chunks],
        "layouts": layouts,
    }


class PreviewFrameRequest(BaseModel):
    time: float = 0.0
    caption_style: CaptionStyle | None = None


@app.post("/api/projects/{project_id}/preview-frame")
def preview_frame(project_id: str, payload: PreviewFrameRequest) -> dict:
    """Render a single caption overlay frame using Pillow.  Returns a
    base64-encoded transparent PNG that matches the export rendering."""
    project = load_project(project_id)
    project_dir = store.project_dir(project.id)
    try:
        png_bytes = render_preview_frame(
            project, project_dir, payload.time, style=payload.caption_style,
        )
    except Exception as exc:
        logging.exception("Preview frame rendering failed")
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    return {"image": base64.b64encode(png_bytes).decode("ascii")}


@app.post("/api/projects/{project_id}/exports/captions")
def create_caption_exports(project_id: str) -> CaptionExportResponse:
    project = load_project(project_id)
    project_dir = store.project_dir(project.id)
    srt_path, ass_path = export_captions(project, project_dir)
    return CaptionExportResponse(
        ass_url=export_url(project.id, ass_path.name, ass_path.stat().st_mtime_ns),
        srt_url=export_url(project.id, srt_path.name, srt_path.stat().st_mtime_ns),
    )


@app.get("/api/projects/{project_id}/exports/text")
def export_transcript_text(project_id: str) -> PlainTextResponse:
    """Export the full transcript as a plain-text paragraph."""
    project = load_project(project_id)
    chunks = project_caption_chunks(project, project.caption_style)
    paragraph = " ".join(word.text for word in flatten_chunk_words(chunks) if word.text.strip())
    return PlainTextResponse(
        paragraph,
        headers={
            **no_store_headers(),
            "Content-Disposition": f'attachment; filename="{project.title or "transcript"}.txt"',
        },
    )


@app.post("/api/projects/{project_id}/exports/video")
def create_burned_video(project_id: str, payload: VideoExportRequest) -> VideoExportResponse:
    project = load_project(project_id)
    project_dir = store.project_dir(project.id)
    export_style = payload.caption_style or project.caption_style
    export_project = project.model_copy(
        update={
            "caption_style": export_style,
            "caption_chunks": project_caption_chunks(project, export_style),
        }
    )
    _, ass_path = export_captions(export_project, project_dir)
    output_path = burn_captions(export_project, project_dir, ass_path, preset=payload.preset)
    copied_path = copy_export_to_output_path(output_path, payload.output_path)
    preferred_dir = project.preferred_video_export_dir
    preferred_name = project.preferred_video_export_name
    if copied_path is not None:
        preferred_dir = str(copied_path.parent)
        preferred_name = copied_path.name
    if (
        preferred_dir != project.preferred_video_export_dir
        or preferred_name != project.preferred_video_export_name
    ):
        project = project.model_copy(
            update={
                "preferred_video_export_dir": preferred_dir,
                "preferred_video_export_name": preferred_name,
                "updated_at": utc_now(),
            }
        )
        store.save(project)
    return VideoExportResponse(
        video_url=export_url(project.id, output_path.name, output_path.stat().st_mtime_ns),
        local_path=str(copied_path) if copied_path else None,
        download_name=project_video_export_name(export_project),
    )


@app.get("/api/projects/{project_id}/exports/{filename}")
def get_export(project_id: str, filename: str) -> FileResponse:
    project = load_project(project_id)
    export_path = store.project_dir(project.id) / "exports" / filename
    # Accept plain file names only. On Windows, "..\\", a drive letter or a
    # UNC path in the name would otherwise point outside the exports folder.
    if Path(filename).name != filename or not export_path.is_file():
        raise HTTPException(status_code=404, detail="Export not found.")
    return FileResponse(
        export_path,
        filename=export_path.name,
        headers=no_store_headers(),
    )
