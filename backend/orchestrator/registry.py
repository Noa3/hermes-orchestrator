"""Agent Registry read model (ARCHITECTURE.md § 14): who could do the work, according to the host.

Two different kinds of evidence are kept apart on purpose, because conflating them is how an
orchestration UI starts lying:

* **profiles** — what the host knows how to start. Source: ``hermes_cli.profiles.list_profiles()``
  (``/opt/hermes-agent/hermes_cli/profiles.py``, returns ``list[ProfileInfo]`` with
  ``name, path, is_default, gateway_running, model, provider, has_env, skill_count, display_name,
  description``). This is a *capability* list: a profile existing does not mean a worker is running.
* **assignees** — who actually has tasks on the board right now. Source:
  ``kanban_view.assignee_probe()``, which reads the tasks table with ``mode=ro``.

A profile with no tasks is listed as idle, not as an available worker, and the view never claims a
worker was spawned. Nothing here spawns, provisions or mutates a profile: the only host call made is
a read, and every failure path returns a gap string instead of a guess (§ 17).
"""

from __future__ import annotations

from typing import Any

from . import kanban_view
from .version import PLUGIN_ID

_MAX_DESCRIPTION = 200


def _profiles_module():
    import hermes_cli.profiles as profiles  # allow-listed import, read-only use

    return profiles


def profile_agents() -> dict[str, Any]:
    """Local profiles as agents, exactly as the host reports them."""
    try:
        profiles = _profiles_module()
    except Exception as exc:
        return {"agents": [], "source": "unavailable",
                "gaps": [f"hermes_cli.profiles not importable ({type(exc).__name__}: {exc}); "
                         "no filesystem fallback is attempted"]}
    if not hasattr(profiles, "list_profiles"):
        return {"agents": [], "source": "unavailable",
                "gaps": ["hermes_cli.profiles has no list_profiles(); refusing to guess the board"]}
    try:
        infos = profiles.list_profiles(lazy_skill_count=True)
    except Exception as exc:
        return {"agents": [], "source": "unavailable",
                "gaps": [f"list_profiles() raised {type(exc).__name__}: {exc}"]}
    agents: list[dict[str, Any]] = []
    for info in infos:
        name = getattr(info, "name", None)
        if not name:
            continue
        description = str(getattr(info, "description", "") or "")
        agents.append({
            "id": str(name),
            "name": str(name),
            "display_name": str(getattr(info, "display_name", "") or "") or None,
            "is_default": bool(getattr(info, "is_default", False)),
            "gateway_running": bool(getattr(info, "gateway_running", False)),
            "model": getattr(info, "model", None),
            "provider": getattr(info, "provider", None),
            "has_env": bool(getattr(info, "has_env", False)),
            "skill_count": getattr(info, "skill_count", None),
            "description": description[:_MAX_DESCRIPTION] or None,
            "description_truncated": len(description) > _MAX_DESCRIPTION,
        })
    agents.sort(key=lambda a: (not a["is_default"], a["name"]))
    return {"agents": agents, "source": "hermes_cli.profiles.list_profiles",
            "count": len(agents), "gaps": [
                "a profile is a capability, not a running worker; nothing here was spawned"]}


def run_elsewhere_probe() -> dict[str, Any]:
    """Presence check for the Distributed seam, reported as presence only (§ 14).

    ``profiles_run_elsewhere`` exists in 1.0.2; its cross-host behaviour has never been measured on
    this machine, so the honest status is ``present`` with an explicit "behaviour unmeasured" note.
    It is never called from a read model.
    """
    try:
        import hermes_cli.profiles_run_elsewhere as mod  # allow-listed import, never invoked
    except Exception as exc:
        return {"run_elsewhere": "missing",
                "detail": f"hermes_cli.profiles_run_elsewhere not importable ({type(exc).__name__})",
                "fallback": "Distributed mode is not offered on this host"}
    names = [n for n in ("run_elsewhere", "mark_profile_run_elsewhere") if hasattr(mod, n)]
    if not names:
        return {"run_elsewhere": "missing",
                "detail": "module imports but exposes neither run_elsewhere nor mark_profile_run_elsewhere",
                "fallback": "Distributed mode is not offered on this host"}
    return {"run_elsewhere": "present",
            "detail": f"found {', '.join(names)}",
            "fallback": "behaviour unmeasured; Distributed remains opt-in (never required)"}


