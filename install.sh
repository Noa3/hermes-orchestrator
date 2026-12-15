#!/usr/bin/env bash
# Install the Hermes Visual Orchestrator into a Hermes home.
#
# What it does:  copies the generated file set (plugin-files.json) into $HERMES_HOME/plugins/<id>/,
#                and the built desktop bundle (if present) into $HERMES_HOME/desktop-plugins/<id>/.
# What it does not do: start, reload or enable anything. A running gateway has already imported the
#                plugin path list, so the last message this script prints is the step a human runs.
#
# POSIX shell only (Linux/macOS, or WSL/Git Bash on Windows): the plugin tree is the same layout
# everywhere because it is derived from $HERMES_HOME, never from a compiled-in path.
#
#   ./install.sh                    install into $HERMES_HOME; re-running repairs a broken install, and an
#                                   update removes the files the new version no longer ships
#   ./install.sh --profile alpha    install into the bot (profile) "alpha" — the one you make the
#                                   orchestrator; `default` is the root home. Combines with every option.
#   ./install.sh --check            compare the installed files with this checkout; exit 1 if not intact
#   ./install.sh --uninstall        remove the plugin's files; its data (plans, history, backups) stays
#   ./install.sh --uninstall --purge-data   remove the data as well
#   ./install.sh --dry-run          print every planned action, write nothing (also with --uninstall)
#   ./install.sh --print-home       print the detected Hermes home and exit
#
# One bot is the orchestrator; install the backend there. The desktop half is app-wide, so the
# Orchestrator tab appears beside every bot and talks to the one chosen under
# Settings ▸ Plugins ▸ Orchestrator.
set -euo pipefail

REPO="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PLUGIN_ID="hermes-orchestrator"
DRY_RUN=0
PRINT_HOME=0
CHECK=0
UNINSTALL=0
PURGE_DATA=0
PROFILE=""
# The cron job the advisor schedule creates (backend/orchestrator/version.py CRON_ADVISOR_JOB).
ADVISOR_JOB="hermes-orchestrator-advisor"
# What an install wrote, so the next one removes what a new version no longer ships (and uninstall knows its own).
RECORD_NAME=".orchestrator-install.json"

log() { printf '%s\n' "$*"; }
die() { printf 'install: %s\n' "$*" >&2; exit 1; }

usage() {
  sed -n '2,19p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
}

# --- Hermes home -------------------------------------------------------------
# Mirrors hermes_constants.get_hermes_home(): the environment wins, the per-user default is second.
# Nothing here reads a config file or guesses an install prefix, so the same script works on a
# laptop, a container and a headless host with no extra flags.
detect_home() {
  if [[ -n "${HERMES_HOME:-}" ]]; then
    printf '%s\n' "$HERMES_HOME"
  else
    printf '%s\n' "${HOME:?HOME is not set}/.hermes"
  fi
}

# --- Desktop root ------------------------------------------------------------
# A desktop plugin extends the APP, not an agent, so the app loads standalone halves from
# ``<app root>/desktop-plugins/<id>/plugin.js`` only (apps/desktop/electron/desktop-plugins-root.ts:
# "Profiles are agents; anything discovered through a profile's folder appeared and disappeared with
# the active profile"). The app root is ``$HERMES_HOME`` when that IS the root, and the grandparent
# when the caller is profile-scoped (``<root>/profiles/<name>``).
#
# Writing the half into a profile therefore installs it where the running app never looks — which is
# exactly what made an "installed" plugin invisible in Hermes Desktop.
detect_desktop_root() {
  local home
  home="$(detect_home)"
  home="${home%/}"
  if [[ "$(basename -- "$(dirname -- "$home")")" == "profiles" ]]; then
    dirname -- "$(dirname -- "$home")"
  else
    printf '%s\n' "$home"
  fi
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dry-run) DRY_RUN=1 ;;
    --print-home) PRINT_HOME=1 ;;
    --check) CHECK=1 ;;
    --uninstall) UNINSTALL=1 ;;
    --purge-data) PURGE_DATA=1 ;;
    --profile) [[ $# -ge 2 && -n "$2" ]] || die "--profile needs a bot (profile) name"; PROFILE="$2"; shift ;;
    --profile=*) PROFILE="${1#--profile=}"; [[ -n "$PROFILE" ]] || die "--profile needs a bot (profile) name" ;;
    -h|--help) usage; exit 0 ;;
    *) die "unknown argument: $1 (try --help)" ;;
  esac
  shift
