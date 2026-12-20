# Landmarks van de provincie en gebouwdetail (v077-x)

Spec: [wereld](../.specs-fire/standards/wereld.md). Opdracht van de eigenaar: de wereld mag net als de voertuigen meer polygonen hebben, zeker de landmarks. Dit document beschrijft deel A (landmarks buiten de stad Groningen, zusteropdracht landmarks1 doet de stad) en deel B (gebouwdetail van de gewone woningen en winkels). Alles is procedureel bij het bouwen, deterministisch per plek (Samen spelen: elke speler bouwt hetzelfde, er gaat niets over het net) en zonder merken of namen in het beeld.

## A. Landmarks in de provincie

Basis blijft `game/js/landmarkkit.js` (OSM-kits, drie niveaus: 0 vol, 1 massa, 2 silhouet; budgetten 16.000 / 4.000 / 900 driehoeken). `game/js/provincekits.js` legt de detaillaag erop (`provDetail`) en bevat de kits die er nog niet waren (`provKit`). Een eigen minimale LOD-structuur was niet nodig: de bestaande drie niveaus en `landmarklayer3d.js` (R0 320 m vol, R1 1100 m massa, daarbuiten één silhouetmesh) dragen de detaillaag; de hero-bouwbibliotheek van de zusteragent (stad) is niet geraakt en niet nodig.

