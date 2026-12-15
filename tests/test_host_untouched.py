"""What the plugin may touch on the host, and what it may not spend (REQUIREMENTS AO.31/AT.10/AT.16).

AT.16: SOUL.md, the global configuration and every other file in the Hermes home stay byte-identical, whichever
door a person uses — the plugin writes only its own data directory. AT.10: the default path (every read, the
advisor's sweep, reconcile, diagnostics, preflight) opens no network connection and starts no process, so a
healthy provider is never probed with a paid prompt. The model is only ever reached through an ordinary Hermes
session a person starts (Plan & build), never by the backend.

One run drives every RPC door the pane offers plus every GET route, against a fake board, with a Hermes home
seeded with the files a real one has; the network and process guards are armed for the whole run.
"""

from __future__ import annotations

import hashlib
import os
import shutil
import socket
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from _support import ActionCase, api, rpc

PLAN = {"nodes": [{"id": "write", "type": "task", "title": "Write", "assignee": "coder", "max_automatic_retries": 1},
                  {"id": "check", "type": "task", "title": "Check", "assignee": "coder"},
                  {"id": "end", "type": "terminal", "title": "Done"}],
        "edges": [{"source": "write", "target": "check"}, {"source": "check", "target": "end"}]}

HOME_FILES = {
    "SOUL.md": "# Soul\nYou are a careful assistant.\n",
    "config.yaml": "model:\n  default: some/model\nplugins:\n  enabled: [hermes-orchestrator]\n",
    ".env": "SOME_PROVIDER_API_KEY=not-a-real-key\n",
    "memories/MEMORY.md": "A fact.\n",
    "memories/USER.md": "The user.\n",
    "skills/demo/SKILL.md": "---\nname: demo\n---\nA skill.\n",
    "profiles/coder/config.yaml": "model:\n  default: other/model\n",
    "profiles/coder/SOUL.md": "# Coder soul\n",
    "cron/jobs.json": "[]\n",
}


def _tree(root: Path) -> dict[str, str]:
    return {str(p.relative_to(root)): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in sorted(root.rglob("*")) if p.is_file()}


