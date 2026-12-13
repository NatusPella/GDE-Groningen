# Stand golf5-h1-wereldfysica (wereldfysica: botsklassen en de hele straat)

Bron: audit wereldstijl en fysiek, hoofdstuk 8 pakket 1, 2 en de kleine punten van pakket 3. Branch `golf5-h1-wereldfysica`, vanaf `integratie-0.73` (bf627278e). Spec: `.specs-fire/standards/mechanica.md` (sectie Botsklassen van props), Samen-regel in `docs/COOP-GAST.md`.

## GEDAAN (bestand, test, commit-onderwerp)
1. Pure tabel `game/js/impactclasses.js` (klassen 0/R/L/M/Z, `KIND_CLASS`, `propDefaults`, `defaultsOf`, `impactClassProblems`); `PROP_DEFAULTS` en `CLUTTER_PROPS` lezen eruit, eerst met gelijk gedrag (oude waarden vastgezet in de test). Test: `scripts/impactclasses_test.mjs`.
2. Bomen boven 8 m vast (`treeprops.js` `treeBreakSpeed`). Test: `impactclasses_test`.
3. Gemapte lantaarn valt als paal om (`streetfurniture3d.js` `furniturePiece`), en `dropTwins` in `breakables.js`: twee props met dezelfde sleutel breken en herstellen samen. Test: `scripts/propgedrag_test.mjs`.
4. Gemapt paaltje en bushokje zijn de stadse breekbare soorten; `KAPOT_SOORTEN` uitgebreid (straatrommel, kaartmeubilair, straatdetail, dranghek, kist, pion). Tests: `impactclasses_test`, `coopextra_test`.
5. Klasse R: lage heg tot 1,2 m remt (`hitSoftProp`, `hedgeDragSpeed` in `vehicle.js`), te voet doorlopen; hogere heg is klasse M en breekt. Tests: `propgedrag_test`, `edgeclasses_test`.
6. Eén schopgrens `WALK_KICK_MASS` (25 kg, klasse L), boomstam telt als boom (`solidImpactDamage`, `impactbalance.js`), dode muurtegelcode weg (`countrywalls.js`, `collision.js`). Tests: `propgedrag_test`, `impactbalance_test`.
7. Props en toetsing rond elke speler: `game/js/playerreach.js` (`reachPoints`, `nearAnyPlayer`, `withinAnyPlayer`), gebruikt door bomen, verkeerslichten, flitspalen, straatmeubilair, evenementen en de 'ver'-toets voor voertuigen. Test: `scripts/breakables_spelers_test.mjs`.
8. Richting en snelheid van een breuk naar gasten: `MISC_KAPOTSLAG`, `game/js/kapotrichting.js`, `standKapotslag`, `breakPropByKey(..., speed)`. Test: `scripts/kapotrichting_test.mjs`. `coop_coverage.json` en `docs/COOP-GAST.md` bijgewerkt.
9. Straatdetail met botsers (kliko, fiets, lattenhek, schutting, kabelkast, plantenbak, afvalzuil, borden, bermpaal, brievenbus, pallets, speeltoestel vast); `KEY_RE` accepteert cijfers in de soortnaam (ook `coophostwisselwereld.js`). Test: `streetdetail_test`.
10. Grens per kwaliteitsniveau (12/24/40 lichamen, 80/160/260 deeltjes, schaduw alleen op hoog): `BODY_BUDGET` in `impactclasses.js`. Test: `impactclasses_test`, `opwarmlijst_test`.
11. Kogel dooft een lantaarn (`onShot`, `nightlights3d.js`). Test: `propgedrag_test`.
12. Wereldeindehek vast over de hele breedte (`ommelandprops3d.js`). Test: `propgedrag_test`.
13. Evenementen met botsers (`eventCollider` in `evenementenlive.js`, `evenementen3d.js`), evenement rond elke speler. Test: `evenementenlive_test`.
14. Pionnen met gewone sleutelvorm (`pionnen3d.js`). Test: `propgedrag_test`.
15. Kleine punten: krijtbord zomers (aardbeien), verkeersborden op één onderrandhoogte (`signCentreY`). Test: `scripts/wereldstijl_klein_test.mjs`.
16. Beeldscenes `h1-borden-markt` en `h1-straatdetail-thuis` in `scripts/beeld/scenes.json` (niet gedraaid).
17. Issue #1691 (label eigenaar): sticker "FCG" en flyer "Vera" mogelijk echte namen, niet zelf aangepast.

## BEZIG
Niets.

## VOLGENDE STAPPEN
1. Palen knikken (pakket 2 stap 5): `knik: 0.3` voor bollard, signpost, bord, lamp, trafficlight; in `spawnBody` (`breakables.js`) twee delen of een stomp. Vraagt een beeldcontrole (clipvlak of stomp); test: elke soort met `knik` heeft `topple`.
2. Hooibaal als klasse M (pakket 1 stap 7): `countryside.js` en `countryplan.js` registreren de baal in het veld als `hooibaal`-prop; `hooibaal` en `carport` uit het straatdetail hebben nog geen botser (`streetdetail_test` sluit ze uit). Test: `impactclasses_test` (soort bestaat).
3. Evenementen uit het register (pakket 2 stap 6): `propregister.js` heeft geen kraam, parasol, dranghek of podium (alleen `kraampje`, `havenhek`); eerst modellen in het register zetten, dan `evenementen3d.js` `makeProp` vervangen door `propGeometry(id)`. Test: `propregister_test.mjs`.
4. Props rond elke speler voor de lantaarns van `nightlights3d.js` en de cell-props van `cityprops.js` (die volgen nog de camera van dit apparaat); `docs/COOP-GAST.md` noemt dit.
5. Pakket 3 grote delen (palet via `dsWereld`, auditbaseline) en pakket 4 zijn niet gedaan.
6. Meten op een echte machine: de grens per kwaliteitsniveau (stap 10) en de kosten van props rond elke speler.

## BESLUITEN EN VALKUILEN
- Niets gemeten (geen fps, geen GPU), niets in beeld gezien, geen Electron gedraaid. Alles is "nog niet bekeken" in het spel: de remwaarden van de heg (`HEDGE_BRAKE`), de val van de gemapte lantaarn, de dranghekken en kramen in een evenement, het verkeersbord op 2,2 m.
- Klasse M heeft geen massagrens naar boven: zware dingen met een eindige drempel (bomen tot 8 m, container, plantenbak, abri) blijven M omdat ze nog breken; Z is alleen wat nooit breekt (drempel 99 of Infinity).
- `PROP_DEFAULTS` bevat nu alle soorten uit de tabel (ook de straatrommel en het straatdetail), niet meer alleen de 15 van het straatmeubilair; `vault_audit_test` loopt daardoor over meer soorten.
- De index in `KAPOT_SOORTEN` gaat over de draad: alleen achteraan toevoegen, nooit herordenen (nu minder dan 256).
- Een stuk dat in de audit "zoekronde" heette is nagelezen: de bevinding klopte (gemapte lantaarn zonder losse kopie, hek bij wereldeinde zonder botser, 20 kg tegenover 25 kg schopgrens). Overgeslagen omdat de code het al anders deed: niets.
- Test die zonder wijziging faalt: bij `treeBreakSpeed`, `dropTwins`, `hitSoftProp` en de wereldeinde-cirkels is dat met een mutatie nagegaan.
- Het evenement `kraampje`/`podium` wordt vast; de rand van de evenementenradius volgt de plek van de dichtstbijzijnde speler van de sessie, wat voor gasten ver van de host nieuw is (kost extra props).
