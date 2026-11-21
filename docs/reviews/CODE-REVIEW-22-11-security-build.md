# Code-review 22-11: beveiliging en build/release

Snapshot: `origin/main` = `3a1fa5b615788e05410c21f5ef2f3ceb1d16f02e`, diff `v0.64.0..origin/main` over `desktop`, `web`, `.github`, `scripts`, `game` (2022 bestanden; de 16 in desktop, web en .github zijn volledig gelezen).
Reviewer, geen bouwer: er is geen gamecode aangepast, geen Electron gestart, niets gepusht. De geheimenscan (`node scripts/secrets_scan.mjs`, werkboom en geschiedenis) gaf 0 treffers.

## Samenvatting

Geen blokkerende bevindingen en geen belangrijke bevindingen met hoge zekerheid. De nieuwe desktopcode is klein en netjes begrensd; de risicovolle kernpaden zijn in orde. Vijf nits, alle laag risico.

## Wat is nagelopen en in orde bevonden

- **Electron-schil** (`desktop/main.js`, `preload.js`): `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` voor elk venster, ook voor vensters die de pagina opent (`pageWebPreferences`). `setWindowOpenHandler` en `will-navigate` laten alleen het eigen spelschema en http(s) door (`externurl.cjs`); paden gaan door `insideDir` (path.relative, dus geen buurmap-prefix, #593).
- **Nieuwe IPC** (`gde:live-treinen`, `gde:gpu-info`, `gde:gpu-event`): zonder argumenten. `livetrains.cjs` haalt een vaste url met GET, `credentials: 'omit'`, time-out van 8 s en een maximum van 8 MB (gemeten na uitpakken, tijdens het lezen); de renderer kan geen url meegeven. Past bij de constitutie (alleen openbare gegevens OPHALEN, uitzetter in Instellingen). `gpuinfo.cjs` geeft alleen technische gegevens. `gde:save-text` doet `path.basename` en laat de speler het pad kiezen in een dialoog.
- **Bestaande IPC** (`gde:coop-*`): `Number.isInteger` en 8 kB-limiet op `coop-send`, code afgekapt op 80 tekens.
- **Vensterlus bij renderfout** (`gpuevents.cjs`, `main.js`): maximaal twee herladen per minuut, luisteraar wordt bij `closed` verwijderd, logbestand begrensd op 256 kB.
- **Pakketbestanden** (`desktop/package.json` `build.files`): alle nieuwe requires (`gpuflags`, `gpuinfo`, `gpuevents`, `livetrains`) staan erin. `clipvideo.js` staat er niet in, maar wordt alleen lui geladen onder `--clip` (ook op v0.64.0 zo).
- **Dependency-pin**: Electron staat nu exact op `45.3.3` in `package.json` en `package-lock.json` (met `integrity`); `electron-builder` blijft `^26.18.1` en wordt via het lockbestand vastgezet. `vendor-cache.lock.json` heeft sha256 per binnengehaald bestand.
- **Samen spelen, deserialisatie van netwerkberichten** (nieuw: `outfit`, `zin`, `doel`, `bezit`): `cleanOutfitCode` (string, max. 80 tekens, `decodeOutfit` accepteert alleen bekende items en kleuren), `readPhrase` (alleen een id uit een vaste `Map`, de tekst komt van de ontvanger), `readGoal` (eindige getallen binnen `WORLD_LIMIT`, `aan` genormaliseerd), `leesLijstEvent` (slot is een geheel getal, naam op 24 tekens, kleur op `#rrggbb`). De host stuurt `zin` door met alleen `z` en `van`, niet de hele body. Spelers- en sessienamen gaan overal door `esc()` in `innerHTML` (lobbyui, coopspelersui); de niet-ontsnapte velden (`data-slot`, `data-act`, `c.hex`) zijn gehele getallen of vaste tekst.
- **Workflows**: alle release- en Pages-workflows hebben een owner-guard (`github.actor == github.repository_owner`) op elke taak die schrijft of publiceert (uitzondering: bevinding 2); `pages-deploy.yml` heeft bovendien het environment `github-pages`. Rechten zijn minimaal en er worden geen geheimen gebruikt. `concurrency: group: pages` is nu gedeeld met `pages.yml`, zodat de twee niet door elkaar heen deployen.
- **Shell uit invoer**: in `scripts/` en `desktop/` is geen `shell: true` en geen `exec` met een samengestelde string gevonden. `taskkill` wordt overal alleen op PID aangeroepen (nooit op naam).

## Bevindingen

### 1. nit: `web/serve.mjs:27` mapgrens met `startsWith`

Oorzaak: `if (!file.startsWith(DIR))` heeft dezelfde fout die in de desktopschil al is opgelost met `insideDir` (#593): `DIR` heeft geen scheidingsteken aan het eind, dus een buurmap met dezelfde prefix valt erbinnen.
Falend scenario (gereproduceerd met een los script met dezelfde padlogica): `GET /gde/../web-dist-oud/geheim.txt` geeft `file = <repo>/web-dist-oud/geheim.txt`, `startsWith(<repo>/web-dist)` is waar, dus het bestand wordt geserveerd in plaats van 403. Alleen exploiteerbaar als er zo'n buurmap bestaat; de server luistert alleen op 127.0.0.1.
Daarnaast (regel 23): `decodeURIComponent(req.url...)` staat zonder `try`: `GET /gde/%` gooit een `URIError` in de verzoekafhandeling en de ontwikkelserver stopt (gereproduceerd).
Fix: `insideDir` uit `desktop/guards.cjs` hergebruiken (of een `path.relative`-controle) en de decode in `try`/`catch` met een 400.

### 2. nit: `android-branch.yml:48-50,86` geen owner-guard en input rechtstreeks in `run`

Oorzaak (bestond al vóór v0.64.0, staat niet in de diff, valt wel onder dit aspect): als enige workflow zonder `if: github.actor == github.repository_owner`, en `inputs.world_tag` staat letterlijk in het shellscript (`TAG="${{ inputs.world_tag }}"`).
Falend scenario: een collaborator met schrijfrecht start de workflow met een `world_tag` met een afsluitende quote plus eigen commando's en voert die uit op de runner. Het token is alleen `contents: read` en er zijn geen geheimen, dus de schade is beperkt (rekentijd van de gratis minuten, lezen van wat publiek is).
Fix: `world_tag` via `env:` doorgeven (`WORLD_TAG: ${{ inputs.world_tag }}`, gebruik `"$WORLD_TAG"`), zoals `pages-deploy.yml` bij de wereldstap al doet; voeg de owner-guard toe als de eigenaar dat wil.

### 3. nit: `pages-deploy.yml`, stap "Ref bevat de Pages-bouw", interpoleert `inputs.ref` in het script

Oorzaak: de ref staat tussen enkele quotes binnen een `echo` in een `run:`-blok (de wereldstap gebruikt wel `env:`).
Falend scenario: een ref met een enkele quote of een commandosubstitutie verandert het script. Alleen de eigenaar kan de taak starten (owner-guard), dus een eigen doel; wel een inconsistentie die bij kopiëren naar een workflow zonder guard gevaarlijk wordt.
Fix: `env: REF: ${{ inputs.ref }}` en `"$REF"` in het script. (`inputs.speel` is een boolean en veilig.)

### 4. nit: getrackte tijdelijke bestanden

`scripts/_run.mjs` (zelf gemarkeerd "Tijdelijk") en `desktop/out.txt`, `out2.txt`, `out3.txt` (twee bytes, uit commit 49782b7c2) staan in git. Geen geheimen, wel ruis in een publieke repo. Fix: verwijderen of in `.gitignore`.

### 5. nit (ter info): Pages-origin deelt opslag met andere sites van de eigenaar

`pages-deploy.yml` zet het spel onder `<eigenaar>.github.io/GDE-Groningen/play/`. `localStorage` (`gde-save-v1`, `gde-settings`, `gde-prestaties-v1`) is per origin, dus per `<eigenaar>.github.io` en niet per repo: een andere Pages-site of pagina op die origin kan de saves lezen en overschrijven. Geen fout in deze diff; leg de afweging vast in docs/PAGES-WORKFLOW-21-11.md. Alleen relevant als de eigenaar nog andere projecten onder dezelfde `github.io`-naam publiceert.

## Niet getest of niet bekeken

- Geen Electron gestart: de schil is gelezen, niet in een draaiend venster geprobeerd.
- `release.sh` en `release_gate.mjs` zijn niet uitgevoerd (ongewijzigd sinds v0.64.0).
- Opslagdeserialisatie (`savemigrate.js`, `saveslots.js`): alleen de `JSON.parse`-plekken bekeken (alle met `try`/`catch`); de nieuwe laadcode van #1073 is niet regel voor regel gelezen.
- De rest van de ruim 2000 gewijzigde bestanden (audio-, perf-, cutscene- en ds3-scripts) is voor dit aspect niet doorgelezen; in de toegevoegde regels is wel gezocht op `innerHTML`, `eval`, `new Function`, `__proto__` en `shell: true` (alleen `innerHTML` met `esc()` of vaste of numerieke waarden).
