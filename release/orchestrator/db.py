"""SQLite access for our own state, with one writer rule per transaction.

The host gives plugins ``plugins.plugin_storage.plugin_db(name, filename)`` → a WAL connection on
``<data dir>/data.db`` opened through ``hermes_cli.sqlite_util.open_db`` with ``foreign_keys=True``
and ``check_same_thread=False`` (plugins/plugin_storage.py:37-48). We use it when importable, and an
explicit offline path otherwise so automated tests never need a live host (PLUGIN_MINING.md P10).

Rules this module enforces:

* A connection is opened for one unit of work and closed. No connection is held across a Kanban
  read or an LLM call — PLUGIN_MINING.md P3 found a plugin that held one open across a step.
* Writes go through :func:`write_tx`, which takes ``BEGIN IMMEDIATE`` and retries the transient
  ``database is locked`` with a bounded backoff. Two writers can coexist (the hook-side appender and
  the store); readers never block on WAL.
* We never touch ``kanban.db`` from here. That file is read read-only in ``kanban_view.py`` and
  written only through Hermes' own agent tools (ARCHITECTURE.md § 4).
"""

from __future__ import annotations

import contextlib
import logging
import sqlite3
import time
from pathlib import Path
from typing import Callable, Iterator

from .paths import db_path, resolve_data_dir
from .version import DB_FILENAME, PLUGIN_ID

logger = logging.getLogger(__name__)

_LOCK_RETRY_LIMIT = 5
_LOCK_BACKOFF_S = 0.05
_PROVENANCE: dict[str, str] = {}


def _host_connect() -> sqlite3.Connection:
    from plugins.plugin_storage import plugin_db  # allow-listed import

    return plugin_db(PLUGIN_ID, DB_FILENAME)


def _offline_connect(path: Path) -> sqlite3.Connection:
    """Mirror of the host PRAGMA set for tests and off-host runs.

    The host applies WAL through a shared helper that degrades to ``DELETE`` on network filesystems
    and never live-downgrades (plugins/plugin_storage.py:44-46). We reproduce the intent, not the
    helper: try WAL, fall back to DELETE on any failure, and say which one we got.
    """
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path), timeout=5.0, check_same_thread=False)
    conn.execute("PRAGMA foreign_keys=ON")
    conn.execute("PRAGMA busy_timeout=5000")
    try:
        mode = conn.execute("PRAGMA journal_mode=WAL").fetchone()[0]
        if str(mode).lower() != "wal":
            raise sqlite3.OperationalError(f"journal_mode stayed {mode!r}")
    except sqlite3.Error as exc:
        _PROVENANCE["journal_mode"] = f"DELETE (WAL refused: {exc})"
        conn.execute("PRAGMA journal_mode=DELETE")
    else:
        _PROVENANCE["journal_mode"] = "WAL"
    conn.execute("PRAGMA synchronous=NORMAL")
    return conn


def is_lock_error(exc: BaseException) -> bool:
    """True for the transient 'cannot write in a concurrent transaction' family."""
    try:
        # Public, non-deprecated home of the helper. The `hermes_state` alias still works but
        # raises a DeprecationWarning and is removed upstream in v0.27.0.
        from storage_errors import is_sqlite_lock_error  # allow-listed import

        return bool(is_sqlite_lock_error(exc))
    except Exception:
        pass
    if not isinstance(exc, sqlite3.OperationalError):
        return False
    text = str(exc).lower()
    return "locked" in text or "busy" in text


def connect(create: bool = True) -> sqlite3.Connection:
    """Open our database, migrating it first when it is new.

    ``create=False`` is the read path used by the API: an un-migrated database answers as empty
    rather than performing first-time init from a reader (PLUGIN_MINING.md P3).

    An explicit ``HERMES_ORCHESTRATOR_DATA`` is honoured before the host's helper (``paths.resolve_data_dir``):
    the connection and the path the preflight reports must be the same file.
    """
    path, provenance = resolve_data_dir()
    if provenance.startswith("override:"):
        conn = _offline_connect(path / DB_FILENAME)
        _PROVENANCE["connection"] = provenance
    else:
        try:
            conn = _host_connect()
            _PROVENANCE["connection"] = "host:plugins.plugin_storage.plugin_db"
        except Exception as exc:  # off-host: tests, lint, a developer checkout
            conn = _offline_connect(path / DB_FILENAME)
            _PROVENANCE["connection"] = f"offline:{provenance}"
            logger.debug("using offline sqlite resolver: %s", exc)
    if conn.row_factory is None:
        conn.row_factory = sqlite3.Row
    if create:
        from .migrations import apply_migrations

        apply_migrations(conn)
    return conn


@contextlib.contextmanager
def db(create: bool = True) -> Iterator[sqlite3.Connection]:
    conn = connect(create=create)
    try:
        yield conn
    finally:
        conn.close()


@contextlib.contextmanager
def write_tx(conn: sqlite3.Connection) -> Iterator[sqlite3.Connection]:
    """``BEGIN IMMEDIATE`` + commit/rollback, retrying the transient lock error."""
    attempt = 0
    while True:
        try:
            conn.execute("BEGIN IMMEDIATE")
            break
        except sqlite3.Error as exc:
            if not is_lock_error(exc) or attempt >= _LOCK_RETRY_LIMIT:
                raise
            attempt += 1
            time.sleep(_LOCK_BACKOFF_S * (2 ** (attempt - 1)))
    try:
        yield conn
    except BaseException:
        with contextlib.suppress(sqlite3.Error):
            conn.rollback()
        raise
    else:
        conn.commit()


def with_write(fn: Callable[[sqlite3.Connection], object]) -> object:
    """Run ``fn`` inside one write transaction on a fresh connection."""
    conn = connect()
    try:
        with write_tx(conn) as tx:
            return fn(tx)
    finally:
        conn.close()


def provenance() -> dict[str, str]:
    """How the last connection was opened — surfaced in /preflight so this is never a guess."""
    out = dict(_PROVENANCE)
    out.setdefault("connection", "unused")
    out.setdefault("journal_mode", "host-managed")
    return out


def database_file() -> str:
    try:
        return str(db_path())
    except Exception as exc:  # a deleted active profile raises; report it, do not invent a path
        return f"unavailable: {type(exc).__name__}: {exc}"
