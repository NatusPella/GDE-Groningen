# Gebouwregister: inventaris van alle plekken die een gebouw zijn uiterlijk geven

Stand 19-12, op main (`51c08e244`) en de nog niet gemergde v077-branches (gelezen met `git show <branch>:<pad>`, niets gemerged).
Aanleiding (eigenaar, 19-12): "Je beschrijft allemaal plekken waar gebouwen gedefinieerd staan, is dat niet een beetje gek? En af en toe
verwarrend!" Het House of Groningen (OSM 749915414) had drie modellen. Ontwerp: [ADR 0090](../.specs-fire/standards/adr/0090-een-gebouwregister.md)
en de sectie "Gebouwregister" in [wereld.md](../.specs-fire/standards/wereld.md). Code: `game/js/gebouwregister.js`.
Het rapport op de echte wereld: [gebouwregister-rapport.html](gebouwregister-rapport.html) (`node scripts/world/gebouwregister_rapport.mjs`).

## Kern in zeven regels

1. Op main beslissen minstens **twaalf plekken** (A2 tot A13) over het model van een gebouw; de branches voegen er **zeven eigen herkenners** bij (B1, B3, B4, B5, B6, B7, B8), plus een verfijning (B2, B9) en drie kleur- en profielbronnen (B10, B11, B12). Bijna geen kent de ander (alleen `stedenCoversKit` en de uitsluiting van de top 5000).
2. Er zijn **vijf verschillende sleutels**: de naam, `b.landmark`, een positie met een straal (3 m, 8 m, 9 m, 15 m, 40 m, 60 m), het BAG-nummer en
   een kaartvak (32 m of 128 m). Een naam is niet uniek ("Stadhuis" staat overal); een positie met een straal botst met een buurpand.
3. **De volgorde is toevallig**: ze volgt de volgorde van de `if`'s in `buildBuildingMeshRaw` (models3d_buildings.js) en `builderOf`
   (landmarks3d.js). Elke nieuwe branch voegt een `if` toe voor of na de bestaande en bepaalt zo ongezien wat wint.
4. Op de snapshot van de bekende modelplaatsen (785 plaatsen) vindt het register **83 paren** modellen binnen 15 m, waarvan **27** twee modellen
   van dezelfde soort en prio zijn (een echte botsing: alleen de id beslist). Zie `scripts/hero_dubbel_test.mjs --lijst`.
5. Op de echte wereld (449.463 gebouwen, de tegels van integratie-0.74) komen **2.120 gebouwen** met minstens een eigen bron uit de bus, waarvan
   **340 met twee of meer modellen** op dezelfde plek. **10 paren hero tegen hero** staan op hetzelfde pand (de bedrijfshallen van `prov` en `steden`,
   Waterwolf, Watertoren Noord, het Hoofdstation), **25 paren kit tegen kit**.
6. De LOD-opgave (`lodregistry.js`) hangt aan de soort model, niet aan het gebouw: een gebouw met twee modellen krijgt twee LOD-systemen
   (de hero-LOD en de kit-LOD) die elkaar niet zien.
7. De gameplay-rol (thuis, winkel, bezit, interieur, missie) hangt aan het pand, maar wordt op zes plekken los van het model gezocht, elk met zijn eigen
   herkenning (OSM-id, `pointInPolygon`, naam, `b.entrance`).

## A. Op main

Kolommen: **beslist** = model (M), LOD (L), kleur of uiterlijk (K), gameplay-rol (G); **sleutel** = waarop het gebouw herkend wordt; **wint** = waar het
in de volgorde staat; **botst met** = waar het een tweede bron raakt.

