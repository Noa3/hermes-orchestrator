#!/usr/bin/env bash
# The clean-machine check on native Windows: like check.sh, for a Windows guest you already run with OpenSSH
# (key auth, port 2222 on 127.0.0.1 — e.g. the VM the windows-test-vm skill builds). This checkout's COMMITTED
# HEAD is served over smart HTTP; the guest installs official Hermes with its PowerShell installer when it is
# missing, installs this plugin as the README says, runs the plugin doctor, and — when you name a local model on
# the host (MODEL_PORT and MODEL) and it answers — two real agent turns through the plugin's tools, then reads the
# plan from the plugin database.
#
#   WIN_VM_DIR=~/VMs/my-win11 WIN_USER=me tools/vm/check-windows.sh
#   WIN_VM_DIR=~/VMs/my-win11 WIN_USER=me MODEL_PORT=8000 MODEL=my-model tools/vm/check-windows.sh
#
# The guest reaches the host as 10.0.2.2 (git); the model goes through an SSH reverse tunnel to the guest's own
# 127.0.0.1, because servers that guard their Host header (Strata does) refuse 10.0.2.2. No API key is sent.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
WIN_VM_DIR="${WIN_VM_DIR:?set WIN_VM_DIR to the directory holding the guest's SSH key (id_ed25519)}"
WIN_USER="${WIN_USER:?set WIN_USER to the guest's account name}"
VM_DIR="${VM_DIR:-$HOME/VMs/hermes-orchestrator-vm}"
MODEL_PORT="${MODEL_PORT:-}"
MODEL="${MODEL:-}"
KEY="$WIN_VM_DIR/id_ed25519"
USER_AT="$WIN_USER@127.0.0.1"
SSH=(ssh -o BatchMode=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR -p 2222 -i "$KEY")

step() { printf '\n== %s\n' "$*"; }

step "publish this checkout's committed HEAD to the git server the guest reads"
BRANCH="$(git -C "$REPO" rev-parse --abbrev-ref HEAD)"
BARE="$VM_DIR/repo/hermes-orchestrator.git"
mkdir -p "$VM_DIR/repo"
[[ -d "$BARE" ]] || git clone -q --bare "$REPO" "$BARE"
git -C "$BARE" fetch -q "$REPO" "+$BRANCH:$BRANCH"
git -C "$BARE" symbolic-ref HEAD "refs/heads/$BRANCH"
echo "serving $BRANCH @ $(git -C "$BARE" rev-parse --short "$BRANCH")"
if ! curl -fsS -m 3 "http://127.0.0.1:8814/hermes-orchestrator.git/info/refs?service=git-upload-pack" >/dev/null 2>&1; then
  (cd "$VM_DIR" && nohup python3 "$HERE/smart_git_http.py" 8814 "$VM_DIR/repo" >repo.log 2>&1 </dev/null &)
  sleep 1
fi

step "reach the Windows guest"
"${SSH[@]}" "$USER_AT" 'echo ok' >/dev/null || { echo "no SSH to the Windows guest on 127.0.0.1:2222 ($KEY)"; exit 1; }
scp -q -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR -P 2222 -i "$KEY" \
  "$HERE/check-windows.ps1" "$USER_AT:check-windows.ps1"

ARGS="-Source http://10.0.2.2:8814/hermes-orchestrator.git#release"
TUNNEL=()
if [[ -n "$MODEL_PORT" && -n "$MODEL" ]] && curl -fsS -m 3 "http://127.0.0.1:$MODEL_PORT/v1/models" >/dev/null 2>&1; then
  ARGS="$ARGS -ModelPort $MODEL_PORT -Model $MODEL -WithModel"
  TUNNEL=(-R "$MODEL_PORT:127.0.0.1:$MODEL_PORT")
fi
"${SSH[@]}" "${TUNNEL[@]}" "$USER_AT" "powershell -ExecutionPolicy Bypass -File \$HOME\\check-windows.ps1 $ARGS" 2>&1

step "done — the guest keeps running; stop it from inside or with its own tooling"
