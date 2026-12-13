# Stand golf10-huizen (#1409, vervolg op golf9-huizen-huren)

## GEDAAN
- Stap 1: woningbord als sectie onder Te koop in Land en bedrijf (`game/js/bezitwoningen.js`, koppeling in `bezitui.js`: `woningenSectie`, `woningKnop`, `[data-wb]`-klik). Knoppen Kopen, Huren, Hier wonen, Huur opzeggen rekenen met `world.money` en de eigen markt (`getMarkt`/`setMarkt`). Het aanbod komt opnieuw uit de rij, nooit uit de knop. Test: `scripts/bezitwoningen_test.mjs`.
- Stap 1b (gevonden bug in golf 9): de pandindex van Bezit bevat GEEN gewone woningen (`scripts/world/bezit_index.mjs`, RESIDENTIAL valt weg), dus het bord zou leeg zijn. `kaartRijen(map, x, y)` leest woonpanden uit `world.map.buildingsNear` (osm, type, pts, h) en rekent midden en oppervlakte uit.
- Stap 2: dagtik. `woningmarkt.tikHuur` (huur per speldag sinds de laatste tik, hoogstens 30 dagen terug, tekendag niet dubbel, `dag` in de save), `bezitlive.woningHuurTik` los van het bezit, melding bij een vervallen contract, zonder schuld.
- Stap 3: paal met bord in de wereld voor eigen woningen (`woningMarkers`, `planMarkers({ woningen })`, `bezitVersion(.., extra)`, `bezitmarker3d.js`); alleen uit de eigen markt. Het contract onthoudt nu x en y (oude saves zonder plek krijgen geen paal).
- Stap 4 (deels): `game/js/woonthuis.js` zet de hoofdwoning uit de markt als thuis in `homebase.js` (nieuw: `unregisterHome`), `woonThuisState` pint of laat het verhaal weer kiezen; `syncWoonThuis` na elke knop, huurtik en savegame-load. Test: `scripts/woonthuis_test.mjs`. Geen interieurbestanden van golf1-p10 aangeraakt.
- Stap 5: `woningmarkt.verkoop` (90 procent terug, knop Verkopen bij een gekochte woning) en `huurInRapport`: de huur staat in het dagrapport (`holdingreport.js` kent `huur`), ook zonder land of pand (`dayTick` is nu een dunne laag om `dayTickBezit`).
- Stap 6 (deels): beeldscenes `woningbord-tekoop` en `woningbord-huren` in `scripts/beeld/scenes.json` (voor de ui-scenes; `beeld_test` groen).
- Samen spelen: regels in `docs/COOP-GAST.md` (sectie Woningen), systeem `woningmarkt` in `scripts/coop_coverage.json` met modules en tests bijgewerkt, matrix opnieuw geschreven. Changelog-regels onder [Unreleased].

## BEZIG
Niets.

## VOLGENDE STAPPEN
1. Fysiek thuis: `home.js` (`huidigThuis = homeOf(DEFAULT_HOME)`) laten lezen uit `activeHome(...)` met de opgeslagen thuisstand, zodat slapen en opslaan in de hoofdwoning kan. Daarvoor is nodig: (a) de thuisstand (`readHomeState`) in de save (nu nergens opgeslagen), (b) een bed en een opslagplek in een gewoon woninginterieur (raakt `interiors.js`/`bezitinterior.js`, golf1-p10): eerst afstemmen met de eigenaar van die code. Test: pure test op `huidigThuis` plus een testbankstap.
2. Interieur van een eigen woning: `homeStyle` in `bezitinterior.js` uitbreiden voor woningen uit de markt (nu alleen Bezit-panden). Test: `scripts/bezitinterior_test.mjs`.
3. Kaartlaag (map-scherm): woningen te koop of te huur als markers op de kaart met filter in `mapfilters.js` (nu alleen de paal in de wereld voor eigen woningen). Test: pure markertest.
4. Eigen tabblad Woningen naast Te koop (nu een sectie onder Te koop): `pausemenu.js` (regels 464, 1142, 1236, 3275), `bezitframe.zetTabs`, `featurereveal.js` PROPERTY_SUBS.
5. Beeldscene van de keuzekaart (hoofdmenu) en beeldrun van beide woningbord-scenes in Electron/headless (door de coordinator).

## BESLUITEN EN VALKUILEN
- Bord als sectie in Te koop gekozen boven een nieuw tabblad: geen wijziging aan het pauzemenu nodig, beperkt risico.
- Verkoop 90 procent van de koopprijs (`VERKOOP_DEEL`); gesynthetiseerde woningen blijven via Bezit.
- `dayTick` gaf `lastReport` terug; nu een kopie met `huur`. `takeDayReport` leest nog `lastReport` (zonder huur); niemand buiten bezitlive gebruikt hem.
- `readHomeState` valt na het opruimen van een woning-thuis terug op het eerste huis met `pinned` aan: `woonThuisState` onthoudt daarom vooraf of de actieve thuis een woning was.
- Wijk komt uit `districtAt(map.meta.neighbourhoodPoints)`, anders leeg (factor 1).

## Niet in beeld gezien
Het woningbord, de palen en de beeldscenes zijn niet gerenderd; alleen node-tests gedraaid: bezitwoningen, woningmarkt, woningaanbod, woonthuis, homebase, bezitmarker, save_migration, savegame, bezit_sim, beeld_test, coop_coverage_audit, spec_check. De `kaartRijen`-koppeling op echte kaartdata (veldnamen osm/type/pts/h van `map.buildingsNear`) is alleen met een nepkaart getest.
