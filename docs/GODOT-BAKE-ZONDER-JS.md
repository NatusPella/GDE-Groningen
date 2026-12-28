# Godot-wereldbouw zonder JavaScript

Doel (eigenaar, 28-12): `godot/scripts/bake.sh` hangt niet meer af van JavaScript uit `game/js`. Besluit en
afgewezen alternatieven: [ADR 0112](../.specs-fire/standards/adr/0112-bake-zonder-javascript.md).

## Inventaris

### Tijdens de bake

| Stap | Script | Gebruikt uit de JavaScript-kant | Uitvoer | Stand |
|---|---|---|---|---|
| Wereld samenvoegen | `tools/Gde.Baker/world_export.mjs` | `gdt.js` | `index.json`, pakketten | om: `WorldExport.cs` |
| Grondkleur, wegdek, hekken (gepinde tegels) | `scripts/world/groundcolor_bake.mjs` via de stap hierboven | `gdt.js`, `groundcolor.js`, `bakedao.js`, `polygon.js`, `rdnew.js` | in de tegels | om: `GroundColourBake.cs`, `TileBlob.cs`, `Jpeg.cs` |
| Herkenningspunten | `hero_export.mjs`, `kit_export.mjs` | bouwers in `landmarks/`, `models3d_buildings.js`, three.js | driehoeken per pand (hangt van de wereld af) | open |
| Winkels, winkeltypen, wegwijzers, jachthavens, bordenvlakken | stap "scenery" van de baker | alleen gegevens (`data-src/scenery/`, `facilities.json`, `shopplaces.json`, `marinas.json`, `wegwijzers.json.gz`) | in het scenerybestand | om: `SceneryExport.cs`, `Shops.cs`, `SignBoards.cs`, `Earcut.cs`, `RdNew.cs` |
| Verkeersborden (plaatsing), plaatsnaamborden, vestingdecor, straatmeubilair | `scenery_export.mjs`, `street_export.mjs` | `roadsigns/placement.js`, `mapillarysigns.js`, `placesigns.js`, `monumentdecor.js`, `streetfurniture.js`, `streetdetail.js`, `cityprops.js`, `streetclutter.js` en het laden van de wereld (`tileworld.js`) | idem, plus een binair straatbestand | open |
| Details | `detail_export.mjs` | ruim twintig systemen, three.js | driehoeken, `rotors.json`, `flats.json` (hangt van de wereld af) | open |
| Interieurs | `tools/interior-bake/*.mjs` (`scripts/bake_interiors.sh`) | de indelingsplanner en kamerbouwers, three.js | `interiors/` (hangt van de wereld af) | open |

De baker zelf (C#) leest uit `game/` alleen gegevensbestanden (`data/`, `facilities.json`), geen code.

### Buiten de bake: uitvoer staat al bevroren in git

Deze scripts draaien alleen als de maker de gegevens wil verversen; de bake en het spel lezen alleen het resultaat:
`tools/{story,life,province,ui,flat-bake,vehicle-bake,wardrobe-bake}/`, `data-src/scenery/export.mjs` (bordencatalogus en winkeltypen), `tools/js-export-fixture.mjs` en
`data-src/*/{export,extract,*}.mjs`. Ze gaan weg als de JavaScript-game niet langer de bron van die inhoud is.

### Overig Node, buiten `bake.sh`

- De bouw van de bronwereld zelf (`desktop/build.mjs`, `scripts/world/`), ook via `play.sh`. Dat is de invoer van de
  bake en valt niet onder dit plan; het is de grootste resterende afhankelijkheid.
- CI (`godot-pakket.yml`): `npm run stage` (three.js), `aerialphoto.mjs`, `scripts/data_parts.mjs`.
- `package.sh`: `scripts/audio_diet.mjs`, alleen met `GDE_AUDIO_SMALL=1`.

## Volgorde

1. Wereld samenvoegen en grondkleur (gedaan).
2. `sign_faces.mjs` en `street_export.mjs` met `scenery_export.mjs`: regels over kaartgegevens, weinig 3D. Winkels,
   wegwijzers, jachthavens en bordenvlakken zijn gedaan; de plaatsing van verkeersborden en het straatmeubilair niet.
   Daarvoor is eerst de kaart van de JavaScript-game in C# nodig (`roadsNear`, `buildingsNear`, `waterNear`, de rasters).
3. `detail_export.mjs`, per systeem: eerst het systeem in C#, dan uit de `.mjs` halen.
4. `hero_export.mjs` en `kit_export.mjs`: de modelbouwers. Vaste modellen (die niet van de plek afhangen) kunnen als
   bevroren meshbestand in git als ze klein zijn; de plaatsing wordt C#.
5. Interieurs.

Stap 2 tot en met 5 is veel werk: de importgraaf van elke exporter loopt door honderden modules van `game/js`.

## Bewijs per stap

Script en C#-stap draaien op dezelfde gebouwde wereld, elk in een eigen map onder `.scr`, en de uitvoer wordt
vergeleken: bestanden op hash; tegels op de uitgepakte inhoud (`raw`, `hash` in `index.json`), omdat Node en .NET
anders comprimeren; meshes op hoekpunten en kleuren. Pas daarna gaat het script weg.

Het straatmeubilair uit `scenery_export.mjs` is niet van run tot run gelijk: twee runs van hetzelfde script op dezelfde
wereld verschillen in ongeveer 90 van de 424.000 stukken (containers, peuken, banken) en in de volgorde van borden.
Een port hiervan is dus alleen op aantallen en op de plek binnen die marge te vergelijken.