done

[[ "$PURGE_DATA" -eq 0 || "$UNINSTALL" -eq 1 ]] || die "--purge-data only goes with --uninstall"
[[ "$CHECK" -eq 0 || "$UNINSTALL" -eq 0 ]] || die "--check and --uninstall do not go together"

# --- a named bot -------------------------------------------------------------
# `--profile NAME` resolves the way Hermes lays profiles out: `default` is the root home, any other
# name is `<root>/profiles/NAME`. The root is the app root of whatever HERMES_HOME says (so this also
# works from inside a profile's shell). An unknown name is refused, never created: making a bot is
# Hermes' job (`hermes profile create`), not an installer's.
if [[ -n "$PROFILE" ]]; then
  [[ "$PROFILE" =~ ^[A-Za-z0-9][A-Za-z0-9_.-]*$ ]] || die "not a profile name: $PROFILE"
  ROOT_HOME="$(detect_desktop_root)"
  if [[ "${PROFILE,,}" == "default" ]]; then
    HERMES_HOME="$ROOT_HOME"
  else
    HERMES_HOME="$ROOT_HOME/profiles/$PROFILE"
    [[ -d "$HERMES_HOME" ]] || die "no bot \"$PROFILE\" under $ROOT_HOME/profiles (create it in Hermes first)"
  fi
  export HERMES_HOME
fi
if [[ "$PRINT_HOME" -eq 1 ]]; then
  printf '%s\n' "$(detect_home)"
  exit 0
fi

command -v python3 >/dev/null 2>&1 || die "python3 is required (the plugin needs it too)"
command -v sha256sum >/dev/null 2>&1 || die "sha256sum is required"

HERMES_HOME_DIR="$(detect_home)"
MANIFEST="$REPO/plugin-files.json"
[[ -f "$MANIFEST" ]] || die "missing $MANIFEST — run: python3 tools/gen_manifest.py"

PLUGIN_DIR="$HERMES_HOME_DIR/plugins/$PLUGIN_ID"
DESKTOP_ROOT="$(detect_desktop_root)"
DESKTOP_DIR="$DESKTOP_ROOT/desktop-plugins/$PLUGIN_ID"

# --- file set ----------------------------------------------------------------
# One source of truth: the installer cannot ship a file the manifest does not know about, nor forget
# one it does. The pairs are emitted as NUL-separated lines so filenames with spaces survive.
FILE_PAIRS="$(python3 - "$MANIFEST" <<'PY'
import json, sys
data = json.load(open(sys.argv[1], encoding="utf-8"))
for entry in data["files"]:
    sys.stdout.write(f"{entry['source']}\t{entry['dest']}\n")
PY
)"

# Files that describe *this* repository's packaging state must never reach a plugin directory:
# `.hermes-package.json` / `INSTALL_ORIGIN` are install-origin markers the host reads to decide
# whether a plugin may update itself, and shipping them from a git checkout would lie about it.
for banned in ".hermes-package.json" "INSTALL_ORIGIN" "plugin-files.local.json"; do
  if printf '%s\n' "$FILE_PAIRS" | grep -q "	$banned\$"; then
    die "file set lists $banned, which must not be installed"
  fi
done

checksum() { sha256sum "$1" | cut -d' ' -f1; }

RECORD="$PLUGIN_DIR/$RECORD_NAME"
NEW_FILES="$(printf '%s\n' "$FILE_PAIRS" | cut -f2 | sed '/^$/d')"
BUNDLE="$REPO/desktop/dist/plugin.js"

# The files the last install recorded, one per line (empty when there is no record: an install from before 1.0.2).
recorded_files() {
  [[ -f "$RECORD" ]] || return 0
  python3 - "$RECORD" <<'PY'
import json, sys
try:
    data = json.load(open(sys.argv[1], encoding="utf-8"))
except (OSError, ValueError):
    sys.exit(0)
for name in data.get("files") or []:
    if isinstance(name, str) and name and not name.startswith("/") and ".." not in name.split("/"):
        print(name)
PY
}