| # | Bron | Bestand | Beslist | Sleutel | Wint (volgorde nu) | Botst met |
|---|------|---------|---------|---------|--------------------|-----------|
| A1 | `ownBuildingModel`, `buildingLodStyle` | models3d_buildings.js | L (harde wissel of dither), K van de verre laag | `b.landmark`, `marktKind(b)`, `hasLandmarkModel(b)` | beslist alleen of een gebouw "eigen model" heet; geen model zelf | elke nieuwe modelbron moet hier handmatig bij (de branches hangen er `isHeroBuilding(b)` aan) |
| A2 | `buildBuildingMeshRaw` | models3d_buildings.js | M: de vier takken in vaste volgorde | `b.landmark && b.name` | 1. GLB uit landmarkmodels.js, 2. marktgebouwen, 3. landmarks3d, 4. de generator (+ buildingdetail) | de hele rest van deze tabel |
| A3 | `landmarkmodels.js` (`getLandmarkModel(b.name)`) | landmarkmodels.js | M (een GLB), alleen Martinitoren | `b.name` bij `b.landmark` | als eerste, zodra de GLB geladen is | de hero en de kit van de Martinitoren; het gebouw heeft tot de GLB geladen is een ander model |
| A4 | `builderOf(b)` | landmarks3d.js | M | `b.model` > `b.landmark` (BUILDERS) > `b.name` (NAMED, 8 namen) > `kitFor(b)` | de ketting is de volgorde | thuis3d (`b.model`), de kits (`kitFor`), de hero's |
| A5 | `BUILDERS` en `NAMED` | landmarks3d.js | M (Martinikerk, Bouwpakhuis/EIKEA, Stadhuis, Prinsenhof, Synagoge, Sint-Jozefkathedraal, Stadsschouwburg, Pepergasthuis, Apenrots, Rijkskantoor) | de **naam** (`b.landmark` of `b.name`) | na `b.model` | de hero-landmarks vervangen dezelfde namen; zonder plekcontrole werkt een "Stadhuis" in een ander dorp |
| A6 | `registerBuildingModel(key, fn)` en `MODELS` | landmarks3d.js | M | de tekst in `b.model` | eerst in `builderOf` | thuis3d zet `b.model` op een pand; niets controleert of dat pand ook een hero of kit heeft |
| A7 | `kitFor(b)` met `kitItemFromBuilding` | landmarks3d.js, landmarkkit.js | M (de dagelijkse kits: boerderij, silo, fabriek, flat, school, station, stadhuis, museum, kerk) | OSM-type en naam (regex), oppervlak, hoogte | laatst in `builderOf` | de kitlaag (A8); het hero-register; de kerk in kits en in `landmarkkits.json` |
| A8 | kitlaag: `landmarkkits.json`, `ommelandlandmarks.js`, `landmarklayer3d.js` | ommelandlandmarks.js, landmarklayer3d.js, game/landmarkkits.json | M en L (`LOD_FULL/MASS/SKY`) | positie en straal (`kitCoversBuilding`: 90 m, 3 m rand), `COVER_KINDS` | verbergt het tegelgebouw (`coverBuildings`), tekent de kit zelf | A7: dezelfde kerk is een tegelkit en een kitlaag-item; bij een toren apart (`tower`-items) |
| A9 | marktgebouwen | marktgebouwen.js | M (Korenbeurs, Groot Handelshuis, Calmershuis) en K (de historische gevels) | naam (`MODELS[b.name]`), `b.markt`, een pleinstraal van 60 m en een gevel binnen 32 m | tweede in `buildBuildingMeshRaw`, voor landmarks3d | `marktKind` kijkt zelf naar `hasLandmarkModel` om niet te botsen: de volgorde staat in twee bestanden |
| A10 | thuis (woning van Tammo en Tessa) | thuis3d.js, home.js, home3d.js, homefootprint.js, flatbuilding.js, flat_location.js | M (`hogToren`, `atlasToren`, `galerij60`, `peutShop`, `boumaRij`), G (woning) | OSM-way 749915414 (`isHomeTowerRow`), naam `Atlas`, `Polluxflat`, `Castorflat`, `Morgensterflat`, een positie van 21 m voor de Bouma-rij | zet `b.model`; wint in `builderOf` (eerste) | de hero van House of Groningen (stad3), de kit `flat`; drie keer dezelfde voetafdruk (homefootprint, flatbuilding, home.js TOWER) |
| A11 | Paddepoel | paddepoel3d.js, thuis3d.js (`tagPleiadenlaan`) | M (de straat, het plein, de luifel), K | een positie (`-1296.56, -1041.67`) en een polygoon | los van het gebouwpad: eigen meshes naast het pand | `Winkelcentrum Paddepoel` staat 17 keer als landmark in de wereld; de steden-hero's zetten er een winkelcentrum bij |
| A12 | `buildingPatches` | mapdata.js (regels 850-880) | alles: `Object.assign(b, p.set)` (`landmark`, `model`, `type`, `h`, ...) | `bounds` (0,6 m), `landmark`-naam of een punt | bij het laden, voor alles | zet de velden waarop A2 tot A7 kiezen; niemand ziet welke patch welk model veroorzaakt |
| A13 | `landmarks` in `stad.json` | game/stad.json, mapdata.js | M (via `b.landmark` en `landmarkKind`), de naam en het soort (`tower`, `church`, `mall`) | de naam | bepaalt `b.landmark` | de hero-tabellen (`herofootprints.js`) herkennen dezelfde namen opnieuw; 30 rijen van de echte wereld hebben `b.landmark` |
| A14 | gebouwprofiel (op main nog `ERA_FAMILIES`) | models3d_buildings.js, buildingtype.js | K (bouwperiode, palet), raamstijl | `b.year` uit BAG | de generator, laatste | op de branches komt `buildingprofile.js` (B-realisme en B-top5000) |
| A15 | `buildingdetail` en daken | models3d_buildings.js (op main nog klein) | M-detail (goten, kozijnen), alleen voor de generator | het pand zelf | alleen als er geen eigen model is | `ownBuildingModel` slaat het over |
| A16 | `farlod.js` | farlod.js | L (de verre laag: massa, kleur, `namedSilhouette`), K (`buildingLodStyle`) | `ownBuildingModel(b)` en `NAMED` | laatste laag voor elk gebouw | het silhouet komt van `NAMED` alleen; kits en hero's hebben een eigen silhouet |
| A17 | `lodregistry.js` | lodregistry.js | L-soorten (op main alleen `building`; de branches voegen `landmark`, `hero`, `kit`, `building5000` toe) | de soort | de aanroeper kiest | niets koppelt een gebouw aan een soort |
| A18 | `scene3d.js` | scene3d.js | L (`addBuildingFade` voor wie geen eigen model heeft), `isSkyline` (`landmarkKind === 'tower'`) | `ownBuildingModel(b)`, `b.landmarkKind` | beslist per gebouw of het faded | een tweede plek die `landmarkKind` leest (ook pigeonmode.js, startscreen.js) |
| A19 | `interiors.js`, `interiorkinds.js`, `interiorrules.js`, `shopspots.js`, `facilities.js` | game/js | G (interieur, winkel, voorziening) | `b.entrance` (gezet bij het tekenen van de gevel), `b.landmark`, `b.rooms`, `placePointFor(b.pts)`, `pointInPolygon` | na het model | een gebouw met een hero-gevel heeft geen `b.entrance` van de generator; `interiorkinds` weigert `b.landmark` |
| A20 | bezit en bedrijven | bezit*.js, business*.js, bezitwoningen.js, sponsorpanden.js, safehuizen.js | G (te koop, bedrijf, safehuis) | OSM-id (`osm`), `r.landmark` weigert | los van het model | een gekocht pand met een hero-gevel; `safehuizen.js` verbiedt `b.landmark` maar niet `b.model` of een hero |
| A21 | sport en voetbal | voetbalparken.js, voetbalparkendata.js, voetbal*.js, sportplekken.js | G (veld, club), geen gebouwmodel | de plek uit `sportplekken.json` | los | de kit `sporthal` en de steden-hero `sporthal` zijn dezelfde hal |
| A22 | missies en doelen | missions*.js, missiontarget.js, missionsdata_zij2.js, realsets.js | G (missiegebouw, set in een echt pand) | `spec.landmark` (naam in `map.meta.landmarks`), een zoekstraal en het soort pand | los | `realsets.js` kiest "een echt pand van het soort" deterministisch; een hero erin heeft een andere gevel en deur |
| A23 | worldbuilder en tegels | worldbuilder.js, tileworld.js, gdt.js | de bron: `type`, `h`, `name`, `year`, `osm`, `bag`, `landmark`, `bounds` in de rij | OSM-id en BAG-nummer in de rij | vóór alles | het BAG-nummer staat in 34.767 van 449.463 rijen (8%), de OSM-id in 444.470 (99%); geen BAG-nummer bij de rest |
| A24 | pandindex | positieid.js (soort `building`) | een stabiel id uit de plek (0,5 m) | positie | nog nergens op main | de realisme-branch bedoelt hem als sleutel voor het profiel |

