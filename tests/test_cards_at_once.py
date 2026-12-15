"""*Cards at once* holds: a start never creates more cards than may run at the same time (MASTER_ROADMAP M102-5).

Until 1.0.2 the limit a person sets (``max_parallel_tasks``, "Cards at once") was checked by nobody at the start:
with it at 1, one confirmed click on a plan of three independent steps made three cards, Hermes' dispatcher ran
all three, and the advisor reported the breach afterwards. The dry run meanwhile promised "up to 1 at once".

Two cards can run at the same time only if neither waits on the other, so the most that can ever run at once is
the largest set of the plan's unfinished cards with no dependency between them (the width of the dependency
order). A start now creates cards, in flow order, only while that width stays within the limit; the rest wait
for a later start, and the answer says why. A chain is created whole — its cards never run together — and a
finished card frees its place. No scheduling loop of our own: Hermes stays the only scheduler.
"""

from __future__ import annotations

import unittest

from _support import ActionCase, actions, dryrun, model, validate
from orchestrator.actions import Origin

UI = Origin.ui(rpc="test", confirmed=True)


def plan(edges: list[tuple[str, str]], tasks: str) -> dict:
    nodes = [{"id": t, "type": "task", "title": t.upper(), "assignee": "coder"} for t in tasks]
    nodes.append({"id": "end", "type": "terminal", "title": "Done"})
    sinks = [t for t in tasks if not any(s == t for s, _ in edges)]
    return {"nodes": nodes,
            "edges": [{"source": s, "target": t} for s, t in edges] + [{"source": t, "target": "end"} for t in sinks]}


class Width(unittest.TestCase):
    """The pure part: the largest set of steps no two of which wait on each other."""

    def width(self, graph: dict, ids: str) -> int:
        return validate.parallel_width(model.Graph.from_dict(graph), list(ids))

    def test_independent_steps_can_all_run_together(self) -> None:
        self.assertEqual(self.width(plan([], "abc"), "abc"), 3)

    def test_a_chain_never_runs_two_at_once(self) -> None:
        self.assertEqual(self.width(plan([("a", "b"), ("b", "c")], "abc"), "abc"), 1)

    def test_a_fan_out_runs_its_branches_together(self) -> None:
        self.assertEqual(self.width(plan([("s", "b"), ("s", "c"), ("b", "m"), ("c", "m")], "sbcm"), "sbcm"), 2)

    def test_steps_at_different_depths_can_still_overlap(self) -> None:
        # a -> b alongside c: when a finishes, b and c may run together although they are on different "waves".
        self.assertEqual(self.width(plan([("a", "b")], "abc"), "abc"), 2)


class CardsAtOnce(ActionCase):

    def setUp(self) -> None:
        super().setUp()
        self.board.model_kanban_idempotency()

    def start(self, graph: dict, *, cap: int, nodes: str | None = None) -> tuple[str, dict]:
        wid = actions.define_workflow(origin=UI, key=f"cap-{self.id()}-{len(self.board.calls)}-{id(graph)}", graph=graph)["workflow_id"]
        self.assertTrue(actions.set_policy(origin=UI, workflow_id=wid, mode="autonomous",
                                           limits={"max_parallel_tasks": cap})["ok"])
        return wid, self.create(wid, nodes or "".join(n["id"] for n in graph["nodes"] if n["type"] == "task"))

    def create(self, wid: str, nodes: str) -> dict:
        return actions.create_tasks(wid, origin=UI, node_ids=list(nodes), assignees={n: "coder" for n in nodes})

    def made(self, out: dict) -> list[str]:
        return [c["node_id"] for c in out["effect"].get("created") or []]

    def held(self, out: dict) -> dict[str, str]:
        return {s["node_id"]: s["reason"] for s in out["effect"].get("skipped") or []}

    def test_a_start_creates_no_more_cards_than_may_run_at_once(self) -> None:
        _wid, out = self.start(plan([], "abc"), cap=1)
        self.assertTrue(out["ok"], out.get("reason"))
        self.assertEqual(self.made(out), ["a"], "Cards at once = 1, and a, b, c could all run together")
        held = self.held(out)
        self.assertEqual(sorted(held), ["b", "c"])
        self.assertIn("Cards at once", held["b"])

    def test_a_chain_is_created_whole_because_its_cards_never_run_together(self) -> None:
        _wid, out = self.start(plan([("a", "b"), ("b", "c")], "abc"), cap=1)
        self.assertEqual(self.made(out), ["a", "b", "c"])

    def test_cards_waiting_behind_a_fan_out_count_too(self) -> None:
        # b and c both wait on s, but once s is done Hermes would run them together.
        _wid, out = self.start(plan([("s", "b"), ("s", "c")], "sbc"), cap=1)
        self.assertEqual(self.made(out), ["s", "b"])
        self.assertIn("c", self.held(out))

    def test_a_finished_card_frees_its_place(self) -> None:
        wid, out = self.start(plan([], "abc"), cap=1)
        self.assertEqual(self.made(out), ["a"])
        again = self.create(wid, "bc")
        self.assertEqual(self.made(again), [], "a is still out, so nothing more may start")
        card = out["effect"]["created"][0]["task_id"]
        self.board.tasks.append({"id": card, "title": "A", "assignee": "coder", "status": "done",  # a is finished
                                 "session_id": None})
        again = self.create(wid, "bc")
        self.assertEqual(self.made(again), ["b"])

    def test_the_limit_counts_cards_of_this_plan_only(self) -> None:
        self.start(plan([], "ab"), cap=1)
        _wid, out = self.start(plan([], "xy"), cap=1)
        self.assertEqual(self.made(out), ["x"])

    def test_the_dry_run_shows_the_same_cards_as_held(self) -> None:
        wid = actions.define_workflow(origin=UI, key="cap-dry", graph=plan([], "abc"))["workflow_id"]
        actions.set_policy(origin=UI, workflow_id=wid, mode="autonomous", limits={"max_parallel_tasks": 1})
        rows = {r["node_id"]: r for r in dryrun.simulate(wid)["tasks"]}
        self.assertEqual([n for n in "abc" if rows[n]["would_create"]], ["a"])
        self.assertIn("Cards at once", rows["b"]["held_by_limit"])


if __name__ == "__main__":
    unittest.main()
