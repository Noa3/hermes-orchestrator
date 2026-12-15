"""The parts that touch the host: registration, the HTTP door, and the shipped file set.

These tests exist because the expensive mistakes here are invisible offline: a misspelled
`register_tool` argument, a route that 404s, or an installer that ships a file the manifest never
listed. Each test therefore asserts against the *declared* surface (`version.py`,
`plugin-files.json`), not against a copy of it.
"""

from __future__ import annotations

import importlib.util
import json
import re
import shutil
import subprocess
import sys
import unittest
from pathlib import Path

from _support import REPO, api, db, preflight, rpc, tools, version, views  # noqa: F401


class FakeContext:
    """Stand-in for the host's plugin context, recording what the plugin registers."""

    def __init__(self):
        self.tools: list[dict] = []
        self.hooks: list[tuple[str, object]] = []
        self.rpc: list[tuple[str, object]] = []
        self.unload: list[object] = []
        self.warnings: list[str] = []
        self.dispatches: list[tuple[str, dict]] = []

    def dispatch_tool(self, tool_name, args, **kwargs):
        """The host's one write seam (hermes_cli/plugins_context.py:574). Records the call and answers
        like ``tools/registry.py`` does when the handler is fine: a JSON string, ok true."""
        self.dispatches.append((tool_name, dict(args)))
        return json.dumps({"ok": True, "tasks": [], "total": 0, "board": "default"})

    def register_tool(self, *args, **kwargs):
        self.tools.append({"args": args, "kwargs": kwargs})

    def register_hook(self, name, callback):
        self.hooks.append((name, callback))

    def register_rpc(self, name, handler):
        self.rpc.append((name, handler))

    def on_unload(self, callback):
        self.unload.append(callback)

    def warn(self, message):
        self.warnings.append(str(message))


def load_plugin_entry():
    """Import `backend/__init__.py` the way `plugins_loader._load_directory_module` does."""
    root = REPO / "backend"
    spec = importlib.util.spec_from_file_location(
        "hermes_plugin_entry_under_test", root / "__init__.py",
        submodule_search_locations=[str(root)])
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


class Registration(unittest.TestCase):
    def test_plugin_entry_registers_every_declared_component(self):
        module = load_plugin_entry()
        ctx = FakeContext()
        module.register(ctx)
        stage = module.REGISTRATION
        self.assertEqual(stage["plugin_id"], version.PLUGIN_ID)
        self.assertEqual(stage["version"], version.VERSION)
        self.assertEqual(stage["errors"], [], f"registration reported errors: {stage['errors']}")
        door = stage["stages"].get("mutation_door") or {}
        self.assertTrue(door.get("dispatch_bound"),
                        f"register(ctx) did not bind ctx.dispatch_tool: {door}")
        names = [t["kwargs"].get("name") or t["args"][0] for t in ctx.tools]
        self.assertEqual(sorted(names), sorted(version.TOOL_NAMES))
        self.assertEqual(sorted(name for name, _ in ctx.hooks), sorted(version.HOOK_KANBAN))
        self.assertEqual(sorted(name for name, _ in ctx.rpc), sorted(version.RPC_NAMES))
        self.assertTrue(ctx.unload, "without on_unload the plugin leaks its connections on reload")

    def test_unload_closes_the_write_door(self):
        # A reload must never be able to mutate through the previous ctx: after on_unload runs, every
        # verb refuses with the reason instead of dispatching on a stale context.
        module = load_plugin_entry()
        ctx = FakeContext()
        module.register(ctx)
        self.assertTrue(module._actions.handle_status()["dispatch_bound"])
        for callback in ctx.unload:
            callback()
        self.assertFalse(module._actions.handle_status()["dispatch_bound"])
        # probe_mutation_door is the honest read of the seam: with the handle cleared it reports
        # "missing" and dispatches nothing, which is what a host operator sees in the preflight table.
        probe = module._actions.probe_mutation_door()
        self.assertEqual(probe["status"], "missing", probe)
        self.assertEqual(ctx.dispatches, [], "a closed door must not reach the host")

    def test_registered_hook_handlers_never_raise_into_the_host(self):
        # A hook callback runs inside the host's own dispatch loop; raising there would break the
        # board for the user, so the handlers swallow everything (I7).
        module = load_plugin_entry()
        ctx = FakeContext()
        module.register(ctx)
        for name, handler in ctx.hooks:
            try:
                handler(task_id="does-not-exist", board="default", unexpected_object=object())
            except Exception as exc:  # noqa: BLE001 - that is exactly the failure under test
                self.fail(f"{name} handler raised {exc!r}")

    def test_registration_leaves_an_event_row(self):
        module = load_plugin_entry()
        module.register(FakeContext())
        from _support import events
        conn = db.connect(create=True)
        try:
            types = events.counts(conn)["by_type"]
            self.assertIn("plugin.loaded", types)
        finally:
            conn.close()


