"""The unified package (`tools/build_package.py`) is what `hermes plugins install` takes — and nothing else.

A normal Hermes user installs plugins with `hermes --profile <bot> plugins install <git url>`. For that the
plugin must be ONE folder: the agent half at its root, the built pane as `desktop/plugin.js` (Hermes Desktop copies
that half into the app itself). These tests hold the folder to exactly the files `install.sh` ships, plus the pane,
and to what Hermes' own admission checks refuse: undeclared tools or hooks, committed bytecode.
"""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from _support import REPO

sys.path.insert(0, str(REPO / "tools"))
import build_package  # noqa: E402
import gen_manifest  # noqa: E402

sys.path.insert(0, str(REPO / "backend"))
from orchestrator import hooks as hooks_mod  # noqa: E402
from orchestrator import version as version_mod  # noqa: E402
from orchestrator import tools as tools_mod  # noqa: E402


class UnifiedPackage(unittest.TestCase):
    def setUp(self) -> None:
        self.out = Path(tempfile.mkdtemp(prefix="hermes-orchestrator-pkg-"))
        self.addCleanup(shutil.rmtree, self.out, True)
        self.pane = REPO / "desktop" / "dist" / "plugin.js"
        self.made_pane = False
        if not self.pane.is_file():
            # The pane is a build artifact; a stand-in is enough to test the layout.
            self.pane.parent.mkdir(parents=True, exist_ok=True)
            self.pane.write_text("export default {}\n", encoding="utf-8")
            self.made_pane = True
        self.addCleanup(lambda: self.made_pane and self.pane.unlink())

    def test_the_package_is_the_shipped_files_plus_the_pane(self) -> None:
        target = build_package.build(self.out)
        manifest = json.loads((REPO / "plugin-files.json").read_text(encoding="utf-8-sig"))
        expected = {f["dest"] for f in manifest["files"]} | {"desktop/plugin.js", "PACKAGE.json", ".gitignore"}
        actual = {p.relative_to(target).as_posix() for p in target.rglob("*") if p.is_file()}
        self.assertEqual(actual, expected)
        self.assertEqual((target / "desktop" / "plugin.js").read_bytes(), self.pane.read_bytes())

    def test_bytecode_never_ships(self) -> None:
        target = build_package.build(self.out)
        self.assertFalse([p for p in target.rglob("*") if p.suffix in (".pyc", ".pyo") or p.name == "__pycache__"])
        self.assertIn("__pycache__/", (target / ".gitignore").read_text(encoding="utf-8-sig"))

    def test_a_missing_pane_is_refused(self) -> None:
        saved = self.pane.read_bytes()
        self.pane.unlink()
        try:
            with self.assertRaises(SystemExit):
                build_package.build(self.out)
        finally:
            self.pane.write_bytes(saved)

    def test_the_manifest_declares_what_register_registers(self) -> None:
        # `hermes plugins validate` refuses tools and hooks the manifest does not name (plugin_validate.py:537).
        self.assertEqual(gen_manifest.declared_tools(), [name for name, _s, _h in tools_mod.TOOLS])
        # Both registrars: the Kanban mirror (hooks.py) and the chat gate (chat_gate.py, pre_tool_call).
        self.assertEqual(gen_manifest.declared_hooks(), list(hooks_mod.HOOK_KANBAN) + list(version_mod.CHAT_GATE_HOOKS))
        text = (REPO / "backend" / "plugin.yaml").read_text(encoding="utf-8-sig")
        for name in gen_manifest.declared_tools() + gen_manifest.declared_hooks():
            self.assertIn(f"  - {name}\n", text)

    def test_the_committed_release_is_what_a_build_gives(self) -> None:
        # release/ is what a person without Node.js installs (`… plugins install Noa3/hermes-orchestrator#release`).
        # A backend change without `build_package.py --release` would ship last week's plugin to them.
        if self.made_pane:
            self.skipTest("desktop/dist/plugin.js is not built here, so release/desktop/plugin.js cannot be compared")
        self.assertEqual(build_package.stale_files(), [],
                         "release/ is stale — run `python3 tools/build_package.py --release`")

    @unittest.skipUnless(shutil.which("hermes"), "needs the hermes CLI")
    def test_hermes_own_validator_admits_it(self) -> None:
        target = build_package.build(self.out)
        # The validator runs register(), which records `plugin.loaded`: give it a data dir of its own, so it
        # neither lands in the suite's shared test database nor in a real profile's.
        data = self.out / "validator-data"
        data.mkdir()
        env = {**__import__("os").environ, "PYTHONDONTWRITEBYTECODE": "1", "HERMES_ORCHESTRATOR_DATA": str(data)}
        out = subprocess.run(["hermes", "plugins", "validate", str(target)], capture_output=True, text=True, encoding="utf-8", errors="replace",
                             timeout=180, env=env)
        self.assertIn("Validation passed", out.stdout + out.stderr, out.stdout[-2000:] + out.stderr[-2000:])


if __name__ == "__main__":
    unittest.main()
