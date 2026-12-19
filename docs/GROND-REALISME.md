# Grond en kaartdetail uit echte kaart- en 3D-data (#1168, #1460)

Vraag van de eigenaar: "kunnen we ook meer baseren op de echte kaart / 3D-data?" Dit document is de naslag voor de grond: de kleur
uit de luchtfoto, de verharding uit de BGT en het AHN-reliëf. Bronnen en licenties: [DATA-BRONNEN.md](DATA-BRONNEN.md). Besluit:
[ADR 0080](../.specs-fire/standards/adr/0080-grondkleur-uit-luchtfoto-in-de-tegel.md). Spec: [wereld.md](../.specs-fire/standards/wereld.md).

## 1. Wat er is (stand 19-12, branch v077-g-grond)

| Onderdeel | Bestand | Wat |
|---|---|---|
| Luchtfoto ophalen en lezen | `scripts/world/aerialphoto.mjs`, `scripts/lib/jpeg_baseline.mjs` | PDOK `2025_ortho25` op 1 m per pixel, één JPEG per tegel; `aerialPixels(bbox)` en `polygonMedianRgb(pts)` voor andere bouwstappen (dakkleur per pand) |
| Grondkleur per tegel | `scripts/world/groundcolor_bake.mjs`, `game/js/groundcolor.js` | 125 x 125 cellen van 8 m, palet van hooguit 32 kleuren met een landbedekkingsklasse, één byte per cel: BLOB `gk1` |
| In het spel | `game/js/bakedao.js`, `game/js/terrain3d.js`, `game/js/grass.js`, `game/js/tileworld.js` | dezelfde texture als het gebakken licht (r = licht, g, b, a = grondkleur), over het terrein en de grasvlakken; geen extra texture, sampler of draw call |
| BGT ophalen | `scripts/world/bgt_fetch.mjs` | wegdeel, ondersteunend wegdeel, waterdeel per tegel, compact uittreksel |
| Verharding per weg | `scripts/world/roadsurface_bgt.mjs`, `game/js/roadsurface.js` | `srf` in de wegrij: asfalt, klinkers (rood of grijs blijft de keuze van het spel), tegels, grind |
| Bewijs | `scripts/world/grond_realisme_audit.mjs`, `scripts/groundcolor_test.mjs`, `scripts/aerialphoto_test.mjs`, `scripts/roadsurface_bgt_test.mjs` | zie §4 |

### Hoe de grondkleur ontstaat

1. Masker op 1 m: gebouwen, water, wegen en spoor (met hun breedte) en losse boomkruinen tellen niet mee.
2. Per cel van 8 m (64 pixels): schaduw (helderheid onder 30) en wolk of schittering (bijna wit) eruit, dan het gemiddelde tussen
   het 20e en 85e percentiel van de helderheid. Minder dan 8 bruikbare pixels: geen kleur.
3. Klasse: uit de landbedekking van de tegel (OSM: GREEN `kind`, PARCELS `use`, WATER), anders uit de kleur (`classFromColor`):
   akker, grasland, zand, veen, klei, kwelder, wad, bos, bebouwd, water, verhard.
4. Zomer (constitutie 3): grasland en bos die grauw ogen, schuiven 45% naar zomers groen; een kale akker blijft; bijna wit buiten
   verharding en zand geldt als wolk, nooit als sneeuw.
5. Egaliseren binnen een klasse (3 x 3), dan median cut per klasse naar hooguit 32 kleuren.
6. In het spel groeit een kleur 4 cellen (32 m) een lege cel in (onder een gebouw of weg ziet niemand de grond), zodat de lineaire
   filter aan een veldrand niet naar zwart trekt.

Privacy (constitutie 4): er gaat geen pixel in een tegel, alleen gemiddelden per 64 m² en een klasse; op 1 m per pixel zijn personen
en kentekens niet te herkennen.

### Waarom de verharding uit de BGT en niet uit de foto

Gemeten op de 58 stadstegels (mediane kleur langs de as): hoofdwegen (asfalt) helderheid p50 147, woonstraten p50 147, woonerven
p50 159; r - b 8 tegen 13 tegen 15; rode fietspaden r - g ~ -2. Asfalt en klinkers zijn op 1 m per pixel niet uit elkaar te houden
en rood fietspadasfalt is nauwelijks rood: een fotoregel zou meer fout dan goed doen. De BGT zegt het wel (`fysiek_voorkomen`).

## 2. Wat de coördinator draait (wereldbouw)

De caches staan buiten git en blijven staan. Stand 19-12 in `.claude/worktrees/integratie-0.74/data/cache/` (gitignored):

