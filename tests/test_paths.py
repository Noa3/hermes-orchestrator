"""Where our state lives: an explicit override always wins, even when the host's storage helper is importable.

Seen while building the browser harness: the README promises "override with HERMES_ORCHESTRATOR_DATA", but the
resolver asked the host first and used the env var only when the host module was missing. In any Python that
can import Hermes — the gateway, or a developer shell inside Hermes' venv — the override was silently ignored,
and a dev server meant to run on a scratch database wrote into the active profile's real one instead.
"""
from __future__ import annotations

import os
import sys
import tempfile
import types
import unittest
from pathlib import Path

import _support  # noqa: F401  (must be imported first: sets HERMES_ORCHESTRATOR_DATA)

from orchestrator import paths


class HostStorageImportable(unittest.TestCase):
    """Plant a working `plugins.plugin_storage`, as inside Hermes' own venv."""

    def setUp(self) -> None:
        self.host_dir = Path(tempfile.mkdtemp(prefix="host-plugin-data-"))
        storage = types.ModuleType("plugins.plugin_storage")
        storage.plugin_data_dir = lambda plugin_id: str(self.host_dir / plugin_id)  # type: ignore[attr-defined]
        package = types.ModuleType("plugins")
        package.plugin_storage = storage  # type: ignore[attr-defined]
        for name, module in (("plugins", package), ("plugins.plugin_storage", storage)):
            self.addCleanup(self._restore, name, sys.modules.get(name))
            sys.modules[name] = module
        self.addCleanup(self._restore_env, os.environ.get("HERMES_ORCHESTRATOR_DATA"))

    @staticmethod
    def _restore(name: str, previous: object) -> None:
        if previous is None:
            sys.modules.pop(name, None)
        else:
            sys.modules[name] = previous  # type: ignore[assignment]

    @staticmethod
    def _restore_env(previous: str | None) -> None:
        if previous is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = previous

    def test_an_explicit_override_wins_over_the_host(self) -> None:
        scratch = tempfile.mkdtemp(prefix="override-")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = scratch
        where, provenance = paths.resolve_data_dir()
        self.assertEqual(where, Path(scratch))
        self.assertTrue(provenance.startswith("override:"), provenance)

    def test_without_an_override_the_host_decides(self) -> None:
        os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        where, provenance = paths.resolve_data_dir()
        self.assertEqual(where, self.host_dir / "hermes-orchestrator")
        self.assertTrue(provenance.startswith("host:"), provenance)

    def test_a_blank_override_is_no_override(self) -> None:
        os.environ["HERMES_ORCHESTRATOR_DATA"] = "   "
        _, provenance = paths.resolve_data_dir()
        self.assertTrue(provenance.startswith("host:"), provenance)

    def test_the_connection_opens_the_override_file_not_the_hosts(self) -> None:
        from orchestrator import db

        opened: list[str] = []
        storage = sys.modules["plugins.plugin_storage"]
        storage.plugin_db = lambda *a, **k: opened.append("host") or (_ for _ in ()).throw(  # type: ignore[attr-defined]
            AssertionError("the host database was opened despite an explicit override"))
        scratch = Path(tempfile.mkdtemp(prefix="override-db-"))
        os.environ["HERMES_ORCHESTRATOR_DATA"] = str(scratch)
        conn = db.connect(create=True)
        try:
            self.assertEqual(opened, [])
            self.assertTrue((scratch / "data.db").is_file())
            self.assertTrue(db.provenance()["connection"].startswith("override:"), db.provenance())
        finally:
            conn.close()


if __name__ == "__main__":
    unittest.main()
