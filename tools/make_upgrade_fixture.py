#!/usr/bin/env python3
"""Seed a database with an OLD release's real code and dump it as SQL — the fixtures of `tests/test_upgrade.py`.

    python3 tools/make_upgrade_fixture.py <git-commit> <out.sql>

The commit's `backend/` is extracted with `git archive` into a scratch directory and imported from there, so the
rows are exactly what that version wrote: a plan with two revisions, its first task started through
`create_tasks` (a stub board answers like Hermes' `kanban_create`), the plan paused, and — from 0.4.0 on, where
projects exist — a project holding it. The dump is `sqlite3.iterdump()` text: small, diffable, and loadable by
the test without git history. Regenerate only when a new schema version ships (add the release before it).
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import tarfile
import tempfile
from io import BytesIO
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]

SEED = r'''
import json, os, sys
from orchestrator import actions, db, kanban_view, version

counter = {"n": 0}
def dispatch(tool, args):
    if tool == "kanban_create":
        counter["n"] += 1
        return json.dumps({"ok": True, "task_id": f"t_old{counter['n']}"})
    return json.dumps({"ok": True})

actions.set_handles(dispatch=dispatch)
# The board readers, in the shapes those versions read (tuples for list/current/availability).
for name, value in (("current_board", lambda *a, **k: ("default", [])),
                    ("list_boards", lambda *a, **k: (["default"], [])),
                    ("availability", lambda *a, **k: (True, "stub board")),
                    ("assignee_probe", lambda *a, **k: {"assignees": ["default"], "capabilities": {},
                                                         "source": "stub", "gaps": []}),
                    ("task_list", lambda *a, **k: {"tasks": [], "total": 0, "returned": 0, "gaps": []}),
                    ("parents_by_child", lambda *a, **k: {"parents": {}, "gaps": []}),
                    ("tasks_snapshot", lambda ids, **k: {"tasks": {}, "found": [], "missing": list(ids),
                                                         "read_at": "now", "gaps": []})):
    if hasattr(kanban_view, name):
        setattr(kanban_view, name, value)

ui = actions.Origin.ui(rpc="upgrade-fixture", confirmed=True)
graph = {"nodes": [{"id": "draft", "type": "task", "title": "Draft the notes", "prompt": "Outline them.",
                    "assignee": "default"},
                   {"id": "review", "type": "task", "title": "Review", "assignee": "default"},
                   {"id": "end", "type": "terminal", "title": "Done"}],
         "edges": [{"source": "draft", "target": "review"}, {"source": "review", "target": "end"}]}
kwargs = {"origin": ui, "key": "upgrade-plan", "graph": graph, "title": "Upgrade plan"}
import inspect
if "board" in inspect.signature(actions.define_workflow).parameters:
    kwargs["board"] = "default"
first = actions.define_workflow(**kwargs)
assert first["ok"], first
wid = first["workflow_id"]
graph["nodes"][1]["title"] = "Review the draft"
second = actions.define_workflow(**kwargs)
assert second["ok"], second
started = actions.create_tasks(wid, origin=ui, node_ids=["draft"], **(
    {"assignees": {"draft": "default"}} if "assignees" in inspect.signature(actions.create_tasks).parameters else {}))
assert started["ok"], started
paused = actions.set_pause(wid, origin=ui, paused=True, reason="paused before the upgrade")
assert paused["ok"], paused
if hasattr(actions, "create_project"):
    made = actions.create_project(origin=ui, name="Upgrade project", goal="Survive the update")
    assert made["ok"], made
    # 0.4.0 linked a plan to a project through the store (the pane's door at the time).
    from orchestrator import store
    conn = db.connect()
    try:
        store.link_workflow(conn, made["effect"]["project_id"], wid)
        conn.commit()
    finally:
        conn.close()
print(json.dumps({"version": version.VERSION, "workflow_id": wid, "cards": counter["n"]}))
'''


def main(commit: str, out: Path) -> int:
    archive = subprocess.run(["git", "archive", "--format=tar", commit, "backend"], cwd=REPO, check=True,
                             capture_output=True).stdout
    with tempfile.TemporaryDirectory(prefix="hro-upgrade-fixture-") as tmp:
        with tarfile.open(fileobj=BytesIO(archive)) as tar:
            tar.extractall(tmp, filter="data")
        data = Path(tmp) / "data"
        env = {k: v for k, v in os.environ.items() if not k.startswith("HERMES_")}
        env.update(PYTHONPATH=str(Path(tmp) / "backend"), HERMES_ORCHESTRATOR_DATA=str(data),
                   HERMES_HOME=str(Path(tmp) / "home"))
        seeded = subprocess.run([sys.executable, "-c", SEED], env=env, capture_output=True, text=True, encoding="utf-8", errors="replace")
        if seeded.returncode != 0:
            print(seeded.stdout, seeded.stderr, file=sys.stderr)
            return 1
        facts = json.loads(seeded.stdout.strip().splitlines()[-1])
        import sqlite3
        db_files = [f for f in Path(tmp).rglob("*.db") if "backend" not in f.parts]
        if len(db_files) != 1:
            print(f"expected one database under {data}, found {db_files}", file=sys.stderr)
            return 1
        conn = sqlite3.connect(db_files[0])
        try:
            dump = "\n".join(conn.iterdump())
        finally:
            conn.close()
    header = (f"-- Written by hermes-orchestrator {facts['version']} (commit {commit}) via tools/make_upgrade_fixture.py.\n"
              f"-- workflow {facts['workflow_id']}, {facts['cards']} card(s) created through the stub board.\n")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(header + dump + "\n", encoding="utf-8")
    print(f"{out}: {facts['version']}, {len(dump.splitlines())} lines")
    return 0


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print(__doc__)
        sys.exit(2)
    sys.exit(main(sys.argv[1], Path(sys.argv[2])))