# Remove one file of ours (path relative to the plugin dir), or say that it would be.
remove_rel() {
  local rel="$1" abs="$PLUGIN_DIR/$1"
  [[ -e "$abs" || -L "$abs" ]] || return 0
  if [[ "$DRY_RUN" -eq 1 ]]; then log "  would remove   $rel"; return 0; fi
  rm -f -- "$abs"
  log "  removed        $rel"
}

# Python's bytecode caches and directories left empty go with the files that made them.
tidy_plugin_dir() {
  [[ -d "$PLUGIN_DIR" && "$DRY_RUN" -eq 0 ]] || return 0
  find "$PLUGIN_DIR" -depth -type d -name __pycache__ -exec rm -rf -- {} + 2>/dev/null || true
  find "$PLUGIN_DIR" -mindepth 1 -depth -type d -empty -delete 2>/dev/null || true
}

# --- check --------------------------------------------------------------------
# Every file of this checkout's set must be installed and byte-identical; a re-run repairs what is not.
if [[ "$CHECK" -eq 1 ]]; then
  log "Hermes home:  $HERMES_HOME_DIR"
  if [[ ! -d "$PLUGIN_DIR" ]]; then
    log "not installed: $PLUGIN_DIR does not exist"
    exit 1
  fi
  bad=0
  checked=0
  while IFS=$'\t' read -r src dest; do
    [[ -n "$src" ]] || continue
    checked=$((checked + 1))
    if [[ ! -f "$PLUGIN_DIR/$dest" ]]; then
      log "  missing  $dest"; bad=1
    elif [[ "$(checksum "$REPO/$src")" != "$(checksum "$PLUGIN_DIR/$dest")" ]]; then
      log "  differs  $dest"; bad=1
    fi
  done <<< "$FILE_PAIRS"
  if [[ -f "$BUNDLE" ]]; then
    if [[ ! -f "$DESKTOP_DIR/plugin.js" ]]; then
      log "  missing  desktop half ($DESKTOP_DIR/plugin.js)"; bad=1
    elif [[ "$(checksum "$BUNDLE")" != "$(checksum "$DESKTOP_DIR/plugin.js")" ]]; then
      log "  differs  desktop half ($DESKTOP_DIR/plugin.js)"; bad=1
    fi
  fi
  if [[ "$bad" -eq 1 ]]; then
    log "Not what this checkout installs (another version, or edited files). Run this installer again"
    log "(same options, without --check) to install this checkout's version over it."
    exit 1
  fi
  log "Installed files are intact: $checked file(s) match this checkout."
  exit 0
fi

