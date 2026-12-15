"""`install.sh --profile NAME`: install into one bot — the one made the orchestrator — without typing its path.

The orchestrator's backend lives in ONE bot (profile); the desktop half is app-wide. So the installer must be
able to aim at a bot by name, the way Hermes lays bots out (`default` is the root home, any other name is
`<root>/profiles/NAME`), and refuse what it cannot resolve instead of creating a directory that is not a bot.
"""
from __future__ import annotations

import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

from _support import REPO


@unittest.skipUnless(shutil.which("bash"), "install.sh is a POSIX shell script (README: Linux/macOS, or WSL/Git Bash on Windows); on native Windows the plugin installs with hermes plugins install")
class InstallIntoABot(unittest.TestCase):
    def setUp(self) -> None:
        self.home = Path(tempfile.mkdtemp(prefix="hermes-orchestrator-inst-"))
        (self.home / ".hermes" / "profiles" / "alpha").mkdir(parents=True)
        self.addCleanup(shutil.rmtree, self.home, True)

    def run_install(self, *args: str, hermes_home: str = "") -> subprocess.CompletedProcess:
        env = {k: v for k, v in os.environ.items() if not k.startswith("HERMES_")}
        env.update(HOME=str(self.home))
        if hermes_home:
            env["HERMES_HOME"] = hermes_home
        return subprocess.run(["bash", str(REPO / "install.sh"), *args], env=env, capture_output=True, text=True, encoding="utf-8", errors="replace",
                              timeout=60, cwd=REPO)

    def test_a_named_bot_resolves_under_profiles(self) -> None:
        out = self.run_install("--profile", "alpha", "--print-home")
        self.assertEqual(out.returncode, 0, out.stderr)
        self.assertEqual(out.stdout.strip(), str(self.home / ".hermes" / "profiles" / "alpha"))

    def test_default_is_the_root_home_even_from_inside_a_bots_shell(self) -> None:
        out = self.run_install("--profile=default", "--print-home",
                               hermes_home=str(self.home / ".hermes" / "profiles" / "alpha"))
        self.assertEqual(out.returncode, 0, out.stderr)
        self.assertEqual(out.stdout.strip(), str(self.home / ".hermes"))

    def test_an_unknown_bot_is_refused_and_nothing_is_created(self) -> None:
        out = self.run_install("--profile", "ghost")
        self.assertNotEqual(out.returncode, 0)
        self.assertIn('no bot "ghost"', out.stderr)
        self.assertFalse((self.home / ".hermes" / "profiles" / "ghost").exists())

    def test_a_path_is_not_a_bot_name(self) -> None:
        for name in ("../x", "a/b", "-rf"):
            with self.subTest(name=name):
                out = self.run_install("--profile", name, "--dry-run")
                self.assertNotEqual(out.returncode, 0)

    def checkout(self, *, with_pane: bool) -> Path:
        """A checkout of its own: the installer, its file set and the backend — and, when asked, a built pane.

        Whether the developer happened to build ``desktop/dist`` must not decide what this test proves: CI's
        backend job builds no pane, and the test that assumed one failed there for every release since 0.5.21."""
        root = self.home / ("checkout-with-pane" if with_pane else "checkout")
        root.mkdir()
        for name in ("install.sh", "plugin-files.json"):
            shutil.copy2(REPO / name, root / name)
        shutil.copytree(REPO / "backend", root / "backend", ignore=shutil.ignore_patterns("__pycache__"))
        if with_pane:
            (root / "desktop" / "dist").mkdir(parents=True)
            (root / "desktop" / "dist" / "plugin.js").write_text("// built pane stand-in\n", encoding="utf-8")
        return root

    def install_from(self, root: Path, *args: str) -> subprocess.CompletedProcess:
        env = {k: v for k, v in os.environ.items() if not k.startswith("HERMES_")}
        env.update(HOME=str(self.home))
        command = ["bash", str(root / "install.sh"), *args]
        return subprocess.run(command, env=env, capture_output=True, text=True, encoding="utf-8", errors="replace",
                              timeout=60, cwd=root)

    def test_the_backend_lands_in_the_bot_and_the_desktop_half_at_the_app_root(self) -> None:
        out = self.install_from(self.checkout(with_pane=True), "--profile", "alpha")
        self.assertEqual(out.returncode, 0, out.stderr)
        root = self.home / ".hermes"
        self.assertTrue((root / "profiles" / "alpha" / "plugins" / "hermes-orchestrator" / "plugin.yaml").is_file())
        self.assertFalse((root / "plugins" / "hermes-orchestrator").exists())
        # The pane extends the app, not one bot: it goes to the app root, never into the profile.
        pane = root / "desktop-plugins" / "hermes-orchestrator" / "plugin.js"
        self.assertEqual(pane.read_text(encoding="utf-8-sig"), "// built pane stand-in\n")
        self.assertFalse((root / "profiles" / "alpha" / "desktop-plugins").exists())
        self.assertIn("hermes --profile alpha plugins enable hermes-orchestrator", out.stdout)
        self.assertIn("Settings ▸ Plugins ▸ Orchestrator", out.stdout)

    def test_a_checkout_without_the_built_pane_says_the_tab_will_not_appear(self) -> None:
        # A git clone has no build output (desktop/dist is ignored): the backend installs, the pane cannot, and
        # the closing lines must not send the person to a Settings page that will not exist.
        out = self.install_from(self.checkout(with_pane=False), "--profile", "alpha")
        self.assertEqual(out.returncode, 0, out.stderr)
        self.assertIn("Desktop half: NOT installed", out.stdout)
        self.assertIn("will NOT appear yet", out.stdout)
        self.assertNotIn("pick the orchestrator", out.stdout)
        self.assertFalse((self.home / ".hermes" / "desktop-plugins").exists())

if __name__ == "__main__":
    unittest.main()
