# 0115 - Een kleine launcher die versies ophaalt; Android werkt zich bij via het installatiescherm

- **Status:** besloten (eigenaar NatusPella, 28-12: een launcher voor Windows, macOS en Linux die na een klik de nieuwste
  versie ophaalt, controleert, installeert en start; Android krijgt een knop die de APK aan Android geeft. Aanvulling
  dezelfde dag: een versie kunnen kiezen zoals in Minecraft, met de nieuwste als standaard). Verruimt constitutie 4e.
- **Datum:** 2026-12-28
- **Spec:** `godot/src/Gde.Launcher/`, `godot/src/Gde.Launcher.App/`, `godot/tests/Gde.Tests/LauncherTests.cs`,
  `godot/src/Gde.Game/Release/ReleaseNode.cs`
- **Gerelateerd:** [0058](0058-nieuwe-versie-melden.md), [0061](0061-windows-installer-zip-naast-portable.md),
  [0103](0103-saveformaat-godot.md), [0113](0113-android-gegevens-als-eigen-zips.md), [0114](0114-releaselijn-is-godot.md)

## Context

Een Godot-release is per systeem ca. 0,65 GB programma plus ca. 2,5 GB gegevens in losse zips die de speler zelf in de
map moet uitpakken. ADR 0058 liet het spel alleen melden dat er iets nieuws is.

## Besluit

**Wat hij doet.** De launcher (`GDE Groningen Launcher`, een eigen klein Godot-programma; de logica in `Gde.Launcher`
zonder engine) toont de versies van de releases van dit project (vanaf 0.75.0), met "Nieuwste" als standaard die blijft
meelopen. Versies staan naast elkaar in de eigen map van de gebruiker (geen beheerdersrechten) en zijn per stuk te
verwijderen. Hij downloadt alleen na een klik. Bij het openen haalt hij de versielijst op (een uitzetter staat in beeld);
zonder verbinding start hij wat er al staat.

**Netwerk.** Alleen gewone GET-verzoeken over HTTPS: `api.github.com/repos/NatusPella/GDE-Groningen/releases` en de
bijlagen van die releases (GitHub verwijst door naar `*.githubusercontent.com`). Elk adres, ook na een doorverwijzing,
wordt nagekeken. Geen cookies, account, kenmerk of spelergegevens; alleen een vaste programmanaam als User-Agent (GitHub
eist er een) en bij hervatten het aantal al ontvangen bytes.

**Controle.** Elke bijlage moet in `SHA256SUMS.txt` staan en kloppen; geeft GitHub zelf een `digest`, dan moet die gelijk
zijn. Wat beschermt de lijst zelf: alleen HTTPS naar GitHub en de beveiliging van het account van de eigenaar. De
controlesommen komen van dezelfde plek als de bestanden en beschermen dus tegen kapotte of afgebroken downloads, **niet**
tegen iemand die de release zelf kan aanpassen.

**Installeren.** Uitpakken in een tussenmap, dan in een stap op zijn plek; mislukt iets, dan blijft wat er stond. Een
onderbroken wissel wordt bij de volgende start hersteld. Een nieuwe versie overschrijft de vorige niet: start hij niet,
dan kies je de vorige. Downloads gaan verder waar ze waren. Een gegevensdeel met dezelfde controlesom als in een
geinstalleerde versie wordt niet opnieuw opgehaald maar gekoppeld (harde link, geen extra ruimte). `data_parts.mjs`
maakt de zips daarvoor herhaalbaar (vaste bestandstijden).

**Saves.** Een oudere versie mag de saves van een nieuwere niet stukmaken. De nieuwste versie die de gedeelde saves
(`user://saves`) gebruikt heeft speelt daarop, met een kopie in `saves-backups/voor-X.Y.Z` voor elke versiewissel. Een
oudere versie krijgt bij de eerste start een eigen kopie (`saves-versies/X.Y.Z`, via `GDE_SAVES`); wat je daar speelt
komt niet terug in de gedeelde saves. Verwijderen van een versie raakt geen saves. Instellingen blijven gedeeld.

**Samen spelen.** Spelen kan alleen met dezelfde versie. De launcher toont bij een geinstalleerde versie het protocol uit
de bijlage `launcher.json`; een versie kiezen voor een sessie doet de speler zelf in de lijst.

**Android.** Het installatiescherm van Android vraagt altijd de speler; stil installeren kan niet. In de Godot-app staat bij
Instellingen, als er een nieuwere versie is, een knop die de APK over HTTPS ophaalt, de SHA-256 naast `SHA256SUMS.txt`
legt en hem met `OS.ShellOpen` aan het installatiescherm geeft (Godot maakt daarvoor zelf een `content://`-adres via zijn
FileProvider). Daarvoor vraagt de app `REQUEST_INSTALL_PACKAGES`. Alleen de APK wordt opgehaald, niet de wereld- en
geluidszips ([0113](0113-android-gegevens-als-eigen-zips.md)).

## Gevolgen en beperkingen

- De launcher zelf werkt zich niet bij en is niet ondertekend. macOS: een download via de browser wordt door Gatekeeper
  tegengehouden; de speler moet hem een keer toestaan via Systeeminstellingen, Privacy en beveiliging, "Toch openen". Wat
  de launcher zelf ophaalt krijgt geen quarantainemerk, dus Gatekeeper controleert het spel niet: de controlesom is dan de
  enige controle. Windows SmartScreen waarschuwt bij een niet-ondertekende launcher.
- Android weigert een bijwerking met een andere handtekening; de releaselijn weigert daarom een debug-APK
  ([0114](0114-releaselijn-is-godot.md)). Vanaf de oude JavaScript-app moet de eerste installatie met de hand.
- Alleen wie de launcher gebruikt krijgt de bescherming van de saves; een versie die je buiten de launcher om start,
  gebruikt gewoon de gedeelde saves.

## Afgewezen

- **.NET Native AOT** of een eigen kleine runtime: kleiner, maar er is geen venster zonder extra pakket (Avalonia, niet in
  de repo en niet in de cache) of drie keer eigen code per systeem. Godot staat al in de bouwstraat en geeft dezelfde
  stijl. Prijs: ca. 180 MB uitgepakt.
- **Het spel zelf laten bijwerken:** een draaiend programma kan zijn bestanden niet vervangen, en kiezen tussen versies
  past er niet in.
- **Steam, winget, Flatpak of een updatebibliotheek** (Velopack, Squirrel): een account, externe dienst of pakket erbij, en
  niet gelijk op drie systemen.
- **Alleen `update/latest.json`:** kent maar een versie en geen controlesommen.
- **Ondertekend manifest** (eigen sleutelpaar): beschermt ook tegen een aangepaste release, maar vraagt een geheime sleutel
  die buiten Actions beheerd moet worden. Kan later bovenop.
- **Saves delen en op het formaatnummer vertrouwen:** `SaveStore` overschrijft een nieuwer formaat niet, maar het formaat
  staat op 1 terwijl er systemen bijkomen; een oudere versie zou die gegevens bij het opslaan weglaten.
- **De oude JavaScript-versies aanbieden:** ze bewaren saves in een gedeeld Electron-profiel dat de launcher niet kan
  scheiden (ze kennen `GDE_SAVES` niet), hebben per systeem een ander installatieformaat (NSIS, dmg, AppImage) en geen
  gegevensdelen. Ze blijven te downloaden op de releasepagina.
