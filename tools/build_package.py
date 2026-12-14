#!/usr/bin/env python3
"""Assemble the plugin as ONE unified Hermes package, the layout `hermes plugins install` takes.

    python3 tools/build_package.py [--out build/package]   # → <out>/hermes-orchestrator/
    python3 tools/build_package.py --release               # → release/  (committed: what users install)
    python3 tools/build_package.py --release --check       # exit 1 if release/ is not what a build gives

The package is the agent half exactly as ``plugin-files.json`` lists it (the same files ``install.sh`` copies),
plus the built desktop half as ``desktop/plugin.js``. Hermes treats such a folder as a unified package:
``hermes --profile <bot> plugins install <git url>[#subdir]`` puts the agent half into that bot (named by
``plugin.yaml``, not by the folder — hermes_cli/plugins_cmd_install.py:542), and Hermes Desktop copies
``desktop/`` into the app itself (apps/desktop/electron/desktop-plugins-root.ts ``materializeDesktopHalf``),
where it starts switched off until the person turns it on (Hermes Market ▸ Installed).

``release/`` is that package, committed, so a person without Node.js can install from the repository:
``hermes --profile alpha plugins install Noa3/hermes-orchestrator#release``. ``--check`` keeps it honest the way
``gen_manifest.py --check`` keeps the manifests honest.

Build the desktop half first (`npm --prefix desktop run build`): a package without it would install a backend
whose tab never appears, so that is refused.
"""
from __future__ import annotations

import argparse
import filecmp
import hashlib
import json
import shutil
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
RELEASE_DIR = REPO / "release"
GITIGNORE = "__pycache__/\n*.py[cod]\n"


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _lay_out(target: Path) -> Path:
    """Write the package into exactly ``target`` (replacing it)."""
    manifest = json.loads((REPO / "plugin-files.json").read_text(encoding="utf-8-sig"))
    desktop_js = REPO / "desktop" / "dist" / "plugin.js"
    if not desktop_js.is_file():
        raise SystemExit("build_package: desktop/dist/plugin.js is missing — run `npm --prefix desktop run build`")
    if target.exists():
        shutil.rmtree(target)
    files: list[dict[str, str]] = []
    for entry in manifest["files"]:
        dest = target / entry["dest"]
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(REPO / entry["source"], dest)
        files.append({"path": entry["dest"], "sha256": sha256(dest)})
    (target / "desktop").mkdir(parents=True, exist_ok=True)
    shutil.copyfile(desktop_js, target / "desktop" / "plugin.js")
    files.append({"path": "desktop/plugin.js", "sha256": sha256(target / "desktop" / "plugin.js")})
    (target / "PACKAGE.json").write_text(json.dumps({
        "plugin_id": manifest["plugin_id"], "version": manifest["version"], "built_by": "tools/build_package.py",
        "files": files}, indent=2) + "\n", encoding="utf-8")
    # Importing the package (`hermes plugins validate` runs register()) leaves bytecode beside it, and Hermes'
    # install scan blocks a source that commits bytecode — so a published package never does.
    (target / ".gitignore").write_text(GITIGNORE, encoding="utf-8")
    return target


def build(out_root: Path) -> Path:
    """``<out_root>/<plugin_id>/`` — a package folder named like the plugin."""
    plugin_id = json.loads((REPO / "plugin-files.json").read_text(encoding="utf-8-sig"))["plugin_id"]
    return _lay_out(out_root / plugin_id)


def stale_files(release: Path = RELEASE_DIR) -> list[str]:
    """What differs between ``release`` and a fresh build (missing, extra or changed files), sorted."""
    with tempfile.TemporaryDirectory(prefix="hermes-orchestrator-release-") as tmp:
        fresh = _lay_out(Path(tmp) / "release")
        def listing(root: Path) -> set[str]:
            return {p.relative_to(root).as_posix() for p in root.rglob("*")
                    if p.is_file() and "__pycache__" not in p.parts and p.suffix not in (".pyc", ".pyo")}
        have = listing(release) if release.is_dir() else set()
        want = listing(fresh)
        out = sorted(have ^ want)
        out += sorted(f for f in have & want if not filecmp.cmp(release / f, fresh / f, shallow=False))
        return out


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--out", default=str(REPO / "build" / "package"))
    parser.add_argument("--release", action="store_true", help="write the committed package into release/")
    parser.add_argument("--check", action="store_true", help="with --release: fail if release/ is stale")
    args = parser.parse_args()
    if args.check:
        stale = stale_files()
        if stale:
            print("release/ is stale — run `python3 tools/build_package.py --release`:\n  " + "\n  ".join(stale))
            return 1
        print("release/ is current")
        return 0
    target = _lay_out(RELEASE_DIR) if args.release else build(Path(args.out).resolve())
    print(f"package: {target}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
