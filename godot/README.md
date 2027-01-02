# GDE Groningen in Godot (C#)

De port van het spel naar Godot. Nog in opbouw; de JavaScript-game blijft de functionele specificatie.
Waarom en waarom niet: ADR [0100](../.specs-fire/standards/adr/0100-godot-en-csharp-voor-de-port.md) t/m 0108.
Regels voor wie meebouwt: [AGENTS.md](AGENTS.md).

## Mappen

| Map | Inhoud | Gebruikt |
| --- | --- | --- |
| `src/Gde.Core` | spelers, commando's, events, `Simulation`, gedeelde interfaces | niets |
| `src/Gde.World` | tegelformaten (`.gdt`, `.gtl`), ondergrond, wegennet, routes | Core |
| `src/Gde.Simulation` | de spelsystemen (verkeer, politie, verhaal, economie, opslaan, ...) | Core, World |
| `src/Gde.Net` | protocol, sessie, snapshots, stemmen, online (STUN, brokers) | Core |
| `src/Gde.Game` | Godot-project: beeld, geluid, invoer, UI, ENet, bedrading (`GameSession`), dedicated server (`Server/`) | alles, plus Godot |
| `tools/Gde.Baker` | gebouwde wereld naar gebakken tegels | World |
| `tests/Gde.Tests` | testprogramma met eigen runner | alles behalve Godot |
| `data-src` | spelinhoud als JSON, met scripts die een deel uit de JavaScript-game halen | |
| `text` | Nederlandse teksttabellen (`<systeem>.nl.json`) | |
| `scripts` | spelen, bakken, testen, beeldtest, pakket | |
| `data`, `reports` | gebakken tegels en uitvoer; niet in git | |