| Type | Ontwerp | Aantal in de provincie |
| --- | --- | --- |
| Kerken | vier typen op bouwjaar en voetafdruk: romaans (lisenen, rondboogfries), gotisch (steunberen met pinakels, kam), klokkenstoel (losstaande houten klokkenstoel), zaalkerk (fronton, dakruiter); gemeenschappelijk: zuidportaal met stoep en lamp, regenpijpen, nokpannen, grafzerken op de wierde; het plan komt uit de BAG-omtrek (schip, toren, koor of apsis, aanbouwen; `churchplan.js`, zie [KERKEN-VERGELIJK.md](KERKEN-VERGELIJK.md)). In het spel: zaalkerk 238, gotisch 110, romaans 41, klokkenstoel 6 (19-12 gemeten; de eerdere telling had de typen door elkaar) | 238 / 110 / 41 / 6 |
| Molens | vier ontwerpen: stellingmolen (stelling met hekwerk, trap, steert met windwiel), grondzeiler (aarden wal, rietbanden), wipmolen (bok, houten romp), windmotor (roosterwerk); latwerk op de wieken | 42 / 50 / 1 / 5 |
| Borgen | gemeenschappelijk: hoekkwaders, lijsten, luiken, dakkapellen, schoorstenen, ramen met omlijsting, stoep met lantaarns; eigen ontwerp voor Menkemaborg (hoektorentjes, trapgevel), Fraeylemaborg (belvedère), Nienoord (zuilenportiek, lage vleugels), Verhildersum (zijtoren met lantaarn, drie trapgevels) | 21 + 3, Nienoord als het tegelpand zo heet |
| Boerderijen | kop-hals-romp, stolp, langhuis: schoorsteen met kappen, luiken, deur met luifel en stoep, schuurdeur met bordenwand en hooiluik, hooiberg | 18 / 1 / 3 |
| Bourtange | schutterstorentje, kruitmagazijn met los dak, palissade en vlaggenmast op de drie bolwerken van M30; de wallen, gracht en poorten zijn van de wereld (heritagearea.js, #1221), dus geen dubbele wal | 3 |
| Sluizen | sluiswachtershuis, bolders, lantaarn, ladder bij elke schutsluis van `sluizen.json` (de kolk en deuren blijven `sluizen.js`) | 60 |
| Dorpshuis en kroeg | kit voor een tegelpand met die naam, terras met parasols en lichtbord zonder tekst; een pand met een plek erin (winkel, café) houdt zijn eigen gevel, zodat deur en binnenkant blijven werken | tegelregel |
| Gemalen | drie typen: klinker (schilddak), lang (lichtkap), toren | tegelregel |
| Kardinge | sport- of zwemhal met tongdak, glazen entree, schoorsteen en glijbaan | tegelregel |
| Pieterburen | zeehondenopvang als gebouw: huis met glazen gevel, bassins en rotsen met twee zeehondvormen | tegelregel |
| Eemshaven | centrale-silhouet (ketelhuis, turbinehal, twee schoorstenen met vliegtuiglichten, pijpenrekken) zonder bedrijfsnaam | 1 |
| Lauwersoog | visafslag met luifel en kisten, scheepslift met portaal | 1 + 1 |
| Stations | twee typen: streekstation (luifel, klok, dakruiter) en halte (glazen kap) | 22 |

Het windmolenpark is instanced en is niet aangeraakt. Schakelaar: `?perfoff=provincekits` zet de detaillaag en de nieuwe kits uit (de oude kits staan er dan weer, bij het laden van de lijst).

### Driehoeken (niveau 0 / 1 / 2, `node scripts/provincekits_test.mjs --tabel`)

De tabel staat in het issue en in `docs/landmarks-provincie-galerij.html` (opnieuw te maken met `node scripts/provincekits_galerij.mjs`; voor- en zijaanzicht uit de eigen geometrie, geen render).

### Bewijs zonder beeld

`scripts/provincekits_test.mjs`: per type driehoeken per niveau binnen kitbudget en `PROV_BUDGET`, aflopend per niveau, bounding box binnen toleranties van de voetafdruk, silhouet binnen de volle box, niet onder het maaiveld, geen nieuwe z-fighting (coplanaire driehoeken met andere kleur) ten opzichte van de kale kit, niveau 1 zonder nieuwe gedegenereerde of dubbele driehoeken en met een begrensd aandeel niet-manifold ribben, geheugen onder 1,6 MB per kit op niveau 0, determinisme, census over de 705 kits van de provincie en de tegelregels. Niet bekeken in beeld.

### Wat in Electron gemeten moet worden

- Of de sluiskits (hoek `a` uit `sluizen.json`, kant van de oever) goed op de oever staan; een draai van een kwartslag is te verwachten voor sommige sluizen.
- De bouwtijd van een kit in het spel (in Node 2 tot 5 ms warm, een kit per frame binnen 380 m) en de framestabiliteit bij het wandelen langs Menkemaborg, Uithuizen en Bourtange.
- Of de grafzerken op een wierde niet in een weg of tuin vallen (de wierde zelf wordt al op wegen getoetst).
- Of de tegelregels (dorpshuis, gemaal, sporthal, zeehonden) in de echte tegels pandnamen vinden; in de test staan ze op synthetische rijen.
- Beeld van elk type in dag en avond (lichtbronnen: venster en lampen in de glow-groep).

## B. Gebouwdetail van woningen en winkels

`game/js/buildingdetail.js`: een data-gedreven pakket per tijdperk x type (`PACKAGES`), onderdelen met kans en laag (tier 1 in middel en hoog, tier 2 alleen hoog): goot, regenpijp, nokpan, windveren, kozijnen met diepte (inspringend glas, rollaag op oude baksteen), luiken, gevelbanden, waterlijst op de plint, stoep met trapje en ijzeren hekje, deurlijst, luifel, erker, balkons met hekwerk, garagepoort, schoorsteenpotten. De generator (`buildDetailGeometry` in `models3d_buildings.js`) legt vast waar ramen, deuren en dak zitten (`rec`); `buildGebouwdetail` tekent daar het pakket bij. De afspraak met het gebouwprofiel van v077-g-realisme: het pakket leest alleen tijdperk, type en monumentstatus; zodra `buildingprofile.js` er is, vervangt `styleOf(b)` de `eraOf(b.year)`-invoer in een regel.

- LOD: een eigen mesh in een `THREE.LOD`, alleen binnen 80 m (hoog) of 60 m (middel), niets op laag. Verder weg kost het geen driehoek.
- Begrenzing: cap per pand (hoog 1.800, middel 900), scenebudget `SCENE_TRI_BUDGET` 150.000; een straat van 40 panden meet ca. 25.000 (hoog) en 22.000 (middel) extra driehoeken, ca. 620 per pand, 47 draw calls voor die 40 panden (twee materiaalgroepen: vertexkleur en glas; het LOD-mesh valt buiten de statische samenvoeging van `staticbatch3d.js`, dus ca. een draw call per pand binnen 80 m), 3 knopen per pand (LOD, mesh, lege knoop). Het aantal draw calls in een drukke straat moet in Electron gemeten worden.
- Schakelaar: `?perfoff=gebouwdetail`; instelling per kwaliteitsstand via `setBuildingDetailLevel` (laag uit, middel 60 m, hoog 80 m).
- Instancing: niet gedaan. Het pakket is per pand gebouwd en gecachet (de herhalers hebben per pand een andere stand en kleur), de panden staan al als eigen meshes; een `InstancedMesh` over panden heen zou de vaste gevelrichting verliezen. Wel deelt `GeoBuilder.box` nu één eenheidsdoos (geen geometrie per doos). Te meten in Electron: of de extra meshes de draw calls merkbaar verhogen.
- Test: `node scripts/buildingdetail_test.mjs` (pakket is data, deterministisch, straat van 40, cap per niveau, LOD-afstand, schakelaar).

Samen spelen (regel voor `docs/COOP-GAST.md`): niet van wie het spel opende en geen toestand: elke speler bouwt de landmarks en het gebouwdetail lokaal uit dezelfde data en dezelfde hash van de plek. Geen beloning, geen voortgang, niets om te herstellen bij wegvallen of later aansluiten. Gedekt door de pure tests hierboven.
