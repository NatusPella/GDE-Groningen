# Releasegate 0.72.0: eerlijke gatenlijst

Gedraaid op 25-12 met `node scripts/release_gate.mjs --stage=auto --from=v0.71.2` op `b928d3bae`, daarna de reparaties hieronder.
**Uitkomst: niet groen.** Uitgebracht via het noodpad (`GDE_RELEASE_SKIP_GATE=1`), met akkoord van de eigenaar op 25-12: eerst de AI-review, blokkerende punten dichten, dan releasen.

## Gerepareerd na de gate

- De bomen en lantaarnpalen van de gemeente kwamen ook buiten de stadskaart in de stadswereld: 203 vaste tegels in plaats van 58.
- De releasemap miste brondata (luchtfoto, BGT, BRP, kroonhoogte); de wereld is opnieuw gebouwd met de volledige set.
- Vaarnetgegevens opnieuw uit de wereld gemaakt.
- Uit de review: Overzicht van Land en bedrijf was weg (percelen, personeel, ketens en markt onbereikbaar); een gast zag bij Spelers de koppelcode met het IP-adres van de host; de bezoektelling op de webversie werd door de CSP geblokkeerd; inbraakbuit bleef hangen na het laden van een andere save.

## Na de gate erbij gekomen

- De PR's van 25-12 (per akte laden, toetsen per situatie, opslag in IndexedDB, Capacitor 9, Dependabot, testbank) staan in deze release; de review hierboven heeft die niet gezien.
- Electron-verhaaltest op de samengevoegde code: geslaagd (45 stappen, 0 mislukte controles). Proef met oude en nieuwe versie op één profiel: spellen en prestaties per spel blijven behouden; wie teruggaat naar 0.71 ziet de stand van het moment van bijwerken.
- Op de vaste startstroken stonden sinds het kroonhoogtemodel bomen in de aanloop (Eelde 125 m, nodig 249 m); gerepareerd en met `plane_start_test` op een verse wereld gecontroleerd.

## Per fase

| Fase | Uitslag | Stand |
|---|---|---|
| static | niet groen | CI (Klein en Tests) is groen, maar CI heeft geen wereld. Lokaal met wereld falen 8 wereldtests, zie hieronder. |
| world | niet opnieuw als geheel gedraaid | Van de 5 rode controles slagen er na de reparaties 5 los; de fase zelf is niet opnieuw gedraaid. |
| perf | geen geldige meting | De gate kon niet meten (uitvoer in de systeem-temp). Een losse, verstoorde meting gaf gemiddeld 62 tot 114 ms per beeld. De norm was bij eerdere releases ook niet gehaald. |
| visual | niet gedraaid | Zelfde oorzaak. **Niets van deze release is in beeld bekeken.** |
| review | steekproef | 9 aspecten door AI, risicogericht gelezen, niet de hele diff (1828 bestanden). 1 blokkerend (gerepareerd). Gedaan op `e89a81ff4`, vóór de reparaties uit de review, dus formeel niet op de releasecommit. |

## Wereldtests die rood blijven

`road_route`, `route_quality` (1 fietsroute 2,29 keer de rechte weg; faalde al op de wereld van 18-12), `gebouwlod` (faalde al op 18-12), `bourtange` (bomen in de stapcirkel), `bridge_fixes` (de "voor"-meting klopt niet meer), `building_on_road` (5 nieuwe gevallen), `interieur_doorgang` (Munsterse Poort), `road_streetspace` (Weeshuisgang).

Op de verse wereld van 25-12 zijn daarnaast rood (#1855): `geen_fake_randen`, `viaduct_doorloop`, `garage_kopen`, `grass_water_paved`, `tileworld`. Ook rood: `spraakdekking` (nieuwe gesproken regels zonder opname).

`release.sh` draait daarom zonder de lokale testrun (`GDE_RELEASE_SKIP_TESTS=1`); de CI-suite is groen.

## Open uit de review (geen blokkade)

- Een host via de wachtkamer bewaart de kamercode niet, dus Uitnodigen en Spelers tonen geen of een oude code (bestond al).
- "Lichte hulp" op de faalkaart werkt alleen met toets H, niet met controller of aanraking.
- De wereld heeft bijna twee keer zoveel bomen als die van 18-12 (volledig kroonhoogtemodel); het effect op de prestaties is niet gemeten.
- Een `gde://`-link die tijdens het laden binnenkomt gaat verloren; de kopieerknop bij Spelers gebruikt een andere weg dan elders.
