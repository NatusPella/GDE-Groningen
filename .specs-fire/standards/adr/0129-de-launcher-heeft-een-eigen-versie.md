# 0129 - De launcher heeft een eigen versienummer

- **Status:** besloten (eigenaar, 01-01-2027: "Ik zou het alleen gek vinden als elke nieuwe versie van de game een nieuwe
  versie van de launcher betekent"; en: de tag zet de releaserun zelf). Wijzigt de bestandsnamen van
  [0115](0115-launcher-en-bijwerken.md) en [0127](0127-een-windows-installer-die-van-de-launcher.md).
- **Datum:** 2027-01-01
- **Spec:** `godot/LAUNCHER_VERSION`, `scripts/release/launcher_version.mjs`, `.github/workflows/godot-release.yml`

## Context

De launcher droeg het nummer van het spel (0.75.0 tot 0.78.x), dus elke release leek een nieuwe launcher.

## Besluit

- `godot/LAUNCHER_VERSION` is de enige bron: schermversie, bestands- en productversie, installer en de namen
  `GDE-Groningen-Launcher-X.Y.Z-<systeem>`. De kopie in `project.godot` van de launcher wordt nagekeken.
- Het nummer gaat alleen omhoog als de launcher zelf verandert (de paden in `launcher_version.mjs`), een keer per
  uitgebrachte versie, niet per commit. Plaatjes, lettertypes en pictogrammen die hij van het spel leent tellen niet.
- Elke release levert de launcherbestanden mee: nieuwe spelers pakken ze van de nieuwste release.
- Een echte releaserun zet op zijn commit de tag `launcher-vX.Y.Z` als die er nog niet is; geen aparte release en niets
  met de hand. Hij past op geen tagfilter van een workflow, en de launcher en `update/latest.json` lezen alleen releases.
- `scripts/launcher_version_test.mjs` (CI en releaserun) vergelijkt de bronnen met de tag van het huidige nummer en
  faalt als ze verschillen.
- **Begin bij 1.0.0.** De uitgebrachte launchers dragen spelnummers (0.x). Alles daaronder zou de installer en het
  scherm van een geinstalleerde launcher laten teruggaan. Het nummer van het spel mag later ook 1.0.0 worden: de twee
  staan los van elkaar.

## Afgewezen

- **Doornummeren vanaf het spelnummer** (bv. 0.80.0): lijkt op een spelversie, en het spel haalt dat nummer in.
- **Nummer afleiden uit de inhoud of het aantal commits:** niet leesbaar, en elke commit een nieuwe launcher.
- **Vergelijken met de basis van een pull request:** vraagt per wijziging een verhoging, ook als niets is uitgebracht.
- **Launcherbestanden alleen bij een release met een nieuwe launcher:** de nieuwste release heeft ze dan niet.

## Gevolgen

- Installaties van voor dit besluit blijven releases herkennen: de launcher zoekt de bestanden van het spel op het
  spelnummer en kijkt niet naar de launcherbestanden.
- Twee releases kunnen een launcher met hetzelfde nummer hebben die niet byte voor byte gelijk is (opnieuw gebouwd,
  nieuwer lettertype of pictogram uit het spel).
- Zolang er geen tag van het nummer is (nooit uitgebracht, of de tag mislukte) keurt de controle niets af.
