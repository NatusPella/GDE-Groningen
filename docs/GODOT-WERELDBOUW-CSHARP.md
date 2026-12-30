# De wereldbouwer in C#

Doel (eigenaar, 28-12, vóór 0.75.0): de bronwereld van de Godot-versie komt uit C#, met dezelfde uitvoer als
`desktop/build.mjs` + `scripts/world/` + `game/js`. Besluit: [ADR 0119](../.specs-fire/standards/adr/0119-wereldbouwer-in-csharp.md).
Code: `godot/tools/Gde.WorldBuilder`. De provinciestap van de wereldbouw draait sinds P11 in C#
(`build-province`, aangeroepen door `desktop/build.mjs`); de stad en de proefstrook nog niet. De bake daarna (ADR 0112) staat in [GODOT-BAKE-ZONDER-JS.md](GODOT-BAKE-ZONDER-JS.md).

## Inventaris

De bouwketen (`desktop/build.mjs` → `packWorld`): `pack_tiles.mjs` (stad) → `build_corridor.mjs` (proefstrook, `c*`-pakketten)
→ `build_province.mjs` (provincie, `v*`-pakketten, `index-provincie.json`, merge van de overlays) →
`groundcolor_bake.mjs` → `bake_terrain.mjs` (`terrain.bin`; het Godot-spel leest die niet, dus niet porten).

Importafsluiting van de drie bouwers: **167 bestanden, 36.586 regels**. Daarin zit veel dat alleen wordt meegeladen
(spelmodules die een helper delen); wat echt rekent staat hieronder in de pakketten, ruwweg 18.000 regels.
`groundcolor_bake.mjs` is al om (`Gde.Baker/GroundColourBake.cs`).

**three.js:** in de drie bouwers niet (geen import in de afsluiting van de rekenmodules; `pixelart3d.js` en
`top5000.js` worden alleen zijdelings meegeladen en `scripts/node3d.mjs` vangt dat op). Alleen `bake_terrain.mjs`
(`terrain3d.js`) bouwt er geometrie mee, en dat hoeft niet.

**Brondata** (alleen lezen): `data/cache/province*` (OSM), `data/world/{3dbag*, building_attrs, bag_pand,
rijksmonumenten}.json.gz`, `data/world/{ahn, ahn_chm, corridor}`, `data/cache/{brp, bgt, luchtfoto}`,
`data/{ommeland_raw, facilities_raw}.json.gz`, `game/{stad, mapextras}.json` en andere JSON onder `game/`.

## Valkuilen tegenover .NET

| Punt | JavaScript (V8) | .NET | Oplossing |
|---|---|---|---|
| `sin`, `cos`, `atan2` | fdlibm | C-bibliotheek, soms 1 ulp anders | `Js/FdLibm.cs`; voor `exp`, `log`, `pow`, `tan`, `acos`: eerst meten met `verify-math` |
| `Math.hypot` | geschaalde som | ontbreekt / `Sqrt` geeft andere bits | `JsMath.Hypot` |
| `Math.round` | half omhoog | naar even | `JsMath.Round` |
| getallen als tekst (JSON, sleutels) | ECMAScript | andere notatie bij grote en kleine | `Js.Num` |
| volgorde van velden | invoegvolgorde (gehele sleutels eerst) | `Dictionary` belooft niets | `Row = OrderedDictionary`; kolom- en stringvolgorde bepalen de bytes |
| `Map`/`Set` | invoegvolgorde | `HashSet`/`Dictionary` niet | lijst naast de set waar de volgorde de uitkomst raakt |
| `sort` | stabiel; zonder vergelijker op tekst | `List.Sort` is niet stabiel | `OrderBy` (stabiel) en `StringComparer.Ordinal` |
| `-0` | `Object.is` onderscheidt, tekst is `"0"` | `0.0 == -0.0`, sleutel hetzelfde | in `Gdt` apart behandeld |
| waarheid | `0`, `""`, `NaN` zijn onwaar | alleen `bool` | `Js.Truthy`, expliciet `!= 0` |
| regex `\d`, `\s`, `$`; `trim` | smaller, resp. met U+FEFF | breder | `[0-9]`, `\z`, `Js.Trim` |
| `parseInt`, `parseFloat` | voorvoegsel | hele tekst | `Js.ParseInt`, `Js.ParseFloat` |
| parallel bouwen | n.v.t. (één draad) | gid's en strings hangen aan de volgorde | rekenen mag parallel per pak, schrijven en gid's in de JS-volgorde |
| `deflate`, `gzip` | zlib niveau 9 | andere bytes | vergelijken op de uitgepakte inhoud (`raw`, `hash`) |