# --- uninstall ----------------------------------------------------------------
# Removes what an install wrote: the recorded files (or, without a record, this checkout's file set), the
# bytecode caches, and the app-wide pane once no bot has the backend any more. The data stays unless
# --purge-data. It changes no Hermes configuration: disabling the plugin is Hermes' own command.
if [[ "$UNINSTALL" -eq 1 ]]; then
  DATA_DIR="$HERMES_HOME_DIR/plugin-data/$PLUGIN_ID"
  log "Hermes home:  $HERMES_HOME_DIR"
  [[ "$DRY_RUN" -eq 1 ]] && log "(dry run: nothing will be removed)"
  removed_any=0
  if [[ -d "$PLUGIN_DIR" ]]; then
    ours="$(recorded_files)"
    [[ -n "$ours" ]] || ours="$NEW_FILES"
    while IFS= read -r rel; do
      [[ -n "$rel" ]] || continue
      remove_rel "$rel"
    done <<< "$ours"
    remove_rel "$RECORD_NAME"
    tidy_plugin_dir
    if [[ "$DRY_RUN" -eq 0 ]]; then rmdir -- "$PLUGIN_DIR" 2>/dev/null || true; fi
    if [[ "$DRY_RUN" -eq 0 && -d "$PLUGIN_DIR" ]]; then
      log "Kept in $PLUGIN_DIR (not installed by this script):"
      (cd "$PLUGIN_DIR" && find . -type f | sed 's|^\./|  |')
    fi
    removed_any=1
  fi
  # The pane is app-wide: it goes only when no bot under this root still has the backend.
  others=()
  for dir in "$DESKTOP_ROOT/plugins/$PLUGIN_ID" "$DESKTOP_ROOT"/profiles/*/plugins/"$PLUGIN_ID"; do
    [[ "$dir" == "$PLUGIN_DIR" ]] && continue
    [[ -f "$dir/plugin.yaml" ]] && others+=("$dir")
  done
  if [[ -f "$DESKTOP_DIR/plugin.js" ]]; then
    if [[ "${#others[@]}" -gt 0 ]]; then
      log "Desktop half: kept — still used by ${others[*]}"
    elif [[ "$DRY_RUN" -eq 1 ]]; then
      log "  would remove   $DESKTOP_DIR/plugin.js"
      removed_any=1
    else
      rm -f -- "$DESKTOP_DIR/plugin.js"
      rmdir -- "$DESKTOP_DIR" 2>/dev/null || true
      log "  removed        $DESKTOP_DIR/plugin.js"
      removed_any=1
    fi
  fi
  if [[ -d "$DATA_DIR" ]]; then
    if [[ "$PURGE_DATA" -eq 1 ]]; then
      [[ "$DATA_DIR" == */plugin-data/"$PLUGIN_ID" ]] || die "refusing to delete $DATA_DIR"
      if [[ "$DRY_RUN" -eq 1 ]]; then
        log "  would remove   $DATA_DIR (plans, history, backups)"
      else
        rm -rf -- "$DATA_DIR"
        log "  removed        $DATA_DIR (plans, history, backups)"
      fi
      removed_any=1
    else
      log "Data kept:    $DATA_DIR (plans, history, backups) — remove it with --uninstall --purge-data"
    fi
  fi
  if [[ -n "${HERMES_ORCHESTRATOR_DATA:-}" ]]; then
    log "Note: HERMES_ORCHESTRATOR_DATA points the data at $HERMES_ORCHESTRATOR_DATA; this script does not touch it."
  fi
  if [[ "$removed_any" -eq 0 ]]; then
    log "nothing to remove: the plugin is not installed in $HERMES_HOME_DIR"
    exit 0
  fi
  [[ "$DRY_RUN" -eq 1 ]] && { log ""; log "Dry run finished. Nothing was removed."; exit 0; }
  log ""
  log "Removed. What remains belongs to a human or a session that owns the gateway:"
  if [[ -n "$PROFILE" ]]; then
    log "  1. disable it:           hermes --profile $PROFILE plugins disable $PLUGIN_ID"
  else
    log "  1. disable it:           hermes plugins disable $PLUGIN_ID"
  fi
  log "  2. make it final:        reload plugins (restart the gateway, or use the host's reload action)"
  log "  3. if you turned on the advisor schedule: delete the routine \"$ADVISOR_JOB\" under Routines"
  exit 0
fi

# What was in the plugin folder before this install, for the leftover report below (an install with no record).
PREVIOUS_RECORD="$(recorded_files)"
HAD_RECORD=0
[[ -f "$RECORD" ]] && HAD_RECORD=1
HAD_DIR=0
[[ -d "$PLUGIN_DIR" ]] && HAD_DIR=1

# --- apply one file ----------------------------------------------------------
install_file() {
  local src_abs="$1" dest_abs="$2"
  local sum_before sum_after
  sum_before="$(checksum "$src_abs")"
  if [[ "$DRY_RUN" -eq 1 ]]; then
    log "  would install  ${dest_abs#"$HERMES_HOME_DIR"/}  sha256=$sum_before"
    return 0
  fi
  mkdir -p -- "$(dirname -- "$dest_abs")"
  # cp then fsync-free rename: a reader that opens the path mid-install sees the old or the new
  # file, never a half-written one.
  cp -f -- "$src_abs" "$dest_abs.tmp"
  mv -f -- "$dest_abs.tmp" "$dest_abs"
  sum_after="$(checksum "$dest_abs")"
  [[ "$sum_before" == "$sum_after" ]] || die "checksum mismatch after copy: $dest_abs"
  log "  installed      ${dest_abs#"$HERMES_HOME_DIR"/}  sha256=$sum_after"
}

log "Hermes home:  $HERMES_HOME_DIR"
log "Plugin dir:   $PLUGIN_DIR"
[[ "$DRY_RUN" -eq 1 ]] && log "(dry run: nothing will be written)"

