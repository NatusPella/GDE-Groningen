# Releasen: wat lokaal, wat in Actions

> **Naslag.** De regels staan in de canonieke spec [`.specs-fire/standards/publicatie.md`](../.specs-fire/standards/publicatie.md); dit document is uitleg en geschiedenis. Bij verschil wint de spec (en bij twijfel `AGENTS.md`).

Een release is een pre-release in de privé-repo (AGENTS.md, "Releases"). De coördinator maakt hem; agents pushen, taggen en releasen niet.

## Automatisch vanaf main (ADR 0124)

Een push (merge) naar `main` met nieuwe regels onder `[Unreleased]` test, bouwt en publiceert vanzelf een versie:
`godot-release.yml`. Niemand hoeft een versie te kiezen, te committen of te taggen. Zet een nieuwe functie onder
`### Nieuw` of begin de regel met `Nieuw:` (dan minor, anders patch).

**Eenmalig, door de eigenaar** (zolang dit niet gedaan is, wordt er niets gepubliceerd):

1. Maak een fijnmazig persoonlijk token: alleen deze repo, *Contents* en *Workflows* op lezen en schrijven. Zet het als
   geheim `GDE_RELEASE_TOKEN` in environment `release`. Zonder dit weigert de regelset de tag.
2. Zet de repovariabele `GDE_AUTO_RELEASE` op `true`. Uitzetten: verwijderen of een andere waarde.

**Wat blokkeert:** de statische controles, de Godot-tests op de gebakken wereld, de rookproeven van de
pakketten en de titelschermopname (artifact `beeldproef`). **Niet:** haperingsmeting, AI-review en de volledige
beeldenset; die doe je achteraf, wat ze vinden wordt een issue.

**Mislukt:** "Re-run failed jobs" op de run, of de volgende push. **Droogloop:** push naar `ci/godot-release-proef`.
`update/latest.json` wordt niet bijgewerkt (zie ADR 0124). Een release met de hand (hieronder) kan nog; kies daar een
versie boven de laatste tag (`bump_version.mjs X.Y.Z`).

## Vanaf 0.75.0: de Godot-game (ADR 0114)

Een tag `vX.Y.Z` start `godot-release.yml`: Windows (zip; de installer is die van de launcher), macOS, Linux (AppImage en tar.gz), Android, de data-zips en de
launcher. De rest van dit document hierna beschrijft het JavaScript-spel (alleen nog bugfixes 0.74.x).

**Launcher** ([ADR 0115](../.specs-fire/standards/adr/0115-launcher-en-bijwerken.md)). De taak `launcher` draait
`godot/scripts/package_launcher.sh` per desktopsysteem en levert `GDE-Groningen-Launcher-L.M.N-windows.zip`,
`-mac.tar.gz`, `-mac.dmg` en `-linux.tar.gz`. De DMG (`godot/scripts/make_dmg.sh`, ook voor het spel,
[ADR 0133](../.specs-fire/standards/adr/0133-downloadpagina-vanzelf-en-schijfkopie.md)) is wat een speler downloadt; de
`tar.gz` blijft, want daarmee werkt de launcher zichzelf bij en installeert hij het spel. De taak `launcher-installer` maakt van de Windows-versie
`GDE-Groningen-Launcher-L.M.N-windows-setup.exe` (`godot/installer/launcher.iss`,
[ADR 0127](../.specs-fire/standards/adr/0127-een-windows-installer-die-van-de-launcher.md)) en probeert installeren,
eroverheen installeren (ook zoals de launcher zichzelf bijwerkt,
[ADR 0130](../.specs-fire/standards/adr/0130-de-launcher-werkt-zichzelf-bij.md)) en verwijderen. De taak `notities` maakt `launcher.json` (protocol van samen spelen) vóór
`SHA256SUMS.txt`. Zonder launcher geen release. De launcher voor Android
(`GDE-Groningen-Launcher-L.M.N-android.apk`, [ADR 0131](../.specs-fire/standards/adr/0131-een-launcher-voor-android.md))
komt uit de Android-taak, met dezelfde sleutel als de APK van het spel.

**Eigen versienummer van de launcher** ([ADR 0129](../.specs-fire/standards/adr/0129-de-launcher-heeft-een-eigen-versie.md)).
`L.M.N` staat in `godot/LAUNCHER_VERSION` en heeft niets met het spelnummer te maken. Verander je de launcher, verhoog
het dan in dezelfde wijziging met `node scripts/release/launcher_version.mjs patch|minor` (een keer tot de volgende
release, niet per commit); `scripts/launcher_version_test.mjs` faalt anders. `bump_version.mjs` blijft eraf. De eerste
echte release met een nieuw nummer zet zelf de tag `launcher-vL.M.N` (met `GDE_RELEASE_TOKEN`); zeg in de samenvatting
van de run dat dat mislukte, zet hem dan met de hand op die commit. Een wijziging aan de launcher komt pas uit met een
release, dus zet er een regel voor onder `[Unreleased]`.