## Harnas

`godot/tools/Gde.WorldBuilder` (Verify.cs en `reference/reference.mjs`, dat de echte JavaScript-modules draait):

```bash
dotnet build -m:1 godot/tools/Gde.WorldBuilder -c Release
B="dotnet godot/tools/Gde.WorldBuilder/bin/Release/net10.0/Gde.WorldBuilder.dll"
$B verify-tiles <gebouwde wereld>                  # elke tegel lezen en opnieuw schrijven: zelfde bytes en hash
node godot/tools/Gde.WorldBuilder/reference/reference.mjs math .scr/math.txt && $B verify-math .scr/math.txt
node .../reference.mjs features .scr/c0_0.jsonl <province.json.gz> <c0_0.json.gz> [--plain]
$B verify-features <province.json.gz> <c0_0.json.gz> .scr/c0_0.jsonl [--plain]
# met de echte bronnen (BAG, monumenten, dakkleur, BRP): --real achter de referentie, en
$B verify-features ... --real data/world <data/cache/brp/brp_gewassen.json.gz>
# terrein (GDE_DATA_ROOT: de repo met data/world/ahn)
node .../reference.mjs terrain .scr/terrain.txt <c0_0.json.gz> && $B verify-terrain <data/world/ahn> <c0_0.json.gz> .scr/terrain.txt
```

Gemeten op 28-12, overal 0 verschillen: rekenfuncties (200.000 invoeren); tegelformaat (2.995 tegels, 173 MB);
rijen uit OSM op alle 95 pakketten van provincie en Drenthe (754.125 rijen, verzonnen bronnen) en op `c0_0` en
`c-1_0` met de echte bronnen; terrein en reliëf op 2.978 rasters, het masker op 62 rasters met verzonnen perrons,
overwegen en hoogteprofielen.
Water (P6) en bomen (P9, met de echte vrij te houden plekken en het echte kroonmodel; het bedekte deel van de stad is
verzonnen) op alle 88 provinciepakketten, de kronen op alle 2.979 tegels van het model. `verify-water`, `verify-canopy`
en `verify-trees` horen bij `reference/water.mjs` en `reference/trees.mjs`.

P5 (afleiden per pak) vergelijkt de invoer en de uitvoer van `deriveFeatures`, de spannen over de pakranden,
`clearPackTrees` en `dropStaleBoxes` (map per pak, met de 3D BAG van deze repo):

```bash
node .../reference/derive.mjs .scr/p5 <data/cache/province> <data/cache/province-drenthe> [--packs=0_0,-1_0]
$B verify-derive .scr/p5
```

Gemeten op 28-12 op alle 88 pakken van provincie en Drenthe: 751.632 rijen, 48 wegen over een pakrand, 0 verschillen.

`waterdupes.js` en `bridgefixes.js` gebruikt alleen het spel en de audits, niet de bouw; ze zijn niet om.
`repairRibbonRing` en `waterPolyIn` (`waterlevels.js`) staan voor P5 in `Derive/Geo2.cs`. Voor P11: `features()`
(`build_corridor.mjs`: relaties, `cutIslands`, `ribbon`, `dropDuplicateBridges`) levert de invoer (`PackFeature`).

Hoogteprofielen (P7) hebben een eigen referentie; die schrijft per pak de invoer en elke stap weg:

