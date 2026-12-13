# STAND golf3-f4-visuals (13-12)

Plan: [PLAN-13-12-golf3-f4-visuals.md](PLAN-13-12-golf3-f4-visuals.md). Uitkomst en metingen: [VISUEEL-AAA-13-12.md](VISUEEL-AAA-13-12.md).

## GEDAAN
- Dampkring: `game/js/atmosphere.js` (pure regels, `ATMO_LEVELS`), `atmosphere3d.js` (koppeling, uniform, uitzetter `?perfoff=atmo`), `water3d.js` leest `gdeAtmo`. Test: `scripts/atmosphere_test.mjs` (146 controles).
- Wolkenschaduw: `cloudshadow.js` (`CLOUD_SHADOW.levels`), koppeling in `atmosphere3d.js` (`?perfoff=wolkschaduw`). Test: `scripts/cloudshadow_test.mjs` (32).
- Boomwind: `treewind.js`, `treewind3d.js` (`?perfoff=boomwind`), `scene3d.js` roept `applyTreeWind` en `stepTreeWind`. Test: `scripts/treewind_test.mjs` (22).
- `scripts/coop_coverage.json`: 5 "Alleen beeld"-regels; `coop_coverage_audit` is groen.
- Beeldscenes `f4-*` (6 stuks) in `scripts/beeld/scenes.json`, elk met `quality` en `zicht`. Test: `scripts/f4_scenes_test.mjs`; `beeld_test` en `beeldregressie_test` blijven groen.
- Beeldservice: eval-acties zien de helpers (a68d0eafc).

## BEZIG
Niets.

## VOLGENDE STAPPEN
1. Beeldrun van de f4-scenes in Electron door de coordinator (`node scripts/beeld/run_scenes.mjs` met de f4-ids): vergelijk Hoog met Laag. Slaagt als er geen fout in `uitslag.json` staat.
2. Gepaarde meting met `?perfoff=atmo|wolkschaduw|boomwind`, budget 0,5 ms samen; vul de tabel in VISUEEL-AAA-13-12.md.
3. Afstemmen met golf3-f3: komt er een kwaliteitstrede bij, dan een regel in `ATMO_LEVELS` en `CLOUD_SHADOW.levels` (onbekend niveau valt terug op middel).
4. Controle in beeld of de wolkenschaduw in de lichtchunk niet knippert bij hoge rijsnelheid.

## BESLUITEN EN VALKUILEN
- Bewust niet: CAS, SSAO, contactschaduwen, TAA/SMAA (zie het plan).
- `scenes.json` heeft LF in git; bij bewerken met een script de regeleinden niet omzetten (een eerste poging gaf een diff van 17k regels en is hersteld).
- `scene3d.js` is 4478 regels (grens 4500): nieuwe code hoort in eigen modules.
- Op de basis staat een melding `undef_check` over `scene3d.js:578`; niet door f4.

## NIET GEMETEN OF BEKEKEN
- Geen fps of GPU-meting. Geen Electron-run. De drie effecten en de f4-scenes zijn nog niet in beeld bekeken; de gloed "niet op Laag" en de wolkenschaduw in de lichtchunk zijn alleen via pure tests gedekt.
