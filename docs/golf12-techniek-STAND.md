# golf12-techniek: stand

Branch golf12-techniek (basis integratie-0.73). Issues #1601 #1602 #1610 #1612 #1614 #1298 #1511.

## GEDAAN
1. #1614: scripts/release/release_af.mjs plus scripts/release_af_test.mjs (release-af-controle).
2. #1612: dialoog bij een hangend venster (desktop/servefout.cjs hangKeuze, main.js), test in servefout_test.
3. #1610: Android-export via het deelblad (game/js/saveexport.js, saveexport_test).
4. #1511: taxirit_clipping_test: een boom langs de weg telt niet als clipping (hooguit 0,2% van de frames).
5. #1614: directe downloadknoppen op de keuzepagina uit update/latest.json (web/seo.mjs directeKnoppen, downloadknoppen_test).
6. #1610: foutrapport met platformregel (game/js/platformnaam.js, platformnaam_test).

## BEZIG
- #1511: storyflow_nieuw (186 van 3746 rood: saves vóór h6d-/d7x-stappen en een appendChild-op-null in setMissionProgress met de echte wereld in de node-stub) is niet uitgezocht.

## VOLGENDE STAPPEN
1. #1612: gast in het softlockvangnet (B8), teller rondestap (C074), gate op haperingen (vraagt perfmeting).
2. #1610: Samen spelen op Android uitgrijzen met reden (eerst vaststellen of het echt niet kan), versiewissel web.
3. #1602/#1601: de auditrapporten (audit-veiligheid, bugs 14-28) staan niet in deze checkout; zonder tekst niet na te lopen.
4. #1614: update/latest.json heeft geen Windows-link (coordinator, bij de release), constitution-4-tekst (akkoord eigenaar).

## BESLUITEN EN VALKUILEN
- CSP afdwingen kan pas na een schone console in Electron/web (geen Electron in deze ronde): blijft report-only.
- Vaste Android-sleutel en 0.70.0 repareren zijn eigenaar- en coordinatorwerk.
- Wereldtests lokaal: GAME_WORLD naar een gebouwde game/world en data/cache als junction naar de hoofdmap; elke test duurt minuten.
- Backslashes in heredocs verdwijnen in deze harnas: gebruik String.fromCharCode(92) in .cjs-scripts.

## Niet in beeld gezien
Alles: geen beeld, geen toestel, geen Electron. De hangdialoog en het deelblad zijn niet op een echte machine geprobeerd.