## B. Op de nog niet gemergde branches

Gelezen op `git show <branch>:<pad>`. Alle zeggen "Samen spelen: statisch en deterministisch", geen enkele noemt de andere.

| # | Branch | Bestanden | Beslist | Sleutel (waarop het gebouw herkend wordt) | Voorrang of koppeling | Botst met |
|---|--------|-----------|---------|-------------------------------------------|----------------------|-----------|
| B1 | v077-x-landmarks1, -landmarks3 | landmarks/heroregistry.js, herolayer3d.js, herolod.js, herofootprints.js, herokit.js, `stad3*` | M en L (de eerste 17 hero's, plus stad 3: 6 modellen) | `b.landmark` of `b.name` **en** een plekcontrole van 60 m (`PLACE_R`) in `HERO_FOOTPRINTS`; stad3 ook `place` {x, y, r} voor een pand zonder naam | `isHeroBuilding(b)` in `ownBuildingModel`; de oude silhouet blijft LOD 2; `?perfoff=herolandmarks` zet ze uit | A3 tot A5 (zelfde namen), A8 (kits), B3, B5 |
| B2 | v077-x-landmarks2 | provincekits.js, buildingdetail.js (380), landmarkkit.js | M-detail op de kits (kerk: 4 types, molen: 4, borg, boerderij, fort, sluis, pub, gemaal, sporthal, opvang, centrale, station) en `buildingdetail` voor huizen en winkels | de kit-item (`p.kind`), `churchType(p, t, h)` op voetafdruk en bouwjaar; `buildingdetail` op tijdperk en archetype | verfijnt de kit; hetzelfde kit-id | de kit-soort wordt `kit` in lodregistry; de steden-hero en erfgoed-hero's vervangen dezelfde kerk, molen en borg |
| B3 | v077-x-hero-stad2 | landmarks/herocity2_*.js (13 bestanden) | M en L voor onderwijs, zorg, cultuur, sport, torens, flats, winkels, hotels | de **plek en de grootte** (`stad2EntryFor`: middelpunt binnen 9 m en oppervlak binnen 30%, raster van 128 m) | gebruikt `heroregistry`'s vorm; een eigen test `scripts/hero_dubbel_test.mjs` | B1, B4, B5 en de kits |
| B4 | v077-x-hero-steden | landmarks/herosteden_*.js | M en L: torens, strook-flats, theater, kantoor, ziekenhuis, school, winkelcentrum, fabriek, hotel, sporthal | de **positie en oppervlak** (`stedenEntryFor`: de bounds-middens binnen 3 m en 20%) | `stedenCoversKit(it)` laat een kit weg die op een steden-hero staat (**de enige plek waar twee bronnen elkaar kennen**) | de bedrijfshallen van B6 (7 dezelfde panden), de kits, het Winkelcentrum Paddepoel |
| B5 | v077-x-hero-provincie | landmarks/heroprovincie_*.js | M en L: tanks, silo's, schoorstenen, watertorens, centrales, hallen, gemalen, masten, bakens, hangars, huizen | **sites** (`HERO_PROV_SITES`, uit de kaartdata, op OSM-id en plek) | geen koppeling met kits of steden | B3, B4, B7 (watertorens, gemaal Waterwolf) |
| B6 | v077-x-hero-erfgoed | landmarks/heroerfgoed_*.js | M en L: kerken, borgen, molens, boerderijen, poorten, torens | `ERFGOED_DATA`: **naam, plek (40 m zoekstraal in het script)** en het OSM-id van het gevonden pand (`osm`, `area`) | voegt zich in `heroregistry.js` met `ERFGOED_ENTRIES` (de enige regel in het gedeelde register) | de kit-kerk (A7, A8) in 344 paren kit tegen hero; B5 (Waterwolf, Watertoren Noord) |
| B7 | v077-x-stations | landmarks/herostations_*.js, herostationfootprints.js, bushalte.js | M en L: streekstations, stationsgebouwen, perrondaken, haltes, overkappingen, fietsenstallingen, kiosken | het middelpunt binnen 8 m van een tabelrij (`MATCH_R`, raster van 64 m); een station heeft geen naam | eigen laag (`herostations_layer3d.js`) | het Hoofdstation (hero `railterminal.js`), de kit `station` en de halte-kit van B2 |
| B8 | v077-x-top5000 | top5000.js, top5000types.js, models3d_buildings.js (+259), landmarks3d.js (+18) | M, K en L: 19 typen, 2 tot 5 varianten, drie niveaus (`building5000`) | het BAG-nummer (`e.id`, `b.bag`) en anders de plek (raster van 32 m, `top5000At(x, y, 4)`) | `topOf(b)` is `null` voor `b.landmark`, een eigen model, een kit of een marktpand: **de uitsluiting staat in de selectie, niet in de runtime** | het uitsluiten op de dag van de selectie: een hero die er later bij komt, wordt niet meer uitgesloten |
| B9 | v077-x-heroherstel, -herovergelijk | landmarks/herooutline.js, herooutlines.js, provincekits.js (746), landmarkkit.js (+47), models3d_buildings.js (+42) | M: de hero op de echte BAG-omtrek in plaats van een rechthoek; herstel van de hero's op de kits | `HERO_OUTLINES[id]` per hero-id en `HERO_FOOTPRINTS` | wijzigt B1 en B2, geen eigen koppeling | de vorm van de hero op de plek van de kit |
| B10 | v077-g-realisme | buildingprofile.js, roofwings.js, buildingheights.js, models3d_buildings.js (+138), worldbuilder.js, scripts/world/dakkleur_lib.mjs | K, M (daken per vleugel), `hm`, `rd`, `pt`, `dk` in de rij | **het positieId** (`positieId('building', x, y)`) | de generator, laatste (profiel); `buildingProfile(b, cx, cy)` | de plek voor de kleur is hier een tweede (naast B11 en de top 5000) |
| B11 | v077-x-gevelkleur | facadecolour.js, game/data/gevelkleuren_landmarks.json, buildingprofile.js | K (de gemeten gevelkleur, DS3-band) | `[osmId, x, y]` en een straal van 15 m (`MATCH_RADIUS`) | leest in `profileOf` (A14 op main) en in de top 5000 | B10, B8: drie kleurbronnen |
| B12 | v077-g-interieur | interiors.js, interiorrooms.js, interiorprofile.js, interiorflat.js, interioraccess.js, interioraudit.js | G (de kamerindeling), K (`interiorprofile.js` is een adapter naar `buildingprofile.js`) | `b.entrance`, `gebouwprofiel(b)`, het pandzaad | haakt op B10 met `setBuildingProfileSource` | een hero-gevel zonder `b.entrance` krijgt geen interieur |
| B13 | v077-x-kunst | kunst/*.js, ambience3d.js, ambienceplan.js, ambiencemodels.js | M (beelden en kunstwerken in de openbare ruimte, geen gebouw) | Wikidata-id (`EIGEN_MODEL = {'Q2676704'}`), plek, `isInsideBuilding` | `EIGEN_MODEL` is een eigen uitsluitlijst voor "tekent een andere laag al" | de sfeerlaag (`ambience3d.js`) tekent hetzelfde beeld; de kunstlaag weet het alleen via die ene id |
| B14 | v077-p-gebouwlod | lodregistry.js, buildingfade.js, hlodblocks.js, scene3d/cull3d.js, farlod.js, occlusionraster.js | L (de vier niveaus van `building`, `landmark`, `hero`, `kit`, `building5000`) | de soort | de aanroeper kiest de soort | `building5000` en `hero` staan al in de registry maar de gebouwen worden er nergens aan gekoppeld |
| B15 | v077-d-parkeren | parkeerdata.js, parkeerbezetting.js, parkeerpaal.js, parkedcars.js, streetdetail.js | geen gebouwmodel; de plek van parkeerterreinen en -vakken kan een gebouw (een garage) raken | de plek | geen | de parkeergarage van de top 5000 (`parkeergarage`) en de plint van het House of Groningen (`HOME_PLINTH`) |

## C. De volgorde nu (en waarom ze toevallig is)

Op main, voor één gebouw `b`:

1. `buildingPatches` (A12) zet velden (`landmark`, `model`, `type`, `h`).
2. `tagKorenbloemstraat` en `tagPleiadenlaan` (A10) zetten `b.model` op een paar panden die ze zoeken op OSM-way of naam.
3. `buildBuildingMeshRaw` (A2): de GLB van `b.name` als `b.landmark` gezet is (A3), dan `marktKind` (A9), dan `hasLandmarkModel` (A4: `b.model` > `b.landmark` BUILDERS > `b.name` NAMED > kit), dan de generator met het profiel (A14).
4. De verre laag (A16) vraagt `ownBuildingModel(b)` en `namedSilhouette(b)`: een eigen mening over dezelfde vraag.
5. Los daarvan, en zonder dat het gebouw erbij betrokken is: de kitlaag (A8) verbergt tegelgebouwen waar een kit staat.

Op de hero-branches komt daar een zesde en zevende pad bij (B1 `isHeroBuilding`, B3 tot B7 elk een eigen `...EntryFor`), en `hero_dubbel_test.mjs` op
stad2 is de enige bewaking: een lijst met bekende plaatsen die met de hand wordt aangevuld.

## D. De botsingen, met voorbeelden

| Gebouw | Bronnen | Wat er gebeurt |
|--------|---------|----------------|
| **House of Groningen** (OSM 749915414, BAG 0014100040018389) | A10 (`hogToren` via `b.model`), B1 stad3 (hero), de kit `flat` (A7; `kitItemFromBuilding` geeft `flat` bij hoogte >= 22 m), homefootprint.js (HOME_TOWER), flatbuilding.js | drie modellen en vier voetafdrukken; op main wint `b.model` (eerste in `builderOf`), op de branch hangt de hero aan `isHeroBuilding` en wint die in `buildBuildingMeshRaw` **voor** `b.model` (de branch-volgorde: `if (isHeroBuilding(b))` komt vóór `hasLandmarkModel`). De uitkomst hangt af van de plek van een `if`. |
| **Atlas** (Pleiadenlaan) | A10 (`atlasToren` op de naam `Atlas` binnen 30 m van een vast punt) | herkenning op naam en positie; geen tweede bron gevonden, maar het is het enige gebouw dat zo gevonden wordt: een tweede "Atlas" binnen 30 m zou het model krijgen, en het register moet hem als gameplay kennen |
| **Martinitoren** | A3 (GLB), A5 (BUILDERS), A8 (`landmarkkits.json`: twee items), B1 (hero), A13 (`stad.json`) | vijf bronnen voor een toren; de GLB wint zodra hij geladen is, ook als de hero actief is |
| **Martinikerk** | A5 (BUILDERS), A8 (kit), B1 (hero), A13 | idem |
| **Winkelcentrum Paddepoel** | A13 (17 gebouwen met dezelfde landmarknaam), A11 (paddepoel3d), B4 (steden-hero `winkelcentrum`) | 17 losse delen met een naam en een straal; `b.landmark === name` zet ze allemaal; een hero erbij zou elk deel overschrijven |
| **Kerken** | A7 (`churchItemFromBuilding`), A8 (`landmarkkits.json`, ook als apart `tower`-item), B2 (`churchType`), B6 (erfgoed-hero: de kerken), B8 (top 5000 sluit ze uit) | per kerk twee tot vier bronnen; op de echte wereld 344 paren kit tegen hero op een pand of plek (beslist: de hero wint); de toren is een eigen kit-item binnen 15 m van zijn kerk |
| **Bedrijfshallen** (Delfzijl, Hoogkerk, Zoutkamp) | B4 (steden `fabriek`) en B5 (prov `hal`) | zeven keer **hetzelfde pand**, twee hero's van gelijke soort en prio; geen koppeling tussen de twee branches |
| **Gemaal De Waterwolf**, **Watertoren Noord** | B6 (erfgoed) en B5 (prov) | twee hero's op een pand |
| **Hoofdstation** | A5 (NAMED), A13 (`stad.json`), B1 (`railterminal.js`), B7 | handmatig model en nieuw hero beide met prio "oud/nieuw" |
| **Pakhuis Overijssel en Friesland** | B1 (`WAREHOUSE` met twee sleutels) | 12,7 m uit elkaar: puntmeting, twee verschillende panden (geen echte botsing) |

## E. Gevaren

1. **Dubbele dekking.** Twee bronnen tekenen hetzelfde pand: z-fighting op de voetafdruk, twee collisievormen, dubbele LOD's. De enige bewaking is een
   lijst met bekende plaatsen die een agent met de hand aanvult (`hero_bestaande_modellen.json` op stad2).
2. **Verschillende sleutels.** Naam (A5, B1, B6), `b.landmark`, positie met een straal van 3 m (B4), 8 m (B7), 9 m (B3), 15 m (B11), 40 m (B6), 60 m (B1),
   het BAG-nummer (B8) en het positieId (B10). Een straal van 9 m is voor een rijtjeshuis te groot (de buurman krijgt het model) en voor een
   fabriek te klein.
3. **De volgorde is toevallig.** Ze volgt de plek van een `if` in een bestand dat elke branch aanraakt; de merge van twee branches kan de volgorde
   stil omdraaien zonder dat een conflictmarkering verschijnt.
4. **Uitsluiting op een andere dag dan de keuze.** De top 5000 sluit hero's en kits uit bij de *selectie* (19-12); een hero die erna komt, wordt niet meer
   uitgesloten. Dezelfde fout zit in `stedenCoversKit`: alleen steden kent de kits.
5. **Rol en model lopen los.** Een woning, winkel, bezit of missie hangt aan het pand, het model aan de bron; `safehuizen.js` verbiedt `b.landmark`
   maar niet een hero. Een gekocht pand kan zijn deur kwijtraken als er een hero-gevel op komt.
6. **LOD per soort, niet per gebouw.** `ownBuildingModel` en `farlod.js` beslissen apart. Een gebouw met een hero en een kit heeft twee LOD's die elkaar niet zien.
7. **Drie voetafdrukken, drie hoogtes.** HOME_TOWER, flatbuilding.js en `HERO_FOOTPRINTS` bevatten dezelfde toren apart.
8. **Verborgen mutaties.** `buildingPatches` en `tagPleiadenlaan` zetten `b.model` en `b.landmark` zonder een spoor. Wie `b.model` leest, weet niet wie het gezet heeft.
9. **Kleur uit drie bronnen** (B10 profiel, B11 gevelkleur, B8 top 5000) zonder voorrang.
10. **Snapshotlijst veroudert.** Een lijst met bekende plaatsen (`hero_bestaande_modellen.json`) wordt vergeten; het register moet de bron zijn en niet een kopie.

## F. Wat het register nu al meet

`node scripts/hero_dubbel_test.mjs --lijst` (snapshot, puntmeting) en `node scripts/world/gebouwregister_rapport.mjs` (echte wereld, echte voetafdrukken):

| Meting | Waarde |
|--------|--------|
| bekende modelplaatsen (snapshot) | 785 |
| paren binnen 15 m (puntmeting) | 83, waarvan 56 beslist door rang of prio en 27 botsingen |
| gebouwen op de echte wereld | 449.463 |
| gebouwen met een eigen bron | 2.120 (746 hero, 1.372 kit, 2 gameplay) |
| gebouwen met twee of meer bronnen | 340 |
| paren op een pand of plek (voetafdrukken) | 480, waarvan 35 botsingen (10 hero tegen hero, 25 kit tegen kit) |
| snapshotplaatsen zonder pand | 16 (kit-torens en molens buiten de tegels) |

De cijfers staan in het rapport en veranderen met de wereld; het budget voor de botsingen staat in `scripts/gebouwregister_budget.json` en mag alleen dalen.

## G. Migratieplan voor na de hero-merge (voor de merge- en omzet-agent)

Regel: **geen modelcode verplaatsen**. Een bron houdt zijn bouwer (`buildMartinitoren`, `buildSite`, `kitBuilder`, `buildMarktGroup`, `buildTop5000`);
alleen de *keuze* verhuist naar `kies(b)`. De bron registreert zich met `registreer({ soort, id, sleutel | plek+naam | past, ring, builder, lod, look, tags, prio, gameplay })`
(zie ADR 0090 en `game/js/gebouwregister.js`). De volgorde hieronder is de volgorde van de commits; na elke stap draait `node scripts/gebouwregister_test.mjs`,
`node scripts/hero_dubbel_test.mjs` en `node scripts/world/gebouwregister_rapport.mjs` (de botsingen mogen alleen dalen).

**Stap 0: schaduwmodus (voordat iets verandert).** Nieuw `game/js/gebouwkeuze.js` (dunne adapter, ook pure): `keuzeVan(b)` cachet `kies(b)` op `b._keuze`
(niet-enumerable, zoals `_prof`) en schrijft een `devWarn` als de oude keten (`hasLandmarkModel`, `heroEntryFor`, `marktKind`, `topOf`) iets anders kiest dan het register.
Niets wordt omgezet; alleen de rapportage. Eén beeldrun (`--story-test` of `scripts/beeld`) toont de verschillen. `?perfoff=gebouwregister` zet de adapter uit.

**Stap 1: gameplay-modellen (lost House of Groningen en Atlas op).**
- `thuis3d.js`: `tagPleiadenlaan` en `tagKorenbloemstraat` zetten niet meer `b.model` maar registreren: `registreer({ soort: 'gameplay', id: 'thuis:hog', sleutel: 749915414, builder: 'model:hogToren', gameplay: { woning: 'thuis' }, ring: HOME_TOWER })`, idem `atlasToren` (sleutel uit de pandindex, anders `plek`+`naam: 'Atlas'`), `galerij60`, `peutShop`, `boumaRij`. De opgeslagen `b.model` blijft als terugval tot stap 9.
- `landmarks3d.js` `builderOf(b)`: eerste regel `const k = keuzeVan(b); if (k.winnaar && k.winnaar.soort === 'gameplay') return MODELS[k.winnaar.builder.slice(6)]`. `registerBuildingModel` en `MODELS` blijven (het zijn de bouwers).
- `homefootprint.js`, `flatbuilding.js`, `home.js` `TOWER`: de voetafdruk wordt de `ring` van de bron; de drie kopieën lezen `bron('thuis:hog').ring`.

**Stap 2: de hero-registers, per branch een regel.** Elk register krijgt een export `registreerHeroBronnen(register)` die zijn entries vertaalt; `heroregistry.js` roept ze allemaal aan (de enige regel die al bestaat voor `STAD3_ENTRIES`, `ERFGOED_ENTRIES`).
- v077-x-landmarks1/3 `heroregistry.js` `HERO_ENTRIES`: `registreer({ soort: 'hero', id: e.id, naam: e.keys, plek: { x: f.x, y: f.y, r: PLACE_R }, voetafdruk: f, builder: e, lod: 'hero' })` per `HERO_FOOTPRINTS`-rij; `heroEntryFor(b)` wordt `kies(b).winnaar?.soort === 'hero' ? winnaar.builder : null`.
- `stad3registry.js` (`STAD3_ENTRIES`): `place` wordt `plek` met `r`, `angleRef` blijft op de entry.
- v077-x-hero-stad2 `herocity2_registry.js`: `stad2EntryFor` (9 m en 30%) wordt een bron met `plek: { r: 9 }` en `ring` uit `site.poly`; de test `hero_dubbel_test.mjs` van die branch **vervalt** (de versie op main vervangt hem; haal de losse JSON `hero_bestaande_modellen.json` weg).
- v077-x-hero-steden `herosteden_registry.js`: `stedenEntryFor` (3 m en 20%) wordt `plek { r: 3 }`; `stedenCoversKit` vervalt (de voorrang doet dat).
- v077-x-hero-provincie `heroprovincie_registry.js` (`PROV_SITES`): sleutel = het OSM-id van de site (het staat in de site-gegevens).
- v077-x-hero-erfgoed `heroerfgoed_index.js` (`ERFGOED_FOOTPRINTS`): `row.osm` is al het sleutelveld: `sleutel: row.osm`, `plek` als terugval.
- v077-x-stations `herostations_registry.js` (`stationRowFor`, `MATCH_R` 8 m): `plek { r: 8 }` per `STATION_FOOTPRINTS`-rij.
- v077-x-heroherstel / -herovergelijk: `herooutline.js` en `HERO_OUTLINES` blijven de bouwer; de `ring` van de bron wordt de BAG-omtrek.
- **Eerste meetpunt:** `hero_dubbel_test.mjs` leest nu de echte registraties (`alles()` na `registreerHeroBronnen`), niet de snapshot; de tien hero/hero-paren van het rapport (7 bedrijfshallen prov-steden, Waterwolf, Watertoren Noord, Hoofdstation) moeten aan de bron eindigen: kies per paar een winnaar (`prio`) of verwijder de dubbele rij uit de losers' data. Budget in `gebouwregister_budget.json` omlaag.

**Stap 3: de handmatige modellen en de GLB.** `landmarks3d.js`: `BUILDERS` en `NAMED` registreren als `soort: 'hero', prio: -10, tags: ['handmatig'], naam + plek` (de plek komt uit `stad.json` `landmarks` en de bestaande `HERO_FOOTPRINTS`). `landmarkmodels.js` `getLandmarkModel(name)` wordt een bron `prio: -20, tags: ['glb']` voor Martinitoren (de GLB mag nooit meer een hero verdringen). `namedSilhouette(b, ring)` leest `kies(b).reserve.find(x => x.tags.includes('handmatig'))` als LOD-2 terugval onder een hero.

**Stap 4: kits.** `ommelandlandmarks.js` `prepareLandmarks`: elk kit-item wordt `registreer({ soort: 'kit', id: 'kit:' + id, sleutel: <pand dat het dekt, via kitCoversBuilding>, plek, ring: it.o, builder: it, lod: 'kit', tags: ['laag'] })`; `coverBuildings` verbergt een tegelgebouw als `kies(b).winnaar?.tags.includes('laag')`. `landmarkkit.js` `kitItemFromBuilding` (de tegelkit) wordt `soort: 'kit', prio: -5, tags: ['tegelkit']` (per gebouw lui, via `past`, niet vooraf). `kitCoversBuilding` en `COVER_KINDS` blijven als geometrie. `provincekits.js` (v077-x-landmarks2) is detail op dezelfde bron: geen eigen registratie.

**Stap 5: markt.** `marktgebouwen.js` `marktKind(b)`: `MODELS[b.name]` en `b.markt` worden bronnen `soort: 'hero', prio: -10, tags: ['markt']` met `plek`, de gevelzone (`SQUARES`, `FRONT_DIST`) een `past`. `marktKind` roept `hasLandmarkModel` niet meer aan (de volgorde staat in het register).

**Stap 6: top 5000.** `top5000.js` `setTop5000(data)`: per rij `registreer({ soort: 'top5000', id: 't5:' + e.id, sleutel: 'bag:' + e.id of 'osm:...', plek, builder: spec, lod: 'building5000' })`; `topOf(b)` wordt `kies(b).winnaar?.soort === 'top5000'`. De uitsluiting in `scripts/world/top5000_selectie.mjs` (hero, eigen model, marktpand, kit) mag blijven als bestandsgrootte-optimalisatie maar is niet meer de bewaking.

**Stap 7: profiel en kleur.** `buildingprofile.js` `buildingProfile(b, cx, cy)` blijft de generator; `facadecolour.js` `facadeAt(x, y, 15 m)` registreert als `soort: 'profiel'` met `look: { wand, dak }` en `sleutel: osmId` (gevelkleuren_landmarks.json heeft het OSM-id al); `profileOf` leest `kies(b).velden.look` voor de kleur en berekent de rest zelf.

**Stap 8: LOD.** `models3d_buildings.js` `ownBuildingModel(b)` wordt `!!keuzeVan(b).winnaar`; `buildingLodStyle` en `scene3d.js` `addBuildingFade` lezen `keuzeVan(b).lod` ('building', 'building5000', 'landmark', 'hero', 'kit' zijn de soorten van `lodregistry.js`); `farlod.js` en de HLOD-blokken (`hlodblocks.js`) nemen een gebouw met een model uit het blok als `keuze.winnaar`.

**Stap 9: de lezers van het oude `b.landmark` en `b.model`.** `interiorkinds.js` (regel 129, 175), `safehuizen.js` (`verboden`), `sponsorpanden.js`, `business.js` (regel 83), `mapview.js`, `pigeonmode.js`, `startscreen.js`: elk leest `keuzeVan(b)` (`winnaar`, `gameplay`, `tags`) in plaats van de losse velden. `b.model` en `b.landmark` blijven in de tegelrij (opslag verandert niet), maar niets in `game/js` leest ze nog behalve `gebouwkeuze.js`.

**Stap 10: opruimen en bewaken.** De oude herkenners (`heroEntryFor`, `stad2EntryFor`, `stedenEntryFor`, `stationRowFor`, `top5000For`, `hasLandmarkModel`-ketting) weg; `hero_dubbel_test.mjs` en een nieuwe `gebouwregister_wereld_test.mjs` (de rapportlogica zonder HTML) laten falen bij elke onbeslist paar op de echte wereld (budget 0). Het rapport draait in de releasegate (`--stage=world`).

**Wat de merge-agent per branch NIET mag:** een nieuwe `if (...)` in `buildBuildingMeshRaw`, `builderOf` of `ownBuildingModel` toevoegen; een nieuwe `...EntryFor` met een eigen straal; een tweede lijst met bekende plaatsen. Een branch die dat nodig denkt te hebben, registreert een bron.
