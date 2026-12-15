#!/usr/bin/env python3
"""Real-host smoke test: drive the goal's user path through the gateway's own RPC door.

Unit tests prove the verbs against a scratch database. This proves the same verbs on the **running**
Hermes gateway, through the door the pane itself uses: a ticketed ``/api/ws`` connection speaking
JSON-RPC 2.0 (``hermes gateway attach`` mints the ticket; ``plugin.<id>.<verb>`` reaches our handlers).

The path, in the goal's order:

    create a project -> refuse it without a tick -> define a validated workflow -> validate it ->
    file it under the project -> set autonomy -> pause -> resume -> (1.0) set a limit, refuse a wrong one, keep
    it across mode changes -> (1.0) refuse a verdict without a tick or a note, record changes needed, then
    accepted -> complete, with the closing report -> read it back -> delete the project (which must keep the
    workflow)

What it deliberately does NOT do: ``create_tasks``. That would put cards on the user's real Kanban
board, which is an external side effect a smoke test has no business causing. The restart/duplicate
guarantee for that verb is proven by ``tests/test_crash_recovery.py`` instead.

What it leaves behind: one completed workflow named ``live-smoke-<stamp>`` in this plugin's own database
(there is no workflow-delete door, by design — revisions are append-only). The project is deleted, and
the deletion is part of the proof.

Credential rule: the ticket is single-use, expires in 30 s, and is handed to the WebSocket subprotocol
list only. This script never prints it, nor the protocol list that embeds it.

Usage:
    python3 tools/live_smoke.py --home ~/.hermes/profiles/alpha
Exit code 0 only when every step matched its expectation.
"""
from __future__ import annotations

import argparse
import asyncio
import base64
import hashlib
import json
import os
import struct
import subprocess
import sys
import time
from typing import Any
from urllib.parse import urlsplit

PLUGIN = "hermes-orchestrator"

GRAPH = {
    "nodes": [
        {"id": "n1", "type": "task", "title": "Live smoke task"},
        {"id": "end", "type": "terminal", "title": "Done"},
    ],
    "edges": [{"source": "n1", "target": "end"}],
}


