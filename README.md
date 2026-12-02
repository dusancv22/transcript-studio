# Transcript Studio

Edit a video's captions by editing its transcript, then export an MP4 with word-by-word highlights that match the preview. Transcript Studio is for anyone who adds captions to short videos and wants to do it on their own computer.

<img src="docs/images/hero.png" alt="Transcript Studio with the transcript on the left, a video preview with a highlighted caption in the middle, and the caption style controls on the right" width="100%">

## What it does

Captions help people follow a video with the sound off, but fixing and styling them by hand is slow. Transcript Studio turns speech into text, times every word, and lets you correct the captions as text while the timings stay in place. You choose how the captions look and export a finished video with the same captions you saw in the preview.

## Features

- **Start from an automatic transcript.** Every word gets its own start and end time.
- **Fix text without redoing the timing.** Unchanged words keep their exact times, and a word you replace one-for-one takes over the old word's time.
- **Jump to any moment.** Click a word in the transcript to play the video from there.
- **Match your own style.** Set the font, colors, outline, shadow, size and position, and highlight each word as it is spoken. You can save styles as presets.
- **Control the caption layout.** Move words between captions, change line breaks, and undo or redo your changes.
- **Export what you previewed.** The same code draws the captions in the preview and in the MP4.
- **Take the text with you.** Export the transcript as plain text from the app. SRT and ASS subtitle files are available [through the local API](#export-srt-and-ass-files).
- **Keep your videos on your computer.** Transcription, editing and export all run locally, and nothing is uploaded. The app only goes online to download the speech model and check it for updates.

## Screenshots

<img src="docs/images/demo.gif" alt="Changing a word in a caption, changing the highlight color from pink to green, and exporting the MP4" width="100%">

*Change a word, pick a new highlight color and export. The clip plays in real time. The Windows save dialog is not shown.*

<img src="docs/images/feature-edit-transcript.png" alt="A caption open for editing in the transcript, next to the video preview" width="100%">

*Edit a caption as text, next to the video.*

<img src="docs/images/parity.png" alt="The same caption in the browser preview and in the exported MP4" width="100%">

*The same frame in the browser preview (left) and in the exported MP4 (right).*

The demo video was generated for this project. It has a drawn landscape and a computer voice, and shows no real people or client work.

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/architecture-dark.png">
  <img src="docs/images/architecture-light.png" alt="How Transcript Studio works: ffmpeg extracts the audio from your video and faster-whisper turns it into words with timings, which stay in place when you edit the captions. One Pillow renderer draws each caption, and the same caption images go to the browser preview and, through ffmpeg, onto your original video in the exported MP4. SRT and ASS files use the caption timings." width="100%">
</picture>

1. **Transcription** ([`app/transcription.py`](app/transcription.py)): ffmpeg extracts the audio, and `faster-whisper` returns the text with a start and end time for each word.
2. **Alignment** ([`app/caption_editing.py`](app/caption_editing.py) and [`app/alignment.py`](app/alignment.py)): after an edit, the new text is compared with the old text. Matching words keep their times, and new words share the time of the part they replace.
3. **Rendering** ([`app/captions.py`](app/captions.py)): one function, `render_caption_frame_pil()`, draws each caption with Pillow and FreeType as a transparent image.
   - **Preview:** the browser shows that image on top of the video.
   - **Export:** the server sends the same kind of image to ffmpeg, which places it on the video.

### Why the preview and export match

Many caption tools use browser text for the preview and a different renderer for the export, so fonts, outlines and spacing can change. Here, both use the same drawing code. Matching the preview and export is also a [project rule](AGENTS.md): any change to caption styling must be checked in an exported file.

ffmpeg's color conversion and MP4 compression slightly change pixel values across the whole frame, so exported frames are very close to the preview but not bit-for-bit identical. In a test with a 1080 × 1920, 30 fps H.264 clip and the "Source Max Quality" preset, six frames (one per caption) were compared with the original frame plus the preview caption:

- **Position:** no shift in any frame (tested up to 3 pixels in each direction).
- **Highlight color:** the average was within 2 levels out of 255 for red, green and blue.
- **Whole caption area:** the average difference was 2.0 to 2.3 levels out of 255.

Some videos have no color tags. For these, the export follows the same rule as Chrome (BT.709 from 720 lines up, BT.601 below that), and the MP4 is tagged to match. HDR video has not been tested. These results apply to the MP4 export. Other video players draw ASS files themselves, so those captions can look different.

## Tech stack

| Part | Technology |
|---|---|
| Server | Python, FastAPI, Uvicorn |
| Speech to text | `faster-whisper` |
| Caption drawing | Pillow (FreeType) |
| Audio and video | ffmpeg |
| Interface | HTML, CSS and JavaScript, with no framework or build step |

Built with AI-assisted development (Claude). Architecture, review and testing by Dusan.

## Getting started

### What you need

- **Windows.** Tested on Windows 10. Font lookup uses the Windows font registry, so Linux and macOS are not supported yet ([details](DEPLOYMENT.md#linux-and-macos)).
- **Python 3.10 or newer.** Tested with Python 3.13.
- **ffmpeg and ffprobe** on your `PATH`. Check with `ffmpeg -version` and `ffprobe -version`.
- **Google Chrome.** The one-click launcher uses it, and the **Load Fonts** button needs Chrome or another browser that supports the Local Font Access API.
- **Disk space.** The Python packages took about 1 GB in a test install. The first transcription also downloads the default `small` speech model (486 MB) to `%USERPROFILE%\.cache\huggingface\hub`.
- **Optional: an NVIDIA GPU.** The app runs on the CPU by default. [Using a GPU](DEPLOYMENT.md#use-an-nvidia-gpu) needs extra setup and has not been tested for this release.

### Install and run

In PowerShell:

```powershell
git clone https://github.com/dusancv22/transcript-studio.git
cd transcript-studio
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python run.py
```

Then open `http://127.0.0.1:8008` and choose **Upload and Import**. The video needs an audio track.

**One-click launcher:** after installing, you can double-click `start_server.bat` instead. It starts the app in the background, opens it in a separate Chrome window, and stops the app when you close that window. It only works with the default port, 8008, and **closes any other program listening on that port**. It expects Chrome in `C:\Program Files\Google\Chrome\Application`.

### Settings

All settings are optional environment variables. [`.env.example`](.env.example) lists them with their defaults. The app does not load `.env` files, so set the variables before you start it. For example:

```powershell
$env:TRANSCRIPT_STUDIO_PORT = "8010"
.venv\Scripts\python run.py
```

**Keep the app on `127.0.0.1`.** It has no login, and it can read and save files on your computer. Do not make it available on a network or the internet.

### Export SRT and ASS files

The app has no button for these files yet, but you can create them through the API. With the app running, this PowerShell example exports the most recently updated project:

```powershell
$app = "http://127.0.0.1:8008"
$project = (Invoke-RestMethod "$app/api/projects")[0]
$files = Invoke-RestMethod "$app/api/projects/$($project.id)/exports/captions" -Method Post
Invoke-WebRequest "$app$($files.srt_url)" -OutFile captions.srt -UseBasicParsing
Invoke-WebRequest "$app$($files.ass_url)" -OutFile captions.ass -UseBasicParsing
```

## Tests

```powershell
.venv\Scripts\python -m unittest discover -s tests -v
```

The unit tests cover:

- word timings after text edits, and moving or deleting words
- grouping words into captions, and writing SRT and ASS files
- export sizes, file names and color settings, including the ffmpeg filters used for export
- saved styles and environment variables
- rejecting project IDs and download names that point outside their folders
- returning "not found" for missing or invalid projects on every project route

They do not compare the preview with an exported video. That check is done on a real export, as described [above](#why-the-preview-and-export-match).

There is also an optional browser check for font variants. It needs Google Chrome and at least one imported project with a caption on screen at 2.5 seconds. Use `--time` to check a different moment.

```powershell
.venv\Scripts\python -m pip install playwright
.venv\Scripts\python scripts\check_font_variant.py
```

## Project structure

```text
app/                 Server: transcription, alignment, captions and API
app/static/          Browser interface
docs/diagrams/       Source and render script for the architecture diagram
docs/images/         Images used in this README
scripts/             Optional browser check
tests/               Unit tests
run.py               Starts the app
start_server.bat     One-click launcher for Windows
start_server.vbs     Used by the launcher to start the app in the background
DEPLOYMENT.md        Setup details and troubleshooting
```

Imported videos, transcripts and exports are saved in `data/`, which git ignores.

## Status and roadmap

Transcript Studio is a working prototype for one person on one Windows computer. Importing, transcribing, editing, styling and exporting all work today.

Known limits:

- **Timing after big rewrites is estimated.** Small corrections keep their timing. If you rewrite a whole caption, the new words share the original time, so highlights may not match the speech exactly.
- **Live playback can lag slightly.** While the video plays, the preview refreshes a few times per second, so a highlight can appear a little late. To check an exact frame, pause the video.
- **MP4 export needs a desktop.** The app opens a normal save dialog, so it cannot export from a server without a screen.

Planned: forced alignment, which would match rewritten text to the audio and give more accurate timings after big edits.

## License

[MIT](LICENSE)

---

Built by Dusan Cvetković. I build websites and small apps for businesses. [Find me on Upwork](https://www.upwork.com/freelancers/~0179899f9004c4dd00).
