# 0126 - Het spel haalt de gegevens van zijn eigen versie zelf op

- **Status:** besloten (eigenaar, 31-12)
- **Datum:** 2026-12-31
- **Spec:** `godot/src/Gde.Game/Mobile/`, `godot/src/Gde.Game/Main.Data.cs`, `godot/src/Gde.Game/GamePaths.cs`,
  `godot/scripts/data_id.mjs`, `godot/tests/Gde.Tests/DataDownloadTests.cs`
- **Gerelateerd:** [0113](0113-android-gegevens-als-eigen-zips.md), [0115](0115-launcher-en-bijwerken.md)

## Context

De speler moest op de releasepagina zelf de zips zoeken en uitpakken of kiezen. De eigenaar, na het proberen van de
APK op een telefoon: "Eigenlijk wil ik gewoon dat de APK zelf die bestanden voor mij ophaalt en downloadt en
installeert." En daarna: "De Windows/MacOS/etc. apps moeten trouwens ook de eigen data downloaden, geen geouwehoer met
die zips :P".

## Besluit

- Eén knop op het gegevensscherm, op Windows, macOS, Linux en Android. De eerste klik vraagt GitHub alleen hoe groot het
  is; het scherm noemt de download en de benodigde ruimte (op een telefoon ook mobiele data). De tweede klik downloadt.
- Alleen de release van de eigen versie:
  `github.com/NatusPella/GDE-Groningen/releases/download/v<versie>/`, plus de doorverwijzing van GitHub naar
  `*.githubusercontent.com`. Gewone GET-verzoeken over HTTPS, zonder cookies, account of spelergegevens
  (`Gde.Launcher.Downloads`). De API van GitHub wordt niet gebruikt.
- Welke zips er zijn en hun SHA-256 staat in `SHA256SUMS.txt`. Per zip: downloaden (hervatbaar met Range), controleren,
  uitpakken, weggooien. Op een computer alleen `data-N.zip`; op Android ook `android-audio.zip`.
- **Plek:** gegevens naast het programma (installer, launcher, met de hand) worden gebruikt. Anders haalt het spel ze op
  naar een map van de gebruiker (`%LOCALAPPDATA%\GDE Groningen\spelgegevens`, op macOS en Linux de map voor
  programmagegevens), altijd schrijfbaar en gedeeld door alle versies. Op Android de eigen opslag.
- **Bijwerken:** `package.sh` zet een label (`data.id`, op Android ook `audio.id`) bij het programma en in de gegevens.
  Zelfde label: hergebruiken, zonder netwerk. Ander label: de oude wereld (of het geluid) weggooien en opnieuw ophalen.
  Een verouderde wereld naast het programma wordt opgeruimd als de nieuwe er is.
- Aanvulling (1-1, melding van een speler): het volgende deel komt al binnen terwijl het vorige wordt gecontroleerd en
  uitgepakt (`Gde.Launcher/Pipeline.cs`, ook in de launcher): een download en een deel in bewerking tegelijk, dus hooguit
  twee zips op de schijf. Uitpakken gebeurt nog steeds pas na de SHA-256-controle.
- Zelf zips kiezen blijft als terugval. Op de Quest verandert niets (geen 2D-scherm). Zonder venster, in de repository en
  met `--data` komt er geen scherm.
- De Windows-installer haalt zijn gegevens nog zelf op; verwijderen ruimt ook de opgehaalde map op.
- Constitutie 4e is hiervoor smal verruimd.

## Afgewezen

- **De versielijst van de API:** 60 vragen per uur per adres, en mobiele providers delen adressen.
- **De nieuwste release in plaats van de eigen versie:** de gegevens horen bij de code.
- **Automatisch beginnen bij de eerste start:** zonder klik mag het niet (4e), en het kost mobiele data.
- **Downloaden naast het programma:** niet schrijfbaar in /Applications en in een AppImage, en elke nieuwe map met een
  zip zou alles opnieuw ophalen.
- **De gegevens bij elke versie opnieuw:** gigabytes voor een wereld die niet veranderd is.
- **De DownloadManager van Android of een voorgronddienst:** vraagt eigen Java-code en een Gradle-build.

## Gevolgen

Een release moet `data-N.zip`, `android-audio.zip` en hun regels in `SHA256SUMS.txt` houden onder deze namen.
Twee verschillende versies door elkaar gebruiken haalt de gedeelde wereld steeds opnieuw op; de launcher bewaart per
versie zijn eigen gegevens en heeft daar geen last van. Gegevens van voor het label (0.75.0) gelden na het bijwerken als
oud.