**Vaste namen.** De launcher herkent een versie aan `GDE-Groningen-X.Y.Z-windows.zip`, `-mac.tar.gz`, `-linux.tar.gz`,
`-data-N.zip` (vanaf 1, zonder gaten) en `SHA256SUMS.txt`. Hernoem die niet: wie de launcher al heeft, ziet de versie
dan niet meer.

**Eenmalig: godot/main naar main.** Stand 28-12: `godot/main` loopt ruim 1000 commits voor, `main` 7 (Alles exporteren
en het updatebestand van 0.74.1), en `git merge-tree` meldt geen conflicten. Eén pull request van `godot/main` naar
`main` met een merge-commit (niet squashen: de geschiedenis en de tags blijven dan kloppen). Vlak ervoor opnieuw
controleren met `git merge-tree --write-tree origin/main origin/godot/main` (exitcode 0 = schoon). Daarna geldt `main`.

**Draaiboek** (de coördinator; `GODOT` wijst naar Godot 4.8 .NET):

1. `node scripts/release/bump_version.mjs 0.75.0`, `[Unreleased]` in `CHANGELOG.md` hernoemen naar
   `## [0.75.0] - datum`, commit.
2. Wereld bakken (`godot/scripts/bake.sh`), dan per fase `node scripts/release/godot_gate.mjs --stage=<fase> --from=v0.74.1`:
   - `static` en `world`;
   - `perf --venster`: opent spelvensters, alleen als niemand op de pc speelt;
   - `visual --beelden=<map>`: het artifact `godot-beelden` van **dezelfde commit** (push naar `ci/godot-beeld-*`);
   - `review` (pakket), de reviewers schrijven hun rapporten, daarna `review --finalize`. De eerste keer omvat de diff de
     hele port: laat hem per map beoordelen.
3. Eigenaar-review (`release/owner-review.json` met `"doel": "godot"`, 20 screenshots van dit spel; bij delegatie de status `gedelegeerd`, zie
   [RELEASEGATE.md](RELEASEGATE.md), "Eigenaar-review").
4. `node scripts/release/godot_gate.mjs --export`, `release/gate-bewijs.json` committen, pull request naar `main`.
5. Droogloop (publiceert niets): `git push origin <commit>:refs/heads/ci/godot-release-proef`, volgen met
   `gh run watch`. Daarna de tag `v0.75.0`. Het environment `release` heeft geen verplichte beoordelaar (stand 28-12):
   de tag publiceert meteen.
6. Na de release, vanaf een bijgewerkte `main`: `node scripts/update_manifest.mjs v0.75.0 --push`. De stap in de
   workflow probeert dat ook, maar lukt alleen als Actions pull requests mag maken en mergen (stand 28-12: niet);
   anders meldt ze alleen een waarschuwing.

**Android-sleutel (vóór de tag).** In environment `release` staan `ANDROID_KEYSTORE_BASE64`,
`ANDROID_KEYSTORE_PASSWORD` en `ANDROID_KEY_ALIAS` niet (stand 28-12). Zonder die drie maakt de run een debug-APK en
weigert een echte release bij de notities, na ongeveer een uur.

**Wereld.** `gde-world.tgz` van de vorige release (nu 0.74.x), of opnieuw uit `world-build.yml` als de wereldbouw is
aangeraakt; de run bakt er tegels van en zet de gegevens in zips van hooguit 1,8 GB.

**Updatemelding.** `update/latest.json` wijst voor Windows naar de installer van de launcher. Voor macOS naar de DMG van de launcher. Android, de Windows-zip en Linux
gaan naar de releasepagina: de zip heeft geen wereld, en daar staat ook dat je eerst je saves exporteert. De andere
launcherbestanden staan in het veld `launcher` de APK in `apk` (downloadpagina en de Android-app zelf) en de DMG van het spel in `dmg` (downloadpagina). Uitzetten: repovariabele `GDE_UPDATE_UIT=true`.

**Saves van 0.74.** Niet automatisch. In 0.74.1 "Spel exporteren" per spel, in het nieuwe spel importeren. Op Android
moet dat vóór het installeren van de nieuwe APK: 0.74 is met een debugsleutel getekend en de nieuwe met de
release-sleutel, dus Android zet haar niet over de oude heen en verwijderen wist de voortgang (niet op een toestel geprobeerd). "Alles
exporteren" staat wel op `main` maar in geen uitgebrachte versie. De installer laat de oude installatie en haar saves in
`%APPDATA%` staan; verwijderen van de launcher ook.

### Downloadpagina aanzetten

De root van de Pages-site kan een downloadpagina voor de nieuwste versie tonen; de oude webversie blijft op `play/`
(zie [PAGES-WORKFLOW-21-11.md](PAGES-WORKFLOW-21-11.md)). Standaard uit. De knoppen komen uit `update/latest.json`:
eerst de launcher (Windows: de installer, macOS: de DMG, Linux: het archief) en de APK voor Android; het spel zelf staat bij
"Losse bestanden". Ontbreekt een bestand, dan wijst de knop naar de uitgavepagina.

