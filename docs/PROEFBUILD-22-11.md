# Proefbuild 22-11 (Windows, voor de eigenaar)

Een speelbare Windows-bouw van `origin/main` (sha 5f23c4a9a, versie 0.64.0 plus `[Unreleased]`), met wereld,
los van de geïnstalleerde app. Geen release, geen tag, geen push; de releasegate is niet gedraaid.

## Los van de geïnstalleerde app

- Eigen appId (`nl.natuspella.gde-proefbuild`) en productnaam ("GDE Proefbuild").
- Eigen profiel: `%LOCALAPPDATA%\GDE-Proefbuild`. `desktop/main.js` leest `proefbuild.json` naast de gestagede
  game; bestaat dat bestand, dan zet de app `userData` altijd op dat profiel (nooit "GDE Groningen") en
  gebruikt hij een eigen AppUserModelId en een eigen single-instance-lock. Opslagsleutels (`gde-save-v1`,
  `gde-settings`, `gde-prestaties-v1`) komen dus in dat profiel terecht.
- Geen poort 9000 en geen toegang tot de map van de geïnstalleerde app.
- Een gewone bouw heeft geen `proefbuild.json` en gedraagt zich ongewijzigd.

## Bouwstappen

1. Verse checkout van `origin/main`; kopieer `data/cache` (province, province-drenthe, 3dbag-province, grenzen, pbf) en
   `desktop/vendor-cache` uit de hoofdmap; koppel `desktop/node_modules` (junction) aan die van de hoofdmap.
2. `node desktop/scripts/proefbuild.mjs` doet de rest:
   - `node build.mjs` (stage met wereld; ruim 10 minuten),
   - schrijft `build/game/proefbuild.json` (`sha`, `datum`, `versie`) en `js/proefbuild.js` (kleine DS3-tag
     "PROEFBUILD <sha> <datum>" linksonder, alleen in deze bouw) en hangt die aan `index.html`,
   - `electron-builder --win dir` met `-c.appId`, `-c.productName`, `-c.electronDist` (de gevendorde Electron),
   - kopieert `win-unpacked` naar de doelmap en maakt `Start proefbuild.cmd`,
     `Start proefbuild (dev-paneel F9).cmd` en `Reset proefprofiel.cmd` (wist alleen het proefprofiel, na JA).
   - `--skip-stage` hergebruikt een bestaande stage; `--out=<map>` kiest een andere doelmap.
3. Doelmap: `C:\Users\abuis\GDE-Proefbuild\` met `LEESMIJ proefbuild.txt`.

## Testen met snelkoppelingen

- `Start proefbuild (dev-paneel F9).cmd`: verhaalpaneel op F9 (verhaalsprong, stap voltooien), eigen opslag
  `gde-dev:` binnen het proefprofiel.
- Pauzemenu > Streken: cheats; veel ontgrendelen pas met het verhaal of prestaties. Zie `game/js/cheatlist.js`.
- Ctrl+Shift+G: Technische info. F8: fotomodus. F5: snel opslaan. F11: volledig scherm.
- Bugs melden: gewoon in het gesprek met de coördinator.

## Wat te testen (uit CHANGELOG [Unreleased])

Verhaal
 [ ] Nieuw spel: kaart "Hoe pittig moet het zijn?" (Ontspannen/Standaard/Uitdagend) en daarna de opening
 [ ] Overgangsscenes tussen missies (Backspace/Esc slaat over), nieuwe slot-scenes en de aftiteling
 [ ] Doorgaan met een oud spel: kaart "Waar waren we?" (oude-saves-kaart; sluit na 14 s of met Enter)
 [ ] Pet van Tammo (nog niet in beeld bekeken)
Wereld en voertuigen
 [ ] Radio per voertuig: zenderkeuze (G-Music, Nachtstreek, Wierde Radio) in auto en boot (nog niet bekeken)
 [ ] Luchtroute-HUD in vliegtuig, helikopter, duif en ballon: een routekaart, pijl draait mee (nog niet bekeken)
 [ ] Interieurs: te voet naar binnen door de voordeur, E bij kassa of bar, tweede verdieping, sportschool
 [ ] Pimp-werkplaats (garage, werf, fietsenmaker): showroom, tuning, snackwagen tunen, autotreffen 's avonds
 [ ] Kleding: pashokje (gordijn, passen), kapper, toets 6 wisselt postuur, 63 kledingstukken in 12 slots
Spel en economie
 [ ] Bezit: percelen kopen (kaartlaag Te koop), personeel, ketens, verzekering, Land en bedrijf
 [ ] Snackwagen en Usmem Snacks (eindgame, vanaf akte 5), standplaatsen, prijzenoorlog
 [ ] Voetbal: Wedstrijd spelen in de Euroborg, commentaar, training-minigame, carriere (na akte 4), clubaandelen
 [ ] Bijbanen en minigames: keuzepaneel, kranten, rondvaart, kartbaan, klimtoren
Menu en techniek
 [ ] Pauzemenu: tabbladen, Spullen als 3D-galerij, Loopbanen, Instellingen > Toegankelijkheid en Samen spelen
 [ ] Kaart: Reis erheen, laag Standplaatsen en Betreedbaar, routelijn, doelbalk
 [ ] Geluid: nieuwe opnames bij acties, Wereldkleur (Instellingen > Beeld), weer per dag
 [ ] Prestaties: haperingen bij laden en rijden, pop-in; Ctrl+Shift+G toont Technische info

## Nog niet in beeld bekeken (door een agent)

Pet van Tammo, radio per voertuig, luchtroute-HUD, de oude-saves-kaart ("Waar waren we?"), interieurs, Bezit,
voetbal (carrière, training, commentaar), bijbanen en kleding. Wat de tests dekken staat in de issues; een mens
heeft deze onderdelen nog niet gespeeld.

## Bekende open punten

- Alleen een rooktest van de gebouwde exe is gedaan (start, wereld laadt, geen NaN of consolefouten); geen fps-meting,
  geen verhaaltest, geen releasegate.
- Niet ondertekend: Windows SmartScreen kan een waarschuwing tonen.
- Samen spelen is niet getest met meerdere instanties.
