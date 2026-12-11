# 0064 - Bewaarde savegames in IndexedDB, de lopende savegame in localStorage

- **Status:** voorgesteld
- **Datum:** 2026-12-11
- **Spec:** `.specs-fire/standards/mechanica.md` (opslaan); uitvoering in `game/js/savestore.js` (regels: rollende automatische savegames, namen, soorten), `game/js/savestoreidb.js` (IndexedDB-database `gde-saves`, sleutel in `storagekeys.js`), `game/js/savebewaard.js` en `game/js/saveslotsui.js` (menu); tests `scripts/savestore_test.mjs`, `scripts/savegame_test.mjs`, `scripts/legacysave_test.mjs`; Samen spelen in docs/COOP-GAST.md (G37, #1460, #1169)

## Context

Besluit eigenaar 11-12: drie rollende automatische savegames en onbeperkt eigen savegames met naam en een klein plaatje
(160x90). Een savegame is tientallen kB, een plaatje enkele kB; met onbeperkt opslaan loopt dat op tot meerdere MB. De bestaande
savegame staat in localStorage (`gde-save-v1` en de slots), met herstelkopie en migratie, en dat pad mag nooit stuk.

## Besluit

- **Bewaarde savegames** (de drie automatische, de eigen savegames met naam en plaatje, en de snelle savegame op F5) staan in
  IndexedDB, database `gde-saves`. Dat werkt in de webversie en in Electron op dezelfde manier (één pad, zoals AGENTS.md vraagt)
  en heeft geen krappe grens van ca. 5 MB.
- **De lopende savegame** blijft in localStorage, met de herstelkopie en de migratie zoals eerst. Laden van een bewaarde savegame
  schrijft hem eerst terug naar de lopende plek; de stand van daarvoor gaat eerst naar de automatische savegames, zodat er nooit
  iets verloren gaat.
- Zonder IndexedDB (de browser staat het niet toe) bewaart het spel wel vanzelf in localStorage en zegt het menu dat eigen
  savegames hier niet kunnen.

## Afgewezen

- **Alles in localStorage:** de quota van ca. 5 MB raakt vol bij onbeperkt opslaan met plaatjes, en een volle opslag kan de
  lopende savegame meenemen.
- **Bestanden via Electron-IPC:** een tweede pad naast het web (de webversie heeft geen bestanden), dus twee keer testen en twee
  soorten fouten.
- **De lopende savegame ook naar IndexedDB:** IndexedDB is asynchroon; het opstarten en de herstelkopie zijn op het synchrone
  localStorage gebouwd en bewezen. Dat verplaatsen is een groter risico dan het oplevert.

## Gevolgen

- Twee opslagplekken: de lopende in localStorage, de bewaarde in IndexedDB. Tests blokkeren beide voor de echte sleutels.
- Een gast maakt geen savegames van de wereld (die zijn van wie het spel opende); hij bewaart alleen zijn eigen verdiensten.
