from __future__ import annotations

import base64
import logging
import shutil
from pathlib import Path
import tkinter as tk
from tkinter import filedialog

from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from app.alignment import update_segment_text
from app.captions import (
    build_caption_chunks,
    build_chunk_layout_map,
    burn_captions,
    copy_export_to_output_path,
    export_captions,
    render_preview_frame,
)
from app.config import DEFAULT_MODEL_PATH, DEFAULT_MODEL_SIZE, PROJECTS_DIR, STATIC_DIR
from app.models import (
    CaptionExportResponse,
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

app = FastAPI(title="Descript Clone Prototype")
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

store = ProjectStore(PROJECTS_DIR)
transcriber = TranscriptionService(
    model_size=DEFAULT_MODEL_SIZE,
    model_path=DEFAULT_MODEL_PATH,
)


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


@app.get("/api/projects/{project_id}")
def get_project(project_id: str) -> dict:
    try:
        return store.load(project_id).model_dump(mode="json")
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail="Project not found.") from exc


@app.get("/api/projects/{project_id}/video")
def get_project_video(project_id: str) -> FileResponse:
    project = store.load(project_id)
    return FileResponse(store.resolve(project, project.source_video_path))


@app.put("/api/projects/{project_id}/transcript")
def update_transcript(project_id: str, payload: TranscriptUpdateRequest) -> dict:
    project = store.load(project_id)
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
            "updated_at": utc_now(),
        }
    )
    store.save(project)
    return project.model_dump(mode="json")


@app.put("/api/projects/{project_id}/style")
def update_style(project_id: str, payload: StyleUpdateRequest) -> dict:
    project = store.load(project_id)
    project = project.model_copy(
        update={
            "caption_style": payload.caption_style,
            "caption_chunks": build_caption_chunks(project.segments, payload.caption_style),
            "updated_at": utc_now(),
        }
    )
    store.save(project)
    return project.model_dump(mode="json")


@app.post("/api/projects/{project_id}/preview-layout")
def preview_layout(project_id: str, payload: StyleUpdateRequest) -> dict:
    project = store.load(project_id)
    chunks = build_caption_chunks(project.segments, payload.caption_style)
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
    project = store.load(project_id)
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
    project = store.load(project_id)
    project_dir = store.project_dir(project.id)
    srt_path, ass_path = export_captions(project, project_dir)
    return CaptionExportResponse(
        ass_url=f"/api/projects/{project.id}/exports/{ass_path.name}",
        srt_url=f"/api/projects/{project.id}/exports/{srt_path.name}",
    )


@app.post("/api/projects/{project_id}/exports/video")
def create_burned_video(project_id: str, payload: VideoExportRequest) -> VideoExportResponse:
    project = store.load(project_id)
    project_dir = store.project_dir(project.id)
    export_style = payload.caption_style or project.caption_style
    export_project = project.model_copy(
        update={
            "caption_style": export_style,
            "caption_chunks": build_caption_chunks(project.segments, export_style),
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
        video_url=f"/api/projects/{project.id}/exports/{output_path.name}",
        local_path=str(copied_path) if copied_path else None,
    )


@app.get("/api/projects/{project_id}/exports/{filename}")
def get_export(project_id: str, filename: str) -> FileResponse:
    project = store.load(project_id)
    export_path = store.project_dir(project.id) / "exports" / filename
    if not export_path.exists():
        raise HTTPException(status_code=404, detail="Export not found.")
    return FileResponse(export_path)
