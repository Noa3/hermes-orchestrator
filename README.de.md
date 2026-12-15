# Hermes Visual Orchestrator

[English](README.md) · **Deutsch**

Ein Plugin für [Hermes Agent](https://hermes-agent.nousresearch.com), das Multi-Agenten-Arbeit auf dem
Hermes-Kanban-Board sichtbar und steuerbar macht: Workflow-Graphen, eine ausdrückliche Autonomie-Policy pro
Workflow, eine **Needs-Attention**-Warteschlange und ein append-only Ereignisprotokoll, das erklärt, *warum*
sich das Board bewegt hat — ohne je ein zweiter Scheduler zu werden.

![Der Eintrag „Orchestrator" in der Navigation von Hermes Desktop](docs/screenshots/navigation-rail.png)

## Was du bekommst

Einen Tab namens **Orchestrator** in Hermes Desktop. Du beschreibst ein Projekt in ein, zwei Sätzen; ein
Hermes-Agent plant es als Workflow-Graph und startet es — im Rahmen der Autonomie, die du gewählt hast — auf
dem Kanban-Board von Hermes, wo der Dispatcher von Hermes jede Karte einem Worker gibt. Der Tab zeigt den
Plan, die Arbeit und was dich braucht.

![Der Orchestrator-Tab im echten Hermes Desktop, nachdem ein echtes lokales Modell ein Projekt mit einer Aufgabe geplant und ein echter Worker es gebaut hat](docs/screenshots/studio-real-app.png)

*Der echte Hermes Desktop, nachdem ein echtes lokales Modell ein Projekt mit einer Aufgabe geplant und ein
echter Worker es gebaut hat: 100 %, und **Complete** wird angeboten — einen Plan abzuschließen bleibt bei dir.*

| Tab | Was du dort tust |
| --- | --- |
| **Workflow** | Der Plan als Graph, den du verschiebst, zoomst und einpasst, von oben nach unten (oder von links nach rechts) unter dem Orchestrator-Bot, mit Minimap und Vollbild, oder als Liste. Jede Schrittkarte zeigt ihren Bot, ihren Zustand in Worten und was ihr Worker gerade tut (der letzte Werkzeugaufruf), worauf sie wartet oder wofür sie da ist. Links der Inspektor: der Schritt, **warum dieser Bot**, seine Abnahmekriterien, Live-Aktivität mit Uhrzeiten, *Live-Sitzung öffnen* und *Anweisung senden*. Rechts der Projektplan als nummerierte Phasen, eine Zeitleiste dessen, was tatsächlich lief, die **nächste Aktion** und die Reihenfolge. *Rev. N* zeigt, warum sich der Plan geändert hat; *Verlauf* spielt ihn ab. Starten, anhalten, fortsetzen, Probelauf, Autonomie und ihre Grenzen ändern, und am Ende: sagen, ob das Ergebnis stimmt, abschließen und den Abschlussbericht lesen. |
| **Projekte** | Ein Projekt mit Beschreibung anlegen und *Planen & bauen* drücken; suchen; exportieren, importieren, duplizieren, umbenennen, einen Plan zuordnen, archivieren, löschen. |
| **Board & Import** | Das Kanban-Board, wie es ist, und daraus einen Plan machen. |
| **Agenten** | Die Bots dieses Hermes und wer woran arbeitet. |
| **Sitzungen** | Laufende und gespeicherte Sitzungen. |
| **Needs Attention** | Was nur ein Mensch entscheiden kann, jeweils an seine Karte gebunden: das Problem, seine Ursache, was versucht wurde, die Optionen, welche Schritte darauf warten und was nach deiner Antwort passiert; hier beantworten. Der **Advisor** darüber prüft die Pläne jetzt oder nach Zeitplan und versucht einen angehaltenen Schritt erneut, wo der Plan es erlaubt. Neue Einträge kommen auch als native Benachrichtigung. |
| **Einstellungen** | Autonomie für neue Pläne, automatisches Planen, zusätzliche Anweisungen für den Planer, welcher Bot der Orchestrator ist, und *Diagnose* (eine Support-Datei ohne deine Inhalte). |

Die obere Leiste nennt den Orchestrator-Bot, sagt, ob sein Backend antwortet, und trägt den **Notstopp**.
Der Tab folgt der Sprache und dem Theme von Hermes Desktop — in allen neun Sprachen, die die App mitbringt.

## Was es bewusst nicht tut

Das ist wichtiger als die Funktionsliste, deshalb steht es nicht versteckt:

- **Hier wird keine Arbeit verteilt.** Das Kanban von Hermes besitzt Aufgaben, Abhängigkeiten und Claims, und
  der Dispatcher von Hermes startet die Worker. Dieses Plugin legt die Karten an, die ein validierter Plan
  beschreibt, und beobachtet. Anhalten — und der Notstopp — hindern *dieses Plugin* daran, Kanban-Arbeit
  anzulegen oder zu ändern; sie halten weder den Dispatcher von Hermes davon ab, bereits bereite Karten zu
  starten, noch einen Worker in seinem aktuellen Schritt. Der Tab sagt das vor dem Klick, und der Inspektor
  öffnet die Sitzung des Workers, damit du ihn dort stoppen kannst. Diese Maschine zu übernehmen würde uns zu
  einem zweiten Scheduler machen ([`ARCHITECTURE.md`](ARCHITECTURE.md) § 9).
- **Keine stillen Schreibzugriffe.** Jede Änderung fragt vorher nach, im kleinen Bestätigungsfenster von Hermes
  selbst (dem, das Hermes vor einem geschützten Modellwechsel zeigt): Es sagt, was passiert, mit **Abbrechen**
  neben der Aktion — *Löschen*, *Pausieren*, *Planen & bauen*. Das Backend verlangt ein wörtliches `true`, das kein
  Agenten-Werkzeug erzeugen kann. Was ein Agent selbst tun darf, entscheidet der Server anhand der Autonomie des Plans (Manuell,
  Assistiert, Autonom), und nur ein Mensch kann sie ändern.
- **Ein Planungs-Agent bleibt in seinem Projekt.** Die Sitzung, die das Briefing eines Projekts bekommen hat,
  kann nur für dieses Projekt Pläne speichern, Arbeit starten und Einträge beantworten ([`SECURITY.md`](SECURITY.md)).
- **Keine doppelte Arbeit.** Jede Karte entsteht unter einem Idempotenzschlüssel. Nach einem Absturz oder Neustart
  bekommt derselbe Klick dieselbe Karte zurück statt einer zweiten — getestet mit einem echten Absturz in der
  echten App.
- **Keine Schreibzugriffe über HTTP.** Die REST-Routen sind nur GET; jeder Schreibzugriff ist eine RPC-Methode
  ([`API.md`](API.md)).

## Stand und Grenzen

**Belegt**, mit den Nachweisen in [`TESTING.md`](TESTING.md): der ganze Weg im echten Hermes Desktop als
End-to-End-Tests — Installation, Projekt, ein Plan, den eine echte Agenten-Sitzung speichert, Start (eine
Karte), anhalten, fortsetzen, App und Backend neu gestartet, ein Worker schließt die Karte, abschließen; mit
einem echten lokalen Modell der autonome Weg von einem Klick bis zur fertigen Karte; ein echter Absturz zwischen
der Karte von Hermes und unserem Eintrag; der Orchestrator auf einem zweiten Bot; ein Update aus den Datenbanken
von 0.1.0, 0.3.0 und 0.4.0; eine frische Ubuntu-VM und **natives Windows 11** (offizieller Hermes-Installer,
dieses Plugin wie unten installiert, echte Agenten-Durchläufe über seine Werkzeuge).

**Nicht gebaut oder nicht belegt:** kein visueller Graph-Editor (ein Plan entsteht durch Planung, Import oder
JSON); der Verlauf zeigt den aktuellen Graphen mit den aufgezeichneten Zuständen, nicht den Graphen des jeweiligen
Moments; kein Modell-Router und kein Ausweichen über Anbieter hinweg; Anhalten oder
Abbrechen einer einzelnen Karte gibt es nicht, weil Hermes dafür keine Tür anbietet (eine angehaltene Karte lässt sich
erneut versuchen); Token- und Kostenbudgets sind deklariert, nicht gemessen, weil solche Zahlen kein Plugin erreichen;
eingebaute Vorlagen gibt es vier, nicht dreizehn; macOS ist ungetestet. Jede Anforderung mit Stand und Nachweis steht in
[`REQUIREMENTS.md`](REQUIREMENTS.md).

## Voraussetzungen

- Hermes Agent **≥ 1.0.2** (`requires_hermes` in `backend/plugin.yaml`) mit der Desktop-App — der Tab ist
  ein Desktop-Plugin.
- Python 3.11+ auf dem Gateway-Host. **Nur Standardbibliothek**: `pip_dependencies` ist absichtlich leer.
- Eine POSIX-Shell für `install.sh` (Linux/macOS oder WSL/Git Bash unter Windows). Unter nativem Windows nimm
  die Zeile `hermes plugins install …#release` unten — geprüft auf Windows 11 mit dem PowerShell-Installer von Hermes.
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

**Sicherungen.** Bevor ein Update die Datenbank ändert, landet eine Kopie in `backups/` daneben (die neuesten
drei). *Einstellungen ▸ Diagnose ▸ Jetzt sichern* legt jederzeit eine an (SQLites Online-Sicherung, stimmig auch
während das Gateway schreibt; die neuesten fünf bleiben). Zum Wiederherstellen: das Gateway dieses Bots stoppen,
die Sicherung über `data.db` im Datenordner kopieren, daneben liegende `data.db-wal` und `data.db-shm` löschen,
falls vorhanden, und das Gateway wieder starten. Ein einzelnes Projekt reist stattdessen als Datei:
*Projekte ▸ Mehr … ▸ Exportieren*.

### Aktualisieren, reparieren, deinstallieren

```bash
git pull && npm --prefix desktop run build && ./install.sh --profile alpha   # Update: entfernt, was die neue Version nicht mehr mitbringt
./install.sh --profile alpha --check                 # entsprechen die installierten Dateien diesem Checkout? sonst Exit 1
./install.sh --profile alpha                         # repariert eine kaputte oder unvollständige Installation
./install.sh --profile alpha --uninstall             # entfernt das Plugin; Pläne, Verlauf und Backups bleiben
./install.sh --profile alpha --uninstall --purge-data   # entfernt auch die Daten (mit --dry-run erst die Liste ansehen)
```

Eine Installation merkt sich, was sie geschrieben hat (`.orchestrator-install.json` im Plugin-Ordner); ein Update
entfernt daher genau die Dateien, die die neue Version nicht mehr mitbringt. Bei einer Installation von vor 1.0.2
nennt es übrig gebliebene Dateien, statt Dateien zu löschen, von denen es nicht weiß, ob sie ihm gehören. Die
Deinstallation lässt den Tab stehen, solange ein anderer Bot das Backend noch hat, ändert keine Hermes-Konfiguration
und nennt den Rest: `hermes --profile alpha plugins disable hermes-orchestrator`, ein Neuladen und — falls du den
Advisor-Zeitplan eingeschaltet hast — das Löschen der Routine `hermes-orchestrator-advisor`. Eine Paket-Installation
(`hermes plugins install …#release`) entfernst du mit `hermes plugins remove hermes-orchestrator`.

## Erste Schritte

`alpha` oben steht für den Bot, den du zum Orchestrator machst; jeder Profilname geht.

1. **Orchestrator wählen.** Öffne den Tab **Orchestrator**. Solange kein Bot gewählt ist, sagt der Kopf das; wähle
   einen unter *Einstellungen ▸ Plugins ▸ Orchestrator* (oder in den Einstellungen des Tabs).
2. **Projekt anlegen.** *Projekte ▸ Neues Projekt*: ein Name und ein Ziel. **Planen & bauen** lässt den
   Orchestrator-Bot den Plan schreiben — ein echter Modellaufruf bei deinem eingestellten Anbieter, der Tokens
   kosten kann. Du kannst auch mit einer Vorlage beginnen, JSON importieren oder ein bestehendes Kanban-Board
   übernehmen (*Board & Import*) — das liegt in der Ansicht **Experte** (oben rechts); die Seite öffnet in
   **Einfach**, ohne Versionen, Ereignisprotokoll, Revisions-Hashes und die Roh-Tabs des Boards.
3. **Plan lesen.** *Workflow* zeigt ihn als Graph unter dem Orchestrator und als nummerierte Phasen. Wähle einen
   Schritt: Der Inspektor sagt, was er ist, **warum dieser Bot** und was als erledigt gilt.
4. **Laufen lassen.** Die Autonomie entscheidet, wer Karten startet: In *Manuell* startest du einen Schritt im
   Inspektor, in *Autonom* tut es der Orchestrator-Bot innerhalb der Grenzen, die du setzt (*Autonomie*). Jeder
   Schreibvorgang aus der Seite fragt vorher in einem kleinen Fenster nach — *Abbrechen* oder die Aktion
   (*Löschen*, *Pausieren*, …). Karten landen auf Hermes' Kanban-Board; Hermes'
   Dispatcher gibt sie an die Bots, die darauf stehen.
5. **Zusehen und antworten.** Jede Schrittkarte sagt, was ihr Worker gerade tut; *Live-Sitzung öffnen* zeigt den
   Worker selbst. Die Zeitleiste zeigt, was lief; *Nächste Aktion* nennt die eine Sache, die bei dir liegt.
   **Needs Attention** sammelt, was nur du entscheiden kannst — die Frage eines Workers, einen fehlgeschlagenen
   Schritt, eine zu lange blockierte Karte — mit den Optionen und dem, was nach deiner Antwort folgt. *Pausieren*
   stoppt neue Karten (laufende werden fertig); der *Notstopp* hält jeden Plan an.
6. **Abschließen.** *Abschließen ▸ Ist das Ergebnis richtig?* — *Abnehmen* oder *Änderungen nötig* mit einer
   Notiz — dann den Plan abschließen und den Abschlussbericht lesen: jeder Schritt, sein Bot, wie lange er
   brauchte, die Wiederherstellungen und dein Urteil.

## Sprachen

Die Oberfläche spricht **die Sprache, die du für Hermes Desktop gewählt hast** — im Orchestrator-Tab gibt
es dafür kein Bedienelement. Das Pane übergibt seine Bundles einmal an den Host (`ctx.i18n.register` in
`register(ctx)`) und übersetzt über `usePluginI18n(id)`; das löst gegen die aktive Locale der App auf und
rendert neu, sobald du die Sprache in den Einstellungen umstellst. Enthalten ist jede Sprache, die Hermes
Desktop mitbringt — Englisch, Deutsch, Französisch, Spanisch, Russisch, Arabisch, Japanisch, Chinesisch
(vereinfacht) und Chinesisch (traditionell); der Host fällt auf Englisch zurück, dann auf den rohen Schlüssel.

Jede Sprache ist ein Modul, [`desktop/src/locales/<code>.ts`](desktop/src/locales/), das genau die Schlüssel
von `en.ts` übersetzt; [`desktop/src/i18n.ts`](desktop/src/i18n.ts) führt sie auf (`LOCALES`) und übergibt sie
dem Host. Eine neue Sprache ist eine neue Datei und eine Zeile dort.

Ein fehlender Schlüssel wird von `missingKeys()` gemeldet; die Testsuite prüft für jede Sprache, dass diese
Liste leer ist, dass eine Übersetzung die Platzhalter und `Code-Stellen` des englischen Originals behält
(Befehle und Werkzeugnamen werden nie übersetzt) und dass die Liste den Sprachen von Hermes Desktop entspricht. Sätze aus dem Backend, die als
**Daten** ankommen (`reason`, `gaps[]`, `policy.requires[]`), werden wortgetreu angezeigt und absichtlich
*nicht* übersetzt: die Oberfläche hat keinen eigenen Satz, den sie an die Stelle der Ablehnung des Motors
setzen dürfte.

## Aussehen und Theme

Das Pane wird mit **den Komponenten und dem Theme von Hermes Desktop** gezeichnet. Es sieht dadurch aus
wie ein Teil der App und folgt ihr: Hell-/Dunkelmodus, ein anderes Theme und eine Akzentfarben-Änderung
färben den Orchestrator-Tab mit um.

* Bedienelemente sind die Host-Komponenten aus `@hermes/plugin-sdk` — `Button`, `Badge`, `Checkbox`,
  `Input`, `Textarea`, `Tabs`, `SegmentedControl`, `ConfirmDialog` —, deklariert in [`desktop/src/sdk.d.ts`](desktop/src/sdk.d.ts)
  mit der Host-Quellzeile, die belegt, dass es sie gibt.
* Jede Farbe, Schrift und Rundung kommt aus [`desktop/src/theme.ts`](desktop/src/theme.ts). Das Modul liest
  die Variablen, die der Host bei jedem Theme-Wechsel neu setzt (`--ui-*` für Flächen, Linien, Textstufen und
  Statusfarben; `--dt-*`), jeweils mit einem neutralen Ersatzwert für ältere Hosts.
* `desktop/test/theme.test.ts` schlägt fehl, sobald irgendwo sonst im Pane eine feste Farbe steht.

## Tests ausführen

Kein pytest, kein Netz, keine Hermes-Installation nötig:

```bash
python3 -m unittest discover -s tests -p 'test_*.py'   # ~680 Tests, etwa zwei Minuten; läuft auch unter Windows
python3 tools/check_imports.py                         # keine Sockets/Threads/Subprozesse; Importe allow-listed
python3 tools/check_names.py backend                   # kein Aufruf nennt etwas Undefiniertes
npm --prefix desktop run typecheck
npm --prefix desktop run check                         # das Bundle hält nur Host-Specifier external
npm --prefix desktop test                              # jede desktop/test/*.test.ts (Payloads, i18n, Theme, …)
npm --prefix desktop run harness                       # der gebaute Tab in Headless-Chromium gegen das echte Backend
npm --prefix desktop run e2e                           # der echte Hermes Desktop in einer Sandbox (braucht einen Hermes-Checkout)
```

Die Suite ist absichtlich hermetisch: sie pinnt `HERMES_HOME` und `HERMES_ORCHESTRATOR_DATA` auf ein
Scratch-Verzeichnis und blendet die Speichermodule des Hosts aus, sodass ein Testlauf niemals eine echte
Profildatenbank berühren kann. `.github/workflows/ci.yml` fährt genau diese Befehle plus einen echten
`install.sh`-Lauf in ein temporäres Home.

## Aufbau

```
backend/plugin.yaml          Manifest (aus version.py generiert — nicht bearbeiten)
backend/orchestrator/        der Motor: db, migrations (mit Kopie vor jeder), model, validate, policy,
                             store, events, idempotency, kanban_view (nur lesend), preflight, views, api,
                             actions (die Schreib-Engine), hooks, tools, rpc, settings, planning (Briefings),
                             dryrun, reconcile (Plan-vs-Board-Drift), advisor (Blocker, begrenzte Recovery),
                             transfer (Export/Import), worker_trail, diagnostics
backend/dashboard/           plugin_api.py + manifest.json — die HTTP-Tür, die der Host unter
                             /api/plugins/hermes-orchestrator einhängt
desktop/src/                 die Oberfläche: index.tsx, graph.tsx, api.ts, i18n.ts + locales/, sdk.d.ts, theme.ts und die
                             getestete Logik dahinter (studio, worker, orchestrator, transfer, notify, scope, …)
desktop/harness/             der gebaute Tab in Headless-Chromium gegen das echte Backend
desktop/e2e/                 der echte Hermes Desktop in einer Sandbox: Hauptweg, autonom, Absturz, zweiter
                             Bot, echtes Modell (optional)
docs/screenshots/            nur echte Aufnahmen — niemals eine nachgebaute UI
tools/                       gen_manifest.py (einzige Quelle der Dateiliste), build_package.py (release/),
                             check_imports.py, check_names.py, perf_check.py, make_upgrade_fixture.py,
                             vm/ (Prüfungen auf frischen Maschinen: Ubuntu-VM, Windows-Gast)
tests/                       unittest-Suite der Standardbibliothek gegen die deklarierte Oberfläche
```

## Dokumentation

| Lies es, wenn | |
| --- | --- |
| du fragst, ob der Auftrag erfüllt ist | [`REQUIREMENTS.md`](REQUIREMENTS.md) — der Auftrag als nummerierte Anforderungen, jede mit Evidenz, Status und den Findings, die sagen, was fehlt |
| du Verhalten änderst | [`ARCHITECTURE.md`](ARCHITECTURE.md) — Invarianten I1–I9 sind normativ, § 17 listet, was bewusst nicht gebaut ist |
| du den genauen Host-Vertrag brauchst | [`COMPATIBILITY.md`](COMPATIBILITY.md) und [`PLUGIN_MINING.md`](PLUGIN_MINING.md) — jede Hermes-Aussage trägt Datei und Zeile |
| du das Plugin aufrufst | [`API.md`](API.md) — jede GET-Route, RPC-Methode und jedes Agenten-Werkzeug (ein Test schlägt fehl, wenn eines fehlt), die Ereignistypen und was jede Tür ablehnt |
| du es für Produktion prüfst | [`SECURITY.md`](SECURITY.md) — Reichweite, Vertrauensgrenzen, Audit-Trail und die Sicherheitslücken, die wir nicht geschlossen haben |
| du einen Test ergänzt oder fragst, was ungetestet ist | [`TESTING.md`](TESTING.md) — die geforderte Matrix mit Status je Kategorie |
| etwas fehlgeschlagen ist | [`TROUBLESHOOTING.md`](TROUBLESHOOTING.md) — geordnet nach der Meldung, die du tatsächlich gesehen hast |
| du die Release-Geschichte willst oder was als Nächstes kommt | [`CHANGELOG.md`](CHANGELOG.md) · [`MASTER_ROADMAP.md`](MASTER_ROADMAP.md) (1.0.2–1.5.0, mit Status) · [`PLAN.md`](PLAN.md) (bis 1.0.1) |

## Ein Problem melden

Bitte die Datei aus **Einstellungen ▸ Diagnose ▸ Diagnose speichern** anhängen (Versionen, Größen, Prüfungen
und die neuesten Probleme — keine Pläne, Prompts oder Schlüssel) oder die Ausgabe von
`GET /api/plugins/hermes-orchestrator/preflight` mitschicken: sie meldet jede
tatsächlich geprüfte Fähigkeit, die Evidenz für dieses Urteil und den Ersatzweg, der stattdessen genutzt
wird. Ein Bericht, der damit beginnt, sagt, was gemessen wurde, statt was vermutet wird.

## Lizenz

MIT — siehe [`LICENSE`](LICENSE) und [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
