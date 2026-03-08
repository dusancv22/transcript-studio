"""
Playwright E2E test: verify that selecting a font variant (e.g. Roboto Black
Italic) persistently updates the Pillow-rendered preview frame.

Run:
    python tests/test_font_variant_e2e.py
"""
from __future__ import annotations

import base64
import hashlib
import json
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

SERVER_URL = "http://127.0.0.1:8019"
PROJECT_ID = "proj_cc926754e1aa"


def start_server():
    proc = subprocess.Popen(
        [sys.executable, "run.py"],
        cwd=r"C:\Users\Dusan\source\repos\Descript_clone",
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={**__import__("os").environ, "DESCRIPT_CLONE_PORT": "8019"},
    )
    from urllib.request import urlopen
    from urllib.error import URLError
    for _ in range(30):
        try:
            urlopen(f"{SERVER_URL}/api/projects", timeout=2)
            print("Server is ready.")
            return proc
        except (URLError, ConnectionError, OSError):
            time.sleep(1)
    proc.kill()
    raise RuntimeError("Server failed to start within 30 seconds")


def get_preview_frame_hash(page) -> str | None:
    src = page.evaluate("""() => {
        const img = document.getElementById('captionPreviewFrame');
        if (!img || !img.classList.contains('active')) return null;
        return img.src;
    }""")
    if not src or not src.startswith("data:image/png;base64,"):
        return None
    raw = base64.b64decode(src.split(",", 1)[1])
    return hashlib.sha256(raw).hexdigest()[:16]


def wait_for_preview_frame_change(page, old_hash, timeout_s=10):
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        current = get_preview_frame_hash(page)
        if current is not None and current != old_hash:
            return current
        time.sleep(0.3)
    return get_preview_frame_hash(page)


