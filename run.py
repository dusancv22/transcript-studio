from __future__ import annotations

import uvicorn

from app.config import DEFAULT_HOST, DEFAULT_PORT


def main() -> None:
    uvicorn.run("app.main:app", host=DEFAULT_HOST, port=DEFAULT_PORT, reload=False)


if __name__ == "__main__":
    main()
