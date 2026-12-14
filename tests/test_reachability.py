"""Category 16 — reachability: can anyone actually open a door a test just exercised?

Every other file in this suite starts from an action and asks whether it behaves. None of them could
catch `REQUIREMENTS.md` finding A1, because A1 was not a wrong behaviour: `actions.import_board` passed
all of its tests beautifully while nothing in the product — no RPC method, no route, no tool, no button —
was allowed to call it. A backend action with no door is a feature that does not exist, and a green suite
is entirely compatible with that (`ARCHITECTURE.md` § 17 says the same about the inverse, a button with no
backend).

The rule is derived, not listed, so a new verb cannot slip past it. Every door-facing action in
`actions.py` takes an ``origin`` keyword: an :class:`~orchestrator.actions.Origin` is what records *who
asked*, and a function that does not take one is internal plumbing (`set_handles`, `open_attention`) or a
read helper. That single property is the definition of "verb", so this test enumerates verbs from the
signatures and then asks the only question the old suite never asked: is there a door that names it?

What this cannot prove is stated in `TESTING.md`: a door is a method an agent or a script can call. That a
**person** can press it in the pane is a different claim, and that one needs the DOM harness (finding A5).
"""

from __future__ import annotations

import inspect
import re
import unittest
from pathlib import Path

from _support import actions, version  # noqa: F401  (actions first: sets HERMES_ORCHESTRATOR_DATA)

#: Where a door may legitimately live. A method here is reachable by a person's page, by an agent, or by
#: the read-only HTTP surface; anywhere else is internal code that no caller outside the package can name.
DOOR_FILES: tuple[str, ...] = (
    "rpc.py", "tools.py", "api.py", "hooks.py", "advisor.py", "views.py", "reconcile.py",
)

_PACKAGE = Path(actions.__file__).resolve().parent


def _door_text(name: str) -> str:
    path = _PACKAGE / name
    return path.read_text(encoding="utf-8") if path.exists() else ""


def _verbs() -> list[str]:
    """Every public action whose signature demands an ``origin`` — the ones that need a door."""
    out = []
    for name, fn in inspect.getmembers(actions, inspect.isfunction):
        if name.startswith("_") or fn.__module__ != actions.__name__:
            continue
        try:
            params = inspect.signature(fn).parameters
        except (TypeError, ValueError):  # pragma: no cover - a plain function always has a signature
            continue
        if "origin" in params:
            out.append(name)
    return sorted(out)


class ReachabilityCase(unittest.TestCase):

    def setUp(self) -> None:
        self.sources = {name: _door_text(name) for name in DOOR_FILES}

    def test_the_suite_knows_what_counts_as_a_verb(self) -> None:
        # If this fails, the derived rule stopped matching reality — which would silently switch the test
        # below off. Six verbs today: create a plan, adopt a board, create tasks, hand off, reply, pause.
        self.assertEqual(
            _verbs(),
            ["create_tasks", "define_workflow", "handoff", "import_board", "reply_attention",
             "set_pause"])

    def test_every_verb_is_reached_by_a_door(self) -> None:
        for name in _verbs():
            with self.subTest(verb=name):
                reached = sorted(f for f, text in self.sources.items() if f".{name}(" in text)
                self.assertTrue(
                    reached,
                    f"actions.{name}() is a verb with no door: it is written and tested but nothing in "
                    f"the product can call it (the shape of REQUIREMENTS.md finding A1)")

    def test_creating_a_workflow_is_reachable_without_a_console_by_an_agent_too(self) -> None:
        """The precise regression guard for A1's second half.

        `import_board` reached only an RPC (a person's door); an agent that wants a plan needs
        `orchestrator_define_workflow`. Both facts are cheap to lose in a refactor, and losing either one
        puts us back to a control centre with nothing to control.
        """
        self.assertIn(".define_workflow(", self.sources["rpc.py"])
        self.assertIn(".import_board(", self.sources["rpc.py"])
        self.assertIn(".define_workflow(", self.sources["tools.py"])

    def test_no_pane_button_points_at_a_method_that_does_not_exist(self) -> None:
        """The inverse fake, checked at the other end of the wire.

        The pane spells its method names out (`desktop/src/api.ts`, `export const RPC`), and the host's
        namespace is `plugin.<plugin_id>.<name>` — so a name that is not in `version.RPC_NAMES` would
        reach the gateway and fail as a transport error on someone's screen. Reading the names out of the
        TypeScript rather than restating them keeps this honest across refactors in either language.

        What this deliberately does *not* assert is the other direction. `define_workflow` and
        `import_board` have no button; that is finding A5, recorded in `REQUIREMENTS.md` as open, because
        a button is only allowed once the DOM harness can click it (`TESTING.md` category 12).
        """
        source = (_PACKAGE.parent.parent / "desktop" / "src" / "api.ts").read_text(encoding="utf-8")
        pressed = set(re.findall(r"plugin\.\$\{PLUGIN_ID\}\.([a-z_]+)", source))
        self.assertTrue(pressed, "no RPC names found in the pane source: the pattern stopped matching")
        declared = set(version.RPC_NAMES)
        self.assertEqual(sorted(pressed - declared), [],
                         f"the pane calls methods this plugin does not register: {sorted(pressed - declared)}")
        self.assertTrue({"define_workflow", "import_board"} <= declared,
                        "the creation doors must stay registered even while they have no button")


if __name__ == "__main__":  # pragma: no cover
    unittest.main()
