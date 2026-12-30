# Spec: Publicatie en release

> Canonieke spec. Vervangt de regelinhoud van `docs/RELEASEN.md`,
> `docs/PUBLICEREN.md`, `docs/PUBLICATIECHECKLIST.md`, `docs/STEAM-KLAAR.md`,
> `docs/STEAM-CHECKLIST.md`, `docs/LEEFTIJD.md`, `docs/IARC-ANTWOORDEN.md` en de
> releasesectie van `docs/ONTWIKKELEN.md`; die blijven als detailnaslag.
> `AGENTS.md` wint bij twijfel, zeker constitutie 2, 4, 5 en 8.

## Doel

Keten van wijziging naar downloadbare build, met de bijbehorende checks
en de grens tussen agent en eigenaar. De repo is sinds 13 november 2026
publiek en de marketingpagina staat live; posts en uploads wachten nog
steeds op de eigenaar.

## Releaseketen

### 0. Automatisch vanaf main (ADR 0124)

Een push naar `main` met nieuwe regels onder `[Unreleased]` levert via `godot-release.yml` een pre-release, als alle
controles in Actions groen zijn en de repovariabele `GDE_AUTO_RELEASE` `true` is. Haperingsmeting en AI-review blokkeren
daar niet; de releasegate hieronder geldt voor de route met de hand. Zie
[ADR 0124](adr/0124-automatische-releases-vanaf-main.md).

### 1. Stage en changelog

Spelerzichtbare regels komen onder `## [Unreleased]` in `CHANGELOG.md`. Vóór een
release verhuizen ze naar `## [X.Y.Z] - <datum>`; zonder die sectie weigert het
script. De werkboom moet schoon zijn (`desktop/release.sh:45`) en de tag
`vX.Y.Z` mag nog niet bestaan (`:64`).

### 2. Lokaal: `npm run release`

Vanuit `desktop/`, in een POSIX-shell (Git Bash op Windows; `npm run release` is
`sh release.sh`, `desktop/package.json:18`):

```
cd desktop && npm run release -- minor|patch --world
```

Vóór deze stap draait de coördinator de releasegate
(`node scripts/release_gate.mjs --stage=auto --from=<vorige tag>`) inclusief de
verplichte AI-code-review; `release.sh` verifieert het bewijs en weigert zonder
groen rapport. Zie [docs/RELEASEGATE.md](../../docs/RELEASEGATE.md).

`minor` is een nieuwe functie, `patch` een bugfix, `current` houdt de versie.
`--world` is verplicht voor de Actions-stap hierna: zonder `gde-world.tgz` stopt
`scripts/release_builds.mjs:1`. `release.sh` zoekt `gh` (`:25`), bumpt de
versie (`:51`), leest de changelog via
`node scripts/changelog_section.cjs "$VERSION"` (`:58`), draait `npm run stage`
en `npx electron-builder --win --x64` (`:81`, `:83`; een dmg bouwt alleen op
macOS, `:77`), tagt en pusht (`:124`), maakt de release (`:176`) met
`--prerelease` voor `0.*` (`:129`), uploadt (`:177`), comment op #116 (`:187`)
en wist `dist/` en `build/` (`:193`). Optioneel: `--linux`, `--web` en
`--steam`.

### 3. Actions: `node scripts/release_builds.mjs`

Vanuit de repo-root, na de lokale release:

```
node scripts/release_builds.mjs
```

De tag is `v<versie in desktop/package.json>`, of meegegeven (`v0.38.1`).
Opties: `--only`, `--arm64`, `--notes-only`, `--droog` en `--ref <branch>`
(`scripts/release_builds.mjs:5-14`). Het script start per build
`gh workflow run <workflow> -f tag=<tag>` (`dispatch`, `:184`), wacht tot de run klaar is
(`wait`, `:199`), start een geannuleerde run één keer opnieuw (`:221`), rekent de gebruikte minuten
uit (`billable`, `:97`; alleen informatief, de repo is publiek) en zet een beheerd blok installatieregels onderaan de
notities (`applyBlock`, `:84`). Alleen bijlagen die er echt staan komen erin
(`notesFor`, `:43`).

De vier workflows in `.github/workflows/` (`windows-release.yml`,
`mac-release.yml`, `linux-release.yml`, `android-release.yml`) starten alleen
met `workflow_dispatch`, en bouwen in `*-build.yml` met alleen `contents: read`; een aparte taak `publiceren` heeft `contents: write`, `id-token: write` en `attestations: write` (alleen Android kent geheimen: de ondertekensleutels). Ze bouwen
uit de tag met de wereld uit `gde-world.tgz` (`GDE_PREBUILT_WORLD`); de
provinciekaart komt dus lokaal. Bijlagen: `GDE-Groningen-<v>-windows-setup.exe`, `-windows.zip` en `-windows-portable.exe` (ADR 0061),
`-mac.dmg`, `-x86_64.AppImage` (met `.zsync`), `-linux.tar.gz`, `-android-debug.apk` en
`gde-world.tgz` (`scripts/release_builds.mjs:19`).

