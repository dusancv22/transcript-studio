"""Optional browser check: picking a font variant must change the caption preview.

The script starts the app on its own port, opens a project in Google Chrome,
loads the system fonts, picks a font family and then one of its variants. It
passes if the preview image changes and the new image is still shown a few
seconds later.

It only changes the style controls on the page. It does not save the project.

Requirements:
    - Google Chrome
    - Playwright: python -m pip install playwright
    - at least one imported project with a caption on screen at --time

Run from the project root:
    python scripts/check_font_variant.py
    python scripts/check_font_variant.py --font "Segoe UI" --variant Italic
"""
from __future__ import annotations

import argparse
import json
import socket
import subprocess
import sys
import time
from pathlib import Path
from urllib.request import urlopen

from playwright.sync_api import Page, Response, sync_playwright

REPO_ROOT = Path(__file__).resolve().parents[1]
PORT = 8019
SERVER_URL = f"http://127.0.0.1:{PORT}"


def start_server() -> subprocess.Popen:
    """Start the app on PORT and wait until it answers."""
    # Without this check, the script could test an older copy of the app.
    with socket.socket() as port_check:
        try:
            port_check.bind(("127.0.0.1", PORT))
        except OSError as error:
            raise RuntimeError(f"Port {PORT} is already in use.") from error

    process = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", str(PORT)],
        cwd=REPO_ROOT,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        for _ in range(60):
            if process.poll() is not None:
                raise RuntimeError("The server stopped during startup. Run run.py to see the error.")
            try:
                urlopen(f"{SERVER_URL}/health", timeout=2).close()
                return process
            except OSError:
                time.sleep(0.5)
        raise RuntimeError("The server did not start in time.")
    except BaseException:
        process.kill()
        process.wait()
        raise


def choose_project(requested_id: str | None) -> str:
    """Return the requested project ID, or the most recently updated project."""
    with urlopen(f"{SERVER_URL}/api/projects", timeout=10) as response:
        project_ids = [project["id"] for project in json.load(response)]
    if not project_ids:
        raise RuntimeError("No projects found. Import a video in the app first.")
    if requested_id is None:
        return project_ids[0]
    if requested_id not in project_ids:
        raise RuntimeError(f"Project not found: {requested_id}")
    return requested_id


def click_and_get_preview(page: Page, option: str, font: str, variant: str) -> str:
    """Click a font option and return the preview image drawn for that font and variant."""

    def is_matching_preview(response: Response) -> bool:
        if not response.url.endswith("/preview-frame"):
            return False
        style = response.request.post_data_json["caption_style"]
        return (style["font_family"], style["font_variant"]) == (font, variant)

    with page.expect_response(is_matching_preview, timeout=15000) as response_info:
        page.click(option)
    image = f"data:image/png;base64,{response_info.value.json()['image']}"
    page.wait_for_function(
        "image => document.getElementById('captionPreviewFrame').src === image",
        arg=image,
        timeout=15000,
    )
    return image


def check_variant(page: Page, project_id: str, font: str, variant: str, at_time: float) -> bool:
    """Run the check on an open page, print each result and return True if all pass."""
    page.goto(f"{SERVER_URL}/?project_id={project_id}&debug_time={at_time}")
    page.wait_for_selector("#captionPreviewFrame.active", state="attached", timeout=15000)

    built_in_fonts = page.locator("#fontFamilyMenu [data-font-family]").count()
    page.click("#loadFontsButton")
    page.wait_for_function(
        "count => document.querySelectorAll('#fontFamilyMenu [data-font-family]').length > count",
        arg=built_in_fonts,
        timeout=15000,
    )

    page.click("#fontFamilyTrigger")
    family_option = f'#fontFamilyMenu [data-font-family="{font}"]'
    family_image = click_and_get_preview(page, family_option, font, "")

    page.click("#fontVariantTrigger")
    variant_option = f'#fontVariantMenu [data-font-variant="{variant}"]'
    variant_image = click_and_get_preview(page, variant_option, font, variant)

    page.wait_for_timeout(3000)
    final_image = page.get_attribute("#captionPreviewFrame", "src")

    results = {
        "The form uses the chosen variant": page.input_value("#fontVariantInput") == variant,
        "The preview changed": variant_image != family_image,
        "The new preview stayed on screen": final_image == variant_image,
    }
    for label, passed in results.items():
        print(f"{'PASS' if passed else 'FAIL'}  {label}")
    return all(results.values())


def main() -> int:
    parser = argparse.ArgumentParser(description="Check that font variants update the caption preview.")
    parser.add_argument("--project", help="project ID (default: the most recently updated project)")
    parser.add_argument("--font", default="Arial", help="installed font family (default: Arial)")
    parser.add_argument("--variant", default="Bold Italic", help="variant to pick (default: Bold Italic)")
    parser.add_argument("--time", type=float, default=2.5, help="video time in seconds (default: 2.5)")
    args = parser.parse_args()
    if args.variant == "Regular":
        parser.error("choose a variant other than Regular, which is the starting point")

    server = start_server()
    try:
        project_id = choose_project(args.project)
        with sync_playwright() as playwright:
            # Chrome, not Playwright's Chromium, which cannot play H.264 video.
            browser = playwright.chromium.launch(channel="chrome", headless=False)
            context = browser.new_context(permissions=["local-fonts"])
            passed = check_variant(context.new_page(), project_id, args.font, args.variant, args.time)
            browser.close()
    finally:
        server.kill()
        server.wait()
    return 0 if passed else 1


if __name__ == "__main__":
    sys.exit(main())
