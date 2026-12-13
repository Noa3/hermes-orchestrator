# Third-party notices

**Current status: this repository contains no third-party source code.** As of this commit the tree is
documentation and notes only, and nothing has been copied out of any other project. This file states the rules
that keep it that way, records the licence facts we verified while mining installed Hermes plugins
(`PLUGIN_MINING.md`), and holds the slots that must be filled the moment we adopt something.

Licence: this project is MIT, see `LICENSE`.

## Rules we follow

1. **Licence evidence beats a manifest field.** A `license:` key in `plugin.yaml` is a claim. We read the
   `LICENSE` file in the tree, and if there is none we treat the code as **unlicensed** — no permission to copy,
   sublicense or redistribute — regardless of what the manifest says.
2. **GPL/AGPL code never enters an MIT tree.** Copyleft is a one-way door: taking GPL-3 code in would require
   re-licensing this project, which is not a decision anyone gets to make by copy-paste. Design reading is fine;
   text is not — no file, function body, comment, string or error literal, CSS block, screenshot, vendored JS,
   no submodule or subtree.
3. **MIT adoption keeps the notice.** Copying MIT-licensed code means shipping its copyright line and licence
   text in this file (or next to the vendored file), plus a note of what was taken and from which revision.
   Apache-2.0 would additionally require carrying its `NOTICE` file and marking modified files.
4. **No dependency creep.** The desktop half must ship as one bundled `plugin.js` and the installed Hermes
   plugins prove a runtime-dependency-free bundle is normal (see `PLUGIN_MINING.md`), so the layout engine is
   ours. Any new runtime dependency needs: an OSI licence compatible with MIT, its licence text added here, a
   pinned version, and a reason the host does not already provide it.
5. **Provenance is recorded at install/build time, not remembered.** Versions and catalog SHAs are generated
   from one constant; adopted snippets name the commit they came from.
6. **Design borrowing is disclosed as design borrowing.** Where we re-implement an idea that we only understand
   because we read someone's code, the source says "design informed by external prior art" and this file names
   the tree. It never says "based on".

## Verified licence inventory of the audited plugins

Evidence: each plugin's own `LICENSE` file read from the installed tree, plus
`~/.hermes/plugins/.install-metadata.json` for source and revision. Audited 2026-12, host Hermes 1.0.2.

| Plugin | Licence in tree | Source / revision | Pinned | Our reuse |
| --- | --- | --- | --- | --- |
| `kanban-empowered` | MIT — "Copyright (c) 2026 dellanio" | `github.com/dellanio/hermes-kanban-empowered`, `b16d3f984bdc68c18f079163dc4c0f503da68327` | yes (community tier) | May copy small parts **with the notice below** |
| `hermes-monitor` | MIT — "Copyright (c) 2026 mr-3mm3" | `ec6a3ada…` (catalog) | yes | May copy small parts **with the notice below** |
| `kanban-gantt` | **GPL-3.0-only** (`LICENSE` = GNU GPL v3 text; no SPDX header, no `license:` key) | `github.com/e-is/hermes-kanban-gantt`, `1804e845…`, v1.13.2 | yes | **No code.** Layered-layout and websocket-frame *design* re-implemented from prose |
| `hermes-relay` | **No `LICENSE` file** in 282 files; `plugin.yaml:8` claims MIT | `github.com/Codename-11/hermes-relay.git#plugin`, `da782a8d74eb6631ea2f097b3cc69c6452ec33de` | **no** | **No code.** Companion-daemon and loopback-proxy *behaviour* re-implemented |

Other plugins present on the machine, for context on how common these gaps are: `hindsight` and
`opencode-console` have **no `LICENSE` file**; `corkboard`, `ai-usage-tracker`, `rea`, `tinyfish`, `blender` and
`bubblewrap` ship MIT. `kanban-gantt` is itself a mixed tree — its own `THIRD_PARTY_NOTICES.md:9-16` records an MIT whiteboard layer
adapted from `Adolanium/hermes-whiteboard` inside a GPL-3 project, which is a reason to read the whole tree
rather than the top-level licence alone.

