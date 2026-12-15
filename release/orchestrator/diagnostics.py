"""The diagnostics bundle (REQUIREMENTS 38.27): what a support case needs, in one read, safe to share.

What is in it: versions (plugin, schema, Hermes, Python, platform), where the data lives (the home directory
written as ``~``), how big it is and how many rows each table holds, every capability probe with its status, the
emergency and Needs Attention counts, and the last problems the event log recorded — type, time and a reason cut
to 200 characters. What is not: graphs, prompts, task bodies, comments, payloads, tickets or keys. A reason can
name a plan or a card by its title; the bundle says so, so a person can look before they share it.
"""

from __future__ import annotations

import os
import platform
import sys
from pathlib import Path
from typing import Any

from . import db as db_mod
from . import events as events_mod
from . import migrations as migrations_mod
from . import paths as paths_mod
from . import preflight as preflight_mod
from .model import utc_now
from .version import PLUGIN_ID, VERSION

#: Tables whose row counts describe the install without showing its content.
COUNTED = ("project", "workflow", "workflow_revision", "node_task_binding", "event", "attention",
           "policy_decision", "project_run", "idempotency_key")
#: Event types that mean something went wrong somewhere (prefix or suffix match).
PROBLEM_MARKERS = ("failed", "refused", "denied", "error", "stale", "orphan", "attention.opened")
PROBLEMS_SHOWN = 20


def _home_free(path: Path | str) -> str:
    text = str(path)
    home = os.path.expanduser("~")
    return "~" + text[len(home):] if home and text.startswith(home) else text


def _hermes_version() -> str | None:
    """The running Hermes' release, through its public plugin API (``hermes_cli.version_info.hermes_user_agent``,
    listed in ``hermes_cli/data/plugin_api.json``: ``"hermes-cli/<base version>"``)."""
    try:
        from hermes_cli.version_info import hermes_user_agent  # public plugin API
        agent = str(hermes_user_agent())
    except Exception:
        return None
    return agent.split("/", 1)[1] if "/" in agent else None


def bundle() -> dict[str, Any]:
    """One redacted snapshot. A read: nothing is written, the answer is the file a person may share."""
    gaps: list[str] = []
    data_dir = paths_mod.data_dir()
    db_file = paths_mod.db_path()
    counts: dict[str, int | None] = {}
    problems: list[dict[str, Any]] = []
    schema: int | None = None
    try:
        conn = db_mod.connect()
        try:
            schema = migrations_mod.current_version(conn)
            for table in COUNTED:
                try:
                    counts[table] = int(conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0])
                except Exception:
                    counts[table] = None
            rows = conn.execute("SELECT id, type, ts, reason, workflow_id FROM event ORDER BY id DESC LIMIT 2000"
                                ).fetchall()
            for row in rows:
                kind = str(row["type"] or "")
                if any(marker in kind for marker in PROBLEM_MARKERS):
                    problems.append({"event": int(row["id"]), "type": kind, "at": row["ts"],
                                     "workflow_id": row["workflow_id"],
                                     "reason": str(row["reason"] or "")[:200]})
                    if len(problems) >= PROBLEMS_SHOWN:
                        break
            from . import actions as actions_mod
            emergency = actions_mod.emergency_counts(conn)
            attention_open = int(conn.execute("SELECT COUNT(*) FROM attention WHERE state = 'open'").fetchone()[0])
        finally:
            conn.close()
    except Exception as exc:
        gaps.append(f"our database could not be read: {type(exc).__name__}: {exc}")
        emergency, attention_open = None, None
    probes = preflight_mod.report(served_by="diagnostics")
    return _redacted({
        "ok": True,
        "format": "hermes-orchestrator.diagnostics",
        "generated_at": utc_now(),
        "versions": {"plugin": f"{PLUGIN_ID} {VERSION}", "schema": schema, "hermes": _hermes_version(),
                     "python": sys.version.split()[0], "platform": platform.platform(terse=True)},
        "data": {"directory": _home_free(data_dir), "database_bytes": db_file.stat().st_size if db_file.exists() else None,
                 "rows": counts,
                 # Copies kept before a migration changed the database (migrations.backup_before_migrating).
                 "migration_backups": [{"file": f.name, "bytes": f.stat().st_size}
                                       # oldest first, by time: manual copies and the ones before migrations
                                       # interleave, so the name alone does not say which is newest
                                       for f in sorted((db_file.parent / migrations_mod.BACKUP_DIR).glob("*.db"),
                                                       key=lambda f: (f.stat().st_mtime, f.name))]
                 if (db_file.parent / migrations_mod.BACKUP_DIR).is_dir() else [],
                 "last_backup": dict(migrations_mod.LAST_BACKUP) or None},
        "probes": [{"id": c.get("id"), "status": c.get("status"), "detail": str(c.get("detail") or "")[:200]}
                   for c in probes.get("checks") or []],
        "probe_summary": probes.get("summary"),
        "emergency": emergency,
        "attention_open": attention_open,
        "recent_problems": problems,
        "not_included": ["graphs, prompts, task bodies, comments and event payloads",
                         "tickets, keys and the configuration file"],
        "note": "a problem's reason can name a plan or a card by its title — read it before you share the bundle",
        "gaps": gaps,
    })


def _redacted(value: Any) -> Any:
    """Every string in the bundle with the home directory written as ``~`` (probe details name paths too)."""
    if isinstance(value, str):
        home = os.path.expanduser("~")
        value = events_mod.scrub_text(value)  # a credential a host message quoted
        return value.replace(home + os.sep, "~" + os.sep) if home and home != os.sep else value
    if isinstance(value, dict):
        return {k: _redacted(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_redacted(v) for v in value]
    return value
