"""Roles of the bots (REQUIREMENTS 38.5 "roles"): one `bot: role` per line in Settings, checked on the server, and named
in the planning brief so a planner assigns work by what each bot is for — not by guessing from names."""

from __future__ import annotations

import os
import shutil
import tempfile
import unittest

from _support import actions, db, planning, settings

UI = actions.Origin.ui(rpc="test", confirmed=True)


class Roles(unittest.TestCase):
    def setUp(self) -> None:
        self._dir = tempfile.mkdtemp(prefix="hermes-orchestrator-roles-")
        self._saved = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._dir
        db.connect(create=True).close()

    def tearDown(self) -> None:
        if self._saved is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved
        shutil.rmtree(self._dir, ignore_errors=True)

    def write(self, text):
        return settings.write(origin=UI, key="agent_roles", value=text)

    def test_lines_of_bot_and_role_are_accepted_and_anything_else_is_named(self) -> None:
        self.assertTrue(self.write("runa: rules and game-state regressions\nvela: review lane\n")["ok"])
        for bad in ("just text", "Runa: capital letters", "runa:", "../x: path", "runa: a\nruna: twice", 5):
            out = self.write(bad)
            self.assertFalse(out["ok"], bad)

    def test_the_brief_names_each_bot_with_its_role_and_the_review_rule(self) -> None:
        self.write("runa: rules and game-state regressions\nvela: review lane")
        conn = db.connect()
        try:
            brief = planning.build_brief({"project_id": "pr_x", "name": "P", "goal": "Build it"},
                                         settings.effective(conn), run_id="run_1")
        finally:
            conn.close()
        self.assertIn("- runa: rules and game-state regressions", brief)
        self.assertIn("- vela: review lane", brief)
        self.assertIn("V15", brief)

    def test_without_roles_the_brief_is_unchanged(self) -> None:
        conn = db.connect()
        try:
            brief = planning.build_brief({"project_id": "pr_x", "name": "P", "goal": "Build it"},
                                         settings.effective(conn), run_id="run_1")
        finally:
            conn.close()
        self.assertNotIn("what each is for", brief)


if __name__ == "__main__":
    unittest.main()
