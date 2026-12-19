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

Volgorde, eenmalig per machine (de caches staan buiten git en blijven staan):

```text
node scripts/world/aerialphoto.mjs --fetch --province      ~3.000 tegels, ~1,3 GB, ~20 min (4 verzoeken tegelijk); hervatbaar
node scripts/world/bgt_fetch.mjs --fetch --city             58 tegels x 3 lagen, ~16 MB, ~15 min (gemeten); alleen nodig met GDE_GROUNDCOLOR_CITY=1
```

De stage (`cd desktop && npm run stage`, ook met `GDE_PREBUILT_WORLD`) doet daarna zelf `groundcolor_bake.mjs` op de gekopieerde
wereld (stap `bakeGroundColor` in `desktop/build.mjs`, vóór het terreinbakken): ~0,7 s per tegel zonder cache (de provincie ~35 min
de eerste keer), daarna uit `data/cache/groundcolor` (~2 s voor 100 tegels). Los op een bestaande wereld:

```text
node scripts/world/groundcolor_bake.mjs --world=<map> [--city]     idempotent; --plan telt alleen
node scripts/world/grond_realisme_audit.mjs --world=<map> --base=<wereld vóór de bak> --ahn=data/world/ahn --osm=data/cache/province
```

- Een gedeelde cache: zet `GDE_AERIAL_DIR` en `GDE_BGT_DIR` op één map, zodat de gebouwbouw (dakkleur) en de grondbouw niet twee keer
  downloaden. De 99 tegels van deze sessie staan in `.claude/worktrees/v077-g-grond/data/cache/luchtfoto` en `.../data/cache/bgt`.
- `GDE_GROUNDCOLOR=0` slaat de stap over. Zonder cache meldt de stage "skipped" en blijft de wereld zoals hij was.
- Standaard alleen de **provincietegels** (die streamen). De 58 gepinde stadstegels laadt het spel bij de start, ook de webversie;
  die zouden ~6 kB grondkleur en ~1 kB verharding per tegel krijgen (~0,4 MB bij de eerste start). Alleen met
  `GDE_GROUNDCOLOR_CITY=1` (besluit van de coördinator/eigenaar; dan ook `bgt_fetch.mjs --fetch --city`).

## 3. Gemeten (19-12)

| Maat | Waarde | Hoe |
|---|---|---|
| Grondkleur per tegel, ruw | tot 15.755 B (= de grens `GC_MAX_BYTES`: versie, 32 kleuren, 15.625 cellen) | `groundcolor_bake.mjs` |
| Grondkleur per provincietegel, gecomprimeerd | gemiddeld +5,1 kB (min 2,6, max 7,4) | 41 provincietegels, oude tegellengte tegen nieuwe |
| Wereld vóór (integratie 0.74) | 67,8 MB in de pakketten (stad 7,7 + provincie 60,1); 81 MB op schijf met `terrain.bin` en de rest | `grond_realisme_audit --base` |
| Wereld na (geschat, hele provincie) | +2.936 x 5,1 kB = +15 MB: ~83 MB in de pakketten (+22%); per provincietegel gemiddeld 20,5 -> 25,6 kB | extrapolatie van de steekproef |
| Gemeten op de steekproef | 99 tegels met grondkleur (58 stad met `--city` + 41 provincie): 67,8 -> 68,4 MB | `grond_realisme_audit` |
| Openen van een tegel in node (inflate + decodeBlob + groundColorRgb) | gemiddeld 1,1 ms, max 58 ms (de grootste stadstegel; dat was er al) | `grond_realisme_audit` |
| Geheugen | het venster: 512 x 512 x 4 B = 1 MB (was 262 kB); per tegel 47 kB tijdelijk voor de kleur | `bakedao.js` |
| GPU-upload | de hele texture (1 MB) bij elke tegel die binnenkomt of wegvalt (was 262 kB) | niet gemeten in het spel |
| Verharding uit de BGT (stad, `--city`) | 10.017 wegrijen (alle tegels, dubbel over randen geteld) | `groundcolor_bake.mjs` |
| Fietspad in de tegels (OSM) tegen de BGT | 209 km tegen 265 km (BGT-oppervlak / 2,5 m), verhouding 0,79 | `grond_realisme_audit` |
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

- BGT-detail in de wereld zelf: trottoirs, fietspaden, parkeervlakken en bermen als eigen vlakken, sloten en greppels met hun echte
  breedte, wegmarkering (zebrapaden, haaientanden, stopstrepen), perceelgrenzen en erfafscheidingen (BGT `scheiding`, BRK-percelen
  zonder eigenaren). Het ophalen kan (`bgt_fetch.mjs`, ook `--collections`), de afleiding niet. BGT voor de hele provincie is zwaar:
  ~10 MB GeoJSON per 1000 wegdelen, ~24 s per pagina.
- Top10NL: niet gebruikt.
- Niet in beeld gezien: geen Electron of browser in deze opdracht. De shaderwijziging (terrain3d.js) is alleen op syntax en met de
  tests van de pure delen gecontroleerd; de kleur over terrein en gras moet in een beeldrun worden bekeken (`node scripts/beeld/...`
  op een stage met de bak).
