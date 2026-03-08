# Deployment Guide

This document covers everything needed to deploy the Descript Clone prototype on a fresh machine — whether locally on Windows, inside a Docker container, or on a remote Linux server (e.g. Hetzner VPS).

---

## Table of Contents

1. [System Dependencies](#system-dependencies)
2. [Python Environment](#python-environment)
3. [Configuration](#configuration)
4. [Running the Server](#running-the-server)
5. [Font Setup](#font-setup)
6. [Linux / Docker Deployment](#linux--docker-deployment)
7. [Hetzner VPS Deployment](#hetzner-vps-deployment)
8. [Multi-User Considerations](#multi-user-considerations)
9. [Troubleshooting](#troubleshooting)

---

## System Dependencies

### FFmpeg

FFmpeg is required for media conversion (extracting audio, burning captions into video).

- **Windows**: Download from https://ffmpeg.org/download.html and add to `PATH`.
- **Linux (Debian/Ubuntu)**:
  ```bash
  sudo apt update && sudo apt install -y ffmpeg
  ```
- **Verify**: `ffmpeg -version`

### Python

Python 3.10 or newer is required.

- **Windows**: Install from https://python.org or use the bundled `.venv`.
- **Linux**:
  ```bash
  sudo apt install -y python3 python3-pip python3-venv
  ```

### CUDA (optional)

`faster-whisper` uses CTranslate2 under the hood. It runs on CPU by default but benefits significantly from a CUDA-capable GPU. If deploying on a GPU server:

```bash
# Install CUDA toolkit (version 11.x or 12.x depending on your torch build)
# See https://developer.nvidia.com/cuda-downloads
```

If no GPU is available, transcription will fall back to CPU automatically (slower but functional).

---

## Python Environment

### Install from requirements.txt

```bash
python3 -m venv .venv
source .venv/bin/activate        # Linux/macOS
# .venv\Scripts\activate          # Windows

pip install -r requirements.txt
```

### Dependencies

| Package | Purpose |
|---------|---------|
| `fastapi` | Web framework (API + static files) |
| `uvicorn` | ASGI server |
| `jinja2` | Template rendering (unused currently, but required by FastAPI) |
| `faster-whisper` | Speech-to-text with word-level timestamps |
| `ffmpeg-python` | Python bindings for FFmpeg |
| `torch` | Required by faster-whisper's CTranslate2 backend |
| `Pillow` | Caption rendering (single engine for preview + export) |

---

## Configuration

All configuration is via environment variables with sensible defaults:

| Variable | Default | Description |
|----------|---------|-------------|
| `DESCRIPT_CLONE_HOST` | `127.0.0.1` | Bind address. Set to `0.0.0.0` for remote access. |
| `DESCRIPT_CLONE_PORT` | `8008` | HTTP port. |
| `DESCRIPT_CLONE_MODEL` | `small` | Whisper model size (`tiny`, `base`, `small`, `medium`, `large-v3`). |
| `DESCRIPT_CLONE_MODEL_PATH` | *(auto-download)* | Local path to a pre-downloaded model directory. |

Example `.env` file (load with your process manager or `export` manually):

```bash
DESCRIPT_CLONE_HOST=0.0.0.0
DESCRIPT_CLONE_PORT=8008
DESCRIPT_CLONE_MODEL=medium
```

---

## Running the Server

### Windows

Double-click `start_server.bat`, or run manually:

```powershell
.\.venv\Scripts\python.exe run.py
```

### Linux

```bash
source .venv/bin/activate
python run.py
```

Then open `http://<host>:8008` in a browser.

---

## Font Setup

### The Problem

The caption rendering engine uses **Pillow/FreeType** and needs access to `.ttf` / `.otf` font files on disk. The current font resolution code (`app/captions.py`) uses the **Windows font registry** (`winreg`) to look up font files by family name:

```python
try:
    import winreg
except ImportError:
    winreg = None  # Will be None on Linux/macOS
```

The registry path queried is:
```
HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts
```

**This will not work on Linux.** When `winreg` is `None`, the font lookup returns no results, and caption rendering will fall back to Pillow's default font (tiny bitmap, not usable for captions).

### Required Changes for Linux Deployment

The font resolution system needs to be adapted. Two approaches:

#### Option A: fontconfig (recommended for Linux)

Use `fc-match` or the `fontconfig` Python bindings to resolve font families:

```bash
# Install fontconfig
sudo apt install -y fontconfig

# Verify
fc-match "Arial"
# Should output something like: Arial.ttf: "Arial" "Regular"
```

The code in `app/captions.py` (`font_registry_entries_for_family()` and related functions) would need a Linux branch that shells out to `fc-match` or uses a fontconfig binding.

#### Option B: Bundled fonts directory

Place `.ttf` files in a `fonts/` directory within the project and modify the font resolution to search there first:

```bash
mkdir -p fonts/
# Copy desired .ttf/.otf files into fonts/
```

This is simpler and avoids system font dependency entirely. Recommended for Docker deployments.

### Installing Common Fonts on Linux

```bash
# Microsoft core fonts (Arial, Times New Roman, etc.)
sudo apt install -y ttf-mscorefonts-installer

# Google fonts (Roboto, Open Sans, etc.)
sudo apt install -y fonts-roboto fonts-open-sans

# General font packages
sudo apt install -y fonts-liberation fonts-dejavu-core

# Rebuild font cache
fc-cache -fv
```

---

## Linux / Docker Deployment

### Dockerfile

```dockerfile
FROM python:3.11-slim

# System dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    fontconfig \
    fonts-liberation \
    fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*

# Optional: Microsoft fonts (requires accepting EULA)
# RUN echo "ttf-mscorefonts-installer msttcorefonts/accepted-mscorefonts-eula select true" \
#     | debconf-set-selections && apt-get install -y ttf-mscorefonts-installer

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Create data directory
RUN mkdir -p data/projects

ENV DESCRIPT_CLONE_HOST=0.0.0.0
ENV DESCRIPT_CLONE_PORT=8008
ENV DESCRIPT_CLONE_MODEL=small

EXPOSE 8008

CMD ["python", "run.py"]
```

### docker-compose.yml

```yaml
version: "3.9"

services:
  app:
    build: .
    ports:
      - "8008:8008"
    volumes:
      - ./data:/app/data          # Persist projects across restarts
      - ./fonts:/app/fonts        # Optional: bundled fonts
    environment:
      - DESCRIPT_CLONE_HOST=0.0.0.0
      - DESCRIPT_CLONE_MODEL=small
    restart: unless-stopped
```

### Build and run

```bash
docker compose build
docker compose up -d
```

### Important: Font resolution must be adapted

Before deploying on Linux/Docker, the font resolution code in `app/captions.py` **must be modified** to support non-Windows font lookup (see [Font Setup](#font-setup) above). Without this change, all captions will render with Pillow's default bitmap font.

---

## Hetzner VPS Deployment

### Recommended Server Specs

| Tier | vCPUs | RAM | Use Case |
|------|-------|-----|----------|
| CX22 | 2 | 4 GB | 1-2 concurrent users, `tiny`/`base` model |
| CX32 | 4 | 8 GB | 2-4 concurrent users, `small` model |
| CX42 | 8 | 16 GB | 4-8 concurrent users, `medium` model |
| CCX33 (dedicated) | 8 | 32 GB | Heavy use, `large-v3` model |

Transcription is CPU-intensive. A dedicated-CPU plan (CCX series) or a GPU server (GX series) is recommended for production use with the `medium` or `large-v3` models.

### Basic Setup

```bash
# SSH into server
ssh root@<your-server-ip>

# Install Docker
curl -fsSL https://get.docker.com | sh

# Clone repo
git clone <your-repo-url> /opt/descript-clone
cd /opt/descript-clone

# Configure
cp .env.example .env   # Edit as needed

# Build and start
docker compose up -d
```

### Reverse Proxy with nginx

For HTTPS and clean URLs, put nginx in front:

```nginx
server {
    listen 80;
    server_name captions.yourdomain.com;

    # Redirect to HTTPS
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name captions.yourdomain.com;

    ssl_certificate     /etc/letsencrypt/live/captions.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/captions.yourdomain.com/privkey.pem;

    client_max_body_size 2G;  # Allow large video uploads

    location / {
        proxy_pass http://127.0.0.1:8008;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # WebSocket support (if needed later)
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

### SSL with Let's Encrypt

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d captions.yourdomain.com
```

---

## Multi-User Considerations

The current prototype is designed as a **single-user local tool**. To support multiple users on a shared server, the following areas need attention:

### Storage Isolation

Currently all projects are stored under `data/projects/` with auto-generated UUIDs. There is no concept of user ownership. For multi-user:

- Add user authentication (even basic HTTP auth).
- Namespace project directories by user ID.
- Restrict API access to a user's own projects.

### Concurrent Transcription

`faster-whisper` loads the model into memory once and processes requests sequentially. Multiple simultaneous uploads will queue up. Options:

- Run multiple worker processes (increases RAM usage — each model instance is 500MB–3GB depending on size).
- Use a task queue (Celery, RQ) to process transcriptions asynchronously.

### Upload Limits

Large video files need disk space and time to process:

- Set `client_max_body_size` in nginx (shown above).
- Consider adding upload size limits in the FastAPI app.
- Monitor disk usage — transcription creates temporary WAV files.

### Preview Frame Cache

The server-side preview cache (`_preview_cache` in `captions.py`) is a global in-memory dict (max 64 entries). For multi-user, consider:

- Per-project cache namespacing (already done via chunk_id).
- Increasing cache size or using an LRU eviction policy.
- Adding cache expiration for idle projects.

---

## Troubleshooting

### "No module named 'app'"

Make sure you run from the project root directory, not from inside `app/`.

### Captions render with tiny bitmap font

Font resolution failed. On Linux, this means `winreg` is unavailable and the font lookup returned nothing. See [Font Setup](#font-setup) — you need to adapt the font resolution code or bundle fonts.

### Export hangs indefinitely

The export process pipes Pillow-rendered frames to FFmpeg via stdin. If FFmpeg's stderr buffer fills up, it causes a deadlock. This was fixed with a background thread draining stderr. If you're on an older version, pull the latest code.

### FFmpeg not found

Ensure `ffmpeg` is on `PATH`:

```bash
which ffmpeg    # Linux
where ffmpeg    # Windows
```

### Model download is slow / fails

`faster-whisper` downloads the Whisper model on first run. Set `DESCRIPT_CLONE_MODEL_PATH` to point to a pre-downloaded model directory to skip this.

### High memory usage

| Model | ~RAM |
|-------|------|
| `tiny` | ~500 MB |
| `base` | ~700 MB |
| `small` | ~1.2 GB |
| `medium` | ~2.5 GB |
| `large-v3` | ~4 GB |

These are approximate and include the CTranslate2 runtime. Reduce model size if memory is constrained.
