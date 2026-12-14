#!/usr/bin/env bash
# A throw-away Ubuntu 24.04 cloud VM for tools/vm/check.sh. State lives in $VM_DIR
# (default ~/VMs/hermes-orchestrator-vm): the downloaded image, an overlay disk, a key pair, the cloud-init seed.
#   run-vm.sh start   download/verify the image once, overlay disk, seed + git servers (127.0.0.1 only), boot, wait for SSH
#   run-vm.sh ssh …   run a command in the guest as `tester`
#   run-vm.sh stop    power off, stop the servers (the overlay disk stays)
#   run-vm.sh reset   stop and delete the overlay (next start is a fresh machine)
# The guest reaches the host as 10.0.2.2 (QEMU user networking): cloud-init reads its seed from :8813, git clones
# from :8814 (smart HTTP via git-http-backend, so Hermes' shallow clone works as against GitHub).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
VM_DIR="${VM_DIR:-$HOME/VMs/hermes-orchestrator-vm}"
mkdir -p "$VM_DIR"
cd "$VM_DIR"
IMAGE=noble-server-cloudimg-amd64.img
SSH=(ssh -i "$VM_DIR/id_ed25519" -p 2222 -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null
     -o LogLevel=ERROR -o ConnectTimeout=5 tester@127.0.0.1)

running() { [[ -f "$1" ]] && kill -0 "$(cat "$1")" 2>/dev/null; }

prepare() {
  if [[ ! -f $IMAGE ]]; then
    curl -fsSL -o $IMAGE.part "https://cloud-images.ubuntu.com/noble/current/$IMAGE"
    curl -fsSL -o SHA256SUMS "https://cloud-images.ubuntu.com/noble/current/SHA256SUMS"
    grep " \*$IMAGE\$" SHA256SUMS | sed "s/ \*$IMAGE/  $IMAGE.part/" | sha256sum -c - >/dev/null
    mv $IMAGE.part $IMAGE
  fi
  [[ -f id_ed25519 ]] || ssh-keygen -q -t ed25519 -N "" -C hermes-orchestrator-vm -f id_ed25519
  mkdir -p seed repo
  printf 'instance-id: hermes-orchestrator-vm-1\nlocal-hostname: hovm\n' >seed/meta-data
  printf '#cloud-config\nusers:\n  - name: tester\n    shell: /bin/bash\n    sudo: ALL=(ALL) NOPASSWD:ALL\n    ssh_authorized_keys:\n      - %s\nssh_pwauth: false\npackage_update: false\n' \
    "$(cat id_ed25519.pub)" >seed/user-data
}

case "${1:-}" in
  start)
    prepare
    [[ -f disk.qcow2 ]] || qemu-img create -q -f qcow2 -F qcow2 -b $IMAGE disk.qcow2 30G
    if ! running seed.pid; then
      nohup python3 -m http.server 8813 --bind 127.0.0.1 --directory "$VM_DIR/seed" >seed.log 2>&1 </dev/null &
      echo $! >seed.pid
    fi
    if ! running repo.pid; then
      nohup python3 "$HERE/smart_git_http.py" 8814 "$VM_DIR/repo" >repo.log 2>&1 </dev/null &
      echo $! >repo.pid
    fi
    if ! running qemu.pid; then
      qemu-system-x86_64 -enable-kvm -cpu host -m 6144 -smp 4 -name hermes-orchestrator-vm \
        -drive file=disk.qcow2,if=virtio \
        -nic user,model=virtio-net-pci,hostfwd=tcp:127.0.0.1:2222-:22 \
        -smbios 'type=1,serial=ds=nocloud;s=http://10.0.2.2:8813/' \
        -display none -serial file:serial.log -daemonize -pidfile qemu.pid
    fi
    for _ in $(seq 1 120); do
      if "${SSH[@]}" true 2>/dev/null; then echo "ssh ready"; exit 0; fi
      sleep 3
    done
    echo "ssh did not come up; see $VM_DIR/serial.log" >&2; exit 1 ;;
  ssh)
    shift; exec "${SSH[@]}" "$@" ;;
  stop)
    "${SSH[@]}" sudo poweroff 2>/dev/null || true
    for _ in $(seq 1 20); do running qemu.pid || break; sleep 1; done
    running qemu.pid && kill "$(cat qemu.pid)" 2>/dev/null || true
    for s in seed repo; do running $s.pid && kill "$(cat $s.pid)" 2>/dev/null || true; rm -f $s.pid; done
    rm -f qemu.pid; echo stopped ;;
  reset)
    "$0" stop; rm -f disk.qcow2 serial.log; echo "overlay removed" ;;
  *) sed -n '2,8p' "$0"; exit 2 ;;
esac