```bash
node godot/tools/Gde.WorldBuilder/reference/profile.mjs .scr/profile.jsonl <c0_0.json.gz> [meer pakken]
$B verify-profile .scr/profile.jsonl
```

Vergeleken per stap: dubbele bruggen, provincieprofiel (ook over pakgrenzen), de oplosser van de stad (brugpinnen,
busbanen, paden), spoorprofiel, ringweg, spoorkuilen en dekterrein. Kruisingen, perrons, busbanen en terrein in die
referentie zijn verzonnen; de wegen en sporen zijn echt. De auditrapporten (`auditSeams`, `auditBridges`, de
spooraudit) en de runtime-hoogtevraag van `elevation.js` zijn niet overgezet. `Profile/ProvinceProfile.cs` heeft een
eigen kopie van vier waterpeilconstanten en het hoofdvaarwegpatroon uit `waterlevels.js` (die van P6 kunnen ze vervangen).

Zonder `--plain` verzint de referentie (en C# precies zo) BAG-gegevens, monumenten, dakkleuren en graslanden uit de
plattegrond, zodat elke tak van de regels loopt.

P10, eerste deel (windmolens, hoogspanningsmasten, de wegenranden met hoofdwegketens, `edgeFromOsm`, `borderLines` en
`railLines`; de stadsdekking en het stadsspoor zijn in de referentie nagemaakt). Gemeten op 29-12: alle pakken
voor de masten en molens, twee pakken (14.247 wegen) voor de randen, ketens, spoorlijnen, overwegen, het wegennet en het kruispuntmodel (6.631 knopen), 86.326 regels,
0 verschillen:

```bash
node .../reference/nets.mjs .scr/nets.txt <data/cache/province> <data/cache/province-drenthe>
$B verify-nets .scr/nets.txt <data/cache/province> <data/cache/province-drenthe>
```

P12 (de stad, `City/`) en de rest van P10. Vergeleken op de echte stadstegels, zonder toleranties:

```bash
# GDE_PROVINCE_SRC: <repo met data>/data/cache/province; maakt ook .scr/p12/layers.json (enkele minuten)
node godot/tools/Gde.WorldBuilder/reference/city.mjs .scr/p12 && $B verify-city .scr/p12/city.txt .
node .../reference/corridor.mjs <repo met data> .scr/p12/corridor.txt && $B verify-corridor .scr/p12/corridor.txt <repo met data>
node .../reference/province_map.mjs .scr/p12/city.txt .scr/p12/map && $B verify-province-map .scr/p12/city.txt .scr/p12/map .scr/p12/map-cs
node .../reference/cityroutes.mjs <gebouwde wereld> .scr/p12/city.txt .scr/p12/routes.txt && $B verify-city-routes .scr/p12/routes.txt .
node scripts/world/build_wegwijzers.mjs --world=<gebouwde wereld> --out=.scr/p12/ww && $B verify-wayfinding <gebouwde wereld> .scr/p12/ww/wegwijzers.json.gz
```

Gemeten op 30-12, alle met 0 verschillen: de stad per stap (dekking, wegen knippen en scheiden, stadsspoor, profielen met
perrons, opruimen met gemeentedata, handwerk uit `mapextras.json`; 260.231 regels), de proefstrook (619 tegels), de
basiskaart (82.975 objecten uit de stad, pixels gelijk; de PNG's zelf zijn anders gecomprimeerd), de stadslijnen
(40 spoorlijnen) en de wegwijzers (9.639 borden). De lagen uit de provinciebouw (`CityBuild.Layers`) zijn niet
vergeleken: die invoer komt uit P11.

Het inpakken is ook om (`City/CityMap.cs`, `CityHeights.cs`, `CityElevation.cs`, `CityPois.cs`, `CityPack.cs`): `build` en
`writeWorld` van `pack_tiles.mjs` met de afleiding van `new GameMap`. Gemeten op 30-12 op de hele stad: 58 tegels en de
globale blob byte voor byte gelijk, en `index.json` gelijk op de gecomprimeerde lengtes, posities en pakbestandsnamen na
(.NET comprimeert anders dan zlib; `raw` en `hash` zijn gelijk).

```bash
# data.json is de stad na loadCityDataLaag (enkele minuten); <repo met data> heeft data/world (3dbag, AHN, dakkleur)
GDE_DATA_ROOT=<repo met data> node godot/tools/Gde.WorldBuilder/reference/citypack.mjs .scr/p12/pack
$B verify-city-pack .scr/p12/pack . <repo met data>/data/world
```

Niet om, omdat de bouw het niet gebruikt: `lanes.js` (rijstroken: `lanetaper.js`, `roadsurface.js`, `vehicle.js`, alleen
tijdens het spelen), `furniture.mjs` (alleen de plaatsingsaudit en zijn test), de dakvlakken van `roofwings.js`
(`wingFaces`, de tekenkant) en de kamers van `museumplan.js` en `interieurplan.js` (de game rekent ze bij het laden uit).
Niet om, hoewel de JavaScript-bouw het kan vragen: het gebakken licht (`bakedao.js`, alleen met `GDE_BAKE_AO=1`).
`rampartsynth.js` (de wal van Vesting Bourtange) staat in `City/Rampart.cs`.

Sinds P13 draait de hele bouw in C#: `build-world` maakt eerst de stad (`Province/CityStage.cs`: de lagen uit de
provinciebouw voor de stadstegels, de hele wegen, `CityBuild.Assemble` en `CityPack`) en dan de provincie.

De bouwgegevens van de stad staan in `godot/data-src/city/` (`landmarks.json` en `interiors.json` komen uit de game met
`export_landmarks.mjs`), de voorzieningen, winkelplekken en jachthavens in `godot/data-src/places/` en de echte
verkeersborden in `godot/data-src/scenery/`; het JavaScript-spel krijgt ze bij het klaarzetten (`desktop/build.mjs`,
`scripts/lib/gamedata.mjs`). `stad.json`, `mapextras.json` en `vliegplekken.json` staan nog in `game/`, omdat de
JavaScript-game ze zelf leest (`City/DataFiles.cs` kijkt eerst in `data-src/city`).

Elk volgend pakket voegt een soort referentie toe: een JSONL met de uitvoer van de JavaScript-functie op echte
pakken. Het eindbewijs is `verify-world <referentiewereld> <C#-wereld>` (te bouwen in P11): per tegel, per laag en per
rij, met de eerste afwijkende kolom; de globale bestanden op JSON-waarde. **Toleranties: geen.** Als er een nodig
blijkt, komt hij hier met laag, kolom, grootte en oorzaak.

Let op bij de referentiewereld: die moet van dezelfde brondata en dezelfde commit van `game/js` komen als de
C#-bouw; een oudere gebouwde wereld bewijst alleen het formaat.

## De wereld bouwen (P11 en P13)

```bash
godot/scripts/build_world.sh [--out=<map>]   # build-world en de grondkleur, naar godot/data/bron
$B build-world --out <wereld> --terrain [--flat] [--no-fill] [--root <repo>]
$B build-province --out <wereld met de stad> --city <wereld>/index.json --terrain
$B verify-world <referentiewereld> <C#-wereld>
```

`Gde.Baker ground <wereld>` zet daarna het wegdek en de hekken uit de BGT in de tegels en de grondkleur uit de
luchtfoto in die van de provincie (was `groundcolor_bake.mjs`); de gepinde tegels krijgen hun kleur bij het
samenvoegen. `desktop/build.mjs` en `world-build.yml` roepen dezelfde twee stappen aan.

`build-province` doet wat `build_province.mjs`, `merge_overlays.mjs` en `bezit_index.mjs` deden (`Province/`):
de tegels, de basiskaart (`provmap/`), de globale bestanden, de bewegwijzering, de samenvoeging van de overlays in
de stadstegels en de bezit-index. Onder `game/` leest de bouw alleen nog `stad.json` en `mapextras.json`, die de
JavaScript-game ook zelf leest (`vliegplekken.json` en `cityroutes_src.json` staan in `godot/data-src/world/`).

Niet overgezet: de proefstrooklaag van `build_corridor.mjs` (het Godot-spel leest hem niet), het gebakken licht
`ao1` (`GDE_BAKE_AO`; de Godot-baker rekent zelf, `GroundCover.cs`, dus een wereld uit C# heeft dat blok niet), de
oude boomhaak (`--bomen-oud`), `--zonder-ahn-bomen` en de debuguitvoer `GDE_TREEDBG`. Ook niet: het
terreinbestand `terrain.bin` (`bake_terrain.mjs`; alleen het JavaScript-spel leest het, `desktop/build.mjs` bakt het
daarvoor nog) en de dataophalers (`extract_province.py`, `bgt_fetch.mjs`, `aerialphoto.mjs`), die niets uit `game/`
nodig hebben om hun cache te vullen.

Gemeten op 30-12 op de hele kaart (provincie en Drenthe, echte bronnen, met reliëf, zonder `GDE_BAKE_AO`):
`verify-world` tegen `build_province.mjs` op dezelfde stadswereld en brondata gaf 58 stadstegels (waarvan 42 met een
samengevoegde overlay), 3.002 provincietegels, 7 globale bestanden en 71 kaarttegels, **0 verschillen**. De
tellingen in `stats` van de index worden niet vergeleken. De stadswereld kwam uit een eerder gebouwde versie (overlays
al samengevoegd); `--flat` en `--no-fill` zijn niet vergeleken. De bouw duurde 24 minuten (JavaScript 53 minuten,
op een drukke pc).

Gemeten op 30-12 met `build_world.sh` en daarna `bake.sh`, met `game/js` weggehaald: beide slaagden zonder
waarschuwingen van de baker (3.026 tegels in een index). Tegen de JavaScript-bouw van dezelfde brondata (`pack_tiles.mjs`,
`build_province.mjs`, `groundcolor_bake.mjs`): 58 stadstegels, 3.002 provincietegels, 7 globale bestanden en 71
kaarttegels. Het enige verschil in waarden is het teken van nul in `z`: in 24 stadstegels geeft JavaScript 94 keer
`-0` (80 in de hoogteprofielen van wegen, 14 in het spoor) waar C# `0` geeft. `verify-world` meldt dat als 25
verschillen ("same values"; de 25e is de ingepakte lengte van het globale blok, dat uitgepakt gelijk is). De
wereldbouw in C# duurde 36 minuten, die in JavaScript 82 minuten (drukke pc).

## Pakketten

Elk pakket is een eigen map of bestand onder `Gde.WorldBuilder`, met een eigen `verify-`commando. Regels staan in de
genoemde bestanden; neem getallen en volgorde letterlijk over.

| # | Pakket | Bronbestanden | Hangt af van | Stand |
|---|---|---|---|---|
| P1 | tegelformaat, hash | `gdt.js` | - | om (`Tiles/Gdt.cs`) |
| P2 | projectie, raster van tegels, rekenen zoals V8, JSON | `rdnew.js`, `rng.js` | - | om (`Geo/`, `Js/`) |
| P3 | rijen uit OSM: wegen, dubbelbaan, gebouwen, water, spoor, groen, percelen, kaartmeubilair, water bij kruisingen, buren | `worldbuilder.js`, `buildingheights.js` (zonder `pitchedFits`), `buildingcap.js`, `buildingtype.js`, `roadrules.js` (parsers), `streetfurniture.js` (`mappedFrom*`) | P2 | om (`Build/`) |
| P4 | BAG, monumenten, dakkleur, BRP | `bag3d.mjs`, `brp_gewas.mjs` | P2 | om (`Sources/`) |
| P5 | afleiden per pak: voetafdrukken van de weg, overkappingen, dakstappen, doorgangen, versmallen, waterwegen en sloten, bomen van de baan | `derive_tiles.mjs`, `derive.js`, `passages.js`, `road_facades.mjs`, `road_streetspace.mjs`, `building_clearance.mjs`, `placement_audit.mjs` (`waterIndex`, `wetFraction`), `tegel_schoon.mjs`, `treeclear.js`, `spatialgrid.js`, `util.js`, `polygon.js` | P3 | om (`Derive/`) |
| P6 | waterpeilen en soorten: het deel dat de bouw gebruikt (lichamen, soort, peil, diepte, vaarklasse, slootlinten, randindex) | `waterlevels.js`, `waterindex.js` | P3 | om (`Water/`); vragen van het spel (boten, vrije ruimte, vaarpunten) blijven buiten de bouw |
| P7 | hoogteprofielen van wegen, spoor en bruggen | `province_profile.mjs`, `profile.mjs`, `railprofile.mjs`, `roadprofile.js`, `bridgededupe.mjs`, `bridge_audit.mjs`, `ring_elevation.mjs`, `road_seams.mjs`, `elevation.js`, `deckterrain.js`, `railvalley.js` | P3 | om (`Profile/`) |
| P8 | terrein: AHN-rasters en masker | `terrain.mjs`, `relief.mjs`, `reliefmask.mjs`, `terrainraster.js` | P2 | om (`Terrain/`) |
| P9 | bomen volgens regels; meubilair volgens regels maakt het spel zelf en staat niet in de tegels | `builderhooks.js`, `greenery.js`, `treeplacement.js`, `canopy_trees.mjs`, `greenery.mjs` (`gameplayClearings`) | P3 | om (`Trees/`); zonder de meetvariant `--bomen-oud` |
| P10 | netwerken en de globale laag | `junctions.js`, `junction_tiles.mjs`, `navgraph.js`, `roadgraph.js`, `wayfinding.js`, `stad_spoor.mjs` (overwegen), `worldedge.js`, `cityroutes.mjs`, `farprops.mjs`, `corridor.mjs`, `province_map.mjs` (PNG) | P3, P7 | om (`Nets/`, `City/`): windmolens en masten, de bouwhelft van `navgraph.js`, kust en landsgrenzen, spoor buiten de stad, kruispuntmodel, overwegen, wegennetbestand, wegwijzers, `province_map.mjs`, `corridor.mjs`, het stadsspoor en de stadslijnen (`cityroutes.mjs`, `corridorrail.js`) |
| P11 | tegels en de provincie samenstellen, `index*.json`, `verify-world` | `build_corridor.mjs`, `build_province.mjs`, `merge_overlays.mjs`, `poilagen.mjs`, `poisections.js`, `bezit_index.mjs`, `bakedao.js` | P4-P10 | om (`Province/`), zonder de proefstrooklaag, `poilagen.mjs`/`poisections.js` (alleen de stad, P12) en `bakedao.js` |
| P12 | de stad | `pack_tiles.mjs`, `stad_laag.mjs`, `stad_cache.mjs`, `stad_file.mjs`, `citycover.mjs`, `stad_wegen.mjs`, `stad_na.mjs`, `gemeente_meubilair.mjs`, `furniture.mjs`, `mapdata.js`, `museumplan.js`, `roofwings.js`, `perrons.mjs`, `lanes.js`, `corridorrail.js` | P5-P10 | om (`City/`): dekking, stadswegen, spoor, perrons, profielen, opruimen, gemeentedata, handwerk en inpakken met de afleiding van `mapdata.js`; aangesloten op de lagen uit de provinciebouw (`Province/CityStage.cs`) |
| P13 | omschakelen: `bake.sh`, `play.sh`, `godot-pakket.yml` bouwen met C#; Baker gebruikt `Gde.WorldBuilder` voor tegels en `JsMath` | `desktop/build.mjs` (`packWorld`) | alles | om: `build_world.sh`, `bake.sh`, `play.sh`, `desktop/build.mjs` en `world-build.yml`; de baker houdt zijn eigen tegellezer en `JsMath` |

P5 en P6 kunnen nu tegelijk. `3dbag_province.json.gz` en de AHN-cache zijn groot: lees ze als stroom.
