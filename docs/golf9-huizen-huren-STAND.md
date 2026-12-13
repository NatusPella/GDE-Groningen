# Stand golf9-huizen-huren (#1409)

## GEDAAN
- Startwoning (keuzekaart, opslag, palet) was al in integratie-0.73 (golf1-p08, golf1-p10); de keuze is een losse stap in het nieuwe-spelpad, de stapvolgorde van het verhaal is niet geraakt.
- Slice 1, pure laag, getest:
  - `game/js/woningaanbod.js`: aanbod (koop of huur, prijs uit m2 en wijk, huur per dag) voor elk gebouw met woonfunctie, gedeterministisch uit de id; `bordRond`; `startAanbod` (de vier appartementen met dezelfde huur als de keuzekaart). Test: `scripts/woningaanbod_test.mjs` (7).
  - `game/js/woningmarkt.js`: huur, koop, opzeggen, verhuizen, dagHuur (contract vervalt zonder schuld), tolerante opslag per speler, singleton. Veld `woningmarkt` in `savegame.js`. Test: `scripts/woningmarkt_test.mjs` (10).
  - `game/js/woningbord.js`: pure HTML van het woningbord (lijst, detail, Kopen/Huren/Hier wonen/Huur opzeggen).
- Samen spelen: regel in `docs/COOP-GAST.md`, systeem `woningmarkt` in `scripts/coop_coverage.json`, matrix bijgewerkt. Changelog-regel staat onder [Unreleased].

## BEZIG
Niets.

## VOLGENDE STAPPEN
1. Bord in het Bezit-scherm: tab Woningen naast Te koop (`bezitui.js`, `bezitkoop.js`), rijen uit `bordRond(rows, x, y, { wijkVan })` met de bestaande wereldrijen en `districtAt`; knoppen `data-wb` binden op `woningmarkt.js` met `world.money`. Test: bronscan plus pure HTML-test.
2. Dagtik: `dagHuur` aanroepen in `bezitlive.js` dayTick (met `noteMoney('Huur')`) en een melding bij een vervallen contract. Test: pure dagtik-test.
3. Kaartlaag: woningen te koop of te huur als markers (`bezitmarker.js`, `bezitkaart.js`). Test: pure markertest.
4. Hoofdwoning als thuis: `woon` laten bepalen waar slapen en opslaan werkt (`home.js`, `homebase.js`); raakt interieurs (golf1-p10), eerst afstemmen.
5. Verkopen van een gekochte woning (nu alleen via Bezit voor gesynthetiseerde woningen) en een koop die ook in de dagrapportage meetelt.
6. Beeldscene `woningbord-*` in `scripts/beeld/scenes.json` en keuzekaart-scene (hoofdmenu).

## BESLUITEN EN VALKUILEN
- Prijs gelijk aan business.js (300 per m2) maal wijkfactor, afwijking max 10% per id; huur 0,15% van de prijs per speldag (torenflat = 40).
- Gesynthetiseerde woningen (housing.js) kopen via Bezit (`viaBezit`), niet via woningmarkt: voorkomt dubbele koop.
- Geen blijvend verlies: een niet te betalen huur laat het contract vervallen, geen schuld.
- Geen nieuwe gesproken tekst, dus geen tts_jobs-bestand.
- Wijknamen in `WIJK_FACTOR` zijn echte wijken (plaatsen mogen); onbekende wijk telt als 1.

## Niet in beeld gezien
Het woningbord (HTML/CSS hergebruikt bz-klassen), de koppeling met het Bezit-scherm (nog niet gedaan) en alle flows in Electron. Alleen node-tests gedraaid: woningaanbod, woningmarkt, startwoning, housing, save_migration, coop_coverage_audit, spec_check.