**Open item, upstream-side:** `https://github.com/Codename-11/hermes-relay` may ship a `LICENSE` at a pinned
revision. Until someone checks and pins it, `hermes-relay` stays code-off-limits. We do not decide other
projects' licences.

## Hermes Agent (the host we build a plugin for)

`/opt/hermes-agent/LICENSE` — MIT, "Copyright (c) 2025 Nous Research". Our plugin depends on Hermes at runtime
and imports its allow-listed plugin API; it does not vendor, copy or redistribute Hermes source. Quoted
identifiers and file paths in our documentation are factual references to a published interface.

## Attribution slots

Nothing is filled yet. Filling one means the copied snippet, the file it landed in, and the licence text below
it arrive in the same commit.

### kanban-empowered (MIT)

> Planned candidates: the failed-refetch `data = null` handling and the backend-served-strings + English
> `FALLBACK` shape — both small enough that re-implementing may be cleaner than copying.

```
Copyright (c) 2026 dellanio
MIT License — permission notice and licence text to be reproduced here verbatim on adoption.
Source: github.com/dellanio/hermes-kanban-empowered at b16d3f984bdc68c18f079163dc4c0f503da68327
```

### hermes-monitor (MIT)

> Planned candidates: the read-only SQLite URI + containment-check helper, the exception-name-only
> `_failure_name()` redaction, and the canary-secret test shape.

```
Copyright (c) 2026 mr-3mm3
MIT License — permission notice and licence text to be reproduced here verbatim on adoption.
Source: hermes-monitor 0.3.5, install revision ec6a3ada…
```

## Design informed by external prior art

Recorded here so a future reader does not mistake these for copied code.

| Our component | Prior art we read | What we took | What is ours |
| --- | --- | --- | --- |
| Workflow graph layout (`kanban-gantt`, GPL-3) | `src/core/graph-core.ts` — layered ranking, sweep ordering, cycle handling | The *algorithm shape*: Kahn + longest-path with a deterministic queue, reverse pull-down pass, total within-rank comparator, barycentre then placement sweeps, iterative cycle banding with a depth cap and a visible `cyclic`/`truncated` marker | Our own module, our node/edge model (workflow nodes, not task cards), written from the description in `notes/plugin-mining/kanban-gantt.md` |
| Push channel (`kanban-gantt`, GPL-3) | `plugin_ws.py`, `src/core/ws-core.ts` | WebSocket on the plugin's own router, poll demoted while live, snapshot-style frames | Event-carrying frames keyed on our append-only log row id (not process-local counters), multi-stream, clock-based freshness, heartbeat period sent in the first frame |
| Companion-daemon boundary (`hermes-relay`, unlicensed) | `relay/server.py`, `dashboard/plugin_api.py` | Loopback-only internal listener with a derived HMAC secret and a constant-time check; reading private host guards from `sys.modules` instead of importing them | Our own admission predicates; no loopback-equals-trusted bypass anywhere in our route table |
| Plugin scaffold (MIT trees) | `hermes-monitor`, `kanban-empowered` | Manifest truthfulness, sibling-import fallback, TTL cache with double-checked lock, preflight/doctor rows | Our checklist and our code, including the honesty fields their UI dropped |

## How to re-verify these claims

```bash
# licence actually in each installed tree (not the manifest claim)
for p in kanban-gantt kanban-empowered hermes-monitor hermes-relay; do
  printf '%-18s ' "$p"; head -1 ~/.hermes/plugins/$p/LICENSE 2>/dev/null || echo 'NO LICENSE FILE'
done
# install provenance (source URL, revision, pinned)
python3 -c "import json,pathlib;print(json.dumps(json.load(open(pathlib.Path.home()/'.hermes/plugins/.install-metadata.json')),indent=1)[:1200])"
# this repo carries no third-party code (docs-only check)
git ls-files | grep -vE '(\.md|LICENSE)$' || echo 'docs only — nothing third-party'
find . -path ./.git -prune -o -type d \( -name vendor -o -iname '*third*party*' \) -print
```