1. Breng v0.75.0 (of nieuwer) uit en controleer dat `update/latest.json` op main die tag noemt, met de installer van de launcher en de zip.
2. `gh variable set GDE_PAGES_DOWNLOADPAGINA --body true`
3. `gh workflow run pages-deploy.yml` (vanaf `main`), en keur het environment `github-pages` goed. De webversie onder
   `play/` en haar wereld komen uit de nieuwste `v0.74.x`-tag, ook als er al nieuwere releases zijn; de downloadpagina
   komt van de huidige `main`. Zo blijft dit werken nadat het JavaScript-spel uit `main` is gehaald.

Daarna ververst de pagina vanzelf ([ADR 0133](../.specs-fire/standards/adr/0133-downloadpagina-vanzelf-en-schijfkopie.md)):
`pages-deploy.yml` start bij een push naar `main` die `update/latest.json` of de downloadpagina raakt, dus zodra de
eigenaar de pull request met het updatebestand merget (stap 6 hierboven). Een merge door een ander of door
`GITHUB_TOKEN` start niets; draai dan stap 3. Terug:
`gh variable delete GDE_PAGES_DOWNLOADPAGINA` en opnieuw deployen. Noemt het manifest geen Godot-release, dan stopt de
bouw en wordt er niets gepubliceerd.

## Release in Actions (#1505)

De gewone route is sinds #1505 een tag: `release.yml` controleert, test, bouwt de wereld (of hergebruikt die van de vorige release), bouwt Windows, macOS, Linux en Android parallel, maakt de pre-release met de volledige changelog in de notities en zet Pages en `update/latest.json`. De AI-review en het bewijs (`release/gate-bewijs.json`) blijven lokaal. Alles staat in [ACTIONS.md](ACTIONS.md), "Release". Wat hieronder staat (`release.sh`, `release_builds.mjs`) is de terugval, en beschrijft de onderdelen die `release.yml` hergebruikt.

## Stappen

Sinds ADR [0034](../.specs-fire/standards/adr/0034-ai-releasegate-met-bewijs.md)
gaat er één verplichte stap aan de release vooraf: de **releasegate**.
Draai vóór de bump `node scripts/release_gate.mjs --stage=auto --from=<vorige tag>`
en de AI-reviewlus zoals beschreven in [docs/RELEASEGATE.md](RELEASEGATE.md).
`desktop/release.sh` verifieert het bewaarde rapport (`--verify
--allow-release-commit`) en stopt zonder groen bewijs; de eigenaarsnooduitgang
`GDE_RELEASE_SKIP_GATE=1` staat luid in de uitvoer.

