"""Orchestrator settings: one validated table, global defaults plus per-project overrides.

Settings decide what "describe it and it gets built" is allowed to do on its own: the autonomy a new
project starts with, and whether planning starts the moment a project is created. Self-repair is
deliberately NOT a separate switch: it is the autonomy mode, which the policy enforces (Manual asks,
Assisted repairs and reports, Autonomous repairs within the retry budget) — a second switch that only
reworded a prompt would be a control without enforcement. Because settings widen what happens without a
further click, they follow the autonomy door's rule: only a person can change them (the ``ui`` door with a
literal ``true``), the server validates every value against a declared spec, and an unknown key is refused
rather than stored — a typo must not silently become a setting nobody reads.
"""

import os
import shutil
import tempfile
import unittest

from _support import db, events, rpc, settings, store


class SettingsCase(unittest.TestCase):
    def setUp(self) -> None:
        self._data_dir = tempfile.mkdtemp(prefix="hermes-orchestrator-settings-")
        self._saved_env = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._data_dir
        self.conn = db.connect(create=True)

    def tearDown(self) -> None:
        self.conn.close()
        if self._saved_env is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved_env
        shutil.rmtree(self._data_dir, ignore_errors=True)

    def effective(self, project_id: str | None = None) -> dict:
        body = settings.read(project_id=project_id)
        self.assertTrue(body["ok"], body)
        return {row["key"]: row for row in body["settings"]}


class Defaults(SettingsCase):
    def test_every_declared_key_reads_back_with_its_default_and_source(self):
        rows = self.effective()
        self.assertEqual(set(rows), set(settings.SPEC))
        for key, spec in settings.SPEC.items():
            self.assertEqual(rows[key]["value"], spec.default, key)
            self.assertEqual(rows[key]["source"], "default", key)

    def test_the_defaults_never_spend_or_act_on_their_own(self):
        # A fresh install must not start an agent without being told to, and starts in Manual.
        self.assertIs(settings.SPEC["auto_plan_on_create"].default, False)
        self.assertEqual(settings.SPEC["default_autonomy"].default, "manual")

    def test_there_is_no_separate_self_repair_switch(self):
        # Self-repair is the autonomy mode, enforced by the policy. A switch that only reworded the
        # planning prompt would be a control without enforcement.
        self.assertNotIn("auto_resolve", settings.SPEC)