class EveryDoorOnce(ActionCase):

    def setUp(self) -> None:
        self.home = Path(tempfile.mkdtemp(prefix="hermes-orchestrator-home-"))
        self.addCleanup(shutil.rmtree, self.home, ignore_errors=True)
        for rel, text in HOME_FILES.items():
            (self.home / rel).parent.mkdir(parents=True, exist_ok=True)
            (self.home / rel).write_text(text, encoding="utf-8")
        env = mock.patch.dict(os.environ, {"HERMES_HOME": str(self.home)})
        env.start()  # before super().setUp(): its own env snapshot must sit inside this one
        self.addCleanup(env.stop)
        super().setUp()
        self.board.model_kanban_idempotency()
        self.reached: list[str] = []

    # The guards: anything that would reach a provider (a socket) or run something (a process) is recorded and
    # refused, so the doors answer as they would offline and the test sees the attempt.
    def _guarded(self):
        def refuse(kind):
            def inner(*args, **kwargs):
                self.reached.append(f"{kind} {args[:2]!r}")
                raise OSError(f"test: {kind} is not allowed on this path")
            return inner
        return [mock.patch.object(socket.socket, "connect", refuse("socket.connect")),
                mock.patch.object(socket.socket, "connect_ex", refuse("socket.connect_ex")),
                mock.patch.object(socket, "create_connection", refuse("socket.create_connection")),
                mock.patch.object(socket, "getaddrinfo", refuse("getaddrinfo")),
                mock.patch.object(subprocess, "Popen", refuse("subprocess.Popen")),
                mock.patch.object(os, "system", refuse("os.system"))]

    def call(self, verb: str, /, **params) -> dict:
        handler = {n: h for n, h, _d in rpc.RPC_METHODS}[verb]
        return handler(params)

    def ok(self, verb: str, /, **params) -> dict:
        out = self.call(verb, **params)
        self.assertTrue(out.get("ok"), f"{verb} did not run, so it proves nothing: {str(out)[:600]}")
        return out

    def drive_every_door(self) -> None:
        pid = self.ok("project_create", name="Untouched", goal="Prove the home is left alone",
                      confirmed=True)["effect"]["project_id"]
        wid = self.ok("define_workflow", key="untouched", title="Untouched", graph=PLAN, project_id=pid,
                      confirmed=True)["workflow_id"]
        self.ok("validate_revision", workflow_id=wid)
        self.ok("policy_set", workflow_id=wid, mode="autonomous",
                limits={"max_automatic_recoveries_per_workflow": 2}, confirmed=True)
        self.ok("settings_set", key="quiet_hours", value="22:00-07:00", confirmed=True)
        self.ok("settings_set", key="default_autonomy", value="assisted", project_id=pid, confirmed=True)
        template = self.ok("template_save", workflow_id=wid, name="Mine", confirmed=True)["effect"]["template_id"]
        self.ok("create_tasks", workflow_id=wid, node_ids=["write"], assignees={"write": "coder"}, confirmed=True)
        self.ok("handoff", workflow_id=wid, node_id="write", kind="comment", body="Keep it short.", confirmed=True)
        self.ok("pause", workflow_id=wid, paused=True, reason="lunch", confirmed=True)
        self.ok("pause", workflow_id=wid, paused=False, confirmed=True)
        for task in self.board.tasks:  # Hermes parks the card; the advisor may try it again once
            task["status"], task["consecutive_failures"] = "blocked", 3
        self.ok("advisor_run", workflow_id=wid, confirmed=True)
        self.ok("reconcile", workflow_id=wid)
        self.ok("backup_now", confirmed=True)
        self.ok("record_verdict", workflow_id=wid, verdict="changes_needed", note="Tighter, please.", confirmed=True)
        self.ok("record_verdict", workflow_id=wid, verdict="accepted", confirmed=True)
        self.ok("workflow_complete", workflow_id=wid, confirmed=True)
        copy = self.ok("project_duplicate", project_id=pid, name="Untouched copy", confirmed=True)
        self.ok("project_rename", project_id=pid, name="Untouched, renamed", confirmed=True)
        self.ok("project_archive", project_id=pid, reason="done", confirmed=True)
        self.ok("project_restore", project_id=pid, confirmed=True)
        self.ok("template_delete", template_id=template, confirmed=True)
        self.ok("project_delete", project_id=copy["effect"]["project_id"], intent="delete", confirmed=True)
        for name in ("status", "events", "preflight", "advisor", "advisor_job"):
            self.call(name)  # answers that degrade offline are fine; the guard decides what they tried
        for route in api.ROUTES:
            path = (route["path"].replace("{workflow_id}", wid).replace("{project_id}", pid))
            self.call("read", path=path)

    def test_every_door_leaves_the_hermes_home_byte_identical(self) -> None:
        before = _tree(self.home)
        guards = self._guarded()
        for g in guards:
            g.start()
        try:
            self.drive_every_door()
        finally:
            for g in reversed(guards):
                g.stop()
        after = _tree(self.home)
        self.assertEqual(sorted(set(after) - set(before)), [], "the plugin created files in the Hermes home")
        changed = sorted(k for k in before if after.get(k) != before[k])
        self.assertEqual(changed, [], "the plugin changed or removed files in the Hermes home")
        self.assertTrue(any(Path(self._data_dir).rglob("data.db")), "the run wrote its own data directory")

    def test_the_default_path_reaches_no_provider_and_starts_no_process(self) -> None:
        guards = self._guarded()
        for g in guards:
            g.start()
        try:
            self.drive_every_door()
        finally:
            for g in reversed(guards):
                g.stop()
        self.assertEqual(self.reached, [], "a door tried to reach the network or start a process")


if __name__ == "__main__":
    unittest.main()