1. **Lokaal, op de Windows-machine (of in Actions, zie onder):** `CHANGELOG.md` bijwerken (sectie `## [X.Y.Z]`), schone werkboom, dan
   `cd desktop && npm run release -- minor|patch --world`.
   `release.sh` draait eerst de CI-selectie (`node scripts/run_tests.mjs`) en stopt bij een rode suite (#576; nooduitgang `GDE_RELEASE_SKIP_TESTS=1`, dan staat het in de uitvoer).
   Daarna bouwt het de drie Windows-bestanden (installer, zip en portable; ADR 0061), maakt de tag en de release en uploadt die en `gde-world.tgz` (de gestagede kaarttegels).
   De provinciekaart wordt alleen hier gebouwd: hij komt uit `data/cache`, die niet in git en niet op een runner staat.
2. **In Actions, met één commando:** `node scripts/release_builds.mjs` (tag = versie in `desktop/package.json`, of `node scripts/release_builds.mjs v0.38.1`).
   Het script start `windows-release.yml`, `mac-release.yml`, `linux-release.yml` en `android-release.yml` (alle vier, behalve wat als bijlage al op de release staat: de lokale exe blijft dus staan; `--only windows` bouwt hem toch in Actions) met `gh workflow run` (de workflows moeten op `main` staan), wacht tot ze klaar zijn, start een door de runner geannuleerde run één keer opnieuw, meldt per workflow de duur en de gebruikte gratis minuten, en zet de installatieregels (macOS, Linux/Steam Deck, Android-sideloaden) in een beheerd blok onderaan de releasenotities. Alleen bijlagen die er echt staan komen erin; twee keer draaien geeft hetzelfde.
   Opties: `--only windows,linux,android`, `--arm64`, `--notes-only`, `--droog` (alleen tonen), `--ref <branch>`.
   **Let op (stand 13 november 2026):** de repo is publiek, dus GitHub Actions is gratis en de platformworkflows kunnen weer draaien. Alle platformbijlagen voor v0.60.1 t/m v0.60.7 zijn op 13 november alsnog gebouwd; de oude notities hieronder over opgebruikte minuten zijn historie.
3. Bijlagen daarna: `…-windows-setup.exe`, `…-windows.zip` en `…-windows-portable.exe` (lokaal; ADR 0061), `…-mac.dmg`, `…-x86_64.AppImage` (met `.zsync` voor AppImageUpdate), `…-linux.tar.gz`, `…-android-debug.apk` en `gde-world.tgz` (invoer voor de runners; blijft staan). **Stand 13 november 2026:** alle releases v0.60.1 t/m v0.60.7 hebben inmiddels de vier platformbijlagen; de repo is publiek en Actions is gratis.

De workflows starten nooit vanzelf (alleen `workflow_dispatch`), en gebruiken `GITHUB_TOKEN`: de bouw (`*-build.yml`) met alleen `contents: read`, de taak `publiceren` met `contents: write`, `id-token: write` en `attestations: write` (herkomstverklaring). Alleen de Android-bouw kent geheimen: de vier ondertekensleutels uit [ANDROID.md](ANDROID.md), als de eigenaar die heeft aangemaakt. Ze bouwen uit de tag, dus een fout in de workflow zelf herstel je op `main` en start je opnieuw; de tag hoeft niet mee. Elke workflow heeft een eigen `concurrency`-groep per tag en een time-out (macOS 20, Linux 25, Android 30 min).

## Versienummers bij een release

Een release raakt deze plekken; `scripts/release_docs_test.mjs` bewaakt de eerste twee en de
versiebron.

- **`desktop/package.json` + `desktop/package-lock.json`** — de versiebron. `release.sh` doet de
  bump (`minor`/`patch`) en weigert zonder een `## [X.Y.Z]`-sectie in `CHANGELOG.md`.
- **`android/package.json` + `android/package-lock.json`** — het Android-toolpakket. `release.sh`
  zet die bij de bump gelijk aan de releaseversie; de test `release_docs_test` eist gelijkheid.
- **`android/version.properties`** — de APK-versie, gegenereerd uit `desktop/package.json` door
  `android/scripts/version.mjs` in de Android-workflow (geen tweede handmatig getal).
- **`CHANGELOG.md`** — eerst de `[Unreleased]`-regels naar `## [X.Y.Z] - datum` verplaatsen; de
  release weigert een lege sectie.
- **Documentatie met een stand-datum** — `docs/1.0-TRACK.md`, `docs/PUBLICATIECHECKLIST.md`,
  `docs/LICENTIES.md`, `docs/MUZIEK.md`, `docs/PROVINCIE-PLAN.md`, `docs/STEAM-CHECKLIST.md` en de
  versieregel in `.specs-fire/standards/publicatie.md` bijwerken zodra de versie vaststaat.
- **Web-cache** — `web/build.mjs` print `gde-<versie>-<hash>`; alleen informatief, geen invoer.

Controle vóór de tag: `node scripts/release_docs_test.mjs`, `node scripts/release_builds_test.mjs`
en `node scripts/spec_check.mjs`, plus de changelog-sectie van de nieuwe versie.

## Wie mag publiceren (#558)

Alleen de eigenaar publiceert. De vier release-workflows hebben daarvoor twee sloten:

- **Owner-guard:** de release-taak heeft `if: github.actor == github.repository_owner`. Een collaborator met push kan de workflow nog starten (dat kost alleen bouwminuten), maar de taak wordt overgeslagen en er komt niets op de release; `node scripts/release_builds.mjs` meldt dat als "overgeslagen".
- **Environment `release`:** de taak hangt aan dat environment. Zet daar één keer een verplichte beoordelaar op (GitHub → Settings → Environments → release → Required reviewers: de eigenaar). Zonder die instelling is de owner-guard het enige slot; met die instelling moet de eigenaar elke release-run ook zelf goedkeuren.

`scripts/publish_check.mjs` keurt een workflow die een release uploadt zonder environment én owner-guard af (`release-zonder-eigenaar`, FAIL), zodat een nieuwe workflow die fout niet stil kan invoeren.

Wat dit niet afdekt, en dus een eigenaarsbesluit is (hier niet gedaan): `desktop/release.sh` draait lokaal met het GitHub-account van de gebruiker, dus een collaborator met schrijfrechten kan daarmee nog steeds een release maken. Geef playtesters daarom een **pull-rol** in plaats van push, en zet **immutable releases** aan (GitHub → Settings → General → Releases): dan kunnen bestaande assets niet meer vervangen worden en is de lokale upload de enige, door de eigenaar gemaakte release. Tot dat is gedaan is dit voor de lokale route een afspraak, geen technische grendel. Releases zijn nu `immutable:false` (gemeten op 7-11); de environments bestaan nog niet (`total_count: 0`).

## Poorten vóór een release (#576)

- **Releasegate (ADR 0034).** `node scripts/release_gate.mjs --stage=auto --from=<vorige tag>`
  draait de vijf fasen met bewijs (static, world indien geraakt, perf, visual en de
  verplichte AI-code-review) en schrijft één rapport. `desktop/release.sh` verifieert
  dat rapport vóór de build met `--verify`; zonder groen bewijs geen release. Zie
  [docs/RELEASEGATE.md](RELEASEGATE.md).
- **Naar main alleen via een pull request** (besluit eigenaar, 25-12). `release.sh` en `update_manifest.mjs --push` doen dat met `scripts/release/via_pr.mjs`. GitHub Actions mag hier geen pull requests maken: meldt `release.yml` dat `update/latest.json` niet is bijgewerkt, draai die opdracht dan lokaal.
- **CI op main.** De Tests-workflow draait sinds #576 ook bij een push naar `main`; op een push alleen de Linux-run (de Windows-run draait alleen op `main`, bij een fork-PR en met de hand; zie docs/ACTIONS.md "Limieten en beleid"). Zo staat er een groene meting op de commit waaruit getagd wordt.
- **Lokaal vóór de tag.** `desktop/release.sh` draait vóór de versiebump `node scripts/run_tests.mjs` (dezelfde selectie als CI) en stopt bij rood. Nooduitgang voor een hotfix: `GDE_RELEASE_SKIP_TESTS=1`; de uitvoer zegt dan expliciet dat de suite niet gedraaid is.
- **Tagvalidatie.** `scripts/release_builds.mjs` weigert een tag die niet `^v\d+\.\d+\.\d+$` is (de release 0.55.0 staat zonder `v`; zo'n tag valt niet stil terug op `desktop/package.json` meer).
- **Hashes.** De Windows-workflow regenereert `SHA256SUMS.txt` na zijn `--clobber`-upload, zodat de hash bij de nieuwe exe hoort en de regel van `gde-world.tgz` blijft staan.

## npm audit: build-tooling en Android-CLI

Op 10-12-2026 geven `cd desktop && npm audit` en `cd android && npm audit` allebei **0**
(ook met `--omit=dev`). Dependabot kon de beveiligingsupdates niet zelf maken
(`security_update_not_possible`): `app-builder-lib` 26.18.1 en `@capacitor/cli` 8.x zetten
`tar` vast op `^7`, en de veilige versie is 8.0.2 of hoger. Ook de nieuwste 26.x en 8.x doen dat nog;
pas `electron-builder` 27 (alpha) neemt `tar ^8` en `@electron/asar ^4.3.2` mee. Daarom staan er
`overrides`, alle dev-only (de app bevat alleen de stage-bestanden):

- **desktop/package.json:** `tar ^8.0.2` (app-builder-lib, node-gyp), `@electron/asar 4.3.2`
  (app-builder-lib en electron-winstaller; 3.4.1 trok `glob` 7 binnen), `minimatch ^11.0.10` voor
  de twee bestaande minimatch-sleutels, en `temp` → `$rimraf`: de root-devDependency `rimraf` wijst
  naar `desktop/shims/rimraf-fs`, een kleine vervanger op `fs.rm` met dezelfde callback- en
  sync-API. `rimraf` 2 en 3 trekken `glob` 7 binnen (geen gepatchte 7.x), en `rimraf` 4+ heeft de
  callback-API niet meer die `temp` gebruikt. `cross-spawn` (7.1.2) en `minimatch` zijn binnen hun
  bereik bijgewerkt.
- **android/package.json:** `tar ^8.0.2` (Capacitor-CLI pakt er alleen sjablonen mee uit);
  `cross-spawn`, `glob` en `minimatch` binnen hun bereik bijgewerkt.

Gecontroleerd: `npm ci` in beide mappen, `npm run stage`, `node scripts/desktop_packaging_test.mjs`,
een `electron-builder --dir`-pakket van een mini-app (asar 4: inpakken, `asarUnpack`, `statFile`),
de `tar.gz`-archivering van app-builder-lib met tar 8, `cap sync android` en het uitpakken van een
Capacitor-sjabloon. `node scripts/dependency_lock_test.mjs` bewaakt dat geen kopie in de twee
lockfiles terugvalt in een kwetsbaar bereik en dat de rimraf-vervanger blijft werken.
**Opruimen:** haal de `tar`- en `@electron/asar`-override weg zodra `electron-builder` en
`@capacitor/cli` zelf `tar ^8` meenemen; de `temp`/`rimraf`-override zodra `electron-winstaller`
geen `temp` 0.9 meer gebruikt.

## Voorstel aan de eigenaar: release-rechten (#558)

De workflows hebben twee technische sloten (owner-guard en `environment: release`, zie hierboven), maar de omgeving zelf en de rollen zijn nog niet ingesteld (gemeten 7-11: `total_count: 0`). Concreet voorstel, uit te voeren door de eigenaar:

1. **Environment met verplichte beoordeling:** GitHub → Settings → Environments → New environment `release`; zet **Required reviewers** op de eigenaar (en eventueel **Deployment branches** op `main`). Daarna moet elke release-run van een workflow door de eigenaar zelf worden goedgekeurd voordat er iets uploadt.
2. **Playtesters naar pull:** Settings → Collaborators: geef de acht push-collaborators **Read** in plaats van **Write**. Wie alleen pull heeft, kan geen release-workflow starten en geen `release.sh` met schrijfrechten gebruiken.
3. **Immutable releases aan:** Settings → General → Releases → **Immutable releases**. Dan kan een bestaande asset niet meer vervangen worden; de lokale release van de eigenaar is dan de enige die blijft staan.
4. **Controleren:** `node scripts/release_builds.mjs --droog` en een test-run van `windows-release.yml` moeten daarna op de goedkeuringsvraag stuiten; `scripts/publish_check.mjs` keurt een nieuwe workflow zonder environment én owner-guard al af (`release-zonder-eigenaar`).

Zonder stap 1 blijft de owner-guard het enige slot; zonder 2 en 3 kan een push-collaborator nog steeds lokaal een release maken of een asset vervangen. Dat is de eigenaarsbeslissing uit #558, geen technische vraag meer.

## Geluid in de desktop-app (#1644)

`desktop/release.sh` en de desktop-workflows zetten `GDE_AUDIO_OPUS=1`: de stage zet in de gestagede kopie elk geluidsbestand om naar Opus (Ogg-houder, zelfde naam), de bronbestanden in `game/audio` blijven zoals ze zijn (`scripts/lib/opusstep.mjs`). Zonder ffmpeg met libopus slaat de stage dit over met een melding en is de download groter. De webversie en de APK houden mp3.

## Wat er in Actions gebouwd wordt

| Build | Workflow | Runner | Uitvoer |
|---|---|---|---|
| Windows x64 | `windows-release.yml` | `windows-latest` | `GDE-Groningen-X-windows-setup.exe`, `…-windows.zip` en `…-windows-portable.exe`, niet ondertekend (de namen van `release.sh`, ADR 0061) |
| macOS (universal) | `mac-release.yml` | `macos-latest` | `GDE-Groningen-X-mac.dmg`, niet ondertekend |
| Linux x64 | `linux-release.yml` | `ubuntu-latest` | `…-x86_64.AppImage` (met update-informatie en `.zsync`) en `…-linux.tar.gz` (start `gde-groningen`), niet ondertekend |
| Android | `android-release.yml` | `ubuntu-latest`, JDK 21, SDK 36 | `…-android-debug.apk`, ondertekend met de debug-keystore van Gradle (geen eigen sleutel, geen Play Console) |

Alle vier nemen de wereld uit `gde-world.tgz` (`GDE_PREBUILT_WORLD`). De Android-build stagt de webversie (`web/build.mjs`, met ffmpeg voor Opus) en roept `gradlew assembleDebug` aan, zoals in `docs/ANDROID.md`. De Opus-cache (`web/.cache/opus`) en de Gradle-cache staan in `actions/cache`.

Bekende valkuilen:
- Op de Windows-runner leest GNU `tar` een pad met `D:` als een andere computer ("Cannot connect to D"): de workflow gaat eerst naar de map.
- `electron-builder` in CI heeft `--publish never` plus expliciete `--config.publish.provider/owner/repo` nodig (anders zoekt hij een GitHub-token en een git-remote).
- macOS-runners hebben soms capaciteitsproblemen en annuleren dan zonder kosten; het script probeert één keer opnieuw.
- `gradlew` verliest op Windows de uitvoerbit in git; de workflow doet `chmod +x`.
- Wordt de wereldstructuur gewijzigd, dan moet `gde-world.tgz` opnieuw met `--world` (anders bouwen de runners een oude kaart).
  Draai vóór de gate ook `node scripts/world/vaarnet_na_wereld.mjs` (`vaarnet.mjs --fixes`, `vaarnet_graph.mjs --write`,
  `gaten_paden_audit.mjs --max=0`) en commit `game/vaarnet_fixes.json` en `game/vaarnet.json`; de wereldfase van de gate
  controleert het met `--check` (zie RELEASEGATE.md, stap 0).

## Kosten en limieten

Op een publieke repo zijn standaard runners gratis; de grens is het aantal gelijktijdige jobs (Free: 20, waarvan 5 macOS; de rest wacht in de wachtrij) en het beleid staat in [ACTIONS.md](ACTIONS.md) "Limieten en beleid". Een release start Windows, macOS, Linux en Android parallel: plan hem niet naast zware beeldruns. De telling hieronder is **historie** van de privé-repo en alleen als maat voor de duur bruikbaar.

Een privé-repo op het Free-plan krijgt **2000 minuten per maand**; Linux telt 1x, Windows 2x, macOS 10x (jobs worden per job naar boven op hele minuten afgerond).

Gemeten (v0.38.1, 21 oktober):

| Workflow | Duur | Afgerond | Factor | Minuten (toen gerekend) |
|---|---|---|---|---|
| `linux-release.yml` | 6,1 min | 7 | 1 | 7 |
| `android-release.yml` (koude cache) | 6,6 min | 7 | 1 | 7 |
| `windows-release.yml` (alleen x64) | 4,8 min | 5 | 2 | 10 |
| `mac-release.yml` | 3 tot 8 min (2 geslaagde runs) | 4 tot 9 | 10 | 40 tot 90 |
| **Samen, alle vier** | | | | **ca. 65 tot 115 per release** |

Die 3 tot 6% geldt bij één release per keer; op 9 november stapelden meerdere releases op één dag op en was het budget daarna op. macOS is bijna al het verbruik: draai die dus niet voor proefjes (`--only linux,android`). Een mislukte stage-stap (Android, eerste poging: 4,5 min) telt ook mee.

**Stand 13 november 2026:** de repo is publiek en Actions is gratis, dus dit is geen beperking meer. Alle releases v0.60.1 t/m v0.60.7 hebben de vier platformbijlagen. De oude teller hierboven (2000 minuten, platformbijlagen alleen op v0.60.0) is historie van vóór de publicatie.

Waarom niet alles in Actions? Windows lokaal blijft de snelste en goedkoopste keus: de exe bouwt hier in een paar minuten uit de kaart die toch al op deze machine staat, en in Actions duurt hij langer en telt hij op een privé-repo 2x. `windows-release.yml` is de reserve en de weg naar een Windows-build zonder deze pc (op een andere computer: `release.sh` hoeft er dan niet te draaien, alleen `gh workflow run`). De provinciebouw (ca. 15 min en veel RAM, uit `data/cache`) kan niet op een runner. Dus: **Windows en de wereld lokaal (Windows in Actions als reserve), macOS, Linux en Android in Actions** — zolang er minuten zijn. Nu de limiet op is: alleen Windows lokaal, en de platformbijlagen na de reset of aankoop. Een Linux-build lokaal kan nog steeds: `npm run release -- current --linux`, bijvoorbeeld als de Actions-minuten op zijn (`gh api /repos/NatusPella/GDE-Groningen/actions/runs` toont het verbruik; Instellingen > Billing de rest).

## ARM64 later aanzetten

Nu bouwen we alleen x64 (Windows en Linux), macOS universal (arm64 en x64 in één dmg) en de Android-APK (universeel: geen native bibliotheken, geen ABI-filter; zie `docs/ANDROID.md`). De workflows hebben wel een boolean-input `arm64` (standaard `false`) die de ARM64-variant er bij bouwt, in dezelfde run en met dezelfde tag:

- `windows-release.yml`: `electron-builder --win portable --arm64` (cross-build op `windows-latest`, alleen de portable) geeft `GDE-Groningen-<v>-windows-arm64-portable.exe`;
- `linux-release.yml`: `electron-builder --linux --arm64` (cross-build op `ubuntu-latest`) geeft `GDE-Groningen-<v>-aarch64.AppImage` en `.tar.gz`;
- aanzetten: `node scripts/release_builds.mjs --arm64` (of `gh workflow run windows-release.yml -f tag=vX.Y.Z -f arm64=true`). Het script zet de uitleg welke variant je nodig hebt (x64 voor een gewone pc, ARM64 voor Snapdragon of een Raspberry Pi) alleen in de notities als de bijlagen er echt staan.
- Extra kosten per release: Windows-ARM ca. 5 min x 2 = 10, Linux-ARM ca. 6 min x 1 = 6 factor-minuten, op de publieke repo gratis (geschat uit de x64-runs).

**De ARM-paden zijn niet getest**: niet op Electron 44 gebouwd in een run en niet op echte ARM-hardware gestart. Controleer bij het eerste gebruik dat de build slaagt en dat de bestandsnamen kloppen (`--config.portable.artifactName` bij Windows, `--config.linux.artifactName` bij Linux).

## Wat niet getest is

- De Windows-exe uit Actions (v0.38.1, onder een testnaam; daarna weggehaald) is gebouwd en heeft de MZ-header, maar is niet gestart; hij is even groot als de lokale exe (310,47 MB).
- De AppImage en de tar zijn op de runner gecontroleerd (ELF-header, `gde-groningen` in de tar) maar niet op een echte Linux-machine of Steam Deck gestart.
- De APK is gecontroleerd op een geldige zip, `AndroidManifest.xml`, `classes.dex` en `aapt2 dump badging`, maar niet op een toestel of emulator geïnstalleerd; zie `docs/ANDROID.md` ("Niet getest"). De APK-versie komt uit `desktop/package.json` via `android/scripts/version.mjs` → `android/version.properties`; `android/android/app/build.gradle` leest dat bestand en heeft geen eigen testversie meer. `android/package.json` is de versie van het Android-toolpakket en wordt met de release gelijkgehouden (test: `release_docs_test`).

## Webversie publiceren (#57)

**Pages (#1090):** de workflow `pages-deploy.yml` bouwt spel en marketingpagina en zet ze samen op Pages (spel onder `/play/`); de coördinator start hem met `gh workflow run pages-deploy.yml -f ref=<tag>`. Zie [PAGES-WORKFLOW-21-11.md](PAGES-WORKFLOW-21-11.md). Wat hieronder staat is de lokale route.

De webversie wordt lokaal gebouwd en nergens automatisch geüpload. `web-dist/` staat in
`.gitignore`; er gaat niets de repo in.

```bash
cd desktop
node ../web/build.mjs            # web-dist/ (three.js en lettertypen gevendord, audio als Opus)
node ../web/build.mjs --zip      # en GDE-Groningen-<versie>-web.zip voor itch.io
node ../web/serve.mjs 8790       # lokaal testen op http://localhost:8790/gde/
node ../scripts/web_shell_test.mjs   # controle van de gebouwde map (vanuit de repo-root)
```

- **Vereisten:** Node en `ffmpeg` (Opus). `--zip` vraagt een `zip`-binary; ontbreekt die op
  Windows, zip dan vanuit `web-dist/` met `Compress-Archive` of in Git Bash/WSL. Op een machine
  zonder `data/cache/province` bouwt `desktop/build.mjs` de wereld opnieuw; lukt dat niet, gebruik
  dan een bestaande wereld: `GDE_PREBUILT_WORLD=<repo>/game/world node ../web/build.mjs`
  (de releaseworkflows doen dat ook met `gde-world.tgz`).
- **Wat de build afdwingt:** three.js en de lettertypen staan lokaal (geen CDN op load), de
  losse geluidsbestanden gaan als Opus mee, en de kleine clips worden per map verpakt (itch.io
  staat maximaal 1000 bestanden toe). De build print de maten en of het binnen de itch.io-grenzen
  past.
- **Laatste meting (7-11-2026, 0.57.5):** 1.488 bestanden en 503,2 MB op schijf; audio 3.565 clips
  naar 148,1 MB Opus; offline-check schoon; `web_shell_test` ok; geserveerd en met Range (206)
  getest. Dat past **niet** op itch.io (1.000 bestanden / 500 MB), wel op GitHub Pages (1 GB) —
  maar Pages vraagt een publieke repo (#37) en de eigenaar zet Pages aan (constitution 8).
- **Plek kiezen (eigenaar):**
  1. **GitHub Pages** na #37: workflow die `web-dist/` publiceert (three.js/fonts zijn al
     gevendord). Let op: Pages serveert geen Git LFS en de site-limiet is 1 GB; 503 MB past.
  2. **itch.io:** dan is trimmen nodig (bestandslimiet) of een download-zip in plaats van HTML5.
     Een HTML5-upload boven de 1.000 bestanden/500 MB wordt geweigerd.
  3. Lokaal/handenmatig (nu): `web:serve` voor testers, geen upload.
- **Na het uploaden:** URL in het website-veld (#72), in README en in SOCIAL-EN-WEBSITE.md zetten;
  de service worker-cache (`gde-<versie>-<hash>`) zorgt dat spelers de nieuwe versie krijgen.

## 1.0.0-release (#65)

Het eindspel, in deze volgorde (de eigenaar kiest het startmoment; agents doen niets openbaars):

1. **Twee weken alleen bugfixes.** Geen nieuwe features; alleen `bug`-issues en regressies.
   Elke merge: `node --check`, de tests van die code, `voice_coverage --quiet` en vlak vóór de
   release de volledige suite van de coördinator.
2. **Definitieve trailer.** Zie #63 en `docs/youtube/trailers.md`: shot 5 met Tessa in plaats van
   Anita, besluit over shot 11 (lege vitrine), daarna de Steam-cut met HUD. Niets uploaden zonder
   akkoord.
3. **Versie 1.0.0.** `desktop/package.json`, `CHANGELOG.md` (`## [1.0.0] - <datum>`, alle
   spelerzichtbare regels uit `[Unreleased]`), `android/package.json` (toolpakket) en
   `android/version.properties` (schrijft `android/scripts/version.mjs` uit `desktop/package.json`;
   `build.gradle` leest dat bestand).
4. **Builds.** `npm run release -- minor` (macOS/Windows) of de Actions-workflows met
   `workflow_dispatch`; Linux/Android optioneel. Het script schrijft `SHA256SUMS.txt` en zet de
   bestanden op de release; de comment op #116 noemt de testers (geen namen in de notities).
5. **Webversie.** `web/build.mjs` opnieuw, de gekozen plek uit #57 bijwerken, cache-naam
   controleren.
6. **Laatste checks vóór Public/verkoop:** `publish_check --history` zonder FAIL, `gitleaks
   detect`, `secrets_scan`, de IARC/Steam-leeftijdsvragen (#60/#64), en de credits/disclaimer
   (#72). Daarna pas tags, releases en winkels — dat blijven eigenaarshandelingen.

## Godot-port

De Godot-versie heeft een eigen release (`godot-release.yml`), alleen op een tag `godot-vX.Y.Z` of met de hand. Dezelfde gate, pre-release en changelogsectie; `update/latest.json` blijft staan tenzij de eigenaar `GDE_GODOT_UPDATE=true` zet. Uitleg: [ACTIONS.md](ACTIONS.md), "Godot-port".