def assignee_probe(*, board: str | None = None) -> dict[str, Any]:
    """Who may be assigned — the one answer every door that validates (V6) or records a choice uses.

    A Kanban assignee is a profile the host's dispatcher starts, so the host's profile list is the
    authority; names already seen on the board are added, because a card may name a profile this host
    does not list. Only when the profile list cannot be read does the board alone answer, and its gaps say
    so. (Until 0.5.3 define_workflow validated against the merged registry while validate_revision,
    assign_agent and the import preview read the board alone: the same plan passed one door and failed
    the next, and on a fresh board nobody could be assigned at all.)
    """
    profiles = profile_agents()
    observed = kanban_view.assignee_probe(board=board)
    names = [str(a["name"]) for a in profiles["agents"] if a.get("name")]
    seen = [str(x.get("assignee") or x.get("name") or "") if isinstance(x, dict) else str(x)
            for x in observed.get("assignees", [])]
    if not names:
        return {**observed, "gaps": list(observed.get("gaps", [])) + list(profiles["gaps"])}
    return {
        "assignees": list(dict.fromkeys(names + [s for s in seen if s])),
        "capabilities": observed.get("capabilities", {}),
        "profiles": names,
        "observed_assignees": [s for s in seen if s],
        "source": f"{profiles['source']} + distinct tasks.assignee on this board",
        "observed_at": observed.get("observed_at"),
        # The board-only caveat no longer applies once the profile list answered.
        "gaps": [g for g in observed.get("gaps", []) if "never touched a task" not in g]
                + list(profiles["gaps"]),
    }


def registry() -> dict[str, Any]:
    """The merged registry the Orchestrator page renders: capability + observed assignees."""
    profiles = profile_agents()
    observed = kanban_view.assignee_probe()
    boards, board_gaps = kanban_view.list_boards()
    by_name = {a["name"]: a for a in profiles["agents"]}
    merged: list[dict[str, Any]] = []
    for entry in observed.get("assignees", []):
        name = entry.get("assignee") or entry.get("name") if isinstance(entry, dict) else entry
        if not name:
            continue
        known = by_name.get(str(name))
        merged.append({
            "name": str(name),
            "observed_on_board": True,
            "known_profile": known is not None,
            "tasks": entry.get("tasks") if isinstance(entry, dict) else None,
            "gateway_running": known.get("gateway_running") if known else None,
            "model": known.get("model") if known else None,
        })
    for name, agent in by_name.items():
        if any(m["name"] == name for m in merged):
            continue
        merged.append({"name": name, "observed_on_board": False, "known_profile": True,
                       "tasks": None, "gateway_running": agent["gateway_running"],
                       "model": agent["model"]})
    merged.sort(key=lambda m: (not m["observed_on_board"], not m["gateway_running"], m["name"]))
    gaps = list(profiles["gaps"]) + list(observed.get("gaps", [])) + list(board_gaps)
    return {
        "ok": bool(profiles["agents"]) or bool(merged),
        "plugin_id": PLUGIN_ID,
        "agents": merged,
        "profiles": profiles,
        "observed_assignees": observed.get("assignees", []),
        "capabilities": observed.get("capabilities", {}),
        "boards": boards,
        "run_elsewhere": run_elsewhere_probe(),
        "channel_note": "capability list from the host + assignees read from the board; no worker "
                        "was started and no session was opened",
        "gaps": sorted(set(gaps)),
    }
