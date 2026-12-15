"""Release hygiene (1.0.0 R11): what ships and what a stranger runs carries nobody's machine.

The release package holds no home directory, no private-network address and no mail address; the check scripts
do not default to one person's model, port or VM — a model is used only when it is named, and a VM is named by the
person running the check."""

from __future__ import annotations

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HOME_DIR = re.compile(r"/home/(?!someone\b|user\b)[a-z][a-z0-9_-]*/")
PRIVATE_NET = re.compile(r"\b(?:192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b")
MAIL = re.compile(r"\b[\w.+-]+@[\w-]+\.[a-z]{2,}\b", re.I)
DEFAULTED = re.compile(r'(MODEL|MODEL_PORT|WIN_VM_DIR|WIN_USER)="\$\{\1:-[^}]')


def shipped() -> list[Path]:
    return [p for p in (ROOT / "release").rglob("*") if p.is_file() and p.suffix in {".py", ".js", ".json", ".yaml", ".md", ".txt", ".toml"}]


class ReleaseHygiene(unittest.TestCase):

    def test_the_release_names_no_home_directory_private_address_or_mail(self) -> None:
        files = shipped()
        self.assertTrue(files, "the release directory is built")
        found = []
        for path in files:
            text = path.read_text(encoding="utf-8-sig", errors="replace")
            for pattern in (HOME_DIR, PRIVATE_NET, MAIL):
                for match in pattern.finditer(text):
                    found.append(f"{path.relative_to(ROOT)}: {match.group(0)}")
        self.assertEqual(found, [])

    def test_the_check_scripts_default_to_nobodys_model_port_or_vm(self) -> None:
        for name in ("check.sh", "check-windows.sh"):
            text = (ROOT / "tools" / "vm" / name).read_text(encoding="utf-8-sig")
            self.assertIsNone(DEFAULTED.search(text), f"{name} defaults {DEFAULTED.search(text)}")
        ps1 = (ROOT / "tools" / "vm" / "check-windows.ps1").read_text(encoding="utf-8-sig")
        self.assertNotRegex(ps1, r"\[string\]\$Model = '[^']")

    def test_the_guard_would_have_caught_what_it_guards(self) -> None:
        self.assertTrue(DEFAULTED.search('MODEL="${MODEL:-some-model}"'))
        self.assertTrue(HOME_DIR.search("see /home/alice/.hermes/x"))
        self.assertIsNone(HOME_DIR.search("/home/someone/private"))
        self.assertTrue(PRIVATE_NET.search("http://192.168.1.10:9000"))
        self.assertIsNone(PRIVATE_NET.search("10.0.2.2"))


if __name__ == "__main__":
    unittest.main()
