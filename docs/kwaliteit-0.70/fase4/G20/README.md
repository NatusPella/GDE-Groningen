# G20: de straatsnede alleen in de verre grond als een kamer met eigen vloer open is (#1488, #1460)

Branch `fase4-snede`, vervolg op [F4l](../F4l/README.md). F4l vond dat de straatsnede van F3p/F3s (straat, gras en grond niet door de
vloer van een binnenset) op het water 5 tot 8 ms per beeld kost, ook zonder open kamer. Het grootste deel zat in de shaders van de verre
grond en het verre water (`farlod.js`). Een uniforme `if` hielp niet: de kosten zitten in de aanwezigheid van de `discard` en de extra varying.

## Wat er veranderd is

- `interiorcut3d.js`: `applyInteriorCut(mat, { street: true, onDemand: true })`. Zo'n materiaal heeft twee programma's:
  - **zonder snede**, de gewone stand (sleutel `intcut-straat-uit|`);
  - **met snede**, zolang er een kamer met een eigen vloer in de snede staat. Dat is een binnenset, de set van een cutscene of Beppe's
    kamer: een volume met `floor`. Een hal in een echt pand telt niet.

  `setInteriorCutVolumes` schakelt mee en geeft de zes materialen een nieuwe versie. three pakt dan het andere programma; de kopieën in de
  pools volgen via `multidraw3d.js syncMaterials`. Dezelfde stand opnieuw zetten doet niets.
- `cutTwinOf(m)`: per materiaal (of pool-kopie) een tweeling met de snede altijd aan en dezelfde programmasleutel. three deelt programma's
  op sleutel, dus wat voor de tweeling gelinkt is, pakt het echte materiaal bij de wissel. Er wordt niets gelinkt in beeld.
- `scene3d.js drawHub.onPool`: zodra een pool van zo'n materiaal ontstaat (bij het laden), wordt de tweeling meteen gecompileerd, in beide
  lichtstanden, en vastgezet (`pinShaderPrograms`).
- `farlod.js`: de zes grondmaterialen (groen, pad, weg, groen dichtbij, water, gestroomd water) gebruiken `onDemand`. De andere straat- en
  grondlagen (wegdek, gras, gewas, ...) houden de snede vast. Het gras was in F4l niet aantoonbaar duur.
- `?perfoff=snedewissel`: het oude gedrag, voor de A/B-meting (docs/ONTWIKKELEN.md).

**Wat eerst niet werkte.** De tweeling ging eerst via de opwarmrij (`prewarm3d.js`). Die rij raakt na het laadscherm niet leeg: 2500 tot
3800 stand-ins, en de rij groeit (debugmeting). Daardoor was de tweeling bij de eerste kamer nog niet aan de beurt, en de wissel linkte dan 5
programma's in beeld. Een stand-in van een pool viel bovendien als "dood" uit de rij zodra de pool groeide, want `DrawPool` vervangt dan zijn
geometrie. Daarom compileert `onPool` de tweeling nu direct. `prewarm3d.js` is ongewijzigd.

## Bewijs

### 1. Gepaarde meting

`node scripts/perf/fpslaad.mjs --exclusief --variant=na=desktop/build/game --variant=oud=desktop/build/game::perfoff=snedewissel --rounds=4 --dur=15000 --only=water,binnen`

Opzet:
- dezelfde stage, alleen de url-vlag verschilt;
- exclusief op alle drie de sloten, met 0 Electron-processen en 2 tot 11% CPU vooraf;
- data in `meting-g20.json`.

| | na | oud | gepaard (na − oud) |
| --- | --- | --- | --- |
| laadtijd | 31,4 s | 31,6 s | −0,1 ± 0,4 s |
| water fps gem / p5 / p1 | 18,0 / 12 / 6,7 | 17,6 / 10,3 / 5,9 | fps +4,2 ± 2,0 %, p5 +16 ± 14 % |
| water hoofdthread per beeld | 25,8 ms | 27,1 ms | **−1,7 ± 0,4 ms** |
| binnen fps gem / p5 / p1 | 19,7 / 15 / 11 | 19,7 / 15 / 13,5 | fps −0,4 ± 2,1 %, p5 0 ± 0 %, p1 −25 ± 6 % |
| binnen hoofdthread per beeld | 14,7 ms | 14,6 ms | +0,8 ± 1,2 ms (niet aantoonbaar) |

**Water.** Aantoonbaar beter: 1,7 ms minder hoofdthreadtijd per beeld (vier standaardfouten) en 4% meer fps. Dat is minder dan de 5 tot
8 ms van F4l, omdat F4l de hele straatsnede uitzette (ook wegdek en gras). Deze wijziging raakt alleen de verre grond. In die
F4l-meting was "alleen ver-LOD uit" 6,4 ± 6,6 ms: te ruis-gevoelig om hier tegen af te zetten.

