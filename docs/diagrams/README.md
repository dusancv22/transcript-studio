# Diagrams

`architecture.html` is the source of the "How it works" diagram in the main README. It is a single HTML file with CSS and inline SVG, and it has a light and a dark color scheme.

To update the images after editing the HTML, run this from the repository root:

```powershell
python -m pip install playwright
python -m playwright install chromium
python docs/diagrams/render.py
```

The script uses Chromium at device scale factor 2, 800 CSS pixels wide, and writes:

- `docs/images/architecture-light.png`
- `docs/images/architecture-dark.png`

Icons are from [Lucide](https://lucide.dev), used under the ISC license.