**Launcher en bijwerken (ADR 0115).** Een Godot-release die de launcher kan installeren heeft `GDE-Groningen-<v>-windows.zip`,
`-mac.tar.gz`, `-linux.tar.gz`, `-data-N.zip` en `SHA256SUMS.txt`, plus `launcher.json` (`godot/scripts/launcher_manifest.mjs`)
voor het protocol van Samen spelen. De launcher zelf (`godot/scripts/package_launcher.sh`) gaat als
`GDE-Groningen-Launcher-<v>-<systeem>` mee; `update_manifest.mjs` slaat die namen over.

Agents pushen, mergen,
taggen en releasen nooit; dat doet de coördinator na de tests. Een agent werkt in
een eigen worktree en draait alleen zijn eigen checks.

**Alleen de eigenaar publiceert (#558).** Elke release-taak heeft
`if: github.actor == github.repository_owner` en hangt aan het environment
`release`; de eigenaar koppelt daar eenmalig een verplichte beoordelaar aan
(GitHub → Settings → Environments → release). `scripts/publish_check.mjs` keurt
een workflow die een release uploadt zonder environment én owner-guard af
(`release-zonder-eigenaar`, FAIL), zodat een nieuwe workflow die fout niet stil
kan invoeren. De lokale route (`desktop/release.sh`) draait met het account van
de gebruiker: playtesters pull-only maken en immutable releases aanzetten is
daarom een eigenaarsbesluit, geen code.

## Checks

| Moment | Commando | Wat het doet |
| --- | --- | --- |
| elke wijziging | `node --check <gewijzigd bestand>` | syntax van de gewijzigde JS |
| elke wijziging | de `scripts/*_test.mjs` die de code dekt | pure regeltests |
| elke stage | `scripts/lib/stagecheck.mjs` (via `desktop/build.mjs`) | elk pack uit de wereldindex bestaat met de juiste grootte en elk muziekbestand uit `js/audio.js` staat in de stage; anders stopt de stage (#496) |
| vóór merge | `node scripts/test_all.mjs --fase=licht` | module-check, `import_check`, `undef_check`, `voice_coverage`, `text_audit`, dode-code en alle `scripts/*_test.mjs` |
| vóór release | `node scripts/test_all.mjs --fase=zwaar` | wereldchecks en audits (`ring_probe`, `seat_audit`, `province_test`, `drive_audit`, spoor en water) |
| vóór release | `node scripts/test_all.mjs --fase=electron` | smoke-run, verhaaltest, `geocheck`, spelbot en beeldrondes |
| vóór release | `node scripts/release_gate.mjs --stage=auto --from=<vorige tag>` | de vijf releasepoorten met bewijs: static, world (indien geraakt), perf, visual en de verplichte AI-code-review; rapport in `%TEMP%/gde-release` |
| alles | `node scripts/test_all.mjs --fase=alles` | de drie fasen achter elkaar |

`zwaar` en `electron` hebben `game/world` nodig (`cd desktop && npm run stage`),
`electron` ook `desktop/node_modules`; ontbreekt dat, dan heet een item **niet
gedraaid**, niet geslaagd. De coördinator draait bij een release de volledige
suite, `province_test`, de zware audits en de verhaaltest
(`--story-test=<dir>`); nooit twee Electron-instanties tegelijk.

Sinds ADR [0034](adr/0034-ai-releasegate-met-bewijs.md) is de **releasegate** de
poort: `scripts/release_gate.mjs` draait de vijf fasen met bewijs (static, world
indien geraakt, perf tegen norm en baseline, visual met AI-beeldreview en de
verplichte AI-code-review op de diff), schrijft één rapport en heet een niet
gedraaide fase onvolledig (exit 3). `desktop/release.sh` verifieert dat rapport
met `--verify` vóór de build en stopt zonder groen bewijs; de nooduitgang
`GDE_RELEASE_SKIP_GATE=1` staat luid in de uitvoer en is een eigenaarsbesluit.
Draaiboek: [docs/RELEASEGATE.md](../../docs/RELEASEGATE.md).

**Twee runners (#481, opgelost 25-10).** `scripts/test_all.mjs` is de standaard uit
AGENTS.md: fasen `licht`, `zwaar` en `electron`, met rapport en trend.
`scripts/run_tests.mjs` is de snelle selectie die CI draait; hij deelt zijn lijsten
(`EXCLUDED`, `SLOW`, `MISSING_DATA`, `listFiles`) met `test_all`, zodat CI niets
anders meet dan de lichte fase. Sinds #482 draait hij ook `undef_check` en
`text_audit` — de twee poorten die een echte fout vingen die CI miste — en sinds
#593 ook `world_eigenaar`, de veldkeuring op het gedeelde World uit #498.
Wat hij niet kent: de zware en de Electron-fase, dode-code-bewaking en het rapport
met trend. Die draait de coördinator lokaal.

**CI draait** `.github/workflows/test.yml` (beleid: alleen op `main`, `ci/integratie`,
`ci/release-proef` en `ci/zware-audits`, bij fork-PR's en met de hand; niet op elke
squadbranch, vanwege de limiet van 20 gelijktijdige jobs, zie docs/ACTIONS.md
"Limieten en beleid"), op Linux en Windows: `npm ci --ignore-scripts`,
`npm run stage` en `node scripts/run_tests.mjs`, plus drie Python-tests in
`scripts/world/`. De checkout haalt de volle geschiedenis op (`fetch-depth: 0`),
zodat de geheimenscan over alle commits echt iets ziet (#593); die stap draait met
`--require-history` en weigert een shallow kloon. De zware fasen en de
verhaaltest draaien lokaal.

## Publicatiestatus

- **Repo:** sinds 13 november 2026 openbaar op
  <https://github.com/NatusPella/GDE-Groningen>, met de marketingpagina op
  <https://natuspella.github.io/GDE-Groningen/>. Private vulnerability reporting,
  secret scanning/push protection en Dependabot-alerts staan aan; de
  workflow-rechten zijn read-only en er zijn 0 self-hosted runners. Posts en
  uploads blijven eigenaarshandelingen.
- **Versie:** `0.75.0` in `desktop/package.json:4`, met `## [0.75.0] - 2026-12-30`
  als nieuwste changelogsectie; elke versie die met `0.` begint, wordt een
  pre-release (`desktop/release.sh:175`).
- **Ondertekening:** niets is ondertekend. Windows `signExecutable: false`,
  macOS `identity: null` en `hardenedRuntime: false`
  (`desktop/package.json:62-64`, `:79`); de APK gebruikt de debug-keystore van
  Gradle, geen eigen sleutel en geen Play Console.
- **Platforms:** Windows lokaal (de exe bouwt uit de kaart op deze machine),
  macOS, Linux en Android via Actions; Linux kan ook lokaal met `--linux`.
- **Nog niet getest of niet mogelijk:** de exe uit Actions is nooit gestart;
  AppImage en tar niet op een echte Linux-machine of Steam Deck; de APK niet op
  een toestel; de ARM64-paden niet op echte ARM-hardware; de webversie wordt
  alleen lokaal gemaakt; Steam heeft geen account, app-id of upload.

## Wettelijk

### Leeftijd

Het spel is **18+** (`docs/LEEFTIJD.md:3`). Verwachte labels: PEGI 18, USK 18 en
ESRB Mature 17+. De IARC-antwoorden staan als concept in
`docs/IARC-ANTWOORDEN.md`: geweld tegen weerloze personages, bloed en ledematen
(standaard aan), gesimuleerd gokken met spelgeld, alcohol en licht grof
taalgebruik; geen drugs, seks of aankopen. De eigenaar vult de lijst zelf in en
verstuurt niets zonder akkoord (`docs/IARC-ANTWOORDEN.md:137-139`). De
instelling "Geweld en bloed tonen" verlaagt de leeftijd niet.

### Licenties

- Code GPL-3.0-or-later (`LICENSE`, `desktop/package.json:7`); eigen inhoud
  (stemmen, muziek, verhaal, dialogen, eigen beelden en modellen) CC BY-NC-SA
  4.0 (`LICENSE-CONTENT.md`); naam en logo alle rechten voorbehouden. Het
  Martinitoren-model is met Claude Design gemaakt.
- Kaartdata ODbL (OpenStreetMap) en die bestanden blijven ODbL; 3DBAG CC BY 4.0;
  AHN CC0; three.js MIT; Bebas Neue en Big Shoulders Display SIL OFL 1.1;
  Electron MIT. Vermeldingen staan in `NOTICE.md`, `licenses/` en in het spel.
- Effecten zijn in de code gesynthetiseerd, op de CC0- en CC-BY-opnames van Freesound na (docs/AUDIO-LICENTIES.md)
  (`game/audio/sfx/`). Muziek en stemmen komen van Google Gemini, aangeboden
  "voor zover er rechten op rusten"; het muziekproduct staat nog niet vast.

### Privacy

Geen account, telemetrie, analytics, advertenties of aankopen. Saves,
instellingen en prestaties staan alleen lokaal (`gde-save-v1`, `gde-settings`,
`gde-prestaties-v1`); het foutenlogboek blijft op het apparaat. Bij Samen spelen
gaat het IP-adres naar een openbare STUN-server en loopt de versleutelde
signalering via openbare brokers, alleen na toestemming in het spel. De
openbare sessielijst is opt-in en toont naam, aantal spelers, versie en een sessie-id,
nooit een IP-adres, wachtwoord of kamercode (#583: een gast vraagt de kamercode eenmalig
versleuteld op bij de host). Er is geen tekstchat en geen spraak. De
desktopversie laadt na de build niets van internet (op de melding en telling van ADR 0058 en 0059 na; de launcher van ADR 0115 haalt releases op, en de Android-app na een tik de eigen APK); de webbuild levert three.js
en de lettertypen zelf mee. De build controleert dat ook: een externe load-time-URL
in de stage laat hem falen (#593), en de binnengehaalde three.js en fonts moeten
exact overeenkomen met de sha256-lock in `desktop/vendor-cache.lock.json` (bewust
bijwerken met `GDE_UPDATE_VENDOR_LOCK=1`; de font-CSS staat vast in
`desktop/vendor-fonts.css`).

### Merken

Echte plaatsen en gebouwen mogen. Personen, bedrijven en merken zijn verzonnen
of parodieën met eigen naam en kleur (Kiekdoar, Radio Proat, Albert Hijgt,
Wiebel, Rook & Geluk); nooit de naam, het logo of de huisstijl van een bestaand
merk of een andere game. De disclaimer staat in README, `NOTICE.md` en Over.

### Webversie op GitHub Pages

De webversie (`/play/`) en de marketingpagina (root) komen in één Pages-site, met de hand gedeployd door de
eigenaar via `pages-deploy.yml` (#1090, ADR 0048): de wereld uit `gde-world.tgz` van de release, alleen Opus-audio,
geen telemetrie. Draaiboek: `docs/PAGES-WORKFLOW-21-11.md`.

### Niets naar buiten zonder akkoord

Zichtbaarheid van de repo, GitHub Pages, posts, uploads, een
geschiedenisherscrijving en een force push gebeuren alleen met akkoord van de
eigenaar (constitutie 8). Geheimen blijven geheim: nooit `.env` lezen, printen of
committen; de OpenRouter-sleutel is alleen voor de TTS-scripts, en OpenRouter is hun enige transport (eigenaar, 30-12, ADR 0019).

## Eigenaarsbesluiten die open staan

Uit de docs:

1. Auteursnaam in de git-historie laten staan of met `--mailmap` herschrijven;
   OSM-contactgegevens in `data/*_raw.json` laten staan of de tags eruit halen.
2. Merkenregisters (EUIPO, TMview, BOIP) met de hand doorzoeken; het
   muziekproduct vastleggen (Gemini-app of API, welk abonnement).
3. "Noorderzon" laten of vervangen; interne docs met spoilers doorlezen; de
   webversie three.js en de lettertypen zelf meedragen of de CDN laten.
4. Websitetekst, About en social preview goedkeuren; IARC-vragenlijst en Steam
   Content Survey zelf invullen.
5. Steam: account, Steam Direct-bijdrage, app-id, depots, 217 prestaties,
   winkelpagina, Deck-test en het publicatiemoment.
6. De disclaimer met de namen van andere games en uitgevers: **opgelost op
   13-11-2026**; de tekst is generiek en noemt geen namen meer (`docs/STEAM-CHECKLIST.md`, #72).

## Open punten (met issue)

1. **#483** — opgelost op 25-10: `android/scripts/version.mjs` schrijft
   `android/android/version.properties` uit `desktop/package.json` (0.53.0 → `versionCode`
   5300) en `build.gradle` leest dat; `desktop/release.sh` schrijft en uploadt
   `SHA256SUMS.txt` via `scripts/release_hashes.mjs`. Wat open blijft: de APK is hier niet
   gebouwd (geen Android-SDK) en de release is niet gedraaid, dus de eerste echte APK en
   de eerste echte release moeten het bewijzen.
2. **#484** — de drie bekende juridische feiten zijn op 25-10 rechtgezet
   (`docs/LICENTIES.md` noemt nu online samen spelen, 34 nummers en 15 loops;
   `docs/PRIVACY-EN-CREDITS.md` noemt de Freesound-opnames). Wat overblijft: de
   aantallen staan in proza in plaats van te komen uit `scripts/audio_herkomst.mjs`,
   en de eigenaar moet de strekking nog bevestigen.
3. **#481** — opgelost op 25-10: `test_all.mjs` is de standaard, `run_tests.mjs` de
   CI-selectie; de lijsten zijn gedeeld en CI draait nu ook `undef_check` en
   `text_audit`. Zie ADR 0013.
4. **#485** — de webversie (`web/build.mjs`) heeft geen eigen tests in
   `scripts/`; de build en de service worker worden alleen met de hand
   gecontroleerd.










