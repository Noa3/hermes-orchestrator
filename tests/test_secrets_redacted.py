"""No secret that reaches the plugin is stored or shown again (REQUIREMENTS 38.24/AO.30, MASTER_ROADMAP M102-4).

Redaction used to work on key NAMES only (``events.redact``: ``token``, ``api_key``, ``body`` … are dropped). Text the
host hands over under an ordinary key was kept verbatim: a worker's completion summary, a block reason, a Kanban
tool's error ("401: invalid key sk-…"). Those land in the event log, the idempotency ledger, attempt rows and Needs
Attention, and the diagnostics bundle a person shares. Every text from the host now passes through Hermes' own
redactor (``agent.redact:redact_sensitive_text``, public plugin API, ``force=True``) or, without Hermes, a small
fallback that covers the common credential shapes.

Each case brings a credential in through one real entry point, then searches EVERY text column of EVERY table, the
diagnostics bundle and the answer the caller got.
"""

from __future__ import annotations

import json

from _support import ActionCase, actions, db, diagnostics, events, hooks

UI = actions.Origin.ui(rpc="test", confirmed=True)
# Shapes, not real credentials: an OpenAI-style key, a GitHub token behind a Bearer header, an env assignment.
KEY = "sk-proj-Qm9vYmFyQmF6UXV4MTIzNDU2Nzg5MGFiY2RlZg"
GH = "ghp_R2l0SHViVG9rZW5FeGFtcGxlMDEyMzQ1Njc4OQ"
ENV = "OPENAI_API_KEY=zx9Kq2Lm8Np4Rs6Tv0Wx1Yz3Ab5Cd7Ef"
SECRETS = (KEY, GH, "zx9Kq2Lm8Np4Rs6Tv0Wx1Yz3Ab5Cd7Ef")
PLAN = {"nodes": [{"id": "a", "type": "task", "title": "A", "assignee": "coder", "max_automatic_retries": 1},
                  {"id": "end", "type": "terminal", "title": "Done"}],
        "edges": [{"source": "a", "target": "end"}]}


class SecretsAreNotKept(ActionCase):

    def setUp(self) -> None:
        super().setUp()
        self.board.model_kanban_idempotency()
        self.wid = actions.define_workflow(origin=UI, key="secrets", graph=PLAN)["workflow_id"]

    def leaks(self, *answers: object) -> list[str]:
        """Every place one of SECRETS still appears: a table.column, the diagnostics bundle, or an answer."""
        found: list[str] = []
        conn = db.connect()
        tables = [r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'")]
        for table in tables:
            cols = [r[1] for r in conn.execute(f"PRAGMA table_info({table})")]
            for row in conn.execute(f"SELECT * FROM {table}"):
                for col, value in zip(cols, row):
                    if isinstance(value, str) and any(s in value for s in SECRETS):
                        found.append(f"{table}.{col}")
        bundle = json.dumps(diagnostics.bundle(), default=str)
        if any(s in bundle for s in SECRETS):
            found.append("diagnostics bundle")
        for i, answer in enumerate(answers):
            if any(s in json.dumps(answer, default=str) for s in SECRETS):
                found.append(f"answer {i}")
        return sorted(set(found))

    def test_a_kanban_tool_error_quoting_a_key(self) -> None:
        self.board.replies["kanban_create"] = {"ok": False, "error": f"provider refused: 401 invalid key {KEY}"}
        out = actions.create_tasks(self.wid, origin=UI, node_ids=["a"], assignees={"a": "coder"})
        self.assertFalse(out["ok"])
        self.assertEqual(self.leaks(out), [])

    def test_a_comment_the_host_refuses_with_a_bearer_header(self) -> None:
        actions.create_tasks(self.wid, origin=UI, node_ids=["a"], assignees={"a": "coder"})
        self.board.replies["kanban_comment"] = {"ok": False, "error": f"upstream said: Authorization: Bearer {GH}"}
        out = actions.handoff(self.wid, origin=UI, kind="comment", node_id="a", body="Please keep it short.")
        self.assertEqual(self.leaks(out), [])

    def test_a_worker_summary_and_a_block_reason_from_the_hooks(self) -> None:
        created = actions.create_tasks(self.wid, origin=UI, node_ids=["a"], assignees={"a": "coder"})
        card = created["effect"]["created"][0]["task_id"]
        hooks.make_handler("kanban_task_blocked")(task_id=card, board="default", assignee="coder", run_id=1,
                                                  reason=f"cannot reach the API, my config has {ENV}")
        hooks.make_handler("kanban_task_completed")(task_id=card, board="default", assignee="coder", run_id=2,
                                                    summary=f"done; used key {KEY} for the call")
        self.assertEqual(self.leaks(), [])

    def test_a_retry_the_host_refuses(self) -> None:
        created = actions.create_tasks(self.wid, origin=UI, node_ids=["a"], assignees={"a": "coder"})
        card = created["effect"]["created"][0]["task_id"]
        self.board.tasks.append({"id": card, "title": "A", "assignee": "coder", "status": "blocked",
                                 "block_kind": None, "consecutive_failures": 3, "session_id": None})
        self.board.replies["kanban_unblock"] = {"ok": False, "error": f"denied ({ENV})"}
        out = actions.retry_step(self.wid, origin=UI, node_id="a")
        self.assertEqual(self.leaks(out), [])

    def test_the_text_around_a_secret_survives(self) -> None:
        kept = events.redact({"error": f"provider refused: 401 invalid key {KEY}"})["error"]
        self.assertNotIn(KEY, kept)
        self.assertIn("provider refused: 401 invalid key", kept, "only the credential goes, not the message")


if __name__ == "__main__":
    import unittest
    unittest.main()
