"""One-off audit: every name a function reads must be defined somewhere in its module or in builtins.

This is a deliberately blunt instrument. A name is *accepted* if it appears anywhere in the same file as a
definition (function, class, import, assignment, argument, loop/with/comprehension target, exception
binding, `global`/`nonlocal`), so it will not catch a name that exists but has the wrong type — that is not
what it is for. It catches the class of bug that compileall and the import gate both wave through: a call
site that names something which does not exist at all, which only crashes when that exact branch runs.
"""
from __future__ import annotations

import ast
import builtins
import pathlib
import sys

KNOWN_EXTRA = {"__file__", "__name__", "__doc__", "__all__", "__spec__", "__loader__", "__package__",
               "__builtins__", "__path__", "self", "cls"}


class Collector(ast.NodeVisitor):
    """Every name this file binds, anywhere, plus every name it reads."""

    def __init__(self) -> None:
        self.bound: set[str] = set()
        self.reads: list[tuple[int, str]] = []

    def visit_FunctionDef(self, node):
        self.bound.add(node.name)
        self._args(node.args)
        self.generic_visit(node)

    visit_AsyncFunctionDef = visit_FunctionDef

    def visit_Lambda(self, node):
        # The parameters of a lambda are as local as a def's; without this, every
        # `with_write(lambda conn: …)` reads as an unresolved name.
        self._args(node.args)
        self.generic_visit(node)

    def visit_ClassDef(self, node):
        self.bound.add(node.name)
        self.generic_visit(node)

    def _args(self, a):
        for arg in list(a.posonlyargs) + list(a.args) + list(a.kwonlyargs):
            self.bound.add(arg.arg)
        for a2 in (a.vararg, a.kwarg):
            if a2:
                self.bound.add(a2.arg)

    def _target(self, t):
        if isinstance(t, ast.Name):
            self.bound.add(t.id)
        elif isinstance(t, (ast.Tuple, ast.List)):
            for e in t.elts:
                self._target(e)
        elif isinstance(t, ast.Starred):
            self._target(t.value)

    def visit_Assign(self, node):
        for t in node.targets:
            self._target(t)
        self.generic_visit(node)

    def visit_AnnAssign(self, node):
        self._target(node.target)
        self.generic_visit(node)

    def visit_AugAssign(self, node):
        self._target(node.target)
        self.generic_visit(node)

    def visit_for(self, node):
        self._target(node.target)
        self.generic_visit(node)

    visit_For = visit_async_for = visit_for
    visit_AsyncFor = visit_for

    def visit_comprehension(self, node):
        self._target(node.target)
        self.generic_visit(node)

    def _comprehension(self, node):
        for gen in node.generators:
            self.visit_comprehension(gen)
        self.generic_visit(node)

    visit_ListComp = _comprehension
    visit_SetComp = _comprehension
    visit_DictComp = _comprehension
    visit_GeneratorExp = _comprehension

    def visit_withitem(self, node):
        if node.optional_vars:
            self._target(node.optional_vars)
        self.generic_visit(node)

    def visit_ExceptHandler(self, node):
        if node.name:
            self.bound.add(node.name)
        self.generic_visit(node)

    def visit_Import(self, node):
        for a in node.names:
            self.bound.add((a.asname or a.name).split(".")[0])

    def visit_ImportFrom(self, node):
        for a in node.names:
            if a.name == "*":
                self.bound.add("*")
            self.bound.add(a.asname or a.name)

    def visit_Global(self, node):
        self.bound.update(node.names)

    visit_Nonlocal = visit_Global

    def visit_Name(self, node):
        if isinstance(node.ctx, ast.Store):
            self.bound.add(node.id)
        else:
            self.reads.append((node.lineno, node.id))
        self.generic_visit(node)


def audit(path: pathlib.Path) -> list[str]:
    tree = ast.parse(path.read_text(encoding="utf-8-sig"), filename=str(path))
    c = Collector()
    c.visit(tree)
    if "*" in c.bound:
        return []
    allowed = c.bound | set(dir(builtins)) | KNOWN_EXTRA
    out = []
    for line, name in c.reads:
        if name not in allowed:
            out.append(f"{path}:{line}: reads {name!r}, which this file never defines")
    return sorted(set(out))


def main() -> int:
    root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "backend")
    problems: list[str] = []
    files = sorted(p for p in root.rglob("*.py") if "__pycache__" not in str(p))
    for f in files:
        problems.extend(audit(f))
    for p in problems:
        print(p)
    print(f"name gate: {'FAILED' if problems else 'ok'} ({len(files)} files;"
          f" {len(problems)} unresolved reference(s))")
    return 1 if problems else 0


if __name__ == "__main__":
    raise SystemExit(main())
