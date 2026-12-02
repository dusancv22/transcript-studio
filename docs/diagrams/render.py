"""Render architecture.html to the light and dark PNGs used in the README.

Requirements: Playwright with its Chromium browser.
    python -m pip install playwright
    python -m playwright install chromium

Run from the repository root:
    python docs/diagrams/render.py
"""
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
IMAGES = HERE.parent / "images"


def main() -> None:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for scheme in ("light", "dark"):
            page = browser.new_page(
                viewport={"width": 800, "height": 600},
                device_scale_factor=2,
                color_scheme=scheme,
            )
            page.goto((HERE / "architecture.html").as_uri())
            output = IMAGES / f"architecture-{scheme}.png"
            page.locator("#diagram").screenshot(path=str(output))
            print(f"{output.relative_to(HERE.parents[1])}: {output.stat().st_size / 1000:.0f} KB")
            page.close()
        browser.close()


if __name__ == "__main__":
    main()