class MiniWebSocket:
    """Just enough RFC 6455 for one loopback JSON-RPC session, on the stdlib alone.

    Why not the `websockets` package: the import gate (`tools/check_imports.py`) allows only the
    standard library and the host's own packages, for dev tools as much as for the plugin, so this
    script must not add a dependency a user would have to install. Text frames, client masking,
    ping/pong and close are handled; extensions and fragmented sends are not needed here.
    """

    def __init__(self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
        self.reader = reader
        self.writer = writer

    @classmethod
    async def connect(cls, url: str, protocols: list[str]) -> "MiniWebSocket":
        parts = urlsplit(url)
        if parts.scheme != "ws" or parts.hostname not in ("127.0.0.1", "localhost", "::1"):
            raise SystemExit(f"refusing non-loopback or non-ws gateway URL: {parts.scheme}://{parts.hostname}")
        reader, writer = await asyncio.open_connection(parts.hostname, parts.port or 80)
        key = base64.b64encode(os.urandom(16)).decode()
        request = (f"GET {parts.path or '/'} HTTP/1.1\r\n"
                   f"Host: {parts.hostname}:{parts.port}\r\n"
                   "Upgrade: websocket\r\nConnection: Upgrade\r\n"
                   f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n"
                   f"Sec-WebSocket-Protocol: {', '.join(protocols)}\r\n\r\n")
        writer.write(request.encode())
        await writer.drain()
        head = await reader.readuntil(b"\r\n\r\n")
        status = head.split(b"\r\n", 1)[0].decode(errors="replace")
        if " 101 " not in status:
            raise SystemExit(f"WebSocket upgrade refused: {status}")
        expected = base64.b64encode(hashlib.sha1(
            (key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").encode()).digest()).decode()
        if expected.encode() not in head:
            raise SystemExit("WebSocket upgrade answer did not carry the expected accept key")
        return cls(reader, writer)

    async def send(self, text: str) -> None:
        await self._frame(0x1, text.encode())

    async def _frame(self, opcode: int, payload: bytes) -> None:
        mask = os.urandom(4)
        length = len(payload)
        if length < 126:
            header = struct.pack("!BB", 0x80 | opcode, 0x80 | length)
        elif length < 65536:
            header = struct.pack("!BBH", 0x80 | opcode, 0x80 | 126, length)
        else:
            header = struct.pack("!BBQ", 0x80 | opcode, 0x80 | 127, length)
        self.writer.write(header + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(payload)))
        await self.writer.drain()

    async def recv(self) -> str:
        message = b""
        while True:
            first, second = await self.reader.readexactly(2)
            opcode, length = first & 0x0F, second & 0x7F
            if length == 126:
                (length,) = struct.unpack("!H", await self.reader.readexactly(2))
            elif length == 127:
                (length,) = struct.unpack("!Q", await self.reader.readexactly(8))
            mask = await self.reader.readexactly(4) if second & 0x80 else b""
            payload = await self.reader.readexactly(length)
            if mask:
                payload = bytes(b ^ mask[i % 4] for i, b in enumerate(payload))
            if opcode == 0x8:
                raise ConnectionError("gateway closed the WebSocket")
            if opcode == 0x9:
                await self._frame(0xA, payload)
                continue
            if opcode in (0x1, 0x0, 0x2):
                message += payload
                if first & 0x80:
                    return message.decode()

    async def close(self) -> None:
        try:
            await self._frame(0x8, b"")
        finally:
            self.writer.close()


def attach(home: str) -> dict[str, Any]:
    proc = subprocess.run(["hermes", "gateway", "attach", "--json"], capture_output=True, text=True, encoding="utf-8", errors="replace",
                          env={**os.environ, "HERMES_HOME": home}, timeout=60)
    if proc.returncode != 0:
        raise SystemExit(f"hermes gateway attach failed (exit {proc.returncode}); is the gateway running?")
    data = json.loads(proc.stdout)
    if data.get("state") != "ready":
        raise SystemExit(f"gateway not ready: {data.get('state')} / {data.get('reason_code')}")
    return data


class Rpc:
    def __init__(self, ws: Any) -> None:
        self.ws = ws
        self.next_id = 0

    async def call(self, verb: str, params: dict[str, Any] | None = None) -> dict[str, Any]:
        self.next_id += 1
        call_id = self.next_id
        await self.ws.send(json.dumps({"jsonrpc": "2.0", "id": call_id,
                                       "method": f"plugin.{PLUGIN}.{verb}", "params": params or {}}))
        while True:  # event frames (no id) interleave with replies; skip them
            frame = json.loads(await asyncio.wait_for(self.ws.recv(), timeout=30))
            if frame.get("id") == call_id:
                if "error" in frame:
                    return {"ok": False, "rpc_error": frame["error"]}
                return frame.get("result") or {}


class Report:
    def __init__(self) -> None:
        self.failures = 0

    def check(self, step: str, condition: bool, detail: str) -> bool:
        mark = "PASS" if condition else "FAIL"
        if not condition:
            self.failures += 1
        print(f"{mark}  {step:<34} {detail[:150]}")
        return condition


def why(result: dict[str, Any]) -> str:
    return str(result.get("reason") or result.get("error") or result.get("rpc_error") or "")


def version_at_least(reported: str, floor: tuple[int, ...]) -> bool:
    """Compare the gateway's reported plugin version; a gateway that has not restarted still runs the old
    module, and steps for doors it does not have yet are skipped and said so, not counted as failures."""
    try:
        return tuple(int(part) for part in reported.split(".")[:3]) >= floor
    except ValueError:
        return False


def _limits(status: dict[str, Any], workflow_id: str) -> dict[str, Any]:
    row = next((w for w in status.get("workflows", []) if w.get("workflow_id") == workflow_id), {})
    return dict((row.get("policy") or {}).get("limits") or {})


async def limits_and_verdict(rpc: Rpc, report: Report, workflow_id: str) -> None:
    """1.0.0's two new write doors on the running gateway: limits a person sets (R10) and the verdict (R9).

    Both stay inside this plugin's own rows: a limit and a verdict write no Kanban card."""
    limited = await rpc.call("policy_set", {"workflow_id": workflow_id, "mode": "assisted",
                                            "limits": {"max_parallel_tasks": 2}, "confirmed": True})
    now = _limits(await rpc.call("status", {"workflow_id": workflow_id}), workflow_id)
    report.check("policy_set a limit", limited.get("ok") is True and now.get("max_parallel_tasks") == 2,
                 f"max_parallel_tasks={now.get('max_parallel_tasks')} — {why(limited)}")
    wrong = await rpc.call("policy_set", {"workflow_id": workflow_id, "mode": "assisted",
                                          "limits": {"max_parallel_tasks": 0}, "confirmed": True})
    still = _limits(await rpc.call("status", {"workflow_id": workflow_id}), workflow_id)
    report.check("a wrong limit is refused", wrong.get("ok") is False and still.get("max_parallel_tasks") == 2,
                 why(wrong))
    for mode in ("manual", "assisted"):  # a mode change alone sends no limits and must keep them
        await rpc.call("policy_set", {"workflow_id": workflow_id, "mode": mode, "confirmed": True})
    kept = _limits(await rpc.call("status", {"workflow_id": workflow_id}), workflow_id)
    report.check("mode changes keep the limits", kept == still, f"max_parallel_tasks={kept.get('max_parallel_tasks')}")

    untick = await rpc.call("record_verdict", {"workflow_id": workflow_id, "verdict": "accepted"})
    report.check("record_verdict without a tick", untick.get("ok") is False, why(untick))
    no_note = await rpc.call("record_verdict", {"workflow_id": workflow_id, "verdict": "changes_needed",
                                                "confirmed": True})
    report.check("changes needed without a note", no_note.get("ok") is False, why(no_note))
    changes = await rpc.call("record_verdict", {"workflow_id": workflow_id, "verdict": "changes_needed",
                                                "note": "live smoke: the first round needs changes", "confirmed": True})
    report.check("record_verdict changes needed", changes.get("ok") is True, why(changes))
    accepted = await rpc.call("record_verdict", {"workflow_id": workflow_id, "verdict": "accepted", "confirmed": True})
    report.check("record_verdict accepted", accepted.get("ok") is True, why(accepted))


async def run(home: str) -> int:
    endpoint = attach(home)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    report = Report()
    project_id: str | None = None
    expect_removed: tuple[int, int] | None = None

    ws = await MiniWebSocket.connect(endpoint["url"], endpoint["protocols"])
    try:
        rpc = Rpc(ws)
        base = await rpc.call("status")
        report.check("read status", base.get("ok") is True,
                     f"plugin_version={base.get('plugin_version')}")
        try:
            refused = await rpc.call("project_create", {"name": f"live-smoke {stamp}"})
            report.check("project_create without a tick", refused.get("ok") is False, why(refused))

            made = await rpc.call("project_create", {"name": f"live-smoke {stamp}",
                                                     "goal": "prove the user path live",
                                                     "confirmed": True})
            project_id = (made.get("effect") or {}).get("project_id")
            report.check("project_create", made.get("ok") is True and bool(project_id),
                         f"{project_id} — {why(made)}")

            defined = await rpc.call("define_workflow", {"key": f"live-smoke-{stamp}",
                                                         "title": f"Live smoke {stamp}",
                                                         "graph": GRAPH, "confirmed": True})
            workflow_id = defined.get("workflow_id")
            report.check("define_workflow", defined.get("ok") is True and bool(workflow_id),
                         f"{workflow_id} — {why(defined)}")
            if not workflow_id:
                return 1

            checked = await rpc.call("validate_revision", {"workflow_id": workflow_id})
            report.check("validate_revision", checked.get("ok") is True and not checked.get("errors"),
                         f"errors={len(checked.get('errors') or [])} "
                         f"warnings={len(checked.get('warnings') or [])}")

            linked = await rpc.call("project_link", {"project_id": project_id,
                                                     "workflow_id": workflow_id, "confirmed": True})
            report.check("project_link", linked.get("ok") is True, why(linked))

            policy = await rpc.call("policy_set", {"workflow_id": workflow_id, "mode": "assisted",
                                                   "confirmed": True})
            report.check("policy_set assisted", policy.get("ok") is True, why(policy))

            paused = await rpc.call("pause", {"workflow_id": workflow_id, "paused": True,
                                              "reason": "live smoke", "confirmed": True})
            report.check("pause", paused.get("ok") is True, why(paused))
            mid = await rpc.call("status", {"workflow_id": workflow_id})
            row = next((w for w in mid.get("workflows", []) if w.get("workflow_id") == workflow_id), {})
            report.check("status reads paused", row.get("status") == "paused", f"status={row.get('status')}")

            resumed = await rpc.call("pause", {"workflow_id": workflow_id, "paused": False,
                                               "reason": "live smoke", "confirmed": True})
            report.check("resume", resumed.get("ok") is True, why(resumed))

            is_100 = version_at_least(str(base.get("plugin_version") or ""), (1, 0, 0))
            if is_100:
                await limits_and_verdict(rpc, report, workflow_id)
            else:
                print(f"SKIP  1.0 steps                        gateway reports {base.get('plugin_version')}")

            done = await rpc.call("workflow_complete", {"workflow_id": workflow_id, "confirmed": True})
            effect = done.get("effect") or {}
            report.check("workflow_complete", done.get("ok") is True and effect.get("status") == "completed",
                         f"bound={effect.get('bound_cards')} open={len(effect.get('open_cards') or [])} "
                         f"never_read={len(effect.get('never_read') or [])}")
            if is_100:
                closing = effect.get("report") or {}
                verdict = (closing.get("verdict") or {}).get("verdict")
                report.check("closing report with the verdict", closing.get("ok") is True and verdict == "accepted"
                             and closing.get("total") == 1 and closing.get("open_items") == 0,
                             f"steps={closing.get('done')}/{closing.get('total')} verdict={verdict} "
                             f"recoveries={closing.get('recoveries')} open_items={closing.get('open_items')}")

            after = await rpc.call("status", {"workflow_id": workflow_id})
            row = next((w for w in after.get("workflows", []) if w.get("workflow_id") == workflow_id), {})
            report.check("status reads completed", row.get("status") == "completed",
                         f"status={row.get('status')} mode={(row.get('policy') or {}).get('mode')}")

            # --- 0.5: settings and planning, without opening an agent session -------------------
            # A planning run is recorded and its brief checked, then marked failed on purpose: handing it
            # to a session would start an agent on the user's (possibly paid) model, which a smoke test
            # must never do on its own.
            if version_at_least(str(base.get("plugin_version") or ""), (0, 5, 0)):
                scoped = await rpc.call("settings_set", {"key": "default_autonomy", "value": "assisted",
                                                         "project_id": project_id, "confirmed": True})
                report.check("settings_set project override", scoped.get("ok") is True, why(scoped))
                start = await rpc.call("project_plan_start", {"project_id": project_id, "confirmed": True})
                brief = str((start.get("effect") or {}).get("brief") or "")
                run_id = (start.get("effect") or {}).get("run_id")
                report.check("project_plan_start (brief only)", start.get("ok") is True and bool(project_id)
                             and str(project_id) in brief and "\"assisted\"" in brief,
                             f"run={run_id} brief_chars={len(brief)}")
                if run_id:
                    noted = await rpc.call("project_plan_record", {
                        "run_id": run_id, "state": "failed", "confirmed": True,
                        "detail": "live smoke: brief deliberately not handed to a session"})
                    report.check("project_plan_record failed", noted.get("ok") is True, why(noted))
                expect_removed = (1, 1)
            else:
                print(f"SKIP  0.5 steps                        gateway reports {base.get('plugin_version')}")
                expect_removed = None
        finally:
            if project_id:
                gone = await rpc.call("project_delete", {"project_id": project_id, "intent": "delete",
                                                         "confirmed": True})
                effect = gone.get("effect") or {}
                kept = effect.get("kept_workflows")
                report.check("project_delete keeps the plan", gone.get("ok") is True and bool(kept),
                             f"kept_workflows={kept}")
                if expect_removed is not None:
                    removed = (effect.get("removed_settings"), effect.get("removed_runs"))
                    report.check("project_delete clears its own rows", removed == expect_removed,
                                 f"removed_settings={removed[0]} removed_runs={removed[1]}")

        log = await rpc.call("events", {"after": base.get("event_cursor", 0), "limit": 100})
        types = [e.get("type") for e in log.get("events", [])]
        report.check("events written", len(types) > 0, ", ".join(dict.fromkeys(t for t in types if t)))
    finally:
        await ws.close()

    print(f"\n{'OK' if report.failures == 0 else 'FAILED'}: {report.failures} failing step(s)")
    return 0 if report.failures == 0 else 1


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--home", default=os.environ.get("HERMES_HOME", os.path.expanduser("~/.hermes")),
                        help="HERMES_HOME of the profile whose gateway serves the plugin")
    args = parser.parse_args()
    return asyncio.run(run(os.path.expanduser(args.home)))


if __name__ == "__main__":
    sys.exit(main())
