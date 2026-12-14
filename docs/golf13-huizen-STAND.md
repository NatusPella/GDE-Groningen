# Stand golf13-huizen (#1409, vervolg op golf10-huizen)

## GEDAAN
- Stap 1: kaartlaag Woningen. `game/js/woningkaart.js` (puur: markers, beeld, cache) en `woningkaartdraw.js` (canvas), aangesloten in `mapview.js` achter `layerOn('woningen')` en `markerVisible('woningen')` (featurereveal: opent met Panden). Vorm naast kleur: vierkant K is te koop, cirkel H is te huur, groene schijf W is van jou (dik: hoofdwoning). Rijen komen uit `kaartRijen(world.map, ...)` (gecachet per beeldmidden van 400 m), de W-markers uit de eigen markt. Legenda-rij Woningen en rij in `scripts/lib/kaart_audit.mjs` (doc opnieuw geschreven). Test: `scripts/woningkaart_test.mjs`.
- Stap 2: eigen tabblad Woningen in Land en bedrijf (`pausemenu.js`: tabbladlijst, paneel, twee `renderBezitPanels`-aanroepen; `bezitui.woningenView`; `featurereveal` PROPERTY_SUBS). Het bord staat niet meer onder Te koop. Tests: `bezitwoningen_test` (bronscan), `bezitui_test`, `featurereveal_test`.
- Stap 3: `homeStyle` voor woningen uit de markt: `bezitinterior.js` geeft een gehuurde of gekochte woning het vaste kleurenstel van een eigen pand, `epoch` volgt de markt (`woningVersie`). Eén regel in de haak, geen wijziging in `interiors.js`. Test: `bezitinterior_test`.
- Stap 4: test op echte kaartdata: `scripts/woningbord_kaartdata_test.mjs` (zwaar, SKIP zonder `data/cache/province`; `GDE_PROVINCE_SRC` wijst naar de hoofdmap). Uitslag: 3 van 3 groen op de echte stadskaart (wijkpunt met minstens 10 woonpanden, echte OSM-id, plek, oppervlakte, bord met huur en koop, markers op de plek van de rijen); duurde ruim een kwartier.
- Samen spelen: regels in `docs/COOP-GAST.md` (sectie Woningen), systeem `woningmarkt` in `scripts/coop_coverage.json` met de modules `woningkaart`, `woningkaartdraw` en de test; matrix opnieuw geschreven. Changelogregels onder [Unreleased]. Geen nieuwe gesproken tekst, dus geen `tts_jobs_golf13-huizen.json`.

## BEZIG
Niets.

## VOLGENDE STAPPEN
1. Slapen en opslaan in je hoofdwoning (niet gebouwd, bewust): `home.js` `huidigThuis` leest nog `homeOf(DEFAULT_HOME)` en `spawnInFlat`, het bed en de kast zitten in de flat in Paddepoel. Een woning uit de markt heeft geen eigen indeling met bed en kast (interior `flat-standaard`, anchor van het contract). Vereist: (a) `readHomeState` in de save (nu nergens opgeslagen), (b) een bed en opslagplek in een gewoon woninginterieur (`interiors.js`, `bezitinterior.js`), (c) `chooseSpawn` met kind `pand` en een woning-anker. Pas doen als de interieurs-epic een woninginterieur met bed levert; test dan een pure test op `huidigThuis` plus een testbankstap. Alleen `applyHomePerk` met `woning:`-id is los te maken, maar dat zou een voordeel geven zonder bed: niet gedaan.
2. Klik op een woningmarker op de kaart: een kaartje met naam, prijs of huur en een knop naar het tabblad Woningen (zoals `forsalecard.js`); nu alleen tekenen. Daarvoor `state.woningMarkers` bijhouden en `pickShape`-achtige treffer (puur, testen met nepmarkers).
3. Teller op het tabblad Woningen (`zetTabs` kent `woningen` nog niet; aantal uit het bord).
4. Beeldscene van de keuzekaart (hoofdmenu), beeldrun van de woningbord-scenes en een beeld van de kaartlaag in Electron/headless (coordinator).
5. Opslag van de thuisstand (`readHomeState`) in de save, voorwaarde van stap 1.

## BESLUITEN EN VALKUILEN
- Standaard staat de laag aan (geen `DEFAULT_OFF`), met hoogstens 60 markers uit het aanbod en pas vanaf zoom 0,06 px per meter; wie de rommel niet wil zet hem in de legenda uit.
- `kaartRijen` leest `buildingsNear` met een straal van 2400 m (1800 + 600) en een maximum van 1200 rijen, alleen als het beeldmidden meer dan 400 m schuift of de kaart wisselt.
- Medespelers zien niets van jouw W-markers of kleurenstel: alles komt uit de eigen markt en wordt niet verstuurd.
- De Edit-tool weigert andere worktrees; wijzigingen via node-scripts. Let op: `\` in de Bash-tool wordt `\`, in een sjabloonstring dus verloren: gebruik `String.fromCharCode(92)` of `includes` in tests.

## Niet in beeld gezien
De kaartlaag, het tabblad Woningen en de kleurstellen zijn niet gerenderd; alleen node-tests: woningkaart, bezitwoningen, bezitui, bezitinterior, featurereveal, kaart_ds3, bezitkader, bezitui_iconmaat, bezitkoop, bezit_verfijn, boerderij_tekstmassa, import_cycles, coop_coverage_audit, spec_check. `pausemenu.js` is alleen syntaxgecontroleerd en bronscand.