_JS_COMMENT = re.compile(r"/\*.*?\*/|//[^\n]*", re.S)


def _code_only(source: str) -> str:
    """Strip JS comments so a prose comment explaining a rule cannot trip the rule itself."""
    return _JS_COMMENT.sub(" ", source)


class HttpSurface(unittest.TestCase):
    def test_routes_are_get_only_unique_and_prefixed(self):
        surface = api.surface()
        paths = [r["path"] for r in surface["routes"]]
        self.assertEqual(len(paths), len(set(paths)), "two routes share a path")
        for route in surface["routes"]:
            self.assertEqual(route["method"], "GET", surface["note"])
            self.assertTrue(route["path"].startswith("/"))
        self.assertTrue(surface["prefix"].startswith("/api/plugins/"))

    def test_every_route_answers_with_json_and_a_status_code(self):
        conn = db.connect(create=True)
        from _support import migrations, store, two_node_plan
        migrations.apply_migrations(conn)
        wf = store.ensure_workflow(conn, key="api", title="API", actor="user")
        store.put_revision(conn, wf["id"], two_node_plan(), base_revision=0, actor="user")
        # A real project too, for the routes keyed on one (/projects/{project_id}/export).
        project = store.create_project(conn, name="API")
        conn.commit()
        conn.close()
        try:
            json.dumps(views.status())
        except TypeError as exc:
            self.fail(f"/status is not JSON-serialisable: {exc}")
        for route in api.ROUTES:
            name, handler = route["path"], route["handler"]
            self.assertTrue(route["summary"], f"{name} has no summary")
            status, payload = handler({}, {"workflow_id": wf["id"], "project_id": project["project_id"]})
            self.assertIsInstance(status, int, name)
            if status != 200:
                # A route may only be non-200 here if it declares itself degradable — meaning a host
                # read it needs is absent in this environment — and it must then say so in `gaps`
                # rather than return 200 with invented content.
                self.assertTrue(route.get("degradable"),
                                f"{name} returned {status} without declaring itself degradable")
                self.assertEqual(status, 503, f"{name}: {payload}")
                self.assertTrue(payload.get("gaps"), f"{name} degraded silently: {payload}")
            json.dumps(payload)

    def test_dashboard_tab_stays_hidden_until_a_webapp_bundle_exists(self):
        """A visible tab is a promise the host cannot keep.

        ``tab.hidden`` is what stops the webapp dashboard from adding a tab
        (web_server_dashboard.py:596,602-603); an un-hidden tab renders ``entry``, which the host
        defaults to ``dist/index.js`` (web_server_dashboard.py:625). We ship no such bundle, so an
        un-hidden tab here would be a broken page in the user's dashboard.
        """
        manifest = json.loads((REPO / "backend" / "dashboard" / "manifest.json").read_text(encoding="utf-8-sig"))
        entry = manifest.get("entry", "dist/index.js")
        bundle = REPO / "backend" / "dashboard" / entry
        visible = not manifest.get("tab", {}).get("hidden", False)
        if visible:
            self.assertTrue(bundle.is_file(), f"tab is visible but the bundle {entry} does not exist")
        # The other direction: a bundle that advertises itself as a scaffold is a placeholder page,
        # which is the one thing this repo forbids outright. Only the code counts — the file's own
        # comment is allowed to say the word while explaining why the code must not.
        if bundle.exists():
            text = _code_only(bundle.read_text(encoding="utf-8-sig"))
            for word in ("scaffold", "placeholder", "TODO", "coming soon"):
                self.assertNotIn(word, text, f"dashboard bundle declares itself {word!r}")
        self.assertEqual(manifest.get("slots"), [],
                         "declared slots imply components this bundle does not register")

    def test_unknown_workflow_is_404_not_500(self):
        for handler in (api.http_workflow, api.http_validate):
            status, payload = handler({}, {"workflow_id": "wf_does_not_exist"})
            self.assertEqual(status, 404, f"{handler.__name__}: {payload}")

    def test_policy_of_an_unknown_workflow_still_shows_the_table(self):
        # The policy table is the engine's own contract and is useful before anything exists; only the
        # per-workflow overrides are empty. A 404 here would hide the rules the pane renders.
        status, payload = api.http_policy({}, {"workflow_id": "wf_does_not_exist"})
        self.assertEqual(status, 200)
        self.assertEqual(payload["stored"], [])
        self.assertTrue(payload["table"])

    def test_build_router_says_no_when_fastapi_is_absent(self):
        # Standalone imports this package inside a gateway that may have no FastAPI at all, so the
        # door must report "not available" instead of raising at import time.
        result = api.build_router()
        self.assertTrue(result is None or hasattr(result, "routes") or callable(result))

    def test_preflight_never_claims_more_than_it_checked(self):
        report = views.preflight_report()
        self.assertIn("checks", report)
        self.assertIn("ready", report)
        for check in report["checks"]:
            self.assertIn(check["status"],
                          {preflight.OK, preflight.DEGRADED, preflight.MISSING, preflight.UNKNOWN},
                          check["id"])
            self.assertTrue(check.get("evidence"), f"{check['id']} has a status but no evidence")
            if check["status"] != "ok":
                self.assertTrue(check.get("fallback") or check.get("detail"),
                                f"{check['id']} is {check['status']} without saying what happens next")

    def test_the_desktop_half_is_looked_for_where_install_sh_puts_it(self):
        # install.sh:53 — a profile home's app root is two levels up; the root home is its own app root.
        self.assertEqual(preflight.desktop_root(Path("/h/.hermes/profiles/alpha")), Path("/h/.hermes"))
        self.assertEqual(preflight.desktop_root(Path("/h/.hermes")), Path("/h/.hermes"))
        self.assertEqual(preflight.desktop_root(Path("/srv/hermes-home")), Path("/srv/hermes-home"))


