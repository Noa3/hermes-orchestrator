#!/usr/bin/env python3
"""Import gate: proves the backend only touches what it is allowed to touch.

This is the mechanical half of two written rules:

* **No competing scheduler, no own threads, no own sockets.** The Hermes dispatcher owns execution
  (ARCHITECTURE.md § 2 I3, § 9); a plugin that spawns workers or binds a port would be a second
  control plane. So `socket`, `threading`, `subprocess`, `multiprocessing` and `asyncio` may not be
  imported by our code at all.
* **Nothing private from the host, and no web framework at import time.** A module-level `fastapi`
  import would make the Python backend unimportable in a gateway process that has no FastAPI — which
  is exactly the Standalone case. `orchestrator/api.py` therefore imports it inside `build_router()`,
  and this script checks that it stays there.

Stdlib membership comes from `sys.stdlib_module_names`, so the list cannot rot. Host modules are
allow-listed explicitly; anything else fails the build.

Run: `python3 tools/check_imports.py` (exit 1 with a file:line list on any violation).
"""

from __future__ import annotations

import ast
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
PACKAGES = ("backend", "tools", "tests")

# Our own package names, and the host modules whose public surface we are allowed to call.
# `live_smoke`, `live_plan`: dev tools whose RPC client the other live tools reuse; none ships.
OWN = {"orchestrator", "gen_manifest", "check_imports", "_support", "live_smoke", "live_plan", "build_package"}
HOST = {
    "hermes_cli",       # version, plugin_storage, sqlite_util, kanban_db (read paths), plugins, profiles.get_profile_dir
    "hermes_constants", # get_hermes_home() — the only supported way to locate the data root
    "storage_errors",   # is_sqlite_lock_error(), the transient-lock classifier
    "plugins",          # plugin package internals we only read about, never import in practice
    "agent",            # i18n layers, secret scope — only through documented accessors
    "tools",            # the tool registry singleton, for the capability probe
    "cron",             # the advisor job, through cron.plugin_api
    "fastapi",          # HTTP door only, and only inside build_router()
    "persistence",      # tests only: the session store's own DDL (persistence.sqlite._schema_ddl) for fixtures
}
STDLIB = set(sys.stdlib_module_names) | {"__future__"}

# Importing these from our code would break an invariant, so they are refused by name.
FORBIDDEN = {
    "socket": "we never bind or open a socket; the dashboard server belongs to Hermes",
    "threading": "no threads: the host owns scheduling and lifecycles (I3)",
    "multiprocessing": "no child processes: a second control plane would compete with dispatch (I3)",
    "subprocess": "no subprocesses: we observe Kanban, we do not run it",
    "asyncio": "no event loop of our own; the gateway already has one",
    "shutil": "no filesystem reshaping outside our own data directory",
    "urllib": "no outbound requests: no callbacks, no telemetry",
    "http": "no outbound requests: no callbacks, no telemetry",
}


def module_root(name: str) -> str:
    return name.split(".")[0] if name else ""


def check_file(path: Path) -> list[str]:
    """Return file:line complaints for one source file."""
    problems: list[str] = []
    tree = ast.parse(path.read_text(encoding="utf-8-sig"), filename=str(path))
    rel = path.relative_to(REPO)
    # The forbidden-import rule guards the *shipped* plugin. Tooling and tests may legitimately shell
    # out to the gates they check, and the allow-list above still applies to them.
    is_shipped_code = rel.parts[0] == "backend"

    def report(node: ast.Import | ast.ImportFrom, inside_def: bool) -> None:
        line = f"{rel}:{node.lineno}"
        if getattr(node, "level", 0):  # a relative import is inside our own package
            return
        names = [a.name for a in node.names] if isinstance(node, ast.Import) else [node.module or ""]
        for name in names:
            root = module_root(name)
            if not root:
                continue
            if root in FORBIDDEN and is_shipped_code:
                problems.append(f"{line}: `{root}` is forbidden — {FORBIDDEN[root]}")
            elif root in OWN or root in HOST or root in STDLIB:
                if root == "fastapi" and not inside_def:
                    problems.append(f"{line}: fastapi must be imported inside build_router(), not at "
                                    "module level (Standalone imports this package without it)")
            else:
                problems.append(f"{line}: `{root}` is not an allow-listed import "
                                f"(stdlib, our package, or {sorted(HOST)})")

    def walk(node: ast.AST, inside_def: bool = False) -> None:
        for child in ast.iter_child_nodes(node):
            deeper = inside_def or isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef))
            if isinstance(child, (ast.Import, ast.ImportFrom)):
                report(child, deeper)
            walk(child, deeper)

    walk(tree)
    return problems


def main() -> int:
    files = [p for pkg in PACKAGES if (REPO / pkg).is_dir() for p in sorted((REPO / pkg).rglob("*.py"))]
    problems: list[str] = []
    for path in files:
        try:
            problems.extend(check_file(path))
        except SyntaxError as exc:  # an unparsable file must fail the gate, not skip it
            problems.append(f"{path.relative_to(REPO)}: cannot parse: {exc}")
    if problems:
        print(f"import gate: {len(problems)} problem(s) in {len(files)} files")
        for line in problems:
            print(f"  {line}")
        return 1
    print(f"import gate: ok ({len(files)} files; no forbidden or unlisted imports)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
