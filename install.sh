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
#   ./install.sh --dry-run          print every planned action and checksum, write nothing
#   ./install.sh --print-home       print the detected Hermes home and exit
#   ./install.sh --profile alpha    install into the bot (profile) "alpha" — the one you make the
#                                   orchestrator; `default` is the root home. Combines with the above.
#   ./install.sh                    install into $HERMES_HOME (refuses to overwrite nothing; re-running is safe)
#
# One bot is the orchestrator; install the backend there. The desktop half is app-wide, so the
# Orchestrator tab appears beside every bot and talks to the one chosen under
# Settings ▸ Plugins ▸ Orchestrator.
set -euo pipefail

REPO="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PLUGIN_ID="hermes-orchestrator"
DRY_RUN=0
PRINT_HOME=0
PROFILE=""

log() { printf '%s\n' "$*"; }
die() { printf 'install: %s\n' "$*" >&2; exit 1; }

usage() {
  sed -n '2,14p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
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
    --profile) [[ $# -ge 2 && -n "$2" ]] || die "--profile needs a bot (profile) name"; PROFILE="$2"; shift ;;
    --profile=*) PROFILE="${1#--profile=}"; [[ -n "$PROFILE" ]] || die "--profile needs a bot (profile) name" ;;
    -h|--help) usage; exit 0 ;;
    *) die "unknown argument: $1 (try --help)" ;;
  esac
  shift
done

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

# --- desktop half (optional) -------------------------------------------------
# Standalone works without this: the dashboard tab is declared hidden until the pane exists. The
# bundle is build output (git-ignored), so its absence is reported as a gap, not as a failure.
BUNDLE="$REPO/desktop/dist/plugin.js"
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
