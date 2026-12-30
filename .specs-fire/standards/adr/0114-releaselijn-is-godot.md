# 0114 - De releaselijn is vanaf 0.75.0 de Godot-game

- **Status:** voorgesteld (de eigenaar besloot op 28-12 dat 0.75.0 uit de Godot-port komt, met een installer en een zip
  voor Windows en zonder portable; de uitwerking hieronder wacht op zijn akkoord)
- **Datum:** 2026-12-28
- **Spec:** `.github/workflows/godot-release.yml`, `.github/workflows/godot-pakket.yml`, `godot/installer/gde.iss`,
  `scripts/release/godot_gate.mjs`
- **Gerelateerd:** [0034](0034-ai-releasegate-met-bewijs.md), [0058](0058-nieuwe-versie-melden.md),
  [0061](0061-windows-installer-zip-en-portable.md), [0100](0100-godot-en-csharp-voor-de-port.md),
  [0103](0103-saveformaat-godot.md)

## Context

De port doet wat de JavaScript-game doet en de volgende versie komt daaruit. Beide spellen deelden één versienummer,
maar hadden elk een eigen releaseworkflow en tagvorm (`v*` en `godot-v*`). Spelers van 0.74 zien een nieuwe versie
alleen via `update/latest.json`, en hun updatecontrole herkent gewone versienummers en links naar de releases.

## Beslissing

1. Een tag `vX.Y.Z` start `godot-release.yml`. `release.yml` start niet meer op een tag; het blijft met de hand te
   starten voor een bugfix 0.74.x en weigert versies vanaf 0.75.0 (net als `release.sh` en `release_builds.mjs`).
2. De versiebron blijft `desktop/package.json`; `bump_version.mjs` zet `android/` en `project.godot` gelijk.
3. Windows: een installer (Inno Setup, per gebruiker, Nederlands) en een zip; geen portable (vervangt 0061 op dat punt).
   De installer bevat het programma; de gegevens haalt hij uit de data-zips van dezelfde release (naast de installer,
   anders gedownload, met sha256). macOS en Linux: archief plus data-zips. Android: de APK en geluidszip van
   [0113](0113-android-gegevens-als-eigen-zips.md); een echte release zonder preset of met een debug-APK wordt geweigerd.
   Linux krijgt daarnaast een AppImage (eigenaar, 29-12): het programma zonder gegevens, die naast het bestand worden
   uitgepakt (`$APPIMAGE` wijst de map aan). appimagetool en de runtime zijn vastgezet met versie en sha256. De launcher
   blijft de tar.gz gebruiken. Afgewezen: de gegevens in de AppImage (ruim boven 2 GiB).
4. De wereld komt zoals voorheen uit `gde-world.tgz` van de vorige release of uit `world-build.yml`, en wordt in de
   run tot tegels gebakken. `gde-world.tgz` blijft als bijlage mee voor de release erna.
5. De releasegate is `godot_gate.mjs`: statische controles, bouwen en testen met de wereld, snelheid (p50 16,7 ms, p99
   33,3 ms, niets boven 100 ms), beelden van dezelfde commit en de AI-review (0034). Het rapport heeft dezelfde vorm
   als dat van `release_gate.mjs`, die het met `--verify --doel=godot` keurt.
6. Saves komen niet vanzelf mee: de speler exporteert in de oude versie en importeert in de nieuwe (0103).
   De installer laat de oude versie staan.

7. De eigenaar-review mag `gedelegeerd` zijn (eigenaar in chat, door de coördinator aangehaald op 30-12: "Ik wil geen onderdeel zijn van het releaseproces"): de
   coördinator, een AI, oordeelt, en het bewijs zegt dat de eigenaar niet heeft gekeken en wat niet is beoordeeld.

## Afgewezen alternatieven

- **`akkoord` met een toelichting, of `GDE_RELEASE_SKIP_OWNERREVIEW=1`:** het eerste leest als gezien door de
  eigenaar, het tweede laat geen bewijs achter van wat wel is beoordeeld.

- **`godot-v*` houden:** het verzoek is dat `v0.75.0` het Godot-spel uitbrengt, en de updatemelding en de
  versievolgorde werken zonder uitzonderingen op `v`.
- **NSIS:** geen ingebouwde HTTPS-download met controlesom, en installers boven 2 GB kunnen niet.
- **Alles in de installer:** ruim boven de grens van 2 GiB per releasebestand.
- **De oude versie automatisch verwijderen:** dan is de speler de weg naar zijn saves kwijt.
- **`release_gate.mjs` ombouwen:** de fasen daarvan meten Electron en de JavaScript-wereld; een vlag door 1000 regels
  maakt beide poorten slechter leesbaar.

## Gevolgen

- De webversie (Pages) krijgt geen nieuwe builds meer uit de release; ze blijft op 0.74.x staan.
- Niet op Actions gedraaid: de installer, de Android-job en de releaseworkflow. Eerst een droogloop op
  `ci/godot-release-proef`.
