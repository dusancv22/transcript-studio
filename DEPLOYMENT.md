# Setup details and troubleshooting

Start with [Getting started](README.md#getting-started) in the README. This page covers settings, speech models, GPU use, fonts, other operating systems and common problems.

## Security: run it only on your own computer

Transcript Studio is made for one person on one computer.

- **There is no login.** Anyone who can reach the app can open, change and export every project.
- **The app can use your files.** It can import a video from any path on the computer and save exports to any folder your user account can write to.

Keep `TRANSCRIPT_STUDIO_HOST` set to `127.0.0.1`. Do not put the app on a public server or make it available through a reverse proxy. Before that would be safe, it would need user accounts, separate storage for each user, file access limits and upload limits.

## Settings

| Variable | Default | What it does |
|---|---|---|
| `TRANSCRIPT_STUDIO_HOST` | `127.0.0.1` | Address the app listens on. Keep the default. |
| `TRANSCRIPT_STUDIO_PORT` | `8008` | Port for the web interface. `start_server.bat` only works with 8008, so if you change the port, start the app with `run.py`. |
| `TRANSCRIPT_STUDIO_MODEL` | `small` | Whisper model, such as `tiny`, `base`, `small`, `medium` or `large-v3`. |
| `TRANSCRIPT_STUDIO_MODEL_PATH` | not set | Folder of a model you already downloaded. If set, it is used instead of `TRANSCRIPT_STUDIO_MODEL`. |

The old `DESCRIPT_CLONE_*` names still work. If both names are set, the new one is used.

The app reads environment variables and does not load `.env` files. To set one for the current PowerShell window:

```powershell
$env:TRANSCRIPT_STUDIO_MODEL = "base"
.venv\Scripts\python run.py
```

## Speech models

The first transcription downloads the selected model from Hugging Face, so it takes longer and needs an internet connection. After that, the app uses the saved copy and checks Hugging Face for a newer version when it loads the model.

- **Size:** the default `small` model is 486 MB. Larger models take up more space and memory, and are slower.
- **Location:** `%USERPROFILE%\.cache\huggingface\hub` by default. To use a different folder, set the Hugging Face variable `HF_HOME` before you start the app. The models are then saved in its `hub` subfolder.

## Use an NVIDIA GPU

A GPU is optional. The app uses one only if PyTorch detects it. On Windows, `pip install -r requirements.txt` installed the CPU version of PyTorch when tested, so the app ran on the CPU even on a computer with an NVIDIA GPU.

To use a GPU, you need:

1. A CUDA version of PyTorch in `.venv`. Choose one with the [PyTorch install guide](https://pytorch.org/get-started/locally/).
2. The NVIDIA libraries listed in the [`faster-whisper` GPU requirements](https://github.com/SYSTRAN/faster-whisper#gpu).

GPU use has not been tested for this release.

To check whether PyTorch can see your GPU:

```powershell
.venv\Scripts\python -c "import torch; print(torch.cuda.is_available())"
```

## Fonts

The server draws captions using font files installed on the computer. It finds them by font family name in this part of the Windows registry:

```text
HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts
```

Fonts installed only for your user account are stored elsewhere, so the app may not find them. If a font shows up in the list but not in the preview, right-click the font file and choose **Install for all users**.

**Load Fonts** adds your installed fonts to the list. It needs a browser that supports the Local Font Access API, such as Chrome, and your permission.

## Linux and macOS

Linux and macOS are not supported yet, and the app has not been tested on them.

- **Fonts:** font lookup uses the Windows registry. On other systems, the app cannot find font families and variants in the same way, so captions may use the wrong font or a basic fallback font.
- **Save dialog:** MP4 export opens a desktop window through Python's `tkinter`. The app also needs `tkinter` to start. Some Linux systems and Docker images do not include it, and servers without a screen cannot show the window.

Supporting these systems would require a different way to find fonts, such as `fontconfig` on Linux, and to choose where exports are saved.

## Troubleshooting

### The app does not start: `Form data requires "python-multipart"`

Your virtual environment was set up before this package was added. Install the requirements again:

```powershell
.venv\Scripts\python -m pip install -r requirements.txt
```

### Transcription fails: `unexpected keyword argument 'metadata_errors'`

`faster-whisper` 1.2.1 does not work with PyAV 19. `requirements.txt` installs an older PyAV version, so install the requirements again with the command above.

### Import fails with an ffmpeg error

- Check that both `ffmpeg -version` and `ffprobe -version` work in a new terminal. If not, add their folder to your `PATH`.
- Check that the video has an audio track. Videos without sound cannot be imported.

### `start_server.bat` does not open the app

- Make sure you have created `.venv` and installed the requirements.
- Make sure Chrome is in `C:\Program Files\Google\Chrome\Application`. If it is somewhere else, change the path in `start_server.bat`.
- The launcher waits about 15 tries for the app to start. If it gives up, start the app with `.venv\Scripts\python run.py` to see the error.

### `No module named 'app'`

Run the command from the project's main folder, not from inside `app/`.

### The virtual environment stops working after the project folder is moved

Some tools in `.venv` store the full path to the folder. Create the environment again. If `.venv` is active in your terminal, run `deactivate` first.

```powershell
python -m venv --clear .venv
.venv\Scripts\python -m pip install -r requirements.txt
```
