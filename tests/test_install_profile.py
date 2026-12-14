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
        return subprocess.run(["bash", str(REPO / "install.sh"), *args], env=env, capture_output=True, text=True,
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

    def test_the_backend_lands_in_the_bot_and_the_desktop_half_at_the_app_root(self) -> None:
        out = self.run_install("--profile", "alpha")
        self.assertEqual(out.returncode, 0, out.stderr)
        self.assertTrue((self.home / ".hermes" / "profiles" / "alpha" / "plugins" / "hermes-orchestrator"
                         / "plugin.yaml").is_file())
        self.assertFalse((self.home / ".hermes" / "plugins" / "hermes-orchestrator").exists())
        self.assertIn("hermes --profile alpha plugins enable hermes-orchestrator", out.stdout)
        self.assertIn("Settings ▸ Plugins ▸ Orchestrator", out.stdout)


if __name__ == "__main__":
    unittest.main()