**Binnen.** p5, fps en hoofdthread zijn gelijk. De p1 van "na" is slechter, maar dat zijn 1 of 2 beelden per run van ongeveer 140
beelden: één schermperiode (16,7 ms) langer, in 3 van de 4 paren. In de binnenfase komen in beide varianten programma's bij: in "na"
6/0/4/5, in "oud" 0/5/9/0 (15 tegen 14). Die komen van de set en het filmpje, niet van de wissel, want de beeldproef hieronder ziet
bij de wissel geen nieuw programma. De p1 hangt dus af van welke run toevallig iets compileerde. Hij is niet aan deze wijziging toe te
schrijven, maar ook niet uitgesloten.

Volgens de drempel van F4l (p5 meer dan 3% lager met meer dan twee standaardfouten, of de laadtijd meer dan 1 s langer) is er **geen
verslechtering**.

### 2. In beeld

`node scripts/qa/f3m_beeld.mjs --squad=g20 --page=snede --url-flags=warm` (pagina: `scripts/qa/g20_snede.page.js`, data in `beeld-g20.json`).

De proef doet drie kamers met eigen vloer, telkens buiten, binnen en weer buiten:
- een kroeg en een kantoor als binnenset op een weiland. Daar ligt het groen van een gestroomde tegel tot bij de speler, en dat is
  precies de LOD-grond;
- de kamer van M18.intro als tussenfilmpje, in de binnenstad.

Per pool van de verre grond meet de proef welk programma hij tekent en of dat het programma van zijn tweeling is.

| kamer | tweelingen opgewarmd vóór de kamer | binnen: pools met snede / tekenen het programma van de tweeling | nieuwe programma's door de wissel | buiten: zonder snede |
| --- | --- | --- | --- | --- |
| weiland, kroeg | 5/5 | 5 / 5 | 0 | 5/5 |
| weiland, kantoor | 5/5 | 5 / 5 | 0 | 5/5 |
| M18.intro | 5/5 | 3 / 3 (2 pools niet in beeld getekend) | 0 | 5/5 |

De langste frametijd rond het binnengaan was 333, 117 en 300 ms; de oude build gaf in dezelfde proef 383, 100 en 300 ms. Dat is het
opbouwen van de set (F4c), geen shaderlink. Op de beelden staat geen gras, straat of verre grond door de vloer: `weiland-kroeg-b-binnen.jpg`,
`weiland-kantoor-b-binnen.jpg` en `m18-b-binnen.jpg`. Na de overgang naar buiten is alle grond er weer: `weiland-kroeg-c-buiten.jpg` en
`m18-c-buiten.jpg`.

**Opwarm-rondrit (F4g).** `scripts/qa/opwarm_rondrit.mjs` op dezelfde stage:

| run | bij het tekenen gelinkt | laadtijd |
| --- | --- | --- |
| na | 2 | 35,1 s |
| oud (`snedewissel`) | 0 | 37,6 s |

De twee zijn MeshStandardMaterial in de stad 's nachts, geen verre grond. F4g zag tussen runs 1 tot 11. In de cutscenefase (de drie
sets) linkte niets bij het tekenen.

Een tussenversie die de tweelingen nog via de opwarmrij liet lopen, gaf 16 links bij het tekenen. Dat waren pools van wegen en gebouwen
die achter in de rij terechtkwamen. Daarom is die aanpak vervangen.

### 3. Tests

- `binnenvloer_test` (206; sectie 5 is nieuw: twee programma's, de tweeling, de pool-kopie, de wissel, compileren in `onPool`);
- `interior_isolation_test` (83);
- `fpslaad_test`;
- `opwarmlijst_test` (61);
- `binnenset_overgang_test` (57).

## Bijvangst

- `fpslaad.mjs` schrijft de paden nu relatief aan de repo (`<repo>/...`), zonder thuispad of machinenaam (regelsaudit).
- **Open voor F4g en de coördinator:** de opwarmrij van `prewarm3d.js` raakt na het laadscherm niet leeg (2500 tot 3800 stand-ins,
  groeiend). `prewarmQueued()` wordt daardoor niet meer onwaar. Waar dat op wacht, wacht tot de time-out: de binnenfase van
  `fpslaad.page.js` 12 s, de beeldproef hier 20 s. Ook is een stand-in van een pool dood zodra de pool groeit (nieuwe geometrie), en die
  komt niet terug in de rij. Dat kan de wisselende "bij het tekenen gelinkt" van F4g verklaren. Niet aangepakt: buiten deze opdracht.

## Samen spelen

Geen spelwijziging. Het gaat alleen om welke shader de verre grond lokaal tekent; dat volgt de eigen binnenvolumes en er gaat niets over het net.
Een gast bouwt zijn eigen kamers en dus zijn eigen wissel.

## Nog niet bekeken

- De web-versie, Android en een opstelling met een losse GPU-thread. Ook de lage preset is niet bekeken: daarin staan de schaduwen uit.
- Een nieuwe pool van de verre grond die pas ontstaat terwijl er een kamer open is, is niet gemeten. Dan compileert `onPool` de
  snede-variant, en de variant zonder snede linkt bij het eerste beeld buiten. Dat is zeldzaam: de pools ontstaan bij het laden.
- Beppe's kamer en de kruitkelder (M20) zijn niet apart in beeld gezien. Ze gebruiken hetzelfde volume met `floor`, en
  `binnenvloer_test` keurt dat.