| Cache | Stand | Commando (hervatbaar) |
|---|---|---|
| `luchtfoto/2025_ortho25/1m` | alle 2.994 tegels (591 MB) | `node scripts/world/aerialphoto.mjs --fetch --province` (~20 min van leeg) |
| `bgt/<laag>/<tegel>.json.gz` | **klaar**: 155 van 155 blokken, 0 mislukt, 1.611.319 objecten, 2.994 tegels x 14 lagen, 354 MB (3,77 GB gedownload, 31 min) | `node scripts/world/bgt_bulk.mjs --world=<wereld> --dir=<cache> --jobs=3` |
| `groundcolor/2025_ortho25` | 2.936 tegels, voorgebakken op de wereld van integratie-0.74 (een tegel met dezelfde vorm komt uit de cache) | de stage, of `groundcolor_bake.mjs` |

De downloads van 19-12 (BGT-bulk PID 28860, log `integratie-0.74/data/cache/bgt_bulk.log`; luchtfoto PID 20164, log
`luchtfoto_fetch.log`) zijn klaar; de luchtfoto meldt alleen fouten voor de overlaysleutels `o…` (geen RD-tegel, onschuldig).

De stage (`cd desktop && npm run stage`, ook met `GDE_PREBUILT_WORLD`) doet daarna zelf `groundcolor_bake.mjs` op de gekopieerde
wereld (stap `bakeGroundColor` in `desktop/build.mjs`, vóór het terreinbakken), met wat er dan is: een tegel zonder foto krijgt geen
grondkleur, een tegel zonder BGT houdt zijn OSM-wegdek en geen BGT-hekken. ~0,7 s per tegel zonder cache (de provincie ~35 min de
eerste keer; gemeten 27 min voor 2.936 tegels met BGT), daarna uit de cache (`GDE_GROUNDCOLOR_CACHE`, anders `data/cache/groundcolor`
van de checkout die de stage draait: in integratie-0.74 staat hij al gevuld). Los op een bestaande wereld:

```text
node scripts/world/groundcolor_bake.mjs --world=<map> [--city] [--no-city-bgt]     idempotent; --plan telt alleen
node scripts/world/grond_realisme_audit.mjs --world=<map> --base=<wereld vóór de bak> --ahn=data/world/ahn --osm=data/cache/province [--require-bgt=0.95]
```

- `GDE_AERIAL_DIR`, `GDE_BGT_DIR`, `GDE_GROUNDCOLOR_CACHE` wijzen de caches aan (standaard `data/cache/...` van de checkout die de
  stage draait). De gebouwbouw (dakkleur) leest dezelfde luchtfoto's.
- `GDE_GROUNDCOLOR=0` slaat de stap over. Zonder cache meldt de stage "skipped" en blijft de wereld zoals hij was.
- **Eerste start (ook web):** de grondkleur gaat standaard alleen in de streamende **provincietegels**; de 58 gepinde stadstegels
  krijgen hem alleen met `GDE_GROUNDCOLOR_CITY=1` (~6 kB per tegel, ~0,35 MB). Hun wegdek en hekken uit de BGT krijgen ze wel
  standaard: gemeten +52 kB (+0,7%) op de 7,6 MB van de stad. `GDE_BGT_CITY=0` laat ook dat weg.

### Wat er uit de BGT in de wereld komt

| BGT-laag | In het spel | Waar |
|---|---|---|
| wegdeel (fysiek voorkomen, plus-fysiek voorkomen) | wegdek per weg: asfalt, klinkers (gebakken: rood, beton: grijs), tegels, grind | `srf` in de wegrij, `roadsurface.js` |
| begroeid / onbegroeid terreindeel, ondersteunend wegdeel (berm, trottoir), ondersteunend waterdeel (oever) | klasse van de grondkleur per 8 m (bouwland, grasland, bos, zand, verhard) boven OSM | `gk1` |
| scheiding, type hek (lijnen) | gemapte hekken (zoals een OSM-hek), niet door huizen, over spoor of dubbel met een OSM-hek | FURNITURE `{ k: 'fence', bgt: 1 }` |
| waterdeel, ondersteunendwaterdeel, overbruggingsdeel, kunstwerkdeel, tunneldeel, vegetatieobject, paal, straatmeubilair, overigescheiding | nog niet: ze staan in het uittreksel voor een volgende stap | - |

## 3. Gemeten (19-12)

