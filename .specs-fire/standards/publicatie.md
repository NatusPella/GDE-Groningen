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

### 1. Changelog en versie

Spelerzichtbare regels komen onder `## [Unreleased]` in `CHANGELOG.md`. Voor een release met de hand zet
`node scripts/release/bump_version.mjs minor|patch` de versie (bron: `godot/VERSION`, ook in de `project.godot`-bestanden);
de regels verhuizen naar `## [X.Y.Z] - <datum>`. Zonder die sectie faalt `scripts/release/ci_checks.mjs`.

### 2. Met de hand: een tag

Vóór de tag draait de coördinator de Godot-gate (`scripts/release/godot_gate.mjs`, met de verplichte AI-code-review) en
commit `release/gate-bewijs.json`. Een push van de tag `vX.Y.Z` start `godot-release.yml`, die het bewijs keurt, de
pakketten en de launcher bouwt en de pre-release maakt. Een droogloop is een push naar `ci/godot-release-proef`.
Zie [docs/RELEASEGATE.md](../../docs/RELEASEGATE.md) en [docs/RELEASEN.md](../../docs/RELEASEN.md).

**Launcher en bijwerken (ADR 0115).** Een Godot-release die de launcher kan installeren heeft `GDE-Groningen-<v>-windows.zip`,
`-mac.tar.gz`, `-linux.tar.gz`, `-data-N.zip` en `SHA256SUMS.txt`, plus `launcher.json` (`godot/scripts/launcher_manifest.mjs`)
voor het protocol van Samen spelen. Voor de Mac komt er naast elk `-mac.tar.gz` een `-mac.dmg` mee, van het spel en van
de launcher (`godot/scripts/make_dmg.sh`, [ADR 0134](adr/0134-downloadpagina-vanzelf-en-schijfkopie.md)). De launcher zelf (`godot/scripts/package_launcher.sh`) gaat als
`GDE-Groningen-Launcher-<l>-<systeem>` mee, met `<l>` het eigen nummer van de launcher (`godot/LAUNCHER_VERSION`, ADR 0129). De enige Windows-installer is die van de launcher
(`GDE-Groningen-Launcher-<l>-windows-setup.exe`, `godot/installer/launcher.iss`, ADR 0127); `update_manifest.mjs` zet die
onder `downloads.windows` en `launcher.windows`, en behandelt de andere launcherbestanden niet als spel. De launcher werkt zichzelf na een klik bij als de
nieuwste release een hoger launchernummer heeft ([ADR 0130](adr/0130-de-launcher-werkt-zichzelf-bij.md)). Voor Android is er
`GDE-Groningen-Launcher-<l>-android.apk`, in de Android-taak met de sleutel van het spel getekend ([ADR 0131](adr/0131-een-launcher-voor-android.md)).

De oude webversie (0.74.x) komt uit de tag (`pages-deploy.yml`); zie [ADR 0123](adr/0123-javascript-spel-uit-main.md).

Agents pushen, mergen,
taggen en releasen nooit; dat doet de coördinator na de tests. Een agent werkt in
een eigen worktree en draait alleen zijn eigen checks.

**Alleen de eigenaar publiceert (#558).** Elke release-taak heeft
`if: github.actor == github.repository_owner` en hangt aan het environment
`release`; de eigenaar koppelt daar eenmalig een verplichte beoordelaar aan
(GitHub → Settings → Environments → release). `scripts/publish_check.mjs` keurt
een workflow die een release uploadt zonder environment én owner-guard af
(`release-zonder-eigenaar`, FAIL), zodat een nieuwe workflow die fout niet stil
kan invoeren.

## Checks

| Moment | Commando | Wat het doet |
| --- | --- | --- |
| elke wijziging | `node --check <gewijzigd bestand>` en de `scripts/*_test.mjs` die de code dekt | scripts |
| elke wijziging | `dotnet build godot/Gde.slnx` en `bash godot/scripts/test.sh` | de port; wereldtests alleen met `GDE_BAKED` |
| pull request | `godot.yml` | geheimenscan, specs, workflowtests, bouw en tests |
| vóór release met de hand | `node scripts/release/godot_gate.mjs --stage=static\|world\|perf\|visual\|review` | de vijf releasepoorten met bewijs (ADR [0034](adr/0034-ai-releasegate-met-bewijs.md)) |

Draaiboek: [docs/RELEASEGATE.md](../../docs/RELEASEGATE.md).

## Publicatiestatus

- **Repo:** sinds 13 november 2026 openbaar op
  <https://github.com/NatusPella/GDE-Groningen>, met de marketingpagina op
  <https://natuspella.github.io/GDE-Groningen/>. Private vulnerability reporting,
  secret scanning/push protection en Dependabot-alerts staan aan; de
  workflow-rechten zijn read-only en er zijn 0 self-hosted runners. Posts en
  uploads blijven eigenaarshandelingen.
- **Versie:** `0.75.0` in `godot/VERSION` (een automatische release zet de versie alleen in zijn eigen run);
  elke versie die met `0.` begint, wordt een pre-release.
- **Ondertekening:** niets is ondertekend met een betaald certificaat (macOS alleen ad hoc); de APK gebruikt de vaste
  sleutel uit environment `release` als die er is.
- **Platforms:** Windows, macOS, Linux en Android uit Actions.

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

- Code GPL-3.0-or-later (`LICENSE`); eigen inhoud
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
desktopversie laadt na de build niets van internet (op de melding en telling van ADR 0058 en 0059 na; de launcher van ADR 0115 haalt releases op, en de Android-app na een tik de eigen APK ; elk platform haalt na een klik de eigen gegevenszips op (ADR 0126)); de webbuild levert three.js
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

De downloadpagina (root) en de oude webversie (`/play/`) komen in één Pages-site via `pages-deploy.yml`: vanzelf bij
een nieuwe `update/latest.json` of downloadpagina op `main`, of met de hand, alleen door de eigenaar (#1090, ADR 0048,
[ADR 0134](adr/0134-downloadpagina-vanzelf-en-schijfkopie.md)): de wereld uit `gde-world.tgz` van de release, alleen Opus-audio,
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

1. **#483** — opgelost op 25-10 (versie en controlesommen van de APK).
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

## Foutmeldingen en speelgegevens

Spel en launcher sturen na toestemming naar Sentry en PostHog (EU): eigen verzender uit `godot/src/Gde.Launcher/Telemetry`, en op de desktop de officiële Sentry-SDK voor native crashes (`Privacy/NativeCrashes.cs`, vastgepind opgehaald door `godot/scripts/fetch_sentry.mjs`, niet in git). Regels: constitution 4k; besluit: [ADR 0132](adr/0132-foutmeldingen-en-speelgegevens-met-toestemming.md); lijst en velden: [docs/TELEMETRIE.md](../../docs/TELEMETRIE.md). Een nieuwe gebeurtenis draagt alleen getallen, inhouds-id's en geschoonde namen van onderdelen (`DeviceText`), en komt in die lijst.