count=0
while IFS=$'\t' read -r src dest; do
  [[ -n "$src" ]] || continue
  src_abs="$REPO/$src"
  [[ -f "$src_abs" ]] || die "file set references $src, which does not exist — regenerate or build it"
  install_file "$src_abs" "$PLUGIN_DIR/$dest"
  count=$((count + 1))
done <<< "$FILE_PAIRS"
log "Files:        $count"

# --- what the new version no longer ships --------------------------------------------------------------------
# With a record: remove exactly the files the last install wrote and this one did not. Without one (an install
# from before 1.0.2), name what is not part of this version and leave it: nothing proves this script wrote it.
if [[ "$HAD_RECORD" -eq 1 ]]; then
  while IFS= read -r rel; do
    [[ -n "$rel" ]] || continue
    printf '%s\n' "$NEW_FILES" | grep -qxF -- "$rel" && continue
    remove_rel "$rel"
  done <<< "$PREVIOUS_RECORD"
  tidy_plugin_dir
elif [[ "$HAD_DIR" -eq 1 ]]; then
  leftovers="$(cd "$PLUGIN_DIR" && find . -type f -not -path '*/__pycache__/*' -not -name '*.pyc' \
      -not -name "$RECORD_NAME" -not -name '.hermes-package.json' -not -name 'INSTALL_ORIGIN' | sed 's|^\./||' \
      | grep -vxF -f <(printf '%s\n' "$NEW_FILES") || true)"
  if [[ -n "$leftovers" ]]; then
    log "Left in place — not part of this version, and nothing proves this installer wrote them:"
    printf '%s\n' "$leftovers" | sed 's/^/  left over      /'
  fi
fi

# --- desktop half (optional) -------------------------------------------------
# Standalone works without this: the dashboard tab is declared hidden until the pane exists. The
# bundle is build output (git-ignored), so its absence is reported as a gap, not as a failure.
PANE=0
if [[ -f "$BUNDLE" ]]; then
  install_file "$BUNDLE" "$DESKTOP_DIR/plugin.js"
  desktop_note="installed into $DESKTOP_DIR"
  PANE=1
else
  desktop_note="NOT installed — desktop/dist/plugin.js is not built in this checkout (a git clone has no build output)"
fi
log "Desktop half: $desktop_note"

if [[ "$DRY_RUN" -eq 1 ]]; then
  log ""
  log "Dry run finished. Nothing was written."
  exit 0
fi

# The record of this install: what the next update may remove, and what --uninstall removes.
python3 - "$RECORD" "$MANIFEST" "$PANE" "$DESKTOP_DIR/plugin.js" <<'PY'
import json, os, sys
from datetime import datetime, timezone
record, manifest, pane, pane_path = sys.argv[1:5]
data = json.load(open(manifest, encoding="utf-8"))
out = {"plugin_id": data.get("plugin_id"), "version": data.get("version"),
       "installed_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
       "files": [entry["dest"] for entry in data["files"]],
       "desktop": pane_path if pane == "1" else None}
tmp = record + ".tmp"
with open(tmp, "w", encoding="utf-8") as fh:
    json.dump(out, fh, indent=1)
    fh.write("\n")
os.replace(tmp, record)
PY

# The files are in place; the plugin is *not* active, and saying otherwise would be a lie.
log ""
log "Installed. What remains belongs to a human or a session that owns the gateway:"
if [[ -n "$PROFILE" ]]; then
  log "  1. make it enabled:      hermes --profile $PROFILE plugins enable $PLUGIN_ID"
else
  log "  1. make it enabled:      hermes plugins enable $PLUGIN_ID"
fi
log "  2. make it live:         reload plugins (restart the gateway, or use the host's reload action)"
log ""
if [[ "$PANE" -eq 1 ]]; then
  log "  3. pick the orchestrator: Hermes Desktop ▸ Settings ▸ Plugins ▸ Orchestrator — the tab then works"
  log "                          from every bot's chat and always talks to that bot"
else
  log "  3. the Orchestrator tab will NOT appear yet: build the pane, then run this installer again:"
  log "                          npm --prefix desktop ci && npm --prefix desktop run build   (needs Node.js and npm)"
fi
log ""
log "Verify afterwards:  hermes plugins list | grep $PLUGIN_ID"
log "Health afterwards:  GET /api/plugins/$PLUGIN_ID/health"