Modellen, audio, lettertypen en plaatjes staan in `game/` in de root (`GamePaths`), de gedeelde gegevens in
`data-src/shared/`. Het JavaScript-spel is uit main (ADR 0123); de wereld bouwt `scripts/build_world.sh` (C#).

## Nodig

- Godot 4.8 (.NET-versie). macOS: in `/Applications/Godot_mono.app`. Windows (de scripts draaien in Git Bash) en
  Linux: op het PATH als `godot-mono` of `godot`. Anders: zet `GODOT` op het programmabestand.
- .NET 10 SDK (`DOTNET_ROOT` als hij niet vanzelf wordt gevonden).
- Een gebouwde wereld (een map met `index.json`) om uit te bakken: `GDE_WORLD`, anders `godot/data/bron`.

Is er geen wereld, dan bouwen `bake.sh` en `play.sh` hem met `godot/scripts/build_world.sh` (C#, zonder Node, een
half uur of langer). Daarvoor zijn de OSM-gegevens in `data/cache/province` nodig (zie
`scripts/world/extract_province.py`); met `data/world/ahn` komt het reliëf erin, en met `data/cache/bgt` en
`data/cache/luchtfoto` het wegdek, de hekken en de grondkleur. Na een wijziging aan de wereldbouw draai je
`build_world.sh` zelf opnieuw.

## Starten

```bash
godot/scripts/play.sh
```

Het script bakt als dat nodig is, bouwt de C#-code, importeert en start het spel. `--rebake` bakt opnieuw,
`--dry-run` toont alleen wat er zou gebeuren.

## Bouwen

```bash
dotnet build godot/Gde.slnx
```

Waarschuwingen zijn fouten (`Directory.Build.props`). Ook de Debug-bouw is geoptimaliseerd, omdat Godot die
draait vanuit het project. De scripts schrijven `nuget.config` (niet in git), dat naar de pakketten in de
Godot-installatie wijst.

## Bakken

```bash
godot/scripts/bake.sh [wereldmap van de JavaScript-game]
```

Er is één wereld: de provincie, met de stad als plek daarin (ADR 0111). De bake schrijft altijd alles naar
`data/wereld`: de wereld met één `index.json` (de twee indices van de JavaScript-bouw samengevoegd), de gebakken
tegels en de interieurs. Dat is de enige map die het spel, de server, de tests en het pakket lezen. Ontbreekt er iets,
dan zegt het spel dat de wereld niet compleet is.

Nodig: de gebouwde wereld van het JavaScript-spel (de bake zelf gebruikt geen Node en geen code van de game; alleen de
wereld bouwen doet dat nog) en de luchtfotocache (`data/cache/luchtfoto` van deze repo of die van de
bronwereld, of `GDE_AERIAL_DIR`), zodat elke tegel dezelfde grondkleur krijgt. Ontbreekt dat, dan stopt de bake.

Voor ontwikkelaars: `bake.sh --proefgebied=234_581,235_581` bakt alleen die tegels met beeld, met dezelfde code in
dezelfde map; het spel kent daar geen aparte stand voor en `package.sh` weigert zo'n map. `play.sh` bakt opnieuw als de
wereld of de baker is gewijzigd.

Alleen de horizonblokken (de verste laag, met kruinen en torens) opnieuw bakken, in minuten: `dotnet run --project tools/Gde.Baker -c Release -- horizon <wereld> <uitvoermap> --js-world=<gebouwde wereld van de JavaScript-game> [--only=tegel,tegel]`.

De kleding van het figuur (`data-src/wardrobe/figures.bin.gz`) staat in git; na een wijziging in de kleding van de
JavaScript-game bak je haar opnieuw met `node godot/tools/wardrobe-bake/bake.mjs` (Node en `desktop/vendor-cache`).
Per tegel schrijft de baker ook `ground/<tegel>.bin`: de zachte schaduw rond gebouwen (zelf uitgerekend) en de
grondkleur uit de luchtfoto (BLOB `gk1`, afgeleid door `scripts/world/groundcolor_bake.mjs`; de eerste bakstap
(`tools/Gde.Baker/GroundColourBake.cs`) vult hem aan voor de tegels die de JavaScript-bouw zonder laat).

Gras, weides en akkers krijgen hun detail in de shader (`Nature/ground.gdshaderinc`: pollen en sprieten, sloten en
trekkersporen, voren langs het perceel). Rond het camerapunt staan de gewassen als planten, tot 280 m als bosjes
(`CropMeshes.Mass`); graan en mais staan de hele zomer hoog.

De interieurs (elk betreedbaar pand met etages, flats en woningen achter de voordeuren, en de hallen van onder meer
het Forum en de Martinikerk) zijn planner en bouwers in C# (`tools/Gde.Baker`, overgezet uit de JavaScript-game):
`scripts/bake_interiors.sh` (onderdeel van `bake.sh`) schrijft ze naar `data/wereld/interiors`.

De JSON in `data-src` die uit de JavaScript-game komt, maak je opnieuw met het `.mjs`-script in die map
(bijvoorbeeld `node godot/data-src/audio/export.mjs`). Instructies, dagboek, reisbanter en contextregels komen
uit `node godot/tools/story/talk.mjs` (naar `data-src/talk` en `text/{talk,barks}.nl.json`), na `convert.mjs`.
Wat er gezegd wordt komt als `SpokenLine` langs, per speler en alleen op het eigen scherm.

## Besturing

| Toets | Actie |
| --- | --- |
| W A S D | lopen of rijden |
| Muis | rondkijken |
| Shift | rennen |
| Spatie | remmen |
| E | in- of uitstappen |
| H | claxon |
| Q / R | radiozender (in de auto) |
| M | kaart |
| T | telefoon |
| F | missie of activiteit starten (op de plek) |
| Tab / G / O | bij een activiteit: andere keuze, moeilijkheid, optie |
| J / N | uitnodiging aannemen of weigeren |
| Backspace | activiteit stoppen |
| 1 t/m 4 | keuze maken |
| Enter | gesproken tekst overslaan |
| Esc | menu (doorgaan, opslaan, laden, stoppen) |
| Q / E, PageUp / PageDown | in het menu: vorig of volgend tabblad en onderdeel (pad: LB/RB en LT/RT) |

Activiteiten hebben daarnaast eigen toetsen; die staan in beeld.

## Trailer opnemen

```bash
godot/scripts/trailer.sh [--plan=godot/data-src/trailer/test.json] [--quality=ultra] [uitvoermap]
```

Speelt een opnamelijst zonder HUD onder Godots Movie Maker (`--write-movie`, vaste tijdstap) en schrijft
`trailer.avi` (1920x1080, MJPEG en PCM) met stills in de uitvoermap (standaard `reports/trailer`). Per shot: camerapunten
(x, y en hoogte boven de grond), uur, onderschriften (sleutels uit `text/trailer.nl.json`), ingesproken regels en
een eventuele titelkaart; de muziek staat bovenin de lijst. Beelden waarin de wereld nog laadt en de aanloop van
elke shot (`warmup`) knipt `tools/trailer/trim.mjs` eruit. Lokaal gereedschap: niets wordt geüpload, en bij
Samen spelen speelt het geen rol.

## VR-proef

Opt-in (`--vr`, preset "Quest"); uitleg, testinstructie en wat er nodig is: [VR.md](VR.md).

## Testen

```bash
godot/scripts/test.sh            # alles
godot/scripts/test.sh Traffic    # alleen namen met "Traffic"
godot/scripts/visual_test.sh     # speelt op een paar plekken en bewaart schermafbeeldingen
godot/scripts/image_regression.sh  # vaste camerapunten, vergeleken met regressie/beelden (Node); --update na bekijken
godot/scripts/measure.sh         # basismeting op de vaste route, zie docs/GODOT-METING.md
```

Zonder gebouwde wereld worden de wereldtests overgeslagen. GitHub Actions (`.github/workflows/godot.yml`)
bouwt en test `godot/main` en pull requests naar `main` en `godot/main`, zonder wereld: wereld-, duur- en budgettests
draaien dus alleen lokaal. De beeldtest oordeelt niet over het beeld; bekijk de plaatjes in `reports/visual`.
Netwerktests over echte sockets staan in `src/Gde.Game/Multiplayer/Test/`.

Toegankelijkheid: met `GDE_GODOT` (het console-programma van Godot) en `GDE_WORLD` loopt de test
`Accessibility` het spel headless door alle schermen en faalt bij een focusbaar element zonder naam, een scherm
zonder focus of een element waar toetsen en controller niet bij komen. Zonder die twee wordt hij overgeslagen.

Een rijproef met metingen: start het spel met `-- --bench=90` (zie [FASE0.md](FASE0.md)).

## Verhaaltest en speelbot

```bash
godot/scripts/test.sh StoryPlaythroughTests   # het hele verhaal met alle zijmissies, zonder wereld, ca. 15 s
GDE_STORY_REAL=1 godot/scripts/test.sh TheWholeStoryCanBePlayedInTheRealWorld   # in de gebakken wereld, lang
godot/scripts/playbot.sh                      # de bot speelt het echte spel, zonder venster
godot/scripts/playbot.sh --players=3          # een gastheer en twee gasten op deze computer
```

De verhaaltest faalt op elke stap die niet afgaat. `GDE_STORY_ONLY=id,id` speelt alleen die stappen,
`GDE_STORY_LOG=1` drukt de duur per stap af. De speelbot (`Main.PlayBot.cs`) loopt en rijdt routes, start missies,
bijbanen en activiteiten, opent alle schermen en speelt daarna willekeurig. Hij schrijft `speelbot-<naam>.md` in de
uitvoermap (`godot/reports/speelbot`, of `--out=`): fouten in het log, NaN, door de wereld zakken, vastlopen,
onbereikbare doelen en haperingen, met de plek erbij. Met `--window` komt er bij elke bevinding een beeld bij; niet
op een pc waar iemand werkt. Keuzes: `--playbot-parts=walk,drive,story,jobs,activities,menus,fuzz`,
`--playbot-steps=` (aantal missies, 0 is alle), `--playbot-trips=`, `--playbot-seconds=`, `--playbot-seed=`.

**Duurtest** (#1919): `node scripts/release/endurance.mjs` laat het echte spel een uur zonder venster en geluid
zichzelf spelen (rijden, lopen, naar binnen, opslaan en laden, dagen overslaan; `Main.Endurance.cs`) met een
wegwerpprofiel. Rood bij fouten of uitzonderingen, een niet afgemaakte run, groeiend geheugen tussen de
rustmetingen op één plek en uur of een GC-piek; de grenzen staan in `scripts/release/duurtest-budget.json`. Met
`--spelers=2` (of meer) speelt een gastheer met gasten in één sessie op alleen deze computer (127.0.0.1), elk met
een eigen wegwerpprofiel en een eigen oordeel; dat kost per spel enkele GB geheugen. Uitvoer in `godot/reports/duurtest`. Vraagt `GODOT`, een gebouwd spel, geïmporteerde
assets en de gebakken wereld (`--world=`). In de releasegate: `godot_gate.mjs --stage=world --duurtest` (met het
aantal spelers uit het budgetbestand). Zonder
venster wordt niets getekend: beeldtijden en videogeheugen meet alleen `--stage=perf --venster`.

## Dedicated server

Een sessie zonder speler: het spel zelf, headless (ADR 0110). Eerst bouwen (`dotnet build godot/Gde.slnx`).

```bash
godot --headless --path godot/src/Gde.Game -- --server --world=<gebakken wereld> [--config=server.config.json]
```

Opties: `--help`. Commando's tijdens het draaien: `status`, `spelers`, `code`, `opslaan`, `blokkeer speler-<n>`,
`herstart`, `help`, `stop`. Het configuratiebestand heeft de velden van de server van de JavaScript-game, plus
`code` en `internet`; `wachtwoord` en `staatBestand` blijven leeg (de kamercode is het wachtwoord, de wereld staat
in de opslagmap `--saves`). Spelers kiezen Samen spelen en verbinden met de kamercode (eigen netwerk) of op adres en
poort (UDP). De hele keten test `godot/scripts/server_test.sh`.

## Uitgave

```bash
godot/scripts/package.sh [--preset=macOS|Windows|Linux] [uitvoermap]
```

Eerst bakken. Het script zet spel en gegevens in een map die zonder de repository draait, en stopt als er iets
ontbreekt of de map al bestaat. Zonder `--preset` levert het het project met `start.sh` (vraagt Godot .NET op
de doelmachine); met `--preset` een programma, waarvoor de export templates van Godot nodig zijn (het script
downloadt niets). Het versienummer komt uit `VERSION`; samen spelen kan alleen met dezelfde versie.

Voor een geëxporteerd programma is meer nodig dan dit script, en dat haalt het niet zelf op:

- de exportsjablonen van Godot 4.8 .NET (Editor > Manage Export Templates);
- de .NET-runtimepakketten van het doelplatform. `nuget.config` wijst alleen naar de pakketten van Godot, dus
  voor `osx-x64` (de universele macOS-versie), `win-x64` en `linux-x64` moet nuget.org erbij;
- de macOS-versie maak je op een Mac; het script ondertekent ad hoc, zonder notarisatie.

Elk pakket heeft in `gde/licenses/` de licentieteksten (spel, lettertypen, Phosphor, .NET, onderdelen van derden in
Godot, de registers van geluiden en modellen; `scripts/licenses.sh`). De aftiteling in het spel toont ze.

In GitHub Actions maakt `godot-pakket.yml` de pakketten voor Windows, Linux en macOS, met een rookproef zonder venster
op Linux; `godot-beelden.yml` maakt screenshots (`scripts/shots.sh`, nooit op een pc waar iemand werkt) en
`godot-release.yml` brengt een pre-release uit op een tag `vX.Y.Z` (ADR 0114), met voor Windows een zip van het spel
en een installer van de launcher (`installer/launcher.iss`, ADR 0127). Zie [docs/ACTIONS.md](../docs/ACTIONS.md),
"Godot-port".

Nog niet gedraaid: de scripts op Windows, de releaseworkflow, en de pakketten zijn nog niet op een echt scherm gestart.
Er is geen ondertekening of notarisatie (behalve de Android-APK) en geen Steam. Uitgeven gebeurt alleen door
de coördinator en de eigenaar.

## Android

`godot/scripts/package.sh --preset=Android <map>` levert een APK (arm64, `nl.natuspella.gde.groningen`, hetzelfde
versienummer als de JavaScript-app), een `android-audio.zip` en de `data`-zips (ADR 0113). Die zips haalt het spel op
elk platform bij de eerste start zelf van de release van zijn eigen versie (ADR 0126, met `data.json` of
`SHA256SUMS.txt`); zelf kiezen kan ook. Vanuit de repository is het scherm te zien met
`-- --data-screen=<lege map>/gde` (`--data-phone` voor de telefoon, `--data-release=http://127.0.0.1:<poort>/`).
Tekenen gaat met de sleutel van de JavaScript-app uit
`GODOT_ANDROID_KEYSTORE_RELEASE_PATH`, `_USER` en `_PASSWORD` (Godot kent een wachtwoord voor kluis en sleutel samen);
zonder die variabelen ontstaat een debug-APK. Nodig, naast wat hierboven staat:

- Android SDK: `cmdline-tools`, `platform-tools`, `build-tools;36.1.0` en een map `platforms/android-36` (Godot
  controleert die; zonder Gradle wordt er niets uit gebruikt, een lege map volstaat lokaal), met het pad in Godot onder Editor Settings,
  Export > Android (daar ook het Java-pad, JDK 17 of nieuwer);
- het .NET-runtimepakket `microsoft.netcore.app.runtime.mono.android-arm64` (van nuget.org);
- Node, en `zip` (op Windows zonder `zip` neemt `scripts/zip.mjs` de `tar` van Windows).

Voortgang uit de JavaScript-app: exporteer die eerst daar (de nieuwe app vervangt de oude) en lees het bestand in bij
Opgeslagen spellen. Als debug-APK gebouwd (28-12, op Windows), nog niet op een toestel gestart.

## Launcher

De launcher (ADR [0115](../.specs-fire/standards/adr/0115-launcher-en-bijwerken.md)) haalt een versie van de releases op,
controleert, installeert en start haar. Logica in `src/Gde.Launcher` (tests: `scripts/test.sh Launcher`), venster in
`src/Gde.Launcher.App`, teksten in `text/launcher.nl.json`. Oude JavaScript-versies staan achter
"Oude versies tonen". Vanaf 0.60.2 (Windows en Linux) spelen ze op een eigen profielkopie (`old-profiles/`), met een
back-up in `old-backups/` voor elke start; ouder (alleen Windows, terug tot 0.0.0) op een leeg eigen profiel.

```bash
godot/scripts/package_launcher.sh --preset=macOS|Windows|Linux [uitvoermap]
```

Mappen: `%LOCALAPPDATA%\GDE Groningen Launcher` (macOS `~/Library/Application Support/...`, Linux
`~/.local/share/gde-groningen-launcher`); `GDE_LAUNCHER_HOME` zet een andere. Staat er in de nieuwste release een
launcher met een hoger nummer, dan werkt hij zichzelf na een klik bij
([ADR 0130](../.specs-fire/standards/adr/0130-de-launcher-werkt-zichzelf-bij.md)). De Windows-installer
(`installer/launcher.iss`) zet het programma in `%LOCALAPPDATA%\Programs\GDE-Groningen-Launcher`; verwijderen haalt ook
`versions` en `downloads` weg, niet de back-ups van saves.

Android ([ADR 0131](../.specs-fire/standards/adr/0131-een-launcher-voor-android.md)): `scripts/package_launcher.sh
--preset=Android` maakt de APK (zonder `GODOT_ANDROID_KEYSTORE_RELEASE_*` een debug-APK). Op de computer toont
`GDE_LAUNCHER_PHONE=1` het telefoonscherm; `GDE_LAUNCHER_WINDOW=BxH` en `GDE_LAUNCHER_SCALE` zetten een venster van die
maat buiten beeld.

Beelden van elke toestand maak je zonder release met het programma van Godot (niet met de export: die code zit daar niet
in): `GDE_LAUNCHER_HOME` (wegwerpmap), `GDE_LAUNCHER_ORIGIN` (een releaselijst op 127.0.0.1), `GDE_LAUNCHER_DEMO` (de
tekstsleutels om aan te klikken, bijvoorbeeld `tab.settings,old.restore`) en `GDE_LAUNCHER_SHOT` (pad van de PNG).
Kopieer eerst `branding/` en `fonts/` zoals `package_launcher.sh` doet. `scripts/launcher_fake_releases.mjs` is zo'n
releaselijst op 127.0.0.1 (ook traag of met een foute controlesom); er wordt niets gepubliceerd.

## Saves en samen spelen

Saves staan per slot in de gebruikersmap van Godot (`user://saves`), ADR 0103. Een export uit de
JavaScript-game is te importeren, maar nog niet alles wordt overgenomen (zie 0103). Samen spelen: ADR 0105 en
0106; let op het open punt over versleuteling in 0106. Spelen met iemand in de JavaScript-game kan niet.
