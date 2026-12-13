# Stand golf3-f1-ux (UI/UX en QoL), overgenomen door Sonnet 5.5 op 13-12

Plan: [PLAN-13-12-golf3-f1-ux.md](PLAN-13-12-golf3-f1-ux.md). Basis integratie-0.73. Geen issuenummer bekend.

## GEDAAN
- Aankoop terugdraaien voor upgrades en lak: `game/js/purchaseundo.js`, bedrading in `shops.js`, `shopui.js`, `shopui.css`, `garages.js`. Test `scripts/purchaseundo_test.mjs` (33 controles, geslaagd bij overname).
- Pauzemenu-zoeker vindt opdrachten en activiteiten: `pausesearch.js`, `todoui.js`, `pausemenu.js`. Test `scripts/pausesearch_test.mjs` (7/7, geslaagd bij overname).
- Beeldscenes `f1ux-zoek`, `f1ux-zoek-gekozen`, `f1ux-retour` (`scripts/beeld/scenes.json`, `scripts/ui/f1ux_scenes.js`).
- Samen spelen: beide onderdelen zijn lokaal per speler (eigen geld, eigen lijst); een gast ziet niets extra, er gaat geen bericht over de lijn. `scripts/coop_coverage.json` bijgewerkt.

## BEZIG
Niets. Werkboom was schoon bij overname.

## VOLGENDE STAPPEN (alle drie wachten op een besluit)
1. Terugdraaien voor wapens: `shops.js weaponSections` een `undo()` geven (verkopen bestaat al). Test: `purchaseundo_test.mjs` uitbreiden. Eerst kiezen of munitie meetelt.
2. Terugdraaien voor kapper en kleding NIET bouwen zonder besluit: `recordUnique(world,'kapsels'|'kledingStukken')` (`achievements.js:595`) is een blijvende set; gratis terugdraaien laat een speler alle kapsels voor prestaties "kopen" en terugkrijgen. Vraagt een `recordUnique`-terugzetter of een besluit dat prestaties blijven staan.
3. Beeldcontrole op 4K, ultrawide en Steam Deck met `scripts/ui_shots.mjs` (Electron, zwaar), pas als er ruimte is.

## BESLUITEN EN VALKUILEN
- Eerste-uur-flow zonder keuzekaart: besluit eigenaar 21-11, niet wijzigen.
- Herhaal laatste actie en snel van voertuig wisselen: vraagt een vrije controllertoets (`docs/QOL-STAND-21-11.md` punt 1); voorleggen.
- Overlap met golf3-p30 (`pausemenu.js`, CHANGELOG, `scenes.json`, `coop_coverage.json`) en p29 (CHANGELOG, `coop_coverage.json`): bij mergen controleren.

## NIET GEMETEN OF IN BEELD GEZIEN
Niets in Electron bekeken, niets in een Samen-spelen-sessie getest, geen 4K- of ultrawide-opmaak gemeten.
