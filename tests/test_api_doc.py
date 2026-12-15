"""API.md names every door the code opens: each RPC method in `version.RPC_NAMES` has a row in the RPC table,
each GET route in `api.ROUTES` a row in the HTTP table, each agent tool a row in the tools table. The document
lagged behind the code by sixteen methods and six routes once; this keeps it from happening silently again."""

from __future__ import annotations

import re
import unittest

from _support import REPO, api, version


class ApiDocumentNamesEveryDoor(unittest.TestCase):
    def setUp(self) -> None:
        self.text = (REPO / "API.md").read_text(encoding="utf-8-sig")

    def _section(self, heading: str) -> str:
        start = self.text.index(heading)
        nxt = self.text.find("\n## ", start + len(heading))
        return self.text[start:nxt if nxt != -1 else None]

    def test_every_rpc_method_has_a_row(self) -> None:
        table = self._section("## Plugin RPC")
        missing = [name for name in version.RPC_NAMES if f"| `{name}` |" not in table]
        self.assertEqual(missing, [], "RPC methods API.md does not document")

    def test_every_get_route_has_a_row(self) -> None:
        table = self._section("## HTTP")
        missing = [r["path"] for r in api.ROUTES if f"| GET | `{r['path']}` |" not in table]
        self.assertEqual(missing, [], "GET routes API.md does not document")

    def test_every_agent_tool_has_a_row(self) -> None:
        table = self._section("## Agent tools")
        missing = [name for name in version.TOOL_NAMES if f"| `{name}` |" not in table]
        self.assertEqual(missing, [], "agent tools API.md does not document")

    def test_no_row_names_a_door_that_does_not_exist(self) -> None:
        rpc = set(re.findall(r"^\| `([a-z_]+)` \|", self._section("## Plugin RPC"), re.M))
        self.assertEqual(sorted(rpc - set(version.RPC_NAMES)), [])
        routes = set(re.findall(r"^\| GET \| `([^`]+)` \|", self._section("## HTTP"), re.M))
        self.assertEqual(sorted(routes - {r["path"] for r in api.ROUTES}), [])


if __name__ == "__main__":
    unittest.main()
