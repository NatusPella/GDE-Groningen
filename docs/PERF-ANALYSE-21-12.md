# Prestatieanalyse 21-12: waarom de norm niet gehaald wordt en wat wel kan

Onafhankelijke review (#1460, ADR 0079). Hiervoor is **niets gemeten**: geen Electron gestart, geen runtime-meting en geen meetscript.
Gebruikt zijn alleen de bestaande metingen (docs/PERF-*.md, de uitvoer van norm30 in `.scr/norm30*` van andere worktrees, de comments op
#1460 en de andere perf-issues), de code op `origin/main` (9d56339db, v0.71.2) en tellingen uit data en git (bestanden, tegels, tags).
Bij elke claim staat hoe sterk het bewijs is: **[sterk]** (meerdere runs of deterministische telling), **[matig]** (één run, of
een vergelijking met storende factoren), **[zwak]** (één regel in een doc, een hypothese of een afleiding).

## 1. Samenvatting

- Het spel haalt de norm niet door de **gewone beeldtijd**, niet door losse haperingen: op het referentieprofiel is de werktijd van de hoofdthread per beeld 40 tot 100 ms (p50), dus vrijwel elk beeld zit al boven 33 ms en vaak boven 50 ms. Rondes 1 t/m 7 haalden de uitschieters weg (max a7 5,6 s naar 0,35 s), maar de p50 bleef 67 tot 100 ms. [sterk]
- De meetopzet maakt de norm strenger dan bedoeld: "1,5x CPU-throttle" maakt het spelwerk 2,0 tot 2,4 keer trager, terwijl de mediane Steam-pc 1,32 keer trager is. Zo vraagt de 30-fps-norm in de praktijk **een stabiele 60 fps op de bouwmachine**. Dat heeft nog geen enkele versie gehaald. [sterk]
- De structurele oorzaak is één JS-hoofdthread die simulatie, tegelverwerking, procedurele modelbouw (voertuigen, mensen, LOD-ketens, meubilair) en three.js-rendering samen doet, voor een wereld die sinds 0.54 bijna 3 keer zoveel code en 2 keer zoveel driehoeken per beeld heeft gekregen. Het streamingplan van oktober (meshes in de worker bouwen, ~30 materialen, heap voor kaartdata ≤ 150 MB) is niet uitgevoerd. [sterk]
- Het vermoeden over vroegere versies klopt **deels**: alles vooraf laden (0.30 t/m 0.57) gaf aantoonbaar minder haperingen in de eerste minuut, voor 3,0 tot 3,5 GB heap. Maar ook die versies haalden de huidige norm niet, en de huidige traagheid zit vooral in het stabiele werk per beeld. Dat lost vooraf laden niet op. [sterk]
- Haalbaar zonder herbouw (4 tot 6 weken): geen beelden boven 100 ms op de bouwmachine en op een eerlijk geijkt referentieprofiel. **Niet haalbaar zonder grote ingreep**: p99 ≤ 33 ms op het huidige 1,5x-profiel, en zeker 60 fps voor Steam. Daarvoor moet het werk op de hoofdthread ongeveer halveren (simulatie naar een worker, alle geometrie vooraf gebakken, budgetten voor content).

## 2. Hoe het systeem nu werkt

**Wereld en tegels.** De provincie bestaat uit 2.978 tegels van 1 km (`game/world/index-provincie.json`): 397.737 gebouwen, 989.856 bomen,
100.438 wegen, 47,6 MB gecomprimeerd en 88,5 MB ruw [sterk, telling]. De stad (58 tegels, 51.725 gebouwen, 22.820 bomen; `index.json`) staat
gepind; de provincie streamt in ringen L0 350 m, L1 1,2 km, L2 4 km en L3 4 tot 40 km (ADR 0003). Een tegel is kolomgewijze **vectordata**
(`.gdt`, `gdt.js`): rijen met punten, geen meshes. `tilestore.js` pakt hem uit in een workerpool (`workers/pool.js`) en `TileWorld extends GameMap`
zet de rijen in de gedeelde arrays (`map.roads`, `map.buildings`, ...), die tientallen modules lezen.

**Geometrie.** Bijna alle geometrie wordt in het spel zelf gemaakt uit die vectordata. Twee geo-lanes (`geojobs.js`) bouwen wegen, oevers,
`cityMerge`, `farTile` en terrein; `workers/farmesh.js` de verre laag. Gebouwen, straatmeubilair, borden (`signs3d.js`), props, gras,
reliëfpatches, voertuigen (`models3d_vehicles.js`), mensen (`modularpeople.js`) en hun LOD-ketens (vertexclustering in `lodsimplify.js`,
`lodkit3d.js`) ontstaan op de hoofdthread, verdeeld over beelden: er zijn 191 generatorfuncties (`function*`) in `game/js`.

**Beeldlus** (`main.js` `frame()`, r. 1403). `requestAnimationFrame` vooraan, `dt` begrensd op 50 ms en **geen inhaallus met vaste stappen**.
`frameBody` roept ongeveer 55 systemen aan via `fg()`, daarna `updateGameplay` (r. 1687 tot 1972) en `update3D` (`scene3d.js` r. 2962 tot 3931,
32 meetpunten), en dan de render via `postfx3d.js` (op "hoog" ~15 renders per beeld, waarvan ~12 voor bloom). Streaming vraagt tijd aan
`streamplanner.js` (plafond 4 ms per beeld, 23 aanroepen van `grant`).

**Budgetten.** `framebudget.js` (ADR 0075) heeft een tabel van 14 ms over tien systemen, maar **dwingt niets af**: alleen `story.js` en
`police.js` gebruiken `frameBudget.tick` [sterk, code]. Elke generator heeft een eigen tijdsplak van 2 tot 4 ms. Daarboven zit de regelaar
(`qualitygovernor.js`, 19 treden: renderschaal tot 60%, LOD-bias, schaduw, drukte, heldendetail, bloom uit). Kijkafstand en detailring zijn
geen knoppen (ADR 0079).

**Render.** three.js r160 (import map in `game/index.html`), WebGLRenderer via ANGLE/D3D11. Volgens norm30 van 19-12 en 21-12: 300 tot
724 draw calls, 0,9 tot 1,5 miljoen driehoeken per beeld, 437 tot 514 shaderprogramma's en 1.700 tot 4.400 geometrieën [sterk, tellers].
`InstancedMesh` in 82 bestanden, multi-draw-pools, software-occlusie en `cullbvh.js` (ADR 0081, in Electron nog niet gemeten).

**Geheugen.** JS-heap 1,3 GB (foot) tot 3,2 GB (a7) aan het eind van een norm30-route [sterk]. Een uitgepakte tegel weegt ~26 keer zijn
ruwe bytes op de heap (`tilestore.js` r. 197). De wegindex had 4 tot 5 kopieën, samen 57% van de nieuw levende heap (PERF-HEAP-21-11).

**Electron 45.6.1** (`desktop/main.js`, `gpuflags.cjs`): `ignore-gpu-blocklist`, `CalculateNativeWinOcclusion` uit, `force_high_performance_gpu`,
`backgroundThrottling` aan, geen `js-flags`. Eén rendererproces doet al het spelwerk. Workers: de tegeldecoder, twee geo-lanes, farmesh, de
geluidsrenderer en een simulatieworker (`simhost.js`/`simkernel.js`, 131 regels) die alleen verre wandelaars en auto's stuurt.

## 3. Waarom de doelen niet gehaald worden (op volgorde van gewicht)

**3.1 De gewone beeldtijd is twee tot drie keer te hoog** [sterk]. Ongethrottled is de werktijd per beeld 20 tot 28 ms op de stadsroutes
(nulmeting 16-12, stille machine, zonder sonde). Op 1,5x is de cpu-p50 in elke kandidaatstand van 19-12 nog 40 tot 65 ms (tabel). Ook de
goedkoopste stand haalt 33 ms niet:

| stand (19-12, 1,5x, één run, stille machine) | cpu-gem. ring / a7 / spoor (ms) | p50 (ms) | beelden > 100 ms (a7) | renders per beeld |
|---|---|---|---|---|
| hoog (Ultra) | 64 / 71 / 65 | 67 | 102 | 15 |
| vlot (standaard) | 56 / 58 / 77 | 67 | 64 | 15 |
| vlot zonder schaduw | 56 / 63 / 68 | 67 | 104 | 15 |
| vlot 85% | 49 / 59 / 68 | 50 tot 67 | 102 | 15 |
| middel rustig | 45 / 49 / 60 | 50 tot 67 | 52 | 3 |
| middel 85% rustig (goedkoopst) | 44 / 48 / 51 | 50 | 46 | 3 |

Bron: `game-bugs-repo-check-d91936/.scr/norm30-kand/*.json`. Volgens de freeze-regel van 19-12 telt "3 beelden achter elkaar boven 50 ms"
als dip onder 20 fps. Met een p50 van 50 tot 67 ms valt elke stand daar dus vanzelf onder. Haperingsjacht lost dat niet op: in ronde 6
gingen de uitschieters omlaag, maar het aantal beelden tussen 50 en 100 ms steeg (a7 529 naar 582) [matig].

**3.2 Alles staat op één hoofdthread, en het werk is plat verdeeld** [sterk]. Het CPU-profiel (16-12) geeft per route: render 31 tot 51%,
"rest van de spelcode" 23 tot 38%, simulatie 8 tot 12%, streaming 5 tot 13%, GC 1 tot 4%. In `updateGameplay` staan tientallen systemen van
elk 0,03 tot 0,5 ms (PERF-FRAMEBUDGET F2). Er is dus geen enkele grote post meer om weg te halen. Een factor 2 komt alleen uit het
verplaatsen van hele categorieën (simulatie, modelbouw) of het schrappen van werk.

**3.3 Geometrie wordt tijdens het spelen gebouwd in plaats van vooraf gebakken** [sterk]. De zwaarste stukken uit de rondes waren allemaal
bouwwerk op de hoofdthread: LOD-keten per fietsvariant 130 tot 245 ms, een nieuwe auto 25 tot 60 ms per lak (`hybridBody` knipt deurgaten uit),
281 ms voor een motorfiets, een voetganger 25 ms (`geometryFor`), een geparkeerde auto 20 tot 60 ms, bordplaatsing 400 tot 800 ms en
reliëfpatronen 100 tot 250 ms. Het plan van oktober (PROVINCIE-PLAN 2.4b: "de worker bouwt de meshes", "nul parsing op de hoofdthread",
"gebakken meshes met meshopt", "~30 gedeelde materialen") is niet uitgevoerd. Het gevolg is een keten van pleisters: plakken, caches en
wachtrijen per bouwer (PERF-PLEISTERS).

**3.4 De content groeit sneller dan het perfwerk** [sterk voor de groei, matig voor het effect].

| tag | JS-bestanden | JS (MB) | imports `main.js` | bron |
|---|---|---|---|---|
| v0.29 (stad + Ommeland) | 273 | 5,9 | 85 | `git ls-tree` |
| v0.54 (provincie gepind) | 910 | 12,0 | 205 | idem |
| v0.65 | 1.548 | 19,2 | 283 | idem |
| v0.70 | 1.971 | 25,0 | 324 | idem |
| v0.71.2 | 2.615 | 31,9 | 378 | idem |

Driehoeken per beeld gingen van 350k tot 735k (19-10) naar 0,9 tot 1,5 miljoen (19-12) [matig: andere stand en route]. Sinds 18-12 zijn er
157 merges geweest, met onder meer hero-gebouwen van 15.000 tot 60.000 driehoeken, 3D-kleding, reliëf standaard aan, 254.533 parkeerplekken,
14.338 borden en 123.184 stuks meubilair. Dat gebeurde terwijl de perfrondes liepen. Op dezelfde route, beide op een stille machine:
a7 vlot op 19-12 cpu-gem. 58 ms en 64 beelden > 100 ms; op 21-12 (ronde 6) 79 tot 92 ms en 185 tot 241 beelden > 100 ms [matig]. Er zijn
storende factoren: ronde 6 draaide met regelaar, `PERF_DIAG` en één route per run, dus a7 kwam direct na het laden. Toch past de stijging
bij de nieuwe content. Een voetganger van 25 ms bouwtijd valt samen met de kledingmerges van 19 en 20-12 [zwak, correlatie].

**3.5 Geheugen ver boven het plan, met GC als waarschijnlijke staartbron** [sterk voor de omvang, zwak voor de staart]. Het plan was
JS-heap voor kaartdata ≤ 150 MB en tegeldata 150 tot 400 MB. De heap is 1,3 tot 3,2 GB. Een uitgepakte tegel is ~0,6 MB aan JS-objecten. Het
GC-aandeel was 2 tot 4% in de stad en 11% op de a7 (PERF-PROFIEL-21-11), maar een GC-trace bij haperingen is nooit gemeten (#1613 open).
Bij 3 GB levende heap zijn pauzes in de mark-compact-fase van tientallen ms aannemelijk. Dat is precies de grootte die "geen beeld > 100 ms" breekt.

**3.6 De budgetten zijn rapportage, geen regeling** [sterk, code]. De som van alle tijdsplakken (streaming 4 ms plus elke generator 2 tot
4 ms plus voertuigen, voetgangers en verkeer) heeft geen bovengrens per beeld. ADR 0075 legde die vast (14 ms), maar koppelde alleen twee
tikken. Elke nieuwe bouwer krijgt zijn eigen plak, dus het totaal groeit met het aantal features.

**3.7 De regelaar veroorzaakt zelf haperingen en heeft weinig CPU-knoppen** [sterk]. Een stap in de renderschaal kost 70 tot 128 ms
(`applyRenderSize`: buffer plus alle postfx-rendertargets, ronde 6). De regelaar bereikt binnen enkele seconden zijn laatste trede (ronde 1).
Alleen `density` en `lodBias` raken de CPU; de rest helpt de GPU, en die is niet de rem (`pause`-route 16,7 ms, nulmeting).

**3.8 Overige posten** [matig]. `updateMatrixWorld` en `projectObject` van three zijn elk 2 tot 6,5% van de hoofdthread: de scènegraaf wordt
elk beeld helemaal doorlopen en slechts 57 plekken zetten `matrixAutoUpdate` uit. Er zijn 836 plekken met `new ...Material(` en 437 tot 514
shaderprogramma's. Dat gaf eerder synchrone links van 0,4 tot 1,5 s; die zijn nu grotendeels voorgewarmd. Uploads (`bufferData` en
`bufferSubData` 5 tot 10% op a7 en wandel) komen van geometrie die in het spel gebouwd wordt.

**3.9 De "stilstaande hoofdpas" van 300 tot 1600 ms is waarschijnlijk een meetartefact** [matig]. In zes stille runs kwam hij niet terug
(max 129 ms). Met een tweede Electron op dezelfde GPU wel. Dat wijst op een gedeelde GPU- of driverwachtrij, niet op een spelfout (ronde 5).

## 4. Wat is geprobeerd en waarom het niet genoeg was

| poging (bron) | wat het deed | waarom niet genoeg |
|---|---|---|
| Opwarmen in het laadscherm 25 + 70 s, film-tour (v0.59 tot v0.62; PERF-TREND) | shaders en startbuurt vooraf | maakte het laden 36 tot 112 s en de heap 2 tot 2,8 GB; teruggedraaid (7faf1917d, 05efe3780). Pleister op het aantal materiaalvarianten |
| Shaderprogramma's terug (compiletarget, setlights; PERF-TREND D) | 509 naar 309 programma's na 70 s | echt effect op de linkhaperingen, maar niet op de beeldtijd; de combinatoriek van materialen blijft |
| Ontpinnen van de provincie (#314, v0.58; PERF-BISECT) | heap 3,0 naar 2,3 GB | opwarm-fps 35 naar 16 (bisect, sterk); het RAM-voordeel is inmiddels door nieuwe content weer weg (a7 2,6 tot 3,2 GB) |
| Tegelbudget en streamplanner (#553, #1016, #1052) | streaming per beeld begrensd | verschuift werk; de afvoer liep de routes in (PERF-REGRESSIE: foot p95 34 naar 106 ms door één commit) |
| Geometrieworker, slanke workerkaart (okt.) | wegen en oevers van de hoofdthread | de hele beeldtijd veranderde niet meetbaar (ring 35,5 tegen 35,1 ms); de rest van het bouwen bleef op de hoofdthread |
| Generators voor meubilair, borden, LOD-keten, reliëf, wegennet, Beppe (rondes 1 t/m 6) | pieken van 100 ms tot 3 s in plakken | max sterk omlaag (sterk), p50 niet: het werk zelf blijft even groot, alleen verdeeld |
| Bloom als eerste noodtrede (ronde 1) | renders per beeld 15 naar 3 | GPU-winst; de CPU is de rem, dus het effect op de norm is klein |
| Voertuigcache 180 naar 520, uiterlijkzaad (ronde 6) | `3d:vehicles` max 217 naar 141 ms | minder variatie in bestuurders en fietsers, p50 gelijk; de lak per romp wordt nog steeds gebouwd |
| Bouwschuld voetgangers en geparkeerde auto's (ronde 7) | bouwen uitstellen | geen aantoonbare winst (één run, max a7 250 naar 767 ms); de bouw zelf (25 ms per mens) is niet kleiner |
| Framebudget per systeem (ADR 0075) | tabel van 14 ms, meetpunt | alleen 2 aanroepers; niet blokkerend, geen regeling |
| Occlusie, HLOD, schermgrootte, regelaar (ADR 0081) | minder tekenen | de fps-winst is in Electron nooit apart gemeten; raakt vooral render, niet de bouw of de simulatie |
| Rust/WASM-kernen (ADR 0076) | snellere rekenkernen | alleen microbenchmarks; de dure posten zijn three-objecten en modelbouw, geen kernen over typed arrays |
| BatchedMesh (okt., PERF-PROFIEL) | afgewezen | in r160 nog zonder instances; nooit opnieuw bekeken |
| Simulatieworker (#58) | verre wandelaars en auto's | dekt alleen ambient-agenten; verkeer-AI, routes, kruispunten en populate blijven op de hoofdthread |

Het patroon: bijna elke ronde **verdeelt** werk over beelden (plakken, wachtrijen, uitstel) en haalt het zelden **weg** of **van de
hoofdthread**. Dat maakt de staart kleiner, maar de mediaan niet. Ondertussen komt er per week meer werk bij dan er wordt weggenomen.

## 5. Toets van het vermoeden over vroegere stad-only versies

Er zijn drie tijdperken, niet twee:

| tijdperk | laadmodel | heap | gemeten prestaties | bron, sterkte |
|---|---|---|---|---|
| **A: t/m v0.29** (tot 15-10), stad plus Ommeland-lagen | `citymap.json` 11,4 MB en `ommeland.bin` 2,2 MB in één keer bij het laden; meshes rond de speler in stukken gebouwd (cityprops, wegen in de worker) | ~0,9 GB (stad als GameMap ~64 MB) | v0.29: "~22 ms gemiddeld, p95 ~33,5 ms" op de perf-routes; v0.24 Laag + CPU 4x: ring 35,5 en foot 37,2 ms per beeld, 129 tot 413 draw calls | PROVINCIE-PLAN 2.25 (één regel, zwak); PERF-PROFIEL 03-10 in git (`a2e642bc2`, matig: andere stand, kleine machinebelasting) |
| **B: v0.30 t/m v0.57**, hele provincie gepind | alle 2.978 tegels (88 MB ruw) bij het laden in het geheugen | 3,0 tot 3,5 GB | benchmark Hoog v0.44 48,5 fps, v0.54 48,7 fps; laagste 1% 9 fps; opwarmfase 35 fps | PERF-STIL en PERF-BISECT, 2 tot 3 runs op een stille machine, sterk |
| **C: v0.58 en later**, stad gepind en provincie gestreamd | 58 tegels vast, de rest in ringen | eerst 2,3 GB, nu 1,3 tot 3,2 GB | v0.58 40,5 fps, opwarmfase 16 fps; main 21-11 44,9 fps; 19-12 op 1,5x p50 50 tot 67 ms | idem, sterk; norm30 19-12, matig |

**Wat klopt.** (1) Alles vooraf laden gaf minder haperingen in de eerste minuut. De bisect wijst het ontpinnen aan als oorzaak van de daling
van 48,7 naar 40,5 fps. Een proef op main met alle tegels weer gepind herstelde de opwarmfase van 12 tot 21 fps naar ~31 fps [sterk]. (2) Dat
kostte RAM: 3,0 tot 3,5 GB heap. Op een machine van 8 GB, of als de heapgrens van de renderer krap is, is dat een echte bottleneck [sterk voor
de omvang]. (3) De stad-only versies hadden veel minder werk per beeld. Een frame van ~35 ms bij Laag en **4x** throttle is lichter dan
40 tot 100 ms nu bij **1,5x**. Ze hadden ook veel minder code (5,9 MB tegen 31,9 MB) [matig: andere stand en meetmethode].

**Wat niet klopt.** (1) Geen enkele vroegere versie haalt de huidige norm. v0.29 had ~22 ms gemiddeld ongethrottled, dus ~45 fps en geen
stabiele 60. Met de gemeten throttle-overreactie (x2,0 tot 2,4) is dat 44 tot 53 ms op het referentieprofiel: ook rood [zwak, afleiding].
v0.44 had p95 35,8 ms en een laagste 1% van 9 fps: ook haperend [sterk]. (2) Volgens de bisect herstelde alles pinnen de **latere** scènes
niet (Achtervolging 47,7 naar 40,5 fps): het stabiele werk per beeld is niet het streamen [sterk]. (3) Het RAM-voordeel van streamen is
inmiddels weg: a7 zit nu op 2,6 tot 3,2 GB, ongeveer even veel als het gepinde 0.54 met veel minder content.

**Oordeel: het vermoeden klopt deels.** Vooraf laden was soepeler bij het rondrijden in de eerste minuut, voor ~1 GB extra heap. Maar het
grootste verschil met vroeger is niet laden tegen streamen. Het verschil is de hoeveelheid werk per beeld: meer code, meer systemen, twee
keer zoveel driehoeken en procedurele modellen die tijdens het spelen worden gebouwd. Wat wél de moeite waard is uit dat vermoeden: data
vooraf laden (compact, als typed arrays) en meshes vooraf bakken, zonder alles in JS-objecten te pinnen (zie 7, M3 en T2).

## 6. Hoe goed is de meetopzet

**6.1 De throttle meet een tragere pc dan de referentie** [sterk]. ADR 0079 kiest 1,5x voor een verhouding van 1,32. De eigen ijking
(`throttle_ijk.json`) gaf bij 1,5x al 1,6 tot 1,8x voor puur rekenwerk. In het spel liep de werktijd per beeld 2,0 tot 2,4 keer op (16 tot
28 ms naar 42 tot 70 ms, nulmeting 16-12, zes routes en twee kwaliteiten). Tussen 1x en 1,25x zit een klif: ring 27 naar 56 ms. De
"simulatiespiraal" uit die doc is in de code niet terug te vinden (`dt` begrensd, geen vaste stappen). Waarschijnlijker zijn twee dingen.
Werk met vaste tijdsplakken (2 tot 4 ms per generator) maakt bij throttle minder af, zodat wachtrijen langer worden. En beelden schuiven door
vsync-kwantisering van 33 naar 50 ms [zwak, hypothese]. **Gevolg:** p99 ≤ 33,8 ms op dit profiel komt neer op ~14 ms werk ongethrottled. Dat is
60 fps op de bouwmachine. Een **echte** pc die 1,32x trager is, remt ook de workers en het GPU-proces; de CDP-throttle doet dat niet. Het
profiel is daardoor pessimistisch voor de hoofdthread en optimistisch voor de workers.

**6.2 De GPU-tijd is besmet met CPU-tijd** [sterk]. `scripts/perf/hook.js` (r. 44 tot 58) zet de timerquery om de hele rAF-callback. De
GPU-tijd stijgt van 19 tot 30 ms (1x) naar 30 tot 56 ms (1,5x), terwijl het GPU-werk niet verandert. De extrapolatie
`max(interval, GPU x 1,2)` telt daardoor CPU-tijd nog eens met de GPU-factor (ring p50 66,7 naar 71,5 ms). Bij een GPU-verhouding van 1,0 is
dat klein, maar bij het zwakke profiel (2,58) is het rapport zinloos.

**6.3 Herhaalbaarheid** [sterk]. Bijna alle rondes zijn één run per route op een gedeelde machine. De ruis is 5 tot 20% (ronde 6: dezelfde
code gaf 104 en 105 ms, 235 en 228 beelden). Bij 45 s per route is p99,9 één of twee beelden. De vijf herhaalruns van #1613 en de ijkrun
van ADR 0073 zijn nooit gedraaid. De basiscommit verschoof elke ronde, terwijl er 157 merges binnenkwamen: "voor en na" is alleen binnen één
ronde vergelijkbaar.

**6.4 De meting meet zichzelf mee** [matig]. De hitchsonde kost 4 tot 8 ms per beeld (nulmeting). Rondes 2 t/m 7 draaiden met `PERF_DIAG=1`
en `PERF_HITCH_MS=100` (overhead niet gemeten). `--regelaar` neemt de 70 tot 128 ms van zijn eigen schaalwissels mee. De haperlog staat
bij spelers standaard aan (`settings.js` `haperlog: true`): een lichte modus, wel met een array per meetpunt per beeld.

**6.5 Routes** [matig]. Teleporteren in een rechte lijn met 33 tot 39 m/s door vers gebied. "spoor" is laag vliegen en geen trein. Een run
met één route begint direct na het laden, met een volle wachtrij. Voor "geen freezes" is dat een eerlijke stresstest; voor p99 van het
stabiele spel is het te zwaar. Het venster is 1904x993 (91% van de pixels).

**Oordeel:** voor de vraag "zijn er nog freezes?" is de opzet bruikbaar (stresstest, sterke tellers). Als oordeel over de **mediane
Steam-pc** is ze te streng door de throttle (ongeveer 1,7x te traag), te ruizig voor verschillen onder 20% en vervuild in de GPU-kolom.
Dat is geen reden om de lat te verlagen, wel om de **emulatie** te ijken. Dat vraagt een besluit van de eigenaar (ADR 0079: "geen herijking
zonder besluit").

## 7. Plan om het wel te laten lukken

Volgorde: eerst eerlijk meten (anders weet niemand of iets helpt), dan de groei stoppen, dan werk van de hoofdthread halen. Kosten in
agentsessies van ongeveer een werkdag. Een ruwe schatting is 1 tot 3 miljoen tokens per sessie inclusief tests; het werkelijke verbruik
is hier niet gemeten.

### 7a. Snelle winst (dagen)

| # | maatregel | verwacht effect | inspanning | risico | kosten |
|---|---|---|---|---|---|
| S1 | **Meting ijken** (besluit eigenaar): de throttle-stand kiezen waarbij de **gemeten** werkverhouding 1,32 is (vermoedelijk 1,1 tot 1,2x); de GPU-query alleen om `postfx.render`; 3 runs per route op een bevroren commit zonder `PERF_DIAG`; de 5 herhaalruns van #1613 | de norm weerspiegelt de referentie-pc; op het referentieprofiel daalt de p50 waarschijnlijk van 67 naar ~40 tot 50 ms (afleiding uit de klif 1x/1,25x); maakt zelf nog niets groen | klein | het lijkt op "de norm verlagen"; daarom de ijking op meetdata vastleggen in een ADR | 2 tot 3 sessies plus ~3 uur exclusieve Electron-tijd |
| S2 | **Content-budget per merge**: deterministische tellers (calls, driehoeken, programma's, geometrieën, heap na GC op een vaste route en camerapunt) als CI-poort tegen een basislijn, zoals `qualityladder.js` al voor tellingen doet | stopt de sluipende groei van 3.4; geen fps-meting nodig | klein | featurewerk moet inleveren of optimaliseren | 2 sessies |
| S3 | **Geen schaalwissels in het spel**: de rendertargets op de grootste schaal laten staan en met viewport/scissor tekenen, of de schaal alleen achter een laadscherm wijzigen | haalt 70 tot 128 ms-beelden van de regelaar weg (sterk bewijs voor de bron) | klein tot middel | randen of nabewerking verkeerd geschaald | 1 tot 2 sessies |
| S4 | **Standaardstand naar "middel 85% rustig"** voor wie de benchmark onder de grens scoort, met bloom standaard uit op Hoog | cpu-gem. -15 tot -25% op 1,5x (19-12: a7 58 naar 48, ring 56 naar 44 ms; één run, matig) | klein | minder sfeer (bloom, drukte); kijkafstand blijft | 1 sessie |
| S5 | **Harde plafonds voor actoren op het referentieprofiel**: voertuigen ≤ 35 en voetgangers ≤ 40 in de detailring; bouwen alleen voor wat binnen 140 m komt | minder bouw- en AI-werk; vooral de staart | klein | rustigere straten | 1 sessie |

### 7b. Middelgrote ingrepen (weken)

| # | maatregel | verwacht effect | inspanning | risico | kosten |
|---|---|---|---|---|---|
| M1 | **Alle procedurele modellen vooraf bakken** in de bouwstap: voertuigrompen zonder lak, met de lak als kleurattribuut (het voorstel van ronde 6); mens- en kledingsjablonen per lichaam en kledingstuk; LOD-ketens in de build (`lodsimplify.js` in een script, niet in het spel); borden en meubilair als instancetabel in de tegel | haalt de bouwpieken (25 tot 280 ms) en veel GC weg; p50 -10 tot -20% (schatting, zwak) | middel | vorm- en kleurfouten, grotere wereld op schijf | 8 tot 15 sessies |
| M2 | **Eén echte beeldplanner**: alle uitstelbare taken (de 191 generators, 23 `grant`s, voertuig- en mensbouw) via `frameBudget.submit/runDeferred` met één plafond per beeld dat volgt uit de resterende tijd | de staart (> 50 en > 100 ms) wordt voorspelbaar; p50 neutraal | middel | langere pop-in bij drukte; vraagt de pop-in-meting erbij | 5 tot 10 sessies |
| M3 | **Tegeldata als typed arrays en één gedeelde wegindex** in plaats van JS-objecten per rij (26x ruw) en 4 tot 5 kopieën | heap -0,5 tot -1 GB, minder GC; maakt "regio vooraf laden" weer betaalbaar (5) | middel tot groot | ~37 modules lezen de arrays (ADR 0003); saves en tests | 10 tot 20 sessies |
| M4 | **Scènegraaf plat maken**: per tegel en materiaal samenvoegen, `matrixWorldAutoUpdate` uit voor alles wat stilstaat, eigen culling via `cullbvh.js` in plaats van three's `projectObject` over alles | -4 tot -10% hoofdthread (profiel: 2 tot 6,5% per functie) | middel | culling-fouten (verdwijnende objecten) | 4 tot 8 sessies |
| M5 | **Materialen samenvoegen** naar een vaste set (het plan zei ~30), met kleur als attribuut en atlassen | minder programma's en statewissels, minder linkrisico, eenvoudiger voorwarmen | middel | uiterlijk verandert subtiel | 6 tot 12 sessies |

### 7c. Structurele keuzes (maanden)

| # | maatregel | verwacht effect | inspanning | risico | kosten |
|---|---|---|---|---|---|
| T1 | **Simulatie en wereldlogica naar een worker**: verkeer-AI, voetgangers, routegraaf, kruispuntmodel, populatebeslissingen, bord- en meubilairplaatsing. De hoofdthread doet alleen invoer, het toepassen van snapshots en render. `simkernel.js` en `simbridge.js` zijn de basis | -25 tot -40% hoofdthreadwerk (simulatie 8 tot 12% plus een groot deel van de "rest" van 23 tot 38%; schatting) | groot | 80 verwijzingen naar `world.player`, Samen spelen (snapshotformaat), saves; `SharedArrayBuffer` vraagt COOP/COEP (Electron kan het, Pages niet zonder service-worker-omweg) | 30 tot 60 sessies |
| T2 | **De streamingpijplijn volgens het oorspronkelijke plan**: de worker decodeert **en** bouwt meshes (gebouwen, props, bomen, gras) tot overdraagbare buffers. De hoofdthread uploadt alleen, met een uploadbudget per beeld | streaming en bouw (5 tot 13% plus de pieken) bijna van de hoofdthread | groot | dubbele code tijdens de overgang, geheugen in workers | 20 tot 40 sessies |
| T3 | **three.js bijwerken** (r160 naar een recente versie): BatchedMesh met instances, betere multi-draw en asynchroon compileren | minder draw-overhead, minder eigen pool-code | middel tot groot | `onBeforeCompile` in 17 bestanden, `customProgramCacheKey`, beeldregressie | 8 tot 15 sessies |
| T4 | **Harde geheugenbudgetten** die in een test falen: heap ≤ 1,5 GB op de referentieroute, per laag een plafond (tegeldata, geometriecache, hero 40 MB bestaat al) | voorspelbare GC, geen 3 GB-pieken | middel | features moeten passen | 4 tot 8 sessies, na M3 |
| T5 | **Kleinere actieve wereld zonder kortere kijkafstand**: volle simulatie en detailbouw alleen binnen 350 m, daarbuiten alleen gebakken en statisch; contentdichtheid per km² als budget | minder levende objecten; past bij ADR 0079 (zicht en detailring blijven) | middel | een levendige stad voelt leger aan de rand | 5 tot 10 sessies |
| T6 | **Een echte referentiemachine** (mid-range pc of laptop) naast de emulatie | ijkt S1 en vangt wat de throttle mist (workers, driver) | klein in werk | kosten hardware; besluit eigenaar | n.v.t. |
| T7 | **Normvolgorde vastleggen** (besluit eigenaar): eerst "geen freeze" op de bouwmachine 1x en het geijkte profiel, dan p99 ≤ 33 ms op het geijkte profiel, en 60 fps (Steam) pas na T1 en T2 | haalbare tussendoelen in plaats van een permanent rode poort | klein | het lijkt op uitstel; daarom met datum en meetbewijs | 1 sessie |

**Niet aanbevolen:** een andere engine of alles in Rust (herbouw van wereld, verhaal en Samen spelen); OffscreenCanvas met de hele render
in een worker (alle spelcode raakt scène-objecten direct); nog meer pleisters als plakken en uitstel (rondes 4 t/m 7 leveren steeds minder
op); de kijkafstand verlagen (botst met ADR 0079).

**Eerlijke inschatting.**
- Met S1 t/m S5 plus M1 en M2 (ongeveer 4 tot 6 weken agentwerk): **geen beelden > 100 ms** op de bouwmachine ongethrottled en
  waarschijnlijk ook op een geijkt referentieprofiel. De dips onder 20 fps verdwijnen grotendeels als de p50 rond 33 tot 40 ms komt.
- p99 ≤ 33 ms op het **huidige** 1,5x-profiel: niet haalbaar zonder T1 en T2. Daarvoor moet het werk per beeld ongeveer halveren.
- 60 fps (Steam-doel): alleen met T1, T2, M3 en M5 samen en een contentbudget dat de winst vasthoudt. Dat is een herbouw van de
  wereld-pijplijn binnen dezelfde codebase, geen nieuwe engine. Reken op maanden.
- Zonder S2 (contentbudget) wordt elke winst binnen een of twee integratieweken weer opgegeten, net als tussen 19 en 21-12.

## 8. Wat ik niet kon beoordelen

Elk punt hieronder vraagt een meting. Die is hier bewust niet gedaan (opdracht: geen nieuwe metingen).

- **De werkelijke throttle-verhouding per stand** (S1): `norm30` op één bevroren commit met throttle 1x, 1,1x, 1,15x, 1,2x en 1,25x, 3 runs
  per stand, en daarvan de cpu-gem. per route. Zonder die meting is "1,1 tot 1,2x" een schatting.
- **Het GC-aandeel in de haperingen**: een `--trace-gc`-run gekoppeld aan de haperlog (`gc_summary.mjs` bestaat; de logroute is niet
  bewezen, #1613).
- **De echte GPU-tijd**: een timerquery alleen om de renderpassen. De huidige GPU-kolom bevat CPU-tijd.
- **Welke merges van 19 en 20-12 de a7 met ~40% verzwaarden**: een bisect met dezelfde wereld en één route per run tussen de 19-12-integratie
  en main. De vergelijking in 3.4 heeft storende factoren.
- **De heapgrens van de renderer** in Electron 45 (pointercompressie geeft een plafond van ~4 GB): `performance.memory.jsHeapSizeLimit` lezen
  in één run (de technische info toont hem al met Ctrl+Shift+G, maar de waarde staat niet in een doc). Bij 3,2 GB heap is dat belangrijk.
- **Het effect van de lagen van ADR 0081** (occlusie, HLOD, schermgrootte) in Electron: nooit apart gemeten.
- **Het zwakke profiel**: `norm30-vlot-zwak.json` van 19-12 bevat geen routedata.
- **Beeld en pop-in**: niets in beeld gezien. Of S4, S5 en T5 visueel acceptabel zijn, moet de eigenaar beoordelen.
- **De webversie** (andere geheugengrenzen, geen COOP/COEP op Pages) en Android: niet bekeken.
- **De bewering over v0.29** ("~22 ms gemiddeld") staat in één regel zonder meetdetails. Een stille A/B van v0.29 tegen main op dezelfde
  machine is niet mogelijk zonder de oude wereld (`citymap.json` staat wel in git, dus de oude build is te maken). Dat zou het enige harde
  bewijs zijn voor "stad-only was sneller per beeld".
