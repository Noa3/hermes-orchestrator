"""The installer's whole life: repair, update, check and uninstall (MASTER_ROADMAP M102-2).

`install.sh` copied the file set and nothing else: a broken install could only be repaired by guessing, an update
left behind whatever an earlier version shipped and this one does not, and there was no uninstall at all. Now:

* ``--check`` compares every installed file with this checkout and says what is missing or changed;
* a re-run repairs a broken install (it rewrites the whole set);
* an install records what it wrote (``.orchestrator-install.json`` in the plugin folder), so the next one removes
  exactly the files the new version no longer ships — and, for an install made before the record existed, names
  leftovers instead of deleting files it cannot prove are its own;
* ``--uninstall`` removes the plugin's files and keeps its data (plans, history, backups) unless
  ``--purge-data`` is given; the app-wide pane stays while another bot still has the backend. It changes no Hermes
  configuration and says what remains for a person (disable the plugin, reload, the advisor routine).
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

from _support import REPO

ID = "hermes-orchestrator"


@unittest.skipUnless(shutil.which("bash"), "install.sh is a POSIX shell script (README: Linux/macOS, or WSL/Git Bash "
                     "on Windows); on native Windows the plugin installs with hermes plugins install")
class InstallerLifecycle(unittest.TestCase):
    def setUp(self) -> None:
        self.home = Path(tempfile.mkdtemp(prefix="hermes-orchestrator-life-"))
        self.root = self.home / ".hermes"
        (self.root / "profiles" / "alpha").mkdir(parents=True)
        self.addCleanup(shutil.rmtree, self.home, True)
        self.alpha = self.root / "profiles" / "alpha"
        self.plugin = self.alpha / "plugins" / ID
        self.pane = self.root / "desktop-plugins" / ID / "plugin.js"
        self.data = self.alpha / "plugin-data" / ID

    def checkout(self, name: str = "checkout", *, extra: dict[str, str] | None = None) -> Path:
        """A checkout of its own with a built-pane stand-in; ``extra`` adds files to its file set."""
        root = self.home / name
        root.mkdir()
        shutil.copy2(REPO / "install.sh", root / "install.sh")
        shutil.copytree(REPO / "backend", root / "backend", ignore=shutil.ignore_patterns("__pycache__"))
        manifest = json.loads((REPO / "plugin-files.json").read_text(encoding="utf-8-sig"))
        for dest, text in (extra or {}).items():
            (root / "backend" / dest).write_text(text, encoding="utf-8")
            manifest["files"].append({"source": f"backend/{dest}", "dest": dest})
        (root / "plugin-files.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
        (root / "desktop" / "dist").mkdir(parents=True)
        (root / "desktop" / "dist" / "plugin.js").write_text("// built pane stand-in\n", encoding="utf-8")
        return root

    def run_sh(self, root: Path, *args: str) -> subprocess.CompletedProcess:
        env = {k: v for k, v in os.environ.items() if not k.startswith("HERMES_")}
        env.update(HOME=str(self.home))
        return subprocess.run(["bash", str(root / "install.sh"), *args], env=env, capture_output=True, text=True, encoding="utf-8",
                              errors="replace", timeout=60, cwd=root)

    def ok(self, root: Path, *args: str) -> subprocess.CompletedProcess:
        out = self.run_sh(root, *args)
        self.assertEqual(out.returncode, 0, out.stdout + out.stderr)
        return out

    def seed_data(self) -> Path:
        self.data.mkdir(parents=True)
        db = self.data / "data.db"
        db.write_text("plans and history\n", encoding="utf-8")
        return db

    # --- check and repair -------------------------------------------------------------------------------------
    def test_check_names_what_is_broken_and_a_reinstall_repairs_it(self) -> None:
        co = self.checkout()
        self.ok(co, "--profile", "alpha")
        self.assertIn("intact", self.ok(co, "--profile", "alpha", "--check").stdout)
        (self.plugin / "orchestrator" / "views.py").unlink()
        with (self.plugin / "orchestrator" / "actions.py").open("a", encoding="utf-8") as fh:
            fh.write("# edited by hand\n")
        broken = self.run_sh(co, "--profile", "alpha", "--check")
        self.assertNotEqual(broken.returncode, 0)
        self.assertIn("missing  orchestrator/views.py", broken.stdout)
        self.assertIn("differs  orchestrator/actions.py", broken.stdout)
        self.ok(co, "--profile", "alpha")
        self.assertIn("intact", self.ok(co, "--profile", "alpha", "--check").stdout)

    def test_check_on_a_bot_without_the_plugin_says_so(self) -> None:
        out = self.run_sh(self.checkout(), "--profile", "alpha", "--check")
        self.assertNotEqual(out.returncode, 0)
        self.assertIn("not installed", out.stdout)

    # --- update -----------------------------------------------------------------------------------------------
    def test_an_update_removes_what_the_new_version_no_longer_ships_and_keeps_the_data(self) -> None:
        old = self.checkout("old", extra={"orchestrator/retired.py": "# shipped by an earlier version\n"})
        self.ok(old, "--profile", "alpha")
        self.assertTrue((self.plugin / "orchestrator" / "retired.py").is_file())
        db = self.seed_data()
        out = self.ok(self.checkout("new"), "--profile", "alpha")
        self.assertFalse((self.plugin / "orchestrator" / "retired.py").exists(), out.stdout)
        self.assertIn("removed        orchestrator/retired.py", out.stdout)
        self.assertEqual(db.read_text(encoding="utf-8-sig"), "plans and history\n", "an update never touches the data")
        record = json.loads((self.plugin / ".orchestrator-install.json").read_text(encoding="utf-8-sig"))
        self.assertNotIn("orchestrator/retired.py", record["files"])
        self.assertIn("orchestrator/actions.py", record["files"])

    def test_an_install_without_a_record_names_leftovers_and_deletes_nothing(self) -> None:
        co = self.checkout()
        self.ok(co, "--profile", "alpha")
        (self.plugin / ".orchestrator-install.json").unlink()  # as an install made before 1.0.2 left it
        stray = self.plugin / "orchestrator" / "stray.py"
        stray.write_text("# whose?\n", encoding="utf-8")
        out = self.ok(co, "--profile", "alpha")
        self.assertTrue(stray.is_file(), "a file the installer cannot prove it wrote is not deleted")
        self.assertIn("orchestrator/stray.py", out.stdout)
        self.assertIn("not part of this version", out.stdout)

    # --- uninstall --------------------------------------------------------------------------------------------
    def test_uninstall_removes_the_plugin_and_the_tab_and_keeps_the_data(self) -> None:
        co = self.checkout()
        self.ok(co, "--profile", "alpha")
        db = self.seed_data()
        out = self.ok(co, "--profile", "alpha", "--uninstall")
        self.assertFalse(self.plugin.exists(), out.stdout)
        self.assertFalse(self.pane.exists(), "no bot has the backend any more, so the tab goes too")
        self.assertEqual(db.read_text(encoding="utf-8-sig"), "plans and history\n")
        self.assertIn(str(self.data), out.stdout)
        self.assertIn("--purge-data", out.stdout)
        self.assertIn("hermes --profile alpha plugins disable hermes-orchestrator", out.stdout)
        self.assertIn("hermes-orchestrator-advisor", out.stdout)

    def test_the_tab_stays_while_another_bot_still_has_the_backend(self) -> None:
        co = self.checkout()
        self.ok(co, "--profile", "alpha")
        self.ok(co, "--profile", "default")
        out = self.ok(co, "--profile", "alpha", "--uninstall")
        self.assertFalse(self.plugin.exists())
        self.assertTrue(self.pane.is_file(), out.stdout)
        self.assertIn(str(self.root / "plugins" / ID), out.stdout)

    def test_purge_data_removes_the_data_too(self) -> None:
        co = self.checkout()
        self.ok(co, "--profile", "alpha")
        self.seed_data()
        self.ok(co, "--profile", "alpha", "--uninstall", "--purge-data")
        self.assertFalse(self.data.exists())

    def test_uninstall_keeps_files_it_did_not_install(self) -> None:
        co = self.checkout()
        self.ok(co, "--profile", "alpha")
        mine = self.plugin / "my-notes.txt"
        mine.write_text("mine\n", encoding="utf-8")
        out = self.ok(co, "--profile", "alpha", "--uninstall")
        self.assertTrue(mine.is_file())
        self.assertFalse((self.plugin / "orchestrator" / "actions.py").exists())
        self.assertIn("my-notes.txt", out.stdout)

    def test_uninstall_dry_run_writes_nothing(self) -> None:
        co = self.checkout()
        self.ok(co, "--profile", "alpha")
        self.seed_data()
        before = sorted(str(p) for p in self.root.rglob("*"))
        out = self.ok(co, "--profile", "alpha", "--uninstall", "--purge-data", "--dry-run")
        self.assertEqual(sorted(str(p) for p in self.root.rglob("*")), before)
        self.assertIn("would remove", out.stdout)

    def test_uninstall_where_nothing_is_installed_says_so(self) -> None:
        out = self.ok(self.checkout(), "--profile", "alpha", "--uninstall")
        self.assertIn("nothing to remove", out.stdout)


if __name__ == "__main__":
    unittest.main()
