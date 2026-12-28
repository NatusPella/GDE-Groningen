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
| Borden, winkels, straatmeubilair | `scenery_export.mjs`, `street_export.mjs`, `sign_faces.mjs` | `roadsigns/`, `facilities.js`, `winkelkit.js`, three.js | JSON en een binair straatbestand (hangt van de wereld af) | open |
| Details | `detail_export.mjs`, `Detail*.cs` | ruim tien systemen, three.js | driehoeken, `rotors.json`, `flats.json` (hangt van de wereld af) | grotendeels om (zie stap 3); de rest open |
| Interieurs | `tools/interior-bake/*.mjs` (`scripts/bake_interiors.sh`) | de indelingsplanner en kamerbouwers, three.js | `interiors/` (hangt van de wereld af) | open |

De baker zelf (C#) leest uit `game/` alleen gegevensbestanden (`data/`, `facilities.json`), geen code.

### Buiten de bake: uitvoer staat al bevroren in git

Deze scripts draaien alleen als de maker de gegevens wil verversen; de bake en het spel lezen alleen het resultaat:
`tools/{story,life,province,ui,flat-bake,vehicle-bake,wardrobe-bake}/`, `tools/js-export-fixture.mjs` en
`data-src/*/{export,extract,*}.mjs`. Ze gaan weg als de JavaScript-game niet langer de bron van die inhoud is.

### Overig Node, buiten `bake.sh`

- De bouw van de bronwereld zelf (`desktop/build.mjs`, `scripts/world/`), ook via `play.sh`. Dat is de invoer van de
  bake en valt niet onder dit plan; het is de grootste resterende afhankelijkheid.
- CI (`godot-pakket.yml`): `npm run stage` (three.js), `aerialphoto.mjs`, `scripts/data_parts.mjs`.
- `package.sh`: `scripts/audio_diet.mjs`, alleen met `GDE_AUDIO_SMALL=1`.

## Volgorde

1. Wereld samenvoegen en grondkleur (gedaan).
2. `sign_faces.mjs` en `street_export.mjs` met `scenery_export.mjs`: regels over kaartgegevens, weinig 3D.
3. `detail_export.mjs`, per systeem: eerst het systeem in C#, dan uit de `.mjs` halen.
4. `hero_export.mjs` en `kit_export.mjs`: de modelbouwers. Vaste modellen (die niet van de plek afhangen) kunnen als
   bevroren meshbestand in git als ze klein zijn; de plaatsing wordt C#.
5. Interieurs.

Stap 3, eerste deel (byte-gelijk met `--only=pitches,squares,sea` op de provinciewereld, ook `flats.json`): `DetailPitches.cs`,
`DetailSea.cs` en het plein in `DetailParts.cs`. Vergelijken kan met `Gde.Baker detail-parts <JS-wereld> <bestand>`.

Stap 3, tweede deel (byte-gelijk met `--only=barriers,farprops,horeca,waterspots`, ook `rotors.json`):
`DetailKits.cs`, `DetailSpots.cs`, `DetailFarProps.cs` en `DetailData.cs` (namen en afzettingen overgenomen uit
`horecanamen.js` en `roadclosuresdata.js`). `DetailMap.cs` beantwoordt de kaartvragen zoals het spel dat doet: het
rooster van `spatialgrid.js`, droge kruisingen (`markDryRoad`), dubbel ingetekend water (`waterdupes.js`) en gerepareerde
slootlinten. Een volgend systeem vraagt de kaart daar.

Stap 2 tot en met 5 is veel werk: de importgraaf van elke exporter loopt door honderden modules van `game/js`.

## Bewijs per stap

Script en C#-stap draaien op dezelfde gebouwde wereld, elk in een eigen map onder `.scr`, en de uitvoer wordt
vergeleken: bestanden op hash; tegels op de uitgepakte inhoud (`raw`, `hash` in `index.json`), omdat Node en .NET
anders comprimeren; meshes op hoekpunten en kleuren. Pas daarna gaat het script weg.

Stap 3, derde deel. Vergeleken met de delen uit een hele run van het script (per deel weggeschreven), alle byte-gelijk:
landplekken en perrons (`DetailPlatforms.cs`; de perrons van de landhaltes, die `stationtravel.js` aan de kaart
toevoegt, maakt `DetailStations.cs`), parkeerterreinen (`DetailParking.cs`, met de oorknipper van three.js in
`Earcut.cs` en `facilities.json` in `DetailFacilities.cs`), garages (`DetailGarages.cs`), sluizen
(`DetailSluices.cs`), vliegvelden (`DetailAirfields.cs`), en de scheepswerf en het skatepark als bevroren model
(`DetailModels.cs`, `models/*.gdc.gz`: ze kijken niet naar de kaart). De spoordekken gaven geen driehoeken en zijn
uit het script.

Straatnaambordjes (`DetailStreetNames.cs`): welk van twee nabije einden het bord krijgt, hangt van de volgorde van de
wegen af. Het spel houdt ze in één raster: eerst de vaste stad op id, dan de overlayrijen, dan wat binnenstroomt. Met de
volgorde die het script zelf had, is de C#-uitvoer byte-gelijk. De eigen volgorde van C# komt daar niet helemaal op
uit, omdat die van het script ook afhing van wat zijn tegelcache nog vasthield (twee runs verschillen ongeveer 20
bordjes): 8741 tegen 8755 bordjes, ongeveer 230 op een andere hoek van dezelfde straat (eerder ongeveer 640).

Stap 3, vierde deel: het dak van Paddepoel, de boerenerven, de weegbrug, het carbidveld, de padelbanen en discgolf.
De vaste vormen staan per onderdeel in `models/*.gdm.gz` (een keer met de bouwers van het spel gemaakt); welke
onderdelen er staan en waar, beslist C# op de kaart (`DetailPlaces.cs`, `DetailSport.cs`). Gelijk aan een hele run van
het script (hoekpunten op twee decimalen en kleuren).

Nog in het script, met wat ervoor nodig is:

- kades (`quays`, veruit het meeste): `quaywalls.js` met `waterindex.js`, de oevers van `waterlevels.js`, het groen van
  de kaart en de brugdekken;
- sfeerlaag (`atmosphere`): `ambience3d.js` met zijn plaatsingsplan;
- seinpalen: de routes, blokken en spoorhoogte van `railway.js`;
- kaartautomaten: de plaatsing en loopbaarheid van `stationtravel.js`;
- snackautomaten: het plaatsen van de winkels (`shops.js`);
- reclameborden, plaquette en Peerd (`flavour`): de bomen van de kaart met hun opruimregel en `offStreetLevel`.

Daarna pas `detail_export.mjs` weg.

Let bij elk volgend systeem op bijwerkingen van het script op de kaart (zoals de perrons van de landhaltes):
vergelijk met een hele run, niet alleen met `--only`.

## Bewijs per stap

Script en C#-stap draaien op dezelfde gebouwde wereld, elk in een eigen map onder `.scr`, en de uitvoer wordt
vergeleken: bestanden op hash; tegels op de uitgepakte inhoud (`raw`, `hash` in `index.json`), omdat Node en .NET
anders comprimeren; meshes op hoekpunten en kleuren. Pas daarna gaat het script weg.

Landplekken (`landspots`) staan in C# (byte-gelijk met `--only=landspots`), maar zitten nog niet in de bake: in de hele
bake voegt `stationtravel.js` bij de kaartjesautomaten eerst de perrons van de landhaltes aan de kaart toe, en daarop
vervallen perronkits (834 plekken tegen 861). Ze gaan om zodra de landhaltes in C# zijn. Let bij elk volgend systeem op
zulke bijwerkingen: vergelijk ook de hele bake, niet alleen `--only`.