def run_test():
    server_proc = None
    preview_requests = []

    try:
        server_proc = start_server()

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=False)
            context = browser.new_context(permissions=["local-fonts"])
            page = context.new_page()

            # Intercept preview-frame requests to see what's being sent
            def on_request(request):
                if "preview-frame" in request.url:
                    try:
                        body = json.loads(request.post_data or "{}")
                        variant = body.get("caption_style", {}).get("font_variant", "N/A") if body.get("caption_style") else "no-style"
                        preview_requests.append({
                            "time": time.time(),
                            "variant": variant,
                            "url": request.url,
                        })
                    except Exception:
                        preview_requests.append({"time": time.time(), "error": "parse failed"})

            page.on("request", on_request)

            console_msgs = []
            page.on("console", lambda msg: console_msgs.append(f"[{msg.type}] {msg.text}"))

            # -- Step 1: Load app and project --
            print("\n[1] Loading app and project...")
            page.goto(SERVER_URL)
            page.wait_for_load_state("networkidle")

            project_link = page.locator(f'[data-project-id="{PROJECT_ID}"]')
            if project_link.count() == 0:
                project_link = page.locator(".project-link").first
            project_link.click()

            page.wait_for_function(
                "() => document.getElementById('projectTitle').textContent !== 'No project loaded'",
                timeout=10000,
            )
            print(f"   Project: {page.locator('#projectTitle').text_content()}")

            # Seek video to 2s (ensure we're on a caption chunk)
            page.evaluate("() => { document.getElementById('videoPlayer').currentTime = 2; }")
            time.sleep(0.5)

            # Wait for preview frame
            page.wait_for_function(
                "() => document.getElementById('captionPreviewFrame').classList.contains('active')",
                timeout=10000,
            )
            time.sleep(1.5)

            baseline_hash = get_preview_frame_hash(page)
            print(f"[2] Baseline hash: {baseline_hash}")
            baseline_request_count = len(preview_requests)

            # -- Step 2: Load system fonts --
            print("[3] Loading system fonts...")
            page.click("#loadFontsButton")
            page.wait_for_function(
                "() => document.getElementById('statusPill').textContent.includes('Loaded')",
                timeout=15000,
            )
            print(f"   {page.locator('#statusPill').text_content()}")
            time.sleep(0.5)

            # -- Step 3: Select Roboto family --
            print("[4] Selecting Roboto family...")
            page.click("#fontFamilyTrigger")
            page.wait_for_selector("#fontFamilyMenu:not([hidden])", timeout=3000)
            page.evaluate("""() => {
                const opt = document.querySelector('#fontFamilyMenu [data-font-family="Roboto"]');
                if (opt) opt.scrollIntoView({ block: 'center' });
            }""")
            time.sleep(0.2)
            page.click('#fontFamilyMenu [data-font-family="Roboto"]')

            page.wait_for_function(
                "() => document.getElementById('captionPreviewFrame').classList.contains('active')",
                timeout=10000,
            )
            time.sleep(2)

            roboto_regular_hash = get_preview_frame_hash(page)
            print(f"   Regular hash: {roboto_regular_hash}")
            print(f"   Preview requests so far: {len(preview_requests)}")

            # -- Step 4: Get available variants --
            available_variants = page.evaluate("""() =>
                Array.from(document.querySelectorAll('#fontVariantMenu [data-font-variant]'))
                    .map(o => o.dataset.fontVariant)
            """)
            print(f"[5] Variants: {available_variants[:8]}...")

            target_variant = None
            for candidate in ["Black Italic", "Black", "Bold Italic"]:
                if candidate in available_variants:
                    target_variant = candidate
                    break
            if not target_variant:
                print("   SKIP: No distinct variant")
                return
            print(f"   Target: {target_variant}")

            # -- Step 5: Clear request log and select variant --
            preview_requests.clear()
            print(f"\n[6] Selecting variant '{target_variant}'...")

            page.click("#fontVariantTrigger")
            page.wait_for_selector("#fontVariantMenu:not([hidden])", timeout=3000)
            time.sleep(0.2)
            page.click(f'#fontVariantMenu [data-font-variant="{target_variant}"]')

            # Check form state
            form = page.evaluate("""() => ({
                family: document.getElementById('fontFamilyInput').value,
                variant: document.getElementById('fontVariantInput').value,
            })""")
            print(f"   Form: family='{form['family']}' variant='{form['variant']}'")

            # Wait up to 10s for the preview frame to show a different image
            print("   Waiting for preview frame to change...")
            variant_hash = wait_for_preview_frame_change(page, roboto_regular_hash, timeout_s=10)
            print(f"   Variant hash: {variant_hash}")

            # Show all preview-frame requests that were made
            print(f"   Preview-frame requests after variant click ({len(preview_requests)}):")
            for i, req in enumerate(preview_requests):
                print(f"     [{i}] variant='{req.get('variant')}' t=+{req['time'] - preview_requests[0]['time']:.2f}s")

            # -- Step 6: Direct API test -- call the preview-frame endpoint
            # directly with the variant to confirm server works
            print("\n[7] Direct API test (bypassing frontend)...")
            direct_response = page.evaluate("""async (variant) => {
                const projectId = document.querySelector('[data-project-id]')?.dataset?.projectId
                    || '%s';
                const resp = await fetch(`/api/projects/${projectId}/preview-frame`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        time: 2,
                        caption_style: {
                            font_family: 'Roboto',
                            font_variant: variant,
                            font_size: 56,
                            text_color: '#FFFFFF',
                            active_color: '#FF4F9A',
                            future_color: '#FDECF5',
                            future_opacity: 100,
                            outline_color: '#1B1020',
                            outline_size: 3,
                            shadow_x: 0, shadow_y: 0, shadow_blur: 0,
                            shadow_color: '#000000', shadow_opacity: 42,
                            position: 'bottom',
                            bold: true, italic: false, uppercase: false,
                            max_words_per_caption: 6,
                            max_chars_per_line: 24,
                            max_duration: 2.8,
                            gap_threshold: 0.35,
                            padding_v: 60,
                            box_width_pct: 78,
                            anchor_x_pct: 50,
                            anchor_y_pct: 86,
                        },
                    }),
                });
                const data = await resp.json();
                return { ok: resp.ok, hasImage: !!data.image, imageLen: (data.image || '').length };
            }""" % PROJECT_ID, target_variant)
            print(f"   Direct API response: {direct_response}")

            # Also test with empty variant (Regular) to compare
            direct_regular = page.evaluate("""async () => {
                const resp = await fetch('/api/projects/%s/preview-frame', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        time: 2,
                        caption_style: {
                            font_family: 'Roboto',
                            font_variant: '',
                            font_size: 56,
                            text_color: '#FFFFFF',
                            active_color: '#FF4F9A',
                            future_color: '#FDECF5',
                            future_opacity: 100,
                            outline_color: '#1B1020',
                            outline_size: 3,
                            shadow_x: 0, shadow_y: 0, shadow_blur: 0,
                            shadow_color: '#000000', shadow_opacity: 42,
                            position: 'bottom',
                            bold: true, italic: false, uppercase: false,
                            max_words_per_caption: 6,
                            max_chars_per_line: 24,
                            max_duration: 2.8,
                            gap_threshold: 0.35,
                            padding_v: 60,
                            box_width_pct: 78,
                            anchor_x_pct: 50,
                            anchor_y_pct: 86,
                        },
                    }),
                });
                const data = await resp.json();
                return { ok: resp.ok, hasImage: !!data.image, imageLen: (data.image || '').length };
            }""" % PROJECT_ID)
            print(f"   Regular API response: {direct_regular}")

            same_size = direct_response.get('imageLen') == direct_regular.get('imageLen')
            print(f"   Same image size? {same_size} (variant={direct_response.get('imageLen')}, regular={direct_regular.get('imageLen')})")

            # -- Step 7: Persistence check --
            print("\n[8] Waiting 3 seconds for persistence check...")
            time.sleep(3)
            final_hash = get_preview_frame_hash(page)
            print(f"   Final hash: {final_hash}")

            # -- Results --
            changed = variant_hash != roboto_regular_hash
            persisted = final_hash == variant_hash
            form_ok = form['variant'] == target_variant
            server_ok = direct_response.get('imageLen', 0) != direct_regular.get('imageLen', 0)

            print(f"\n{'='*50}")
            print(f"  Font variant changed in preview:  {'PASS' if changed else 'FAIL'}")
            print(f"  Variant persisted after 3s:       {'PASS' if persisted else 'FAIL'}")
            print(f"  Form value correct:               {'PASS' if form_ok else 'FAIL'}")
            print(f"  Server renders different images:   {'PASS' if server_ok else 'FAIL'}")
            print(f"{'='*50}")

            if console_msgs:
                error_msgs = [m for m in console_msgs if m.startswith("[error]")]
                if error_msgs:
                    print(f"\nConsole errors ({len(error_msgs)}):")
                    for m in error_msgs[:5]:
                        print(f"  {m}")

            time.sleep(2)
            browser.close()

    finally:
        if server_proc:
            server_proc.kill()
            server_proc.wait()
            print("Server stopped.")


if __name__ == "__main__":
    run_test()
