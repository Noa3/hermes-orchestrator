"""Where our state lives, resolved the same way the host resolves it.

The install dir (``<hermes home>/plugins/hermes-orchestrator/``) is never a state location: it is
deleted by ``hermes plugins remove`` and rewritten by ``hermes plugins update``
(plugins/plugin_storage.py module docstring). State goes to
``<hermes home>/plugin-data/hermes-orchestrator/``.

Two resolvers, one provenance string — and an explicit ``HERMES_ORCHESTRATOR_DATA`` before both
(provenance ``override:``), because that is the override the README documents:

``host``     ``plugins.plugin_storage.plugin_data_dir`` — the sanctioned path, follows the active
             profile on every call, raises ``FileNotFoundError`` if the active named profile was
             deleted while a session stayed bound to it.
``offline``  used only when the host module is not importable: automated tests and a developer
             reading the tree. ``$HERMES_HOME/plugin-data/hermes-orchestrator``, else
             ``~/.hermes/plugin-data/...``.
             No host path is invented — it mirrors the host layout so an offline test DB has the
             same shape as a real one.

Nothing here bakes in a machine path, a user name or an account (spec: platform-independent).
"""

from __future__ import annotations

import os
from pathlib import Path

from .version import PLUGIN_ID

_OFFLINE_ENV = "HERMES_ORCHESTRATOR_DATA"
_PLUGIN_NAME_RE_OK = PLUGIN_ID  # validated by the host helper; our id satisfies ^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$


def _host_data_dir() -> Path:
    from plugins.plugin_storage import plugin_data_dir  # allow-listed import

    return Path(plugin_data_dir(PLUGIN_ID))


def _offline_data_dir() -> Path:
    override = os.environ.get(_OFFLINE_ENV, "").strip()
    if override:
        return Path(override).expanduser()
    home = os.environ.get("HERMES_HOME", "").strip()
    base = Path(home).expanduser() if home else Path.home() / ".hermes"
    return base / "plugin-data" / PLUGIN_ID


def resolve_data_dir() -> tuple[Path, str]:
    """Return ``(data_dir, provenance)``. Provenance is rendered in /preflight, never guessed.

    An explicit ``HERMES_ORCHESTRATOR_DATA`` wins over everything, including the host's helper: it is the
    override the README documents, and a person who sets it means it. Until 0.5.4 the host was asked first and
    the variable honoured only when Hermes was not importable — so inside Hermes' venv a dev server meant for a
    scratch database wrote into the active profile's real one. Without the variable nothing changes.
    """
    override = os.environ.get(_OFFLINE_ENV, "").strip()
    if override:
        return Path(override).expanduser(), f"override:{_OFFLINE_ENV}"
    try:
        return _host_data_dir(), "host:plugins.plugin_storage.plugin_data_dir"
    except FileNotFoundError:
        # The active named profile is gone. Falling back to a different home would silently
        # split one plugin across two databases, so this is an error, not a fallback.
        raise
    except Exception as exc:  # ImportError off-host, or a host helper change we must see
        return _offline_data_dir(), f"offline:{type(exc).__name__}: {exc}"


def data_dir() -> Path:
    path, _ = resolve_data_dir()
    path.mkdir(parents=True, exist_ok=True)
    return path


def db_path() -> Path:
    from .version import DB_FILENAME

    return data_dir() / DB_FILENAME
