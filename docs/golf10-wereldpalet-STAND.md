# Stand golf10-wereldpalet (één palet, ook aan de randen)

Bron: audit wereldstijl en fysiek, hoofdstuk 8 pakket 3 en de delen van pakket 4 die zonder Electron kunnen. Branch `golf10-wereldpalet`, vanaf `golf5-h1-wereldfysica` (3b2f7626c). Issue #1663. Spec: `docs/ART-DIRECTION.md` 4.5, Samen-regel in `docs/COOP-GAST.md` (Etalageruiten).

## GEDAAN (bestand, test, commit-onderwerp)
1. `tint()` en `habboFlatMaterial()` lopen door `dsWereld` (`geomerge.js`, `pixelart3d.js`). Test: `worldpalette_test` (bronscan).
2. Stijlaudit breed: `scanLosseKleuren()` in `scripts/artdirection_audit.mjs` telt per bestand in `game/js` de materialen met een hex en de CSS-kleuren in canvasbestanden, `hueDiff` naast `lumaDiff`, CLI-vergelijking met `pathToFileURL`. Ratchet in `scripts/artdirection_los_test.mjs` met baseline `scripts/artdirection_los_baseline.json` (420 materialen en 487 CSS-kleuren, nu 263 en 487; omlaag zetten met `--schrijf-baseline`).
3. Achttien bestanden door `dsWereld` (`railway3d`, `padel`, `heist`, `garages`, `sidejob_krantenwijk`, `helirun`, `sluizen3d`, `trailerprops`, `footballpitch3d`, `home3d`, `introkitchen3d`, `arenacrowd3d`, `boerderijwereld`, `museum3d`, `office3d`, `racedecor`, `stationtravel`, `tuningshowroom`), een per commit, met een codemod. Bewust overgeslagen: `trafficlights`, `skyprops3d`, `scene3d` (losse lampen en lucht), `vehicle`.
4. Interieur: `interiorlook.js` paletten door `dsWereld`, de raamshader (`interiorglass.js`) bouwt zijn palet uit dezelfde arrays (`glslPalette`, `glslVec`), meubelkleuren (`interiorprops3d.js`). Tests: `interior_look_test`, `interiorprops_test`.
5. Mensen: shirt, broek en schoenen door `dsWereld`, huid en haar niet (`modularpeople.js`). Test: `modularpeople_test`.
6. Gazon: de bron was `GREEN_COLOR`, `ROAD_COLORS3D` en `SIDEWALK_COLOR` in `scene3d.js` (het verre vlak van `farlod.js`), nu door `dsWereld` (scene3d 4474 regels). Het nabije gras (`grass.js`) liep er al door. Test: `worldpalette_test`, `gfx_budget_test`.
7. Borden op één hoogte en het zomerse krijtbord: al gedaan in golf5-h1 (`signCentreY`, aardbeien).
8. Stijlgids 4.5 (`docs/ART-DIRECTION.md`) en `game/js/worldscale.js` met één `LEVEL_HEIGHT` (zes kopieën weg) en de maten uit de gids. Test: `scripts/worldscale_test.mjs`, `spec_check`.
9. Etalageruit die breekt (pakket 4 stap 5): `etalage.js` (puur), `etalage3d.js` (props rond elke speler, gebroken rand), klasse `ruit` in `impactclasses.js` (M, glas, 5 m/s, kogel breekt), `KAPOT_SOORTEN` achteraan, `coop_coverage.json`, `COOP-GAST.md`. Test: `scripts/etalage_test.mjs`.
10. Beeldscenes `w10-palet-spoor-sport` en `w10-etalage-markt` in `scripts/beeld/scenes.json` (niet gedraaid).

## BEZIG
Niets.

## VOLGENDE STAPPEN
1. Beeld bekijken (coördinator, Electron): de twee `w10-` scenes en een voor-en-na van de vloerkleur van interieurs, het spoor en het sportveld. Let op: de pastelwanden achter het raam zijn nu iets gedempt (`soft()` in `interiorlook.js`).
2. Etalageruit: de gebroken rand (donker gat plus spitsen, `etalage3d.js` `gapMesh`) staat voor het glas van de pui op 7,5 cm; controleer in beeld of hij niet door het raamglas steekt of mist bij een schuine pui, en of een auto de ruit raakt vóór de muur (botserpunt 25 cm voor de gevel).
3. Verder door de ratchet: de volgende bestanden met de meeste losse materialen (`kermis`, `discgolf`, `kartbaan`, `poolwater`, `heliports`) en de 487 canvaskleuren (`streetclutter` 74, `shopmodels3d` 53, `ommelandprops3d` 53): `dsWereldCss` in de atlas-tekenfuncties; let op dat het niet per frame loopt.
4. Pakket 4 stap 1 (perceelkleur op het verre vlak): `countryfield.js` heeft al stroken met kleur in de shader en `farlod.js` laat weide en gras weg omdat de grondshader ze tekent; of "uit de lucht" nog egaal groen is, is zonder beeld niet te beoordelen. Eerst kijken, dan pas een shader aanraken.
5. Platte daken (stap 2): `addFlatRoofDetail` in `models3d_buildings.js` heeft al banden, plekken, reling, trappenhuis en installaties; controleer in beeld of een tweede grindtint en de afstandsgrens (150 m) nog nodig zijn.
6. Kenteken met zes tekens (stap 8): de plaat is een gele doos in de samengevoegde voertuiggeometrie (`models3d_vehicles.js`, `PLATE`); tekens vragen een eigen groep met een textuur uit de canvasatlas. Bouwhek met drie varianten: de bron is nog niet gevonden (zoek `rood-wit`, `barrier`, `luifel`).
7. Gebiedsaccenten in `WERELD_KLEURPLAAT` (stad, wijk, dorp, platteland, wad, industrie): nog niet ingevuld, staat in de gids als voorstel.
8. Opschriften `FCG` en `Vera` laten staan: golf8-besluiten-tekst past ze aan (#1691).

## BESLUITEN EN VALKUILEN
- Niets in beeld gezien, geen Electron gedraaid, niets gemeten. Alles hierboven is "nog niet bekeken".
- `artdirection_audit_test.mjs` faalt al op de basis (vier uitschieters, baseline twee: `models3d_vehicles.js` heeft 0xf3ead3 en 0xf6f0d6). Niet door deze branch veroorzaakt; daarom staat de nieuwe ratchet in een eigen testbestand.
- Een materiaal met `color: dsWereld(0x…)` telt niet meer in de audit; nieuwe materialen met een letterlijke hex laten de ratchet falen.
- De raamshader bouwt zijn paletten nu uit `interiorlook.js` (waarden op twee decimalen, na `dsWereld`); wie een kleur wijzigt, wijzigt hem daar. `interior_look_test` houdt shader en JS gelijk.
- Een ruit-prop is een capsule op 25 cm voor de gevel met de breedte van het glas; props bestaan alleen bij een gebouw dat zijn meshes al heeft (`b.entrance` wordt bij het bouwen gezet). De respawn na 180 s volgt de regel van `breakables.js` (alleen als niemand binnen 190 m is).
- Per ongeluk eenmaal `git checkout <bestand>` gebruikt op een eigen, nog niet gecommit testbestand (alleen mijn eigen wijziging teruggezet).