class ShippedFileSet(unittest.TestCase):
    def test_manifest_generator_reports_no_drift(self):
        proc = subprocess.run([sys.executable, str(REPO / "tools" / "gen_manifest.py"), "--check"],
                              capture_output=True, text=True, cwd=REPO)
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)

    def test_every_shipped_file_exists_and_nothing_uninstallable_is_listed(self):
        data = json.loads((REPO / "plugin-files.json").read_text(encoding="utf-8-sig"))
        self.assertTrue(data["files"])
        banned = {".hermes-package.json", "INSTALL_ORIGIN", "plugin-files.local.json"}
        dests = {entry["dest"] for entry in data["files"]}
        self.assertFalse(dests & banned, f"installable file set contains {dests & banned}")
        for entry in data["files"]:
            self.assertTrue((REPO / entry["source"]).is_file(), f"missing {entry['source']}")
            self.assertFalse(Path(entry["dest"]).is_absolute())
            self.assertNotIn("..", Path(entry["dest"]).parts, "a dest must not escape the plugin dir")

    def test_dashboard_api_file_is_a_module_the_host_can_import_by_path(self):
        # web_server_dashboard imports plugin_api.py as a standalone module, so relative imports in
        # it would fail at mount time.
        text = (REPO / "backend" / "dashboard" / "plugin_api.py").read_text(encoding="utf-8-sig")
        self.assertNotIn("\nfrom .", text)
        self.assertIn("router", text)

    @unittest.skipUnless(shutil.which("bash"), "install.sh is a POSIX shell script (README: Linux/macOS, or WSL/Git Bash on Windows); on native Windows the plugin installs with hermes plugins install")
    def test_installer_dry_run_writes_nothing(self):
        import os
        import tempfile
        with tempfile.TemporaryDirectory() as home:
            env = {**os.environ, "HERMES_HOME": home}
            proc = subprocess.run(["bash", str(REPO / "install.sh"), "--dry-run"], capture_output=True,
                                  text=True, encoding="utf-8", errors="replace", cwd=REPO, env=env)
            self.assertEqual(proc.returncode, 0, proc.stderr)
            self.assertIn("would install", proc.stdout)
            self.assertEqual([p for p in Path(home).rglob("*") if p.is_file()], [],
                             "a dry run must not create files")

    @unittest.skipUnless(shutil.which("bash"), "install.sh is a POSIX shell script (README: Linux/macOS, or WSL/Git Bash on Windows); on native Windows the plugin installs with hermes plugins install")
    def test_installer_dry_run_output_matches_the_real_install(self):
        import os
        import tempfile
        with tempfile.TemporaryDirectory() as home:
            env = {**os.environ, "HERMES_HOME": home}
            real = subprocess.run(["bash", str(REPO / "install.sh")], capture_output=True, text=True, encoding="utf-8", errors="replace",
                                  cwd=REPO, env=env)
            self.assertEqual(real.returncode, 0, real.stderr)
            plugin_dir = Path(home) / "plugins" / version.PLUGIN_ID
            installed = sorted(p.relative_to(plugin_dir).as_posix() for p in plugin_dir.rglob("*") if p.is_file())
            declared = sorted(e["dest"] for e in
                              json.loads((REPO / "plugin-files.json").read_text(encoding="utf-8-sig"))["files"])
            # The installer's own record of what it wrote (for clean updates and --uninstall) is bookkeeping, not
            # a shipped file — and it must name exactly the shipped set.
            self.assertEqual(installed, sorted([*declared, ".orchestrator-install.json"]))
            record = json.loads((plugin_dir / ".orchestrator-install.json").read_text(encoding="utf-8-sig"))
            self.assertEqual(sorted(record["files"]), declared)

    def test_import_gate_passes(self):
        proc = subprocess.run([sys.executable, str(REPO / "tools" / "check_imports.py")],
                              capture_output=True, text=True, cwd=REPO)
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)


