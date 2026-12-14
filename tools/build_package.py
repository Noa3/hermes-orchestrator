#!/usr/bin/env python3
"""Assemble the plugin as ONE unified Hermes package, the layout `hermes plugins install` takes.

    python3 tools/build_package.py [--out build/package]

Output: ``<out>/hermes-orchestrator/`` — the agent half exactly as ``plugin-files.json`` lists it (the same
files ``install.sh`` copies), plus the built desktop half as ``desktop/plugin.js``. Hermes treats such a folder
as a unified package: ``hermes --profile <bot> plugins install <git url of it>`` puts the agent half into that
bot, and Hermes Desktop copies ``desktop/`` into the app on its own
(apps/desktop/electron/desktop-plugins-root.ts ``materializeDesktopHalf``; hermes_cli/desktop_plugin_halves.py
``desktop_source``). Nothing here installs anything; it only lays the folder out and checks it is complete.

Build the desktop half first (`npm --prefix desktop run build`): a package without it would install a backend
whose tab never appears, so that is refused.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def build(out_root: Path) -> Path:
    manifest = json.loads((REPO / "plugin-files.json").read_text(encoding="utf-8"))
    plugin_id = manifest["plugin_id"]
    desktop_js = REPO / "desktop" / "dist" / "plugin.js"
    if not desktop_js.is_file():
        raise SystemExit("build_package: desktop/dist/plugin.js is missing — run `npm --prefix desktop run build`")
    target = out_root / plugin_id
    if target.exists():
        shutil.rmtree(target)
    files: list[dict[str, str]] = []
    for entry in manifest["files"]:
        source = REPO / entry["source"]
        dest = target / entry["dest"]
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, dest)
        files.append({"path": entry["dest"], "sha256": sha256(dest)})
    (target / "desktop").mkdir(parents=True, exist_ok=True)
    shutil.copy2(desktop_js, target / "desktop" / "plugin.js")
    files.append({"path": "desktop/plugin.js", "sha256": sha256(target / "desktop" / "plugin.js")})
    (target / "PACKAGE.json").write_text(json.dumps({
        "plugin_id": plugin_id, "version": manifest["version"], "built_by": "tools/build_package.py",
        "files": files}, indent=2) + "\n", encoding="utf-8")
    # Importing the package (`hermes plugins validate` runs register()) leaves bytecode beside it, and Hermes'
    # install scan blocks a source that commits bytecode — so a published package never does.
    (target / ".gitignore").write_text("__pycache__/\n*.py[cod]\n", encoding="utf-8")
    return target


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--out", default=str(REPO / "build" / "package"))
    args = parser.parse_args()
    target = build(Path(args.out).resolve())
    print(f"package: {target}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