class Writing(SettingsCase):
    def test_refuses_without_literal_true(self):
        out = rpc.settings_set_handler({"key": "default_autonomy", "value": "assisted"})
        self.assertFalse(out["ok"])
        self.assertIn("confirmed", out["error"])
        self.assertEqual(self.effective()["default_autonomy"]["source"], "default")

    def test_refuses_an_unknown_key_instead_of_storing_it(self):
        out = rpc.settings_set_handler({"key": "defualt_autonomy", "value": "assisted", "confirmed": True})
        self.assertFalse(out["ok"])
        self.assertIn("unknown setting", out["error"])

    def test_refuses_a_value_outside_the_declared_choices(self):
        out = rpc.settings_set_handler({"key": "default_autonomy", "value": "reckless", "confirmed": True})
        self.assertFalse(out["ok"])
        self.assertEqual(self.effective()["default_autonomy"]["value"], "manual")

    def test_refuses_a_string_where_a_boolean_is_declared(self):
        # "false" is truthy; the same rule every door learned in cb23527.
        out = rpc.settings_set_handler({"key": "auto_plan_on_create", "value": "false", "confirmed": True})
        self.assertFalse(out["ok"])

    def test_quiet_hours_take_a_window_or_nothing(self):
        def put(value):
            return rpc.settings_set_handler({"key": "quiet_hours", "value": value, "confirmed": True})
        for good in ("22:00-07:00", "12:00-13:30", ""):
            self.assertTrue(put(good)["ok"], good)
        self.assertEqual(self.effective()["quiet_hours"]["value"], "")
        for bad in ("22-07", "25:00-07:00", "22:00-22:00", "22:00 - 07:00", 7, None):
            self.assertFalse(put(bad)["ok"], bad)

    def test_a_global_write_is_read_back_and_audited(self):
        out = rpc.settings_set_handler({"key": "default_autonomy", "value": "assisted", "confirmed": True})
        self.assertTrue(out["ok"], out)
        row = self.effective()["default_autonomy"]
        self.assertEqual((row["value"], row["source"]), ("assisted", "global"))
        page = events.read_after(self.conn, after=0, limit=50)
        self.assertIn("settings.changed", [e["type"] for e in page["events"]])

    def test_a_project_override_wins_for_that_project_only(self):
        a = db.with_write(lambda conn: store.create_project(conn, name="A"))["project_id"]
        b = db.with_write(lambda conn: store.create_project(conn, name="B"))["project_id"]
        rpc.settings_set_handler({"key": "default_autonomy", "value": "assisted", "confirmed": True})
        out = rpc.settings_set_handler({"key": "default_autonomy", "value": "autonomous",
                                        "project_id": a, "confirmed": True})
        self.assertTrue(out["ok"], out)
        self.assertEqual(self.effective(a)["default_autonomy"]["value"], "autonomous")
        self.assertEqual(self.effective(a)["default_autonomy"]["source"], "project")
        self.assertEqual(self.effective(b)["default_autonomy"]["value"], "assisted")
        self.assertEqual(self.effective(b)["default_autonomy"]["source"], "global")

    def test_an_override_for_a_project_that_does_not_exist_is_refused(self):
        out = rpc.settings_set_handler({"key": "default_autonomy", "value": "assisted",
                                        "project_id": "pr-nope", "confirmed": True})
        self.assertFalse(out["ok"])

    def test_reset_removes_the_stored_value_and_falls_back(self):
        rpc.settings_set_handler({"key": "auto_plan_on_create", "value": True, "confirmed": True})
        out = rpc.settings_set_handler({"key": "auto_plan_on_create", "reset": True, "confirmed": True})
        self.assertTrue(out["ok"], out)
        row = self.effective()["auto_plan_on_create"]
        self.assertEqual((row["value"], row["source"]), (False, "default"))

    def test_text_settings_are_bounded(self):
        out = rpc.settings_set_handler({"key": "planner_instructions", "value": "x" * 5000,
                                        "confirmed": True})
        self.assertFalse(out["ok"])
        ok = rpc.settings_set_handler({"key": "planner_instructions", "value": "Prefer small steps.",
                                       "confirmed": True})
        self.assertTrue(ok["ok"], ok)


class PaneWording(unittest.TestCase):
    """The pane renders `settings.key.<key>.label/summary` and `settings.choice.<c>` from the backend's
    SPEC. A setting added here without its wording in every locale the pane ships would show a raw key in
    the UI, so this reads each locale's register (desktop/src/locales/<code>.ts, the list in i18n.ts) and
    fails on the gap."""

    def test_every_declared_setting_has_pane_wording_in_every_locale(self):
        import pathlib
        import re
        src = pathlib.Path(__file__).resolve().parents[1] / "desktop" / "src"
        listed = re.search(r"export const LOCALES = \[([^\]]*)\]", (src / "i18n.ts").read_text(encoding="utf-8-sig"))
        self.assertIsNotNone(listed, "i18n.ts no longer lists LOCALES")
        codes = re.findall(r"'([^']+)'", listed.group(1))
        self.assertIn("en", codes)
        self.assertIn("de", codes)
        for code in codes:
            path = src / "locales" / f"{code}.ts"
            self.assertTrue(path.is_file(), f"locale {code} is listed but {path.name} is missing")
            keys = set(re.findall(r"^\s*'([^']+)':", path.read_text(encoding="utf-8-sig"), flags=re.M))
            for key, spec in settings.SPEC.items():
                for needed in (f"settings.key.{key}.label", f"settings.key.{key}.summary"):
                    self.assertIn(needed, keys, f"{code} lacks {needed}")
                for choice in spec.choices:
                    self.assertIn(f"settings.choice.{choice}", keys, f"{code} lacks settings.choice.{choice}")

if __name__ == "__main__":
    unittest.main()
