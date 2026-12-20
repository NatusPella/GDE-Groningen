# Spec: Wereld, kaart en provincie

> Canonieke spec. De code is de waarheid (`gdt.js`, `tileworld.js`,
> `worldbuilder.js`); deze spec bundelt de regels. Detail: `docs/PROVINCIE-PLAN.md`
> (projectie, formaat, LOD), `docs/GEBIEDEN.md` (gebieden) en
> `docs/ARCHITECTUUR-STAD-NAAR-TEGELS.md` (migratie, deels historisch).
> **Visuele stijl** (kleuren, licht, materialen): `docs/ART-DIRECTION.md`.

## Doel

Eén wereld, één bouwer, één tegelpad; stad en platteland verschillen alleen in wat
er in de tegels staat.

## Bron

De wereld is data: `.gdt`-tegels uit `scripts/world/pack_tiles.mjs` (stad) en
`build_province.mjs` (provincie), gebouwd uit het Geofabrik-extract
(`extract_province.py`), 3D BAG, AHN en een kleine handlaag. `game/citymap.json`
bestaat niet meer (#90/C3).

Gebouwen (#1504, ADR 0070): soort, bouwjaar en gebruik uit de BAG, hoogte, dakvorm,
goot en nokrichting uit de 3D BAG (ook de LoD 2.2-dakvlakken), dakkleur uit de
luchtfoto van PDOK; de generator volgt het gebouwprofiel (`game/js/buildingprofile.js`),
dat bij het opbouwen uit de rijvelden wordt afgeleid. Bronnen: `docs/DATA-BRONNEN.md`;
regels, interface en audit: `docs/GEBOUWEN-REALISME.md`.

- **Stad** = 54 stadstegels (`game/stad.json`: `meta`, handgebouwen, gemapte
  meubelrijen, `cover`-masker) + OSM-lagen (`stad_laag.mjs`), eigen weg- en
  spooroplossers (`stad_wegen.mjs`, `stad_spoor.mjs`), `mapextras.json` (patches op
  osm-id) en `landmarkkits.json`.
- **Provincie** = alle tegels binnen 3 km van de grens (`BUFFER_M`), met vlaggen
  LAND 1, BUILT 4, OLD 8, BUFFER 16, PROVINCE 32, OVERLAY 64; het oude
  Ommeland-vak komt uit `ommeland_raw.json.gz`. Water is geen eigen vlag: zee en
  water zijn de plekken waar `LAND` ontbreekt (`build_province.mjs:51`).

Een pack is content-gehasht (`<naam>-<hash>.gdp`) en `merge_overlays.mjs`
herschrijft de packs met de overlaytegels als laatste, vóór de index. Een
onderbroken bouw laat daardoor een index en packs uit verschillende generaties
achter. Daarom controleert `desktop/build.mjs` elke stage met
`scripts/lib/stagecheck.mjs`: elk pack uit elke index bestaat met de grootte die
de index noemt, en een onvolledige wereld-cache wordt opnieuw gebouwd in plaats
van hergebruikt (#496).

De stage bakt daarnaast de afgeleide renderdata die het hele stadsframe beslaat:
`world/terrain.bin`, de terreingrond uit `terrainArrays()`
(`scripts/world/bake_terrain.mjs`, `game/js/terraincache.js`). Het spel leest die
cache bij het opstarten (`tileworld.js`, `scene3d.js`) en bouwt de grond zelf als
het bestand ontbreekt of niet bij de kaartgrenzen en de waterlijst past;
`stagecheck.mjs` keurt het bestand, en `desktop/build.mjs` faalt liever dan een
halve cache mee te leveren. Het is een build-artefact naast de tegels, geen
tegelbron (ADR 0030): de kaartbakker hoort de render-kernels niet te kennen.

## Stad gepind, provincie gestreamd

`tileworld.js` houdt de stadstegels resident (`index.pins.city`: 54 verklaarde plus
elke tegel die een handrij raakt, samen 58) omdat ~37 modules hele arrays lezen
(#314 C1). De rest streamt via `TileStore`/`addTile` (L0 350 m, L1 1,2 km, L2 4 km,
L3 4-40 km). De overlay is geen tegel maar een rijklasse: rijen met
gid ≥ 20.000.000 achter de stadstegel (`merge_overlays.mjs`, `splitOverlay`), vlag
64 blijft in de index; `citycover.mjs` bepaalt de dekking.

## Projectie en tegelformaat

RD New (EPSG:28992): `x = RD_x − 233670`, `y = −(RD_y − 582075)`; three.x = x,
three.z = y (`rdnew.js`). Tegelraster op RD-kilometerlijnen: `x = 330 + 1000i`,
`y = 75 + 1000j`, sleutel `(234+i)_(581−j)` (`gdt.js`). Posities int32
tegel-lokaal in cm, delta+zigzag; 8×8 tegels per pack, plus `global` en
`index.json`; zelfde invoer geeft byte-gelijke tegels. Absolute
wereldcoördinaten zijn te grof op 40 km: tegel-lokaal bakken en via `toRender()`
tekenen. Hoogte: HEIGHTS-rij (`z`, `pnet`, `st`, `ly`), AHN
in RASTER (één reliëf voor alle spelers, geen schakelaar; gemaskeerd: vlak onder en rond kunstwerken en in en langs het water, `reliefMask` in META, met de vlakke
`z`; zie ADR 0082 en `scripts/world/reliefmask.mjs`); één vraag `surfaceAt`, `groundHeightAt` als stateloze terugval; één
`waterAt` met peil per lichaam (`waterlevels.js`).

## Wat waar ligt

Stad: binnen de ring plus ~300 m, vol detail, handwerk als objecten op de tegel.
Provincie: dorpen, polders, Eemshaven, Wad; 3 km buffer op L1/L2, daar buiten L3 en
`worldedge`-regels. Plaatsen (POI's) staan als rijen in de POIS-sectie van de tegel
van hun punt (14 lijsten, 2.274 punten in 40 stadstegels, 7 in `poiRest`;
`index.pois.layers` zegt welke tegel welke lijst draagt). Lezers vragen per laag
(`poiLayerPlaces`/`poiLayerPlace`) met `map.meta` als terugval. Gebieden: vijf lagen
uit `game/grenzen.json` (Kadaster/CBS, 1/10/202/123/644), een catalogus van 151
dingen, profiel `gde-gebieden-v1` per speler, safehouses in wijken en woonplaatsen.
Een verhaalplek uit Deel 4 is geen rij in dat systeem: het verhaal noemt de plek,
`safehuizen.js` beslist of je er kunt rusten (ADR 0021).

Dagelijks leven (epic #1181, `worldlife.js`, docs/WERELD-LEVEN-21-11.md): markt, artiesten, studentenfeest, kermis, wandelaars, hardlopers, toeristen en dieren zijn een pure functie van kalenderdag en klok (zomerlaag van het weer erbij), met een vast budget van drie InstancedMesh-objecten; test `worldlife_test.mjs` en `worldlife3d_test.mjs`.

## Regels voor een nieuwe feature

1. Geen nieuwe kaartbron: lees de tegel van je punt, of de handlaag met
   osm-/bag-id als sleutel. Geen `citymap`-achtig bestand, geen `inCity`, geen
   tweede waarheid.
2. Coördinaten in het world-frame (via `worldframe.js`-helpers of RD); nooit het
   oude equirectangulaire frame, nooit een eigen projectie.
3. Eén systeem per onderwerp: `worldbuilder.js` + `derive.js` voor afleiding,
   `surfaceAt` voor hoogte, `waterAt` voor water, `junctionModel`/`laneFields` voor
   wegen. Geen eigen hoogte-, water- of routeafleiding.
4. Nieuwe data hoort in een sectie: `gdt.js SECTION` + schrijver
   (`pack_tiles`/`tileBlob`) + lezer (`tileworld`) + test. Onbekende secties worden
   overgeslagen en een oude wereld blijft werken; een indexblok is een toevoeging,
   geen voorwaarde. Afgeleide renderdata die niet per tegel bestaat (de gebakken
   terreingrond, `terrain.bin`) is een bestand naast de tegels, geen sectie; zie
   ADR 0030.
5. Lees per tegel, niet per wereld: geen nieuwe hele-array-lezer (#314 C1);
   gebruik de grids of `poiLayerPlaces` met terugval, en houd de gepinde set klein.
6. Een nieuwe plek met iets te doen krijgt een sleutel in `SPEL_SLEUTELS`
   (`game/js/gebieden.js`, #414), anders telt hij niet mee voor de gebieden.
7. Nederlands, verzonnen namen voor merken, altijd zomer; echte plaatsen en
   gebouwen mogen.
8. Een pand dat je kunt betreden (interieurs, ADR 0044, `docs/INTERIEURS-21-11.md`) heeft zijn interieur IN het pand, binnen de
   voetafdruk en achter de voordeur van de gevel; nooit een teleport naar een apart gebied. Een nieuwe soort is data
   (`interiorkinds.js`) plus een recept (`interiorlayout.js`) en een tekenaar per itemtype (`interiorbuild3d.js`), deterministisch
   uit het pandzaad, lui gebouwd en bij vertrek vrijgegeven, met een test op geldigheid en budget. Prestatie gaat voor dekking (ADR 0078,
   `docs/INTERIEUR-PERFORMANCE.md`): plannen en bouwen in plakken van de framesnijder (geen plak boven 8 ms), een vast budget per
   interieur (`interiorcensus.js`, `interior_perf_budget_test.mjs`), hooguit twee interieurs en zes mensen, niets per pand in de tegels.
   Openingstijden (`interioropening.js`) zijn sfeer: een doel van een missie of bijbaan, een pandstap, een winkel van het spel en de
   vaste panden van het verhaal staan altijd open (`interioraccess.js`, `interioropening_missies_test.mjs`). Een flat van drie lagen en
   meer heeft verdiepingen (`interiorflat.js`, #1556): steeds één verdieping in de scene, gewisseld met de lift of de trap.
9. Bewijs: determinisme, `world_tiles_test`, `tileworld_test`, `province_test`,
   `poisections_test`, `gebieden_test`, en beeld op de vaste plekken.

## Open punten (met issue)

- Werelddocumentatie loopt achter (#468).
- Het kruispuntmodel leest de gestreamde provincietegels niet (#469).
- C2 (water-tweeling) is teruggedraaid; de gepinde stad houdt elke rij.

Opgelost op 29-10: #470 (twee safehouse-systemen naast elkaar). Het verhaal noemt
de plekken, `safehuizen.js` is de mechanic; de afspraak staat in ADR 0021 en de
verhaalplekken zijn verhaalfeiten in `docs/PROVINCIE-VERHAAL.md` §6.2.

## Tegel klaar voor de speler (#1354)

Een tegel geldt pas als klaar als zes niveaus in een keten kloppen: data, colliders, geometry, gpu (shaders gelinkt en texturen geüpload), lod en
population (`game/js/tileready.js`). In de nabije ring en in elk cutsceneshot gelden alle zes; verder weg minder. Laadscherm, opstart-warm,
benchmarkpoort en cutscenepoort wachten op die definitie, met een maximumtijd en een nette melding. Uitleg: `docs/wereld/TEGEL-KLAAR-28-11.md`.

## Verhaalgebieden (#1361)

Vier verhaalgebieden (Waddenkust en Lauwersmeer, Hogeland en Veenkoloniën, stad Groningen,
Westerkwartier en Gorecht) staan als data in `game/js/storyareas.js`: sfeer, plekken met een
echte kaartpositie (binnen de provincie), bijfiguren, loopbanen met hun thuisgebied en een
verwijzing naar de muzieklaag. `regionAt(x, y)` en `regionsOfStep(stap)` zijn zuivere regels; het
verhaal wijst er een richting mee, niets sluit het gebied af. Bron: `docs/verhaal/bijbel-28-11/03-wereld-en-bouwplan.md`
1.2; test `scripts/storyareas_test.mjs`.

## Akkers en water (#1486)

Een vaste akker houdt voorbij het einde van een rij minstens 14 m vrij van water, zodat een trekker op de wendakker kan keren zonder in de sloot te rijden (`KEER_RUIMTE` in `game/js/fieldsite.js:16`). Controle op de echte kaart: `node scripts/world/wendakker_audit.mjs`.

## Laden achter het laadscherm (#1487)

Achter het dekkende laadscherm tekent het spel hoogstens om de 250 ms een beeld; het streamingbudget per frame is max(20, 0,5 × frametijd) ms, tot 80 ms. Zo komt de omgeving ook op een drukke computer binnen ongeveer 15 s klaar. Meten: `scripts/qa/laadtijd_meet.mjs`; test: `scripts/laadtijd_test.mjs`.

## Huis van Beppe (S16)

Het huis van Beppe ligt binnen de provincie Groningen (ongeveer 40 m van de grens), zodat het in de gestreamde wereld staat.

## Bomen op hun echte plek (#1460)

De groenhaak van de wereldbouwer (`game/js/builderhooks.js`, regels in `game/js/treeplacement.js`, bouw-only) zet bomen in deze volgorde van zekerheid: een gemapte boom (OSM `natural=tree`, `tree_row`, met soort en hoogte uit de tags) gaat voor een kroon uit het AHN-kroonhoogtemodel (DSM min DTM, `scripts/world/canopy_trees.mjs`, `fetch_ahn.py --chm`), en die gaat voor de regel van het gebied (bos 9 m, kerkhof, boomgaard in rijen, erfsingel, struweel, park, tuin, achtertuin). Waar een tegel het kroonhoogtemodel heeft, gelden de gebiedsregels daar niet. Nooit een nieuwe boom op een rijbaan, in een gebouw (ook een gebouw van de buurtegel dat over de rand reikt), in water of op het spoor; hoogstens 4095 nieuwe bomen per tegel; de stadsbouw vult geen parken, tuinen en achtertuinen. Nieuwe soorten staan achteraan in `SPECIES` (els, knotwilg, fruitboom), altijd in zomerloof. Bewijs: `node scripts/treeplacement_test.mjs` en `node scripts/world/boomrealisme_audit.mjs` (dichtheid per klasse, bosomtrek, AHN-vergelijking, bytes en decodeertijd); detail en meting in `docs/BOMEN-REALISME.md`.

## Grond uit echte data (#1168)

De grondkleur komt uit de open luchtfoto (PDOK, ontwikkelingsdata buiten git): per tegel een palet van hooguit 32 gemiddelde kleuren
met een landbedekkingsklasse en één byte per cel van 8 m, BLOB `gk1` (`game/js/groundcolor.js`, ADR 0080). Het spel legt hem in de
texture van het gebakken licht (kanalen g, b, a) over terrein en grasvlakken; geen extra texture of draw call. De verharding per weg
(`srf` in de wegrij: asfalt, rode of grijze klinkers, tegels, grind) komt uit de BGT en wint van de hashkeuze in `roadsurface.js`;
BGT-hekken worden gemapte FURNITURE-rijen (`bgt: 1`). De BGT komt in bulk uit `scripts/world/bgt_bulk.mjs`. Beide zijn een
stap na de tegelbouw (`scripts/world/groundcolor_bake.mjs`, in de stage), standaard alleen voor de streamende provincietegels.
Bewijs: `groundcolor_test`, `aerialphoto_test`, `roadsurface_bgt_test`, `scripts/world/grond_realisme_audit.mjs`. Naslag en
commando's: `docs/GROND-REALISME.md`, bronnen: `docs/DATA-BRONNEN.md`.

## Echte wereld: gewassen, graslanden, hoogspanning (#1460)

De wereld volgt waar het kan een openbare bron (docs/ECHTE-WERELD-DEKKING.md, bronnen in docs/DATA-BRONNEN.md). Het echte gewas
per perceel en de graslanden komen uit de BRP Gewaspercelen (`scripts/world/fetch_brp.mjs`, ontwikkelingsdata in `data/cache/brp`,
nooit door het spel opgehaald): kolom 9 van `bezit-percelen.json`, PARCELS met `use: 'grasland'` (buiten Bezit) en de rotatie per
streek in `ruralarea.js`. Hoogspanningsdraden volgen de `power=line`-ways van het extract (`farprops.mjs`). Bewijs:
`echte_wereld_realisme_audit.mjs`, `gewas_realisme_audit.mjs`; tests `brp_gewas_test`, `farprops_lines_test`, `echte_wereld_test`.

>>>>>>> v077-x-heroherstel
>>>>>>> v077-x-hero-erfgoed
## Hero-landmarks (ADR 0077)

De herkenbare stadsgebouwen (Martinitoren, Martinikerk, Goudkantoor, Stadhuis, Hoofdstation, Euroborg, Groninger Museum, Forum, Academiegebouw, Der Aa-kerk, Prinsenhof, Provinciehuis, Korenbeurs, Stadsschouwburg, twee pakhuizen, Sint-Jozefkathedraal) hebben vier niveaus: een heroniveau van 15.000 tot 60.000 driehoeken tot 80 m (Midden), 160 m (Hoog) of 180 m (Ultra), massa tot 400 m, silhouet tot 1.500 m en daarbuiten een blok met een spits. Hooguit drie heroes tegelijk, hooguit 250.000 driehoeken in beeld, 40 MB geometrie, bouwen in plakken van 8 ms, geen nieuwe shaders. Procedureel in `game/js/landmarks/` op de echte voetafdruk; zie `docs/LANDMARKS-HERO.md`. `?perfoff=herolandmarks` zet het uit.

<<<<<<< HEAD
<<<<<<< HEAD
## Landmarks in de provincie en gebouwdetail (v077-x)

De OSM-kits (`landmarkkit.js`, drie niveaus, budgetten 16.000 / 4.000 / 900 driehoeken) krijgen hun detail in `game/js/provincekits.js`: vier kerktypen, vier molenontwerpen, borgen met eigen ontwerp, boerderijtypen, sluiswachtershuizen, bolwerkaankleding in Bourtange, en tegelregels voor dorpshuis, gemaal, sport- of zwemhal en zeehondenopvang (een pand met een plek erin houdt zijn eigen gevel). Het gebouwdetail van woningen en winkels (`buildingdetail.js`) is een pakket per tijdperk en type in een eigen LOD-mesh binnen 80 m, met een plafond per pand en `?perfoff=gebouwdetail`. Alles is procedureel en deterministisch: geen tegelbytes, geen toestand, elke speler bouwt hetzelfde. Ontwerp, tabellen en wat in Electron gemeten moet worden: [docs/LANDMARKS-PROVINCIE.md](../../docs/LANDMARKS-PROVINCIE.md); tests `provincekits_test.mjs` en `buildingdetail_test.mjs`.

## Gebouwregister (ADR 0090)

Het model, de LOD, het uiterlijk en de rol van een gebouw worden op één plek beslist: `game/js/gebouwregister.js` (puur, zonder three.js). Inventaris en
migratieplan: `docs/GEBOUWREGISTER-INVENTARIS.md`; rapport op de echte wereld: `docs/gebouwregister-rapport.html`. Status: de module bestaat en wordt getest;
de bronnen sluiten zich aan na de hero-merge (nog niemand roept hem aan).

1. **Sleutel:** het BAG-pand-id (`bag:` + 16 cijfers), anders de OSM-id (`osm:<id>`, met `c0_-1/` ervoor als de tegel bekend is), anders `gid:`, anders het positieId
   (`pos:...`, `positieid.js`). `normaliseerSleutel(x)` en `sleutelsVan(b)` zijn pure functies; een naam is geen sleutel en telt alleen samen met een plek.
2. **Item:** `registreer({ id, soort, sleutel | plek { x, y, r } (+ naam) | past(b), ring | voetafdruk { x, y, len, wid, angle }, builder, lod, look, tags, prio, gameplay { woning, winkel, missie, interieur, bezit } })`.
   Een bron heeft altijd een herkenning; een naam zonder plek, een onbekende soort of een dubbele id is een fout. `kies(b)` geeft `{ winnaar, bronnen, reserve, velden, gameplay, lod, reden }`.
3. **Voorrang (vast):** gameplay > hero > kit > top5000 > profiel. Daarbinnen `prio` (hoger wint; een oud handmatig model is `-10`), dan de sterkte van de overeenkomst (sleutel 3, naam met plek 2, plek 1, `past` 0), dan de id.
   Een lager niveau valt weg waar een hoger een bouwer heeft; de verslagen modellen zijn `reserve` (een silhouet onder de winnaar), nooit een tweede model. Per **veld** wint de eerste bron die het veld heeft: de hero levert het model, het profiel de kleur.
   Gameplay-rollen tellen van alle bronnen samen: een rol hoort bij het gebouw, niet bij het model.
4. **LOD:** `kies().lod` is de soort uit `lodregistry.js`: gameplay `landmark`, hero `hero`, kit `kit`, top 5000 `building5000`, profiel `building`; een bron mag er een eigen opgeven.
5. **Dubbel:** `dubbel()` zoekt twee bronnen met een bouwer op dezelfde sleutel of met middelpunten binnen 15 m en meer dan 50% overlap van de kleinste voetafdruk; per paar `beslist` (rang of prio verschilt)
   of een **botsing** (alleen de id beslist). `rapport()` telt per soort en LOD-soort. Alles deterministisch en onafhankelijk van de volgorde van registreren; `maakGebouwregister()` geeft een eigen, resetbaar register.
6. **Migratie:** modelcode blijft waar ze is; alleen de keuze verhuist naar `kies()`. Eerst schaduwmodus, dan gameplay (`thuis3d.js`), de hero-registers, `landmarks3d.js`, de kits, de markt, de top 5000, profiel en kleur, de LOD en de lezers van `b.landmark` (inventaris sectie G).
   Geen nieuwe `if` in `buildBuildingMeshRaw`, `builderOf` of `ownBuildingModel`, geen nieuwe `...EntryFor` met een eigen straal.
7. **Test en rapport:** `scripts/gebouwregister_test.mjs` (regels, voorrang, `dubbel()`, sleutels, determinisme, resetbaar), `scripts/hero_dubbel_test.mjs` (de bekende modelplaatsen als bronnen; het aantal botsingen staat in `scripts/gebouwregister_budget.json` en mag alleen dalen) en
   `scripts/world/gebouwregister_rapport.mjs` (leest de wereld alleen-lezen en schrijft `docs/gebouwregister-rapport.html`).

## Echte data voor de stad (0.77, #1460)

De stad gebruikt open data die tijdens de ontwikkeling is opgehaald en als compact bestand in de repo staat; het spel haalt niets op (constitution 4). Bomen en straatmeubilair van de gemeente Groningen (`game/data/stadsmeubilair_groningen.json.gz`, CC BY 4.0) komen via `stad_na.mjs` op hun echte plek, met dubbelen binnen 2 m samengevoegd en niet in een gebouw, op een rijbaan of in water (`scripts/world/gemeente_meubilair.mjs`, audit `scripts/world/stadsmeubilair_audit.mjs`). `buurtMix(x, y)` (`game/js/buurtmix.js`, CBS Wijk- en Buurtkaart 2024, alleen geaggregeerde cijfers) stuurt de leeftijd, het tempo en het doel van de voetgangers (nooit boven het gewone doel). Openingstijden komen uit de OSM-tag `opening_hours` (`game/js/openinghours.js`, `game/js/openingreal.js`) met een typestandaard per soort; eigen panden en missiepanden blijven altijd open. Bronnen, methodes en wereldbouw-commando's: [docs/ECHTE-DATA-STAD.md](../../docs/ECHTE-DATA-STAD.md).

Elk volume van een hero- of kitmodel is een gesloten schil: geen open zijkanten, niets zwevend (zijkantdekking minstens 99%, `scripts/world/modelgaten_audit.mjs --strict`, `scripts/modelgaten_test.mjs`). Wat echt open is (de Euroborg-tribune, een klokkenstoel, een wachttoren op palen) staat met een reden op de open-lijst (`entry.open`, `KIT_OPEN`), met een gesloten muur of het maaiveld erachter. Het Forum volgt de BAG-omtrek en de 3D BAG-hoogte van zijn pand (`scripts/forum_vorm_test.mjs`, `docs/FORUM-VORM.html`); zie `docs/MODELGATEN-19-12.md`.

## Landmarks in de provincie en gebouwdetail (v077-x)

=======
## Hero-landmarks (ADR 0077)

De herkenbare stadsgebouwen (Martinitoren, Martinikerk, Goudkantoor, Stadhuis, Hoofdstation, Euroborg, Groninger Museum, Forum, Academiegebouw, Der Aa-kerk, Prinsenhof, Provinciehuis, Korenbeurs, Stadsschouwburg, twee pakhuizen, Sint-Jozefkathedraal) hebben vier niveaus: een heroniveau van 15.000 tot 60.000 driehoeken tot 80 m (Midden), 160 m (Hoog) of 180 m (Ultra), massa tot 400 m, silhouet tot 1.500 m en daarbuiten een blok met een spits. Hooguit drie heroes tegelijk, hooguit 250.000 driehoeken in beeld, 40 MB geometrie, bouwen in plakken van 8 ms, geen nieuwe shaders. Procedureel in `game/js/landmarks/` op de echte voetafdruk; zie `docs/LANDMARKS-HERO.md`. `?perfoff=herolandmarks` zet het uit. De provincie (haven, industrie, energie, kust: 173 modellen op 391 plaatsen, familie per type op de echte omtrek) doet hetzelfde vanuit `game/js/landmarks/heroprovincie_*.js` op plaatsen uit de kaartdata; zie `docs/LANDMARKS-HERO-PROVINCIE.md`.
=======
## Erfgoed-hero's (#1744)

Dezelfde vier niveaus (ADR 0077) voor 402 herkenbare gebouwen van de provincie (kerken, borgen en landhuizen, gasthuizen, molens, boerderijen, poorten, een watertoren): per gebouw een rij met de echte omtrek (OSM, afgeleid van de BAG) en de hoogte (3D BAG) in `game/js/landmarks/heroerfgoed_data.js` (gegenereerd door `scripts/hero_erfgoed_data.mjs`), een bouwer per soort (`heroerfgoed_<groep>.js`) en een kleine spec per gebouw. Het register `heroerfgoed_index.js` wordt door `heroregistry.js` overgenomen; een gebouw wordt op naam én plek herkend (dezelfde naam in een ander dorp is een ander gebouw). Controle: `node scripts/hero_erfgoed_test.mjs` (gesloten massieven, voetafdruk Jaccard >= 0,9, omtrekdekking >= 97%, hoogte binnen 5%). Statisch en deterministisch: elke speler bouwt hetzelfde. Zie [docs/LANDMARKS-HERO-ERFGOED.md](../../docs/LANDMARKS-HERO-ERFGOED.md).

## Landmarks in de provincie en gebouwdetail (v077-x)

De OSM-kits (`landmarkkit.js`, drie niveaus, budgetten 16.000 / 4.000 / 900 driehoeken) krijgen hun detail in `game/js/provincekits.js`: vier kerktypen, vier molenontwerpen, borgen met eigen ontwerp, boerderijtypen, sluiswachtershuizen, bolwerkaankleding in Bourtange, en tegelregels voor dorpshuis, gemaal, sport- of zwemhal en zeehondenopvang (een pand met een plek erin houdt zijn eigen gevel). Het gebouwdetail van woningen en winkels (`buildingdetail.js`) is een pakket per tijdperk en type in een eigen LOD-mesh binnen 80 m, met een plafond per pand en `?perfoff=gebouwdetail`. Alles is procedureel en deterministisch: geen tegelbytes, geen toestand, elke speler bouwt hetzelfde. Ontwerp, tabellen en wat in Electron gemeten moet worden: [docs/LANDMARKS-PROVINCIE.md](../../docs/LANDMARKS-PROVINCIE.md); tests `provincekits_test.mjs` en `buildingdetail_test.mjs`.