class DesktopBuild(unittest.TestCase):
    r"""The desktop gate has to be checkable without a browser.

    The expensive failure mode here is a packaging check that *looks* strict and is actually noise: the
    first version of this gate scanned the built bundle with `/from\s*"([^"]+)"/` and reported JSX text
    (`{"live since "}` compiles to `["live since ", x]`) as an illegal import. A check that fails a
    correct bundle gets deleted, so the rule now lives in `check-externals.mjs`, which reads the
    metafile. These tests keep that from silently reverting.
    """

    def _pkg(self):
        return json.loads((REPO / "desktop" / "package.json").read_text(encoding="utf-8-sig"))

    def test_ci_runs_the_declared_gate_script(self):
        ci = (REPO / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8-sig")
        self.assertIn("npm run check", ci, "the desktop job must run the packaging gate")
        self.assertNotIn('matchAll(/from', ci,
                         "the retired bundle-text regex must not come back; see desktop/check-externals.mjs")
        self.assertEqual(self._pkg()["scripts"].get("check"), "node check-externals.mjs")
        self.assertTrue((REPO / "desktop" / "check-externals.mjs").is_file())

    def test_build_and_package_agree_on_what_may_stay_external(self):
        cfg = (REPO / "desktop" / "esbuild.config.mjs").read_text(encoding="utf-8-sig")
        match = re.search(r"const EXTERNALS = \[([^\]]*)\]", cfg)
        self.assertIsNotNone(match, "esbuild.config.mjs no longer declares EXTERNALS as a literal list")
        externals = set(re.findall(r"'([^']+)'", match.group(1)))
        # The host's loader resolves exactly these four and refuses every other specifier
        # (runtime-loader.ts:352-369 against the map in sdk/runtime.ts:61-70), so the two lists in this
        # repo are not two opinions — they are one fact written twice, and drift here breaks the plugin
        # at load time rather than at build time.
        self.assertEqual(externals, set(self._pkg()["hermes"]["legalSpecifiers"]))
        self.assertIn("react/jsx-runtime", externals,
                      "JSX is compiled to the automatic runtime; bundling React breaks the host dispatcher")


if __name__ == "__main__":
    unittest.main()
