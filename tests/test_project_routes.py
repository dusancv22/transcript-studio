from __future__ import annotations

import inspect
import tempfile
import unittest
from pathlib import Path
from typing import get_type_hints
from unittest.mock import patch

from fastapi import HTTPException
from fastapi.routing import APIRoute
from pydantic import BaseModel

from app import main
from app.project_store import ProjectStore


def project_routes() -> list[APIRoute]:
    return [
        route
        for route in main.app.routes
        if isinstance(route, APIRoute) and "{project_id}" in route.path
    ]


def call_with_project_id(route: APIRoute, project_id: str) -> None:
    """Call a route's function directly, with placeholder values for its other arguments."""
    hints = get_type_hints(route.endpoint)
    arguments = {}
    for name in inspect.signature(route.endpoint).parameters:
        hint = hints.get(name)
        if name == "project_id":
            arguments[name] = project_id
        elif inspect.isclass(hint) and issubclass(hint, BaseModel):
            arguments[name] = hint.model_construct()
        else:
            arguments[name] = "placeholder"
    route.endpoint(**arguments)


class MissingProjectTests(unittest.TestCase):
    def setUp(self) -> None:
        temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(temp_dir.cleanup)
        store_patch = patch.object(main, "store", ProjectStore(Path(temp_dir.name)))
        store_patch.start()
        self.addCleanup(store_patch.stop)

    def test_routes_with_a_project_id_were_found(self) -> None:
        self.assertGreaterEqual(len(project_routes()), 10)

    def test_missing_or_invalid_project_gives_404_on_every_route(self) -> None:
        for route in project_routes():
            for project_id in ("proj_missing", r"..\outside", "../outside"):
                with self.subTest(route=f"{sorted(route.methods)} {route.path}", project_id=project_id):
                    with self.assertRaises(HTTPException) as caught:
                        call_with_project_id(route, project_id)
                    self.assertEqual(caught.exception.status_code, 404)
                    self.assertEqual(caught.exception.detail, "Project not found.")


if __name__ == "__main__":
    unittest.main()