| Maat | Waarde | Hoe |
|---|---|---|
| Grondkleur per tegel, ruw | tot 15.755 B (= de grens `GC_MAX_BYTES`: versie, 32 kleuren, 15.625 cellen) | `groundcolor_bake.mjs` |
| Hele provincie gebakken (19-12, wereld van integratie-0.74, alle foto's en BGT) | 2.936 tegels met grondkleur, 62.468 wegrijen met BGT-verharding, 10.363 BGT-hekken | `groundcolor_bake.mjs`, 27 min |
| Wereld vóór / na | 67,8 MB -> **82,5 MB** in de pakketten (**+21,7%**; stad 7,6 MB +0,7%, de rest in de streamende provincie); 81 -> ~96 MB op schijf | `grond_realisme_audit --base` |
| Per tegel | gemiddeld 22,6 -> 27,5 kB, max 336 -> 338 kB | `grond_realisme_audit` |
| Openen van een tegel in node (inflate + decodeBlob + groundColorRgb) | gemiddeld 2,3 ms (was ~1,1 ms zonder grondkleur), max 80 ms (de grootste stadstegel, die al zo groot was) | `grond_realisme_audit` |
| Geheugen | het venster: 512 x 512 x 4 B = 1 MB (was 262 kB); per tegel 47 kB tijdelijk voor de kleur | `bakedao.js` |
| GPU-upload | de hele texture (1 MB) bij elke tegel die binnenkomt of wegvalt (was 262 kB) | niet gemeten in het spel |
| Kleur per klasse tegen de foto (40 tegels) | gemiddeld 0,2-1,0 RGB afwijking, slechtst 2,6 (grens 14) | `grond_realisme_audit` |
| Klassen (km²) | grasland 1.488, akker 992, verhard 117, bos 89, kwelder 28, zand 14, klei 10 | `grond_realisme_audit` |
| Fietspad in de tegels (OSM) tegen de BGT, hele provincie | 1.756 km tegen 1.954 km (BGT-oppervlak / 2,5 m), verhouding 0,90 | `grond_realisme_audit` |
| BGT-dekking | 2.994 van 2.994 landtegels met alle 14 lagen (100%) | `grond_realisme_audit --require-bgt=0.95` |
| Dijken (AHN tegen spel) | 99 dijken staan in de AHN 1 m+ boven hun lage kant; 98 (99%) halen in het spel minstens de helft, mediane verhouding 0,88 | `grond_realisme_audit --ahn --osm` |

Grenzen in de audit (geen bestaande test had een tegelgrootte-grens): grootste tegel `TILE_MAX_LEN` 420 kB (was 336 kB), groei van
de wereld hooguit 50%, kleur per klasse hooguit 14 RGB van de bron.

## 4. Hoogte (AHN) en de twee harde fouten van terrain_hoogte_audit

De fixes van v075-fix-wereldtests (`f06b2136c`, `7a9f5da18`) zitten in deze branch. Met `rebuild_packs.mjs` zijn de pakketten rond
de gemelde punten opnieuw gebouwd (321 tegels, 21 min) en `terrain_hoogte_audit` erop gedraaid:

- weg: de voeg van 5,7 m op (12961, 7160) (service), de helling van 87% en de lage brug van de N355 Friesestraatweg;
- over: de sprong van 4,8 m en de voeg van 1,8 m op de A28 Julianaweg (-67, 2380): die liggen in **stadstegels**, die `rebuild_packs`
  niet opnieuw bouwt; pas na een volledige wereldbouw te zien. En een helling van 53% op de N46 Eemshavenweg (14330, -22518), in een
  pakket dat niet is herbouwd.

Dijken, wierden en terpen staan in het spel als reliëf (`relief.mjs`) en volgen de AHN goed (§3). Nog niet gedaan: kades, greppels en
taluds op vol detail (de AHN-rasters zijn 25 m en 10 m), en de water-landovergang bij kust en wad.

## 5. Wat niet af is

- BGT-vlakken als eigen geometrie: trottoirs, fietspaden, parkeervakken en bermen zijn nu alleen klasse en kleur per 8 m (te grof
  voor een stoep van 2 m); een eigen vlakkenlaag in de tegel vraagt een tekenpad (draw calls) en is niet gedaan.
- Sloten en greppels met hun echte breedte (BGT waterdeel): de waterrijen komen uit OSM; ze vervangen raakt water-, boot- en
  wateraudits en is niet gedaan. Het uittreksel staat klaar.
- Wegmarkering, perceelgrenzen (BRK, zonder eigenaren) en muren, hagen en palen uit de BGT; Top10NL.
- AHN-detail voor kades, greppels en taluds, en de overgang van water naar land aan de kust.
- Niet in beeld gezien: geen Electron of browser in deze opdracht. De shaderwijziging (terrain3d.js) is alleen op syntax en met de
  tests van de pure delen gecontroleerd; de kleur over terrein en gras, de klinkerkleur en de BGT-hekken moeten in een beeldrun
  worden bekeken.
- `prop_conflict_audit` op een wereld met de BGT-hekken (vensters buiten de BGT-dekking van dat moment): geen verschil met de basis
  op de hekken; de echte toets is de releasegate op de nieuwe wereld.
