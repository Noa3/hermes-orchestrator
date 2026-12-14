# Hermes Visual Orchestrator

[English](README.md) · **Deutsch**

Ein Plugin für [Hermes Agent](https://hermes-agent.nousresearch.com), das Multi-Agenten-Arbeit auf dem
Hermes-Kanban-Board sichtbar und steuerbar macht: Workflow-Graphen, eine ausdrückliche Autonomie-Policy pro
Workflow, eine **Needs-Attention**-Warteschlange und ein append-only Ereignisprotokoll, das erklärt, *warum*
sich das Board bewegt hat — ohne je ein zweiter Scheduler zu werden.

![Der Eintrag „Orchestrator" in der Navigation von Hermes Desktop](docs/screenshots/navigation-rail.png)

## Was du bekommst

Einen Tab namens **Orchestrator** in der Navigation von Hermes Desktop, direkt neben Kanban, mit fünf
Bereichen über echten Lesezugriffen:

| Bereich | Was er zeigt | Woher die Daten kommen |
| --- | --- | --- |
| **Graph & Ereignisse** | Den Workflow als DAG von oben nach unten, den Zustand je Knoten und ein Live-Protokoll, das du seitenweise über einen Cursor liest | unser eigenes SQLite-Protokoll, per Cursor gepollt |
| **Board & Import** | Das Kanban-Board so, wie es wirklich ist, plus eine Vorschau, worauf ein Import *validieren* würde | `kanban.db`, geöffnet mit `mode=ro` |
| **Agenten** | Die Profile, die dieser Host tatsächlich hat, und wer welcher Aufgabe zugewiesen ist | Profilliste des Hosts + Zuweisungen auf dem Board |
| **Sitzungen** | Aktive und gespeicherte Sitzungen | die Gateway-Aufrufe des Hosts selbst |
| **Needs Attention** | Punkte, die eine Person entscheiden muss — jeder an die Aufgabe gebunden, die ihn ausgelöst hat | die sieben Detektoren des Advisors |

Dazu ein Knoten-Inspektor: Klick auf einen Knoten und du siehst Zuweisung, Status, Lease, Abhängigkeiten
und den nächsten Schritt. Die Oberfläche spricht **Deutsch und Englisch** und schaltet zur Laufzeit im Kopf
der Seite um.

Das Plugin registriert **fünfzehn** RPC-Methoden und **acht** Agenten-Tools. Vier davon schreiben, der Rest
liest: `status`, `events`, `preflight`, `reconcile` (passt die Kopf-Revision noch zum Board?) und `advisor`
(was hängt, was hat es gekostet, wie viel Recovery-Budget ist übrig). Zwei Türen erzeugen einen Workflow —
`define_workflow` speichert einen Plan, den du oder ein Agent verfasst hat, `import_board` übernimmt das
Board, das die Vorschau zeigt — und zwei weitere sind bestätigungspflichtige Aktionen: `advisor_run` (ein
Durchlauf jetzt) und `advisor_job` (der eine benannte Cron-Job, idempotent über seinen Namen, niemals durch
das Laden des Plugins installiert). [`API.md`](API.md) listet alle mit ihren Ablehnungsregeln.

## Was es bewusst nicht tut

Das ist wichtiger als die Funktionsliste, deshalb steht es nicht am Ende:

- **Nichts hier dispatcht Arbeit.** Kanban besitzt Aufgaben, Abhängigkeiten und Claims. Pausieren stoppt
  *dieses Plugin* daran, Kanban-Arbeit zu erzeugen oder zu ändern; es stoppt **nicht** Hermes' Dispatcher
  beim Verteilen bereits fertiger Aufgaben. Diesen Motor zu übernehmen würde uns zum zweiten Scheduler
  machen ([`ARCHITECTURE.md`](ARCHITECTURE.md) § 9).
- **Vier Schreibzugriffe, nicht mehr:** `create_tasks`, `handoff` (Kommentar / Link / Review / Unblock),
  `attention_reply`, `pause`. Jeder wird serverseitig gegen den Autonomie-Modus des Workflows entschieden,
  jeder braucht eine gesetzte Bestätigung in der Oberfläche, und jeder ist wiederholungssicher. Ein String
  `"false"` in einem Request-Body autorisiert nichts — die Handler verlangen literales `true`, und die
  Testsuite schlägt fehl, wenn das zurückfällt.
- **Kein Knopf erzeugt bisher den ersten Workflow.** `define_workflow` existiert als RPC-Methode und als
  Agenten-Tool, und `import_board` kann eine Vorschau über die Leitung übernehmen — aber die Oberfläche
  bietet für beides noch keine Schaltfläche, sodass eine Person ohne Konsole keinen Workflow starten kann.
  `assign_agent` speichert eine Auswahl und `create_tasks` respektiert sie, aber es gibt keinen Picker.
  Das sind die größten Lücken; beide sind als Findings A1/A5/A11 in [`REQUIREMENTS.md`](REQUIREMENTS.md)
  geführt.
- **Kein visueller Editor, kein Replay.** Der Graph zeigt Live-Zustand und wird nicht von der Seite aus
  bearbeitet; `/events` blättert das Protokoll über einen Cursor, aber es gibt keinen Zeitregler.
- **Kein aufgezeichneter Ende-zu-Ende-Lauf auf einem echten Board.** Das Backend antwortet auf einem
  laufenden Gateway (`/health` und `/status` liefern echte Nutzlasten, geprüft), aber der ganze Kreislauf —
  Workflow anlegen, Aufgaben erzeugen, Agenten arbeiten sehen — wurde noch nie von Anfang bis Ende
  beobachtet. Dieses Repository behauptet kein Live-Verhalten, das es nicht gemessen hat.

Der *Webapp*-Tab des Dashboards bleibt bewusst `hidden: true`: der Host würde ihn aus `entry` rendern
(`web_server_dashboard.py:625`), und ein zweites Bundle zu liefern, das dieselbe Seite doppelt umsetzt, ist
genau die Duplizierung, die dieses Projekt ablehnt. Der sichtbare Einstiegspunkt ist der eigene
`routes`- + `sidebar.nav`-Beitrag des Desktop-Plugins.

## Voraussetzungen

- Hermes Agent **≥ 1.0.2** (`requires_hermes` in `backend/plugin.yaml`) mit der Desktop-App — der Tab ist
  ein Desktop-Plugin.
- Python 3.11+ auf dem Gateway-Host. **Nur Standardbibliothek**: `pip_dependencies` ist absichtlich leer.
- Eine POSIX-Shell für `install.sh` (Linux/macOS oder WSL/Git Bash unter Windows).
- Node.js ≥ 20 nur, wenn du die Desktop-Hälfte aus dem Quellcode baust.
- Kanban ist **optional**: ohne Kanban sagt das Board-Pane das und alle anderen Bereiche funktionieren
  weiter.

## Installation

```bash
git clone https://github.com/Noa3/hermes-orchestrator
cd hermes-orchestrator

npm --prefix desktop ci && npm --prefix desktop run build   # baut die Desktop-Hälfte
python3 tools/gen_manifest.py --check                      # die Dateiliste ist generiert, nie handgepflegt
./install.sh --profile alpha --dry-run                     # zeigt jede geplante Kopie + sha256, schreibt nichts
./install.sh --profile alpha                               # installiert in den Bot „alpha"; überschreibt nichts stillschweigend
```

Dann aktivieren und der App sagen, welcher Bot der Orchestrator ist:

```bash
hermes --profile alpha plugins enable hermes-orchestrator  # danach das Gateway einmal neu starten
```

**Ohne Klonen und ohne Node.js** — Hermes installiert das fertige Paket in `release/` selbst (Agenten-Hälfte
in den Bot, Ansicht in die App):

```bash
hermes --profile alpha plugins install Noa3/hermes-orchestrator#release --enable   # danach das Gateway einmal neu starten
```

`release/` wird erzeugt (`python3 tools/build_package.py --release`; die Testsuite schlägt fehl, wenn es hinter
dem Code zurückliegt) und besteht `hermes plugins validate`.

Danach einmal in Hermes Desktop: **Hermes Market ▸ Installiert ▸ Orchestrator → an.** Hermes liefert die
Desktop-Hälfte eines Pakets ausgeschaltet aus, bis man sie einschaltet (`apps/desktop/src/contrib/runtime-loader.ts:685`,
„ships opt-in, like its agent half“); bis dahin erscheint der Tab nicht. (`install.sh` installiert die Ansicht
als eigenständiges Desktop-Plugin, das von Anfang an an ist.)

**Hermes Desktop ▸ Einstellungen ▸ Plugins ▸ Orchestrator** listet alle Bots, zeigt, wo der Orchestrator
eingerichtet ist, und lässt einen wählen: *Als Orchestrator verwenden*. (Die Einstellungen im Tab zeigen
dieselbe Wahl, und der Kopf des Tabs verlinkt dorthin.)

`install.sh` ermittelt das Hermes-Home aus `$HERMES_HOME`, sonst `~/.hermes` — dieselbe Reihenfolge wie der
Host — und legt **zwei Hälften** ab, und wohin, ist nicht geraten:

- die **Agenten-Hälfte** nach `<HERMES_HOME>/plugins/hermes-orchestrator/` — Hooks, Agenten-Tools, RPC;
- die **Desktop-Hälfte** nach `<App-Root>/desktop-plugins/hermes-orchestrator/`, weil ein Desktop-Plugin die
  *App* erweitert, nicht einen Agenten. Der App-Root ist `$HERMES_HOME`, wenn das der Root ist, und der
  Großvater, wenn du profilgebunden arbeitest (`<root>/profiles/<name>`). Die Hälfte in ein Profil zu
  schreiben ist der Grund, warum ein Plugin „installiert und aktiviert" sein kann und trotzdem keinen Tab
  zeigt.

**Ein Orchestrator für alle Bots.** Hermes lädt Plugin-Backends pro Bot (Profil) — ein „einmal für alle
Profile installieren" gibt es in Hermes selbst nicht —, also kommt das Backend in *einen* Bot, den
Orchestrator: Er hält die Projekte und Pläne, startet den Planungsagenten und hat die Steuerung. Der Tab gehört
der App und erscheint neben jedem Bot; sobald ein Orchestrator gewählt ist, spricht er aus **jedem** Chat mit
diesem Bot — Lesen, Schreiben, Sitzungslisten und Planung gehen dorthin (über `host.requestProfile` und das
nur lesende `read`-Verb des Backends, weil die REST-Tür eines Plugins immer dem Chat im Fokus folgt). Die
anderen Bots bleiben, was sie sind: Arbeiter auf dem gemeinsamen Kanban-Board von Hermes, wählbar als
Zuständige. Der Kopf des Tabs sagt, welcher Bot der Orchestrator ist. Ohne Wahl folgt der Tab wie bisher dem
Chat im Fokus; ein Bot ohne Backend bekommt einen Hinweis mit den zwei Zeilen zum Einrichten — nie ein Lesen
oder Schreiben in einem anderen Bot.

Agenten-**Tools** erscheinen in der nächsten Sitzung; Hooks und RPC sind nach dem Reload live. Das
Datenverzeichnis ist `$HERMES_HOME/plugin-data/hermes-orchestrator/` (überschreibbar mit
`HERMES_ORCHESTRATOR_DATA`). Deinstallieren heißt: `rm -rf "$HERMES_HOME/plugins/hermes-orchestrator"` und
`rm -rf "<App-Root>/desktop-plugins/hermes-orchestrator"`, plus dieses Datenverzeichnis.

**Aktualisieren.** `hermes --profile alpha plugins update hermes-orchestrator` installiert die neue Version aus
der gespeicherten Quelle und lädt das Plugin im laufenden Gateway neu — Hermes sagt das selbst: *Gateway
reloaded plugins — active in the running gateway now: hooks; deferred: tools (next session)*. In einer frischen
VM geprüft: Die RPC-Tür des laufenden Gateways meldete danach die neue Version, und der ganze Live-Ablauf lief
darauf durch, ohne Neustart; Projekte und Pläne blieben erhalten. Nach `./install.sh` dagegen das Gateway
einmal neu starten; der Versionshinweis im Tab sagt, wenn das erreichte Backend älter ist als die Ansicht.
`hermes plugins check-updates` führt ein aus `#release` installiertes Paket als *provenance drift* statt
*update available* (der veröffentlichte Ordner hat kein `.git` zum Vergleichen); `update` ist trotzdem der
richtige Befehl.

## Sprachen

Die Oberfläche spricht **die Sprache, die du für Hermes Desktop gewählt hast** — im Orchestrator-Tab gibt
es dafür kein Bedienelement. Das Pane übergibt seine Bundles einmal an den Host (`ctx.i18n.register` in
`register(ctx)`) und übersetzt über `usePluginI18n(id)`; das löst gegen die aktive Locale der App auf und
rendert neu, sobald du die Sprache in den Einstellungen umstellst. Englisch und Deutsch sind enthalten;
der Host fällt auf Englisch zurück, dann auf den rohen Schlüssel.

Eine Sprache hinzuzufügen ist eine Datenänderung in [`desktop/src/i18n.ts`](desktop/src/i18n.ts):

```ts
const fr: Messages = { 'pane.title': 'Orchestrateur visuel Hermes', /* … */ }
export function pluginLocaleBundles() { return { en, de, fr } }   // dann in Hermes' Einstellungen wählen
```

Ein fehlender Schlüssel wird von `missingKeys()` gemeldet; die Testsuite prüft, dass diese Liste leer ist,
und dass eine Übersetzung die Platzhalter des englischen Originals behält. Sätze aus dem Backend, die als
**Daten** ankommen (`reason`, `gaps[]`, `policy.requires[]`), werden wortgetreu angezeigt und absichtlich
*nicht* übersetzt: die Oberfläche hat keinen eigenen Satz, den sie an die Stelle der Ablehnung des Motors
setzen dürfte.

## Aussehen und Theme

Das Pane wird mit **den Komponenten und dem Theme von Hermes Desktop** gezeichnet. Es sieht dadurch aus
wie ein Teil der App und folgt ihr: Hell-/Dunkelmodus, ein anderes Theme und eine Akzentfarben-Änderung
färben den Orchestrator-Tab mit um.

* Bedienelemente sind die Host-Komponenten aus `@hermes/plugin-sdk` — `Button`, `Badge`, `Checkbox`,
  `Input`, `Textarea`, `Tabs`, `SegmentedControl` —, deklariert in [`desktop/src/sdk.d.ts`](desktop/src/sdk.d.ts)
  mit der Host-Quellzeile, die belegt, dass es sie gibt.
* Jede Farbe, Schrift und Rundung kommt aus [`desktop/src/theme.ts`](desktop/src/theme.ts). Das Modul liest
  die Variablen, die der Host bei jedem Theme-Wechsel neu setzt (`--ui-*` für Flächen, Linien, Textstufen und
  Statusfarben; `--dt-*`), jeweils mit einem neutralen Ersatzwert für ältere Hosts.
* `desktop/test/theme.test.ts` schlägt fehl, sobald irgendwo sonst im Pane eine feste Farbe steht.

## Tests ausführen

Kein pytest, kein Netz, keine Hermes-Installation nötig:

```bash
python3 -m unittest discover -s tests -p 'test_*.py'   # 366 Tests
python3 tools/check_imports.py                         # keine Sockets/Threads/Subprozesse; Importe allow-listed
python3 tools/check_names.py backend                   # kein Aufruf nennt etwas Undefiniertes
npm --prefix desktop run typecheck
npm --prefix desktop run check                         # das Bundle hält nur Host-Specifier external
npm --prefix desktop test                              # jede desktop/test/*.test.ts (Payloads, i18n, Theme, …)
```

Die Suite ist absichtlich hermetisch: sie pinnt `HERMES_HOME` und `HERMES_ORCHESTRATOR_DATA` auf ein
Scratch-Verzeichnis und blendet die Speichermodule des Hosts aus, sodass ein Testlauf niemals eine echte
Profildatenbank berühren kann. `.github/workflows/ci.yml` fährt genau diese Befehle plus einen echten
`install.sh`-Lauf in ein temporäres Home.

## Aufbau

```
backend/plugin.yaml          Manifest (aus version.py generiert — nicht bearbeiten)
backend/orchestrator/        der Motor: db, migrations, model, validate, policy, store, events,
                             idempotency, kanban_view (nur lesend), preflight, views, api,
                             actions (die Schreib-Engine), hooks, tools, rpc,
                             reconcile (Plan-vs-Board-Drift) + advisor (Blocker, begrenzte Recovery)
backend/dashboard/           plugin_api.py + manifest.json — die HTTP-Tür, die der Host unter
                             /api/plugins/hermes-orchestrator einhängt
desktop/src/                 die Oberfläche: index.tsx, graph.tsx, api.ts, i18n.ts, sdk.d.ts
docs/screenshots/            nur echte Aufnahmen — niemals eine nachgebaute UI
tools/                       gen_manifest.py (einzige Quelle der Dateiliste), check_imports.py,
                             check_names.py
tests/                       unittest-Suite der Standardbibliothek gegen die deklarierte Oberfläche
```

## Dokumentation

| Lies es, wenn | |
| --- | --- |
| du fragst, ob der Auftrag erfüllt ist | [`REQUIREMENTS.md`](REQUIREMENTS.md) — der Auftrag als nummerierte Anforderungen, jede mit Evidenz, Status und den Findings, die sagen, was fehlt |
| du Verhalten änderst | [`ARCHITECTURE.md`](ARCHITECTURE.md) — Invarianten I1–I9 sind normativ, § 17 listet, was bewusst nicht gebaut ist |
| du den genauen Host-Vertrag brauchst | [`COMPATIBILITY.md`](COMPATIBILITY.md) und [`PLUGIN_MINING.md`](PLUGIN_MINING.md) — jede Hermes-Aussage trägt Datei und Zeile |
| du das Plugin aufrufst | [`API.md`](API.md) — 13 GET-Routen, 15 RPC-Methoden, 8 Tools, die Ereignistypen und was jede Tür ablehnt |
| du es für Produktion prüfst | [`SECURITY.md`](SECURITY.md) — Reichweite, Vertrauensgrenzen, Audit-Trail und die Sicherheitslücken, die wir nicht geschlossen haben |
| du einen Test ergänzt oder fragst, was ungetestet ist | [`TESTING.md`](TESTING.md) — die geforderte Matrix mit Status je Kategorie |
| etwas fehlgeschlagen ist | [`TROUBLESHOOTING.md`](TROUBLESHOOTING.md) — geordnet nach der Meldung, die du tatsächlich gesehen hast |
| du die Release-Geschichte willst | [`CHANGELOG.md`](CHANGELOG.md) · [`PLAN.md`](PLAN.md) |

## Ein Problem melden

Bitte die Ausgabe von `GET /api/plugins/hermes-orchestrator/preflight` mitschicken: sie meldet jede
tatsächlich geprüfte Fähigkeit, die Evidenz für dieses Urteil und den Ersatzweg, der stattdessen genutzt
wird. Ein Bericht, der damit beginnt, sagt, was gemessen wurde, statt was vermutet wird.

## Lizenz

MIT — siehe [`LICENSE`](LICENSE) und [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
