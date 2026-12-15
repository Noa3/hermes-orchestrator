#!/usr/bin/env bash
# The clean-machine check: a throw-away Ubuntu 24.04 cloud VM, the official Hermes installer, and this plugin
# installed the way the README tells a person to — `hermes plugins install <repo>#release --enable` — from this
# checkout's COMMITTED state (served to the guest over smart HTTP, like GitHub). Then Hermes' own plugin doctor,
# and, when you name a local OpenAI-compatible model on the host (MODEL_PORT and MODEL), two real agent turns: one
# reads through the plugin's tool, one stores a plan through it; the plan is then read straight from the guest's
# plugin database. Without them the agent turns are skipped and said so.
#
#   tools/vm/check.sh            # state in ~/VMs/hermes-orchestrator-vm (VM_DIR overrides); ~600 MB image once
#   tools/vm/check.sh --reset    # throw the guest disk away first: a fresh machine
#   MODEL_PORT=8000 MODEL=my-model tools/vm/check.sh   # with the agent turns, against http://127.0.0.1:8000/v1
#
# Nothing listens beyond 127.0.0.1; the guest reaches the host as 10.0.2.2. No API key is sent anywhere.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
VM_DIR="${VM_DIR:-$HOME/VMs/hermes-orchestrator-vm}"
MODEL_PORT="${MODEL_PORT:-}"
MODEL="${MODEL:-}"
export VM_DIR

step() { printf '\n== %s\n' "$*"; }
[[ "${1:-}" == "--reset" ]] && "$HERE/run-vm.sh" reset

step "publish this checkout's committed HEAD to the guest's git server"
BRANCH="$(git -C "$REPO" rev-parse --abbrev-ref HEAD)"
BARE="$VM_DIR/repo/hermes-orchestrator.git"
mkdir -p "$VM_DIR/repo"
[[ -d "$BARE" ]] || git clone -q --bare "$REPO" "$BARE"
git -C "$BARE" fetch -q "$REPO" "+$BRANCH:$BRANCH"
git -C "$BARE" symbolic-ref HEAD "refs/heads/$BRANCH"
echo "serving $BRANCH @ $(git -C "$BARE" rev-parse --short "$BRANCH")"

step "boot the guest"
"$HERE/run-vm.sh" start
G() { "$HERE/run-vm.sh" ssh "export PATH=\$HOME/.local/bin:\$PATH; $1" 2>&1 | grep -v 'Jobsteuerung\|Prozessgruppe' || true; }

step "Hermes, as a person installs it (official installer, stable channel)"
G 'command -v hermes >/dev/null || curl -fsSL https://hermes-agent.nousresearch.com/install.sh | bash -s -- --non-interactive --skip-browser --skip-computer-use --no-gateway-service >~/hermes-install.log 2>&1; hermes --version | head -1'

step "the plugin, as the README says (from the served repo instead of GitHub)"
G 'hermes plugins remove hermes-orchestrator >/dev/null 2>&1; rm -rf ~/.hermes/plugin-data/hermes-orchestrator; hermes plugins install "http://10.0.2.2:8814/hermes-orchestrator.git#release" --enable 2>&1 | grep -E "Installed|enabled|Error|rror:" ; hermes plugins doctor hermes-orchestrator 2>&1 | tail -3'

if [[ -n "$MODEL_PORT" && -n "$MODEL" ]] && curl -fsS -m 3 "http://127.0.0.1:$MODEL_PORT/v1/models" >/dev/null 2>&1; then
  step "two real agent turns through the plugin's tools (model $MODEL, tunnelled from the host)"
  T() { ssh -i "$VM_DIR/id_ed25519" -p 2222 -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR \
        -R "$MODEL_PORT:127.0.0.1:$MODEL_PORT" tester@127.0.0.1 "export PATH=\$HOME/.local/bin:\$PATH; $1" 2>&1 | grep -v 'Jobsteuerung\|Prozessgruppe' || true; }
  T "hermes config set model.provider custom >/dev/null; hermes config set model.base_url http://127.0.0.1:$MODEL_PORT/v1 >/dev/null; hermes config set model.default $MODEL >/dev/null; hermes config set approvals.mode off >/dev/null; grep -q OPENAI_API_KEY ~/.hermes/.env 2>/dev/null || echo OPENAI_API_KEY=local-no-key >> ~/.hermes/.env"
  T 'cd /tmp && timeout 400 hermes chat -Q --oneshot -q "Use the orchestrator_status tool (find it with tool_search if it is not listed) and report exactly: the plugin version it reports and how many workflows exist. Answer in one short line." | head -1'
  T 'cd /tmp && timeout 500 hermes chat -Q --oneshot -q "Step 1: call orchestrator_define_workflow with key \"vm-smoke\", title \"VM smoke\" and a graph with two nodes: {\"id\":\"hello\",\"type\":\"task\",\"title\":\"Say hello\",\"prompt\":\"Write hello.txt\"} and {\"id\":\"end\",\"type\":\"terminal\",\"title\":\"Done\"}, plus one edge from hello to end. Step 2: call orchestrator_status. Report in one line: whether step 1 succeeded, the revision it stored, and the workflow count from step 2." | head -1'
  step "the plan, read straight from the guest's plugin database"
  G 'python3 -c "import sqlite3,os; c=sqlite3.connect(os.path.expanduser(\"~/.hermes/plugin-data/hermes-orchestrator/data.db\")); print(c.execute(\"select key, title, status from workflow\").fetchall())"'
else
  step "no model named (MODEL_PORT, MODEL) or none answering on 127.0.0.1:${MODEL_PORT:-?} — the agent turns are skipped (install and doctor still ran)"
fi

step "done — stop the guest with: VM_DIR=$VM_DIR $HERE/run-vm.sh stop"
