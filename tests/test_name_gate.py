"""The name gate: no call site may name something the file never defines.

Why this exists in the repository rather than in someone's head: `create_tasks` had a branch — the
Validator refusing a revision at apply time — that called `_raise_attention(...)`. Nothing by that name
was ever defined, so the plugin's most important path, *stop and tell the person why*, ended in
`NameError` instead of a refusal. `compileall` accepted it, the import gate accepted it, and the unit
tests accepted it, because no test had ever made the Validator refuse there. The branch was reached for
real only once the create door was driven against the actual Hermes write path.

A check that can be silenced by becoming a no-op is not a check, so the second test below feeds the
checker a file with exactly the bug shape and requires it to complain.
"""

from __future__ import annotations

import importlib.util
import pathlib
import subprocess
import sys
import tempfile
import unittest

_ROOT = pathlib.Path(__file__).resolve().parent.parent


def _loader():
    spec = importlib.util.spec_from_file_location("check_names", _ROOT / "tools" / "check_names.py")
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(module)
    return module


class NameGate(unittest.TestCase):

    @classmethod
    def setUpClass(cls) -> None:
        cls.gate = _loader()

    def test_the_shipped_tree_has_no_unresolved_references(self) -> None:
        problems: list[str] = []
        for folder in ("backend", "tools", "tests"):
            files = sorted(p for p in (_ROOT / folder).rglob("*.py") if "__pycache__" not in str(p))
            self.assertGreater(len(files), 0, f"{folder} vanished; the gate would pass by accident")
            for f in files:
                problems.extend(self.gate.audit(f))
        self.assertEqual(problems, [], "unresolved references:\n" + "\n".join(problems))

    def test_the_gate_notices_the_bug_it_was_written_for(self) -> None:
        """The shape from `create_tasks`: a refusal branch that calls a helper nobody defined."""
        with tempfile.TemporaryDirectory() as tmp:
            bad = pathlib.Path(tmp) / "broken.py"
            bad.write_text(
                "import json\n\n\n"
                "def apply(graph):\n"
                "    if not graph:\n"
                "        _raise_attention(workflow_id='wf-1', problem=json.dumps({}))\n"
                "    return {'ok': True}\n", encoding="utf-8")
            found = self.gate.audit(bad)
            self.assertEqual(len(found), 1, found)
            self.assertIn("_raise_attention", found[0])
            self.assertNotIn("json", found[0], "a real import must not be reported")

    def test_the_gate_is_wired_into_the_same_command_the_docs_promise(self) -> None:
        """A gate nobody runs is a comment. It must be reachable exactly as README says."""
        readme = (_ROOT / "README.md").read_text(encoding="utf-8-sig")
        self.assertIn("tools/check_names.py", readme)
        workflow = (_ROOT / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8-sig")
        self.assertIn("check_names.py", workflow)
        out = subprocess.run([sys.executable, str(_ROOT / "tools" / "check_names.py"),
                              str(_ROOT / "backend")], capture_output=True, text=True, cwd=_ROOT)
        self.assertEqual(out.returncode, 0, out.stdout + out.stderr)
        self.assertIn("name gate: ok", out.stdout)


if __name__ == "__main__":  # pragma: no cover
    unittest.main()
