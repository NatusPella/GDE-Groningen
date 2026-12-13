# STAND golf3-f5-fun (game feel en fun, per speler)

Plan en review: [PLAN-13-12-golf3-f5-fun.md](PLAN-13-12-golf3-f5-fun.md). Hier staat alleen de stand.

## GEDAAN
- Game feel per speler (klap, landing, ontploffing, rakelings, reeks, sprongbonus): `multiplayerfeel.js`, `rakelings.js`; tests `multiplayerfeel_test`, `multiplayerfeel_net_test`, `rakelings_test`, `gamefeel_test`.
- Overweg voor elke meespeler en uitslagmoment voor iedere meespeler: `crossingblock.js`; tests `crossingblock_test`, `coopstatus_test`.
- Hit-stop uit in een gedeelde sessie (`gamefeel.js`, `main.js`).
- Register van de speltik: `scripts/gast_update_register.json` plus `scripts/gast_update_register_test.mjs` (83 aanroepen, 27 nog open).

## BEZIG
Niets.

## VOLGENDE STAPPEN
1. Bijbaan en wedstrijd eindigen voor een helper met "De baan is klaar.": de host stuurt bij `eind` het totaal per meespeler mee, de helper krijgt de dienstkaart. `game/js/coopnet.js` (let op overlap met golf4-g1 en p30), module met `dienstkaart`. Test: uitbreiding van `multiplayerfeel_net_test.mjs`.
2. De 27 `speler-open`-regels in het register beoordelen, te beginnen met `updateAchievementTracker` (kilometers, gestolen voertuigen, treinen, politie-achtervolgingen), `updateDrunk` en `updateOffences`; per regel kiezen: gast draait het zelf (verhuizen naar `gast` en de gast-regel in `main.js`) of het hoort bij de wereld. Test: `gast_update_register_test.mjs`.
3. Verouderde registerteksten in `coopstatus.js`: ballon ("de brander bedient wie het spel opende", terwijl `multiplayerballon.js` een gast als piloot kent); `blast`, `stunt`, `boat` staan in het register maar in geen enkele missie. Test: `coopstatus_test.mjs`.
4. Puur visuele hit-stop per speler (alleen het eigen beeld bevriest); passagier-gast krijgt ook het landingsbericht.

## BESLUITEN EN VALKUILEN
- Voor de eigenaar (niet zelf beslissen): vijf host-only activiteiten (`DEELS_KEUZE`: safehuis, geheimen, wandeling, snackketen, evenementen) tegen "geen host-only"; gast mag geen politieauto, bus of ambulance besturen (`coopbestuur.js weigerReden`); verhaalstap overslaan (O) alleen voor de host (`coopgastlokaal.js`); 1+1=3 groepsbonus boven de geldnorm (`groepsbonus.js`, `moneynorm.js`).
- `coopnet.js` wordt ook door golf4-g1 en p30 gewijzigd: kleine, losse blokken.
- `world_eigenaar_baseline.json` is bijgewerkt voor drie wereldvelden; andere branches kunnen daar conflicteren.
- Op de basis falen al: `hudbus_surfaces_test`, `startkaart_test`, `loopbaan_balans_test`, `sidejobcontext_test`, `undef_check` (scene3d.js:578).

## NIET GEMETEN OF IN BEELD GEZIEN
Niets is in Electron of met twee spelers gezien of gevoeld; geen beeldscene met twee spelers; geen fps-meting (extra lus over rijdende gasten per frame); de testbank voor Samen spelen is niet gedraaid.
