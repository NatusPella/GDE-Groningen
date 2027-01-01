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
zonder engine) toont de versies van de releases van dit project (vanaf 0.75.0, en daarnaast de oude, zie hieronder), met "Nieuwste" als standaard die blijft
meelopen. Versies staan naast elkaar in de eigen map van de gebruiker (geen beheerdersrechten) en zijn per stuk te
verwijderen. Hij downloadt alleen na een klik. Bij het openen haalt hij de versielijst op (een uitzetter staat bij Instellingen);
zonder verbinding start hij wat er al staat.

**Scherm** (eigenaar, 28-12: "GDE branding" en een betere UI). Een gewoon venster van het systeem met titelbalk, liggend
(1100 bij 660, minimaal 900 bij 560, de inhoud schaalt mee), in de huisstijl van het spel (zeefdruk, ADR 0040) met
pictogram, lettertypes en een laadbeeld van het spel. Drie tabbladen (Spelen, Nieuws, Instellingen), onderin de
versiekeuze, de stand en een gele knop; een waarschuwing of vraag neemt het hele scherm over. "Nieuws" zijn de punten uit
de releasenotities die al met de versielijst meekomen, zonder extra opvraag.

**Oude versies (JavaScript)** (eigenaar, 28-12, vervangt de eerdere afwijzing). De launcher biedt op Windows en Linux
ook de releases vanaf 0.60.2 aan die een `-windows.zip` of `-linux.tar.gz` en `SHA256SUMS.txt` hebben (Windows: vanaf
0.71.0). "Nieuwste" kiest er nooit een; de speler kiest hem zelf.

- Voor de eerste start van elke oude versie een waarschuwing: geen updates, geen samen spelen met de Godot-versies, eigen
  kopie van de savegames.
- Voor elke start een back-up van het Electron-profiel (`%APPDATA%/GDE Groningen`, `~/Library/Application Support/...`,
  `~/.config/...`), zonder caches, in de map van de launcher; de tien nieuwste blijven. Terugzetten kan vanuit de
  launcher: eerst een back-up van wat er staat, en niet terwijl het spel draait.
- Elke oude versie speelt op een eigen kopie van dat profiel. `--user-data-dir` helpt niet, want `desktop/main.js` zet de
  map zelf met `app.setPath`. Wat wel werkt is de testschakelaar `GDE_DEV=1` met `GDE_TEST_PROFILE=<absolute map>`: in
  een verpakte app vanaf 0.57.4, met een absoluut pad vanaf 0.60.2 (vandaar die ondergrens). Bijwerking: de
  ontwikkelaarstoetsen van dat spel werken, en het meldt zich niet aan voor `gde://`-links.
- **macOS niet:** de oude releases hebben alleen een `.dmg`. Die automatisch koppelen en kopiëren is hier niet te
  beproeven (geen Mac); de speler downloadt hem van de releasepagina en installeert hem zelf.
- De controle is dezelfde als bij nieuwe versies (`SHA256SUMS.txt` van die release). 0.70.0 heeft die lijst niet onder
  die naam en valt af.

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

**Draait het spel al** (ook na het sluiten en weer openen van de launcher: procesnummer en starttijd staan in
`running`), dan start de launcher geen tweede en verwijdert hij die versie niet. Een release waarvan `SHA256SUMS.txt`
meer gegevensdelen noemt dan er als bijlage hangen (nog aan het uploaden) wordt niet geinstalleerd.

**Niet ondertekend.** Voor de eerste installatie zegt de launcher wat het systeem kan vragen; `LEESMIJ.txt` in het pakket
zegt hoe je de launcher zelf de eerste keer opent.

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

**Aanvulling 01-01-2027 (eigenaar: "Ik wil tot en met 0.0.0 willen spelen").** Vervangt de ondergrens hierboven op
Windows.

- De versielijst wordt per bladzijde van 100 opgehaald (er zijn er meer). Oude versies staan pas in de lijst na "Oude
  versies tonen" bij Instellingen; wat al geinstalleerd of gekozen is blijft zichtbaar.
- **Windows:** alle oude versies terug tot 0.0.0, ook de tag `0.55.0` zonder v. Voor 0.70 is het programma de
  `-windows-portable.exe` (pakt zich bij elke start uit: dat duurt). Zonder `SHA256SUMS.txt` geldt de `digest` die
  GitHub per bijlage geeft.
- **Voor 0.60.2** is er geen schakelaar voor het profiel. 0.0.0 tot 0.23 volgen Chromiums `--user-data-dir`; 0.24 en
  later zetten hun map vast onder AppData. De launcher doet beide: `--user-data-dir` en een eigen `USERPROFILE`,
  `APPDATA` en `LOCALAPPDATA` onder `old-profiles/X.Y.Z`. Er wordt niets in gekopieerd: zo'n versie leest je savegames
  niet en begint leeg. Staat AppData niet op zijn standaardplek (register "User Shell Folders"), dan verplaatst
  `USERPROFILE` het niet en start de launcher haar niet.
- **Linux voor 0.60.2 niet:** `XDG_CONFIG_HOME` zou het moeten doen, maar dat is niet met de oude programma's beproefd.
  macOS ongewijzigd: geen oud spel.
- Beproefd op 01-01-2027 met de echte programma's, onzichtbaar, zonder geluid en netwerk: 0.0.0, 0.4.0, 0.23.0, 0.24.0,
  0.28.0, 0.29.0, 0.55.0, 0.57.4 en 0.60.1 (elk alleen in de eigen map geschreven, echte mappen ongewijzigd). Of elke oude versie
  goed speelt is niet bekeken.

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
- **Oude versies op het echte profiel laten spelen** (alleen met waarschuwing en back-up): een oude versie laat dan bij
  het opslaan weg wat een nieuwere erin zette.
