# golf10-voetbaltv: stand (#1179, voetbal als uitzending)

Branch `golf10-voetbaltv`, vanaf `golf9-voetbaltv`. Niets gepusht of gemerged. Vorige stand: [golf9-voetbaltv-STAND.md](golf9-voetbaltv-STAND.md).

## GEDAAN
- Stap 1: V bij de spelerspoort kijkt de uitzending, ook met gasten in de sessie (E blijft de uitnodiging). `kijkToetsActie` en `kijkPromptRegel` in `voetbalkijken.js`, bedraad in `VOETBAL.tick` (`voetbal.js`).
- Stap 2: wedstrijdkaart toont "Terpzender Sport: Nu live / Volgende uitzending over m:ss" (`kijkOverzicht`, regel in `kaartModel`, ctx `uitzending`).
- Stap 3: eigen aanloop `uitzending` in het commentaar (5 regels Hilbrand, 5 Roelie; `KINDS_OMROEP`), de aftrap kiest die alleen bij kijken. Opdrachten in `scripts/tts_jobs_golf10-voetbaltv.json` (geen opnames), sleutels op `scripts/voice_wacht.json`.
- Stap 4: kaarten en wissels in de momentopname voor een gast: 2 bits kaart en 2 bits wissels boven hoek en vlaggen (`kaartBits`), zelfde lengte; `guestEvents` leidt er `kaart`- en `wisselspeler`-gebeurtenissen uit af, de gast voedt er de balk en het commentaar mee.
- Stap 5 (deels): herhaling na een rode kaart in de uitzending (`planHerhaling`, `uitzending: true`).
- Tests: `scripts/voetbal_kijken_test.mjs` (16 groepen). Groen erbij: `voetbal_uitzending_test`, `voetbal_test`, `voetbal_samen_test`, `coopwedstrijd_voetbal_test`, `voetbal_coach_test`, `voetbal_rook_test`, `football_kickoff_test`, `coop_coverage_audit`, `spec_check`, `lineendings_test`.
- Docs: `docs/COOP-GAST.md`, changelog `[Unreleased]`.

## BEZIG
Niets.

## VOLGENDE STAPPEN
1. Totaalshot in de kijkregie aanscherpen (`voetbalregie.js`, shots `uitzending`), na een beeldronde.
2. Beeldronde (Electron, door de coordinator): scene `golf9-uitzending-zijlijn`; beoordeel knop, V-prompt, kaartregel, balk met kaarten bij een gast, kop en herhaling na rood.
3. De naam van de invaller bij een gast in de balk (nu "een wisselspeler"): vraagt een naam in de momentopname of een EXTRA-bericht; alleen doen als de beeldronde het mist.
4. `voetbal.js` (~1100 regels) en `voetbalkijken.js` blijven klein; geen scene3d-wijzigingen.

## BESLUITEN EN VALKUILEN
- De momentopname-bits zijn nieuw: host en gast moeten dezelfde versie draaien. Een oudere gast zou de hoek van een speler met kaart of wissel verkeerd tekenen.
- Toets V is vrij (K is zoenen, U is dempen). Gasten kijken via `VOETBAL.tick`; of `tick` voor een gast buiten een wedstrijd loopt is niet in een echt venster gezien.
- `tts_lines_list.mjs` herschrijft `scripts/tts_lines.json` en `tts_waiting.json`; die wijzigingen zijn teruggezet, alleen de golf10-opdrachten zijn gecommit.
- `voice_coverage` meldt nog 6 oudere ontbrekende regels (Kiezelweek, hints, Anita); niet van deze branch.
- Canon, constitution en stapvolgorde niet geraakt.

## Niet in beeld gezien
Alles: V-prompt, kaartregel, aanloopcommentaar, balk bij een gast, herhaling na rood. Geen Electron; alleen pure tests en bronscans.
