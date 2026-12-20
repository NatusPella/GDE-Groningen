# 0077 - Hero-landmarks: vier niveaus met een heroniveau van 15.000 tot 60.000 driehoeken, procedureel en binnen het budget

- **Status:** besloten (opdracht van de eigenaar, 19-12-2026)
- **Datum:** 2026-12-19
- **Spec:** `.specs-fire/standards/wereld.md`
- **Code:** `game/js/landmarks/` (`herokit.js`, `herolod.js`, `herobuild.js`, `herolayer3d.js`, `heroregistry.js`, `herofootprints.js` en een module per landmark), haak in `landmarks3d.js` en `models3d_buildings.js`
- **Tests:** `scripts/landmarks_hero_test.mjs`, `scripts/scenebudget_test.mjs`; **doc:** `docs/LANDMARKS-HERO.md`, galerij `docs/landmarks-galerij.html`
- **Gerelateerd:** [0074](0074-prestatiedoel-gemiddelde-steam-pc.md) (de norm: stabiel 30 fps of beter, geen frame boven 33,3 ms), [0075](0075-framebudget-per-deelsysteem.md)

## Context

De wereld is low-poly, de AI-video van Groningen iets rijker, en de voertuigen zijn bewust op meer polygonen gebouwd. De eigenaar wil dat ook voor de wereld, vooral voor de landmarks.
De landmarks hadden drie niveaus van ca. 3.000 tot 800 driehoeken (`landmarks3d.js`) en de Martinitoren een extern GLB-model van 3.308 driehoeken. Alle extra driehoeken moeten
via niveaus, gedeelde geometrie en budgetten betaald worden, en er mogen geen nieuwe shaderprogramma's of dynamische lichten bij.

## Besluit

1. **Vier niveaus per landmark:** 0 hero (15.000 tot 60.000 driehoeken, kleinere gebouwen vanaf 6.000), 1 massa (ca. 4.000), 2 het oude silhouet (ca. 800), 3 ver (blok en spits).
   Afstanden: hero tot 80 m (Midden), 160 m (Hoog), 180 m (Ultra), met een factor `reach` tot 1,6 voor grote gebouwen; massa tot 400 m; silhouet tot 1.500 m; daarbuiten niveau 3. Laag heeft geen niveau 0.
   8% hysterese.
2. **Globale budgetten:** hooguit 3 heroes op niveau 0 tegelijk, hooguit 250.000 driehoeken van alle heroes in beeld, hooguit 40 MB RESIDENTE geometrie van alle heroes (zie de aanvulling over het geheugen), hooguit vier keer niveau 0 resident.
3. **Procedureel in code, per landmark een module** met een gedeelde bouwbibliotheek van **gesloten massieven** (manifold te toetsen), op de **echte BAG-voetafdruk** (minimale omhullende rechthoek) en op de echte plek.
4. **Gedeelde materialen:** de zes bestaande landmarkmaterialen, hoekkleuren, planaire meter-UV's voor baksteen en pannen, de bestaande verlichte-ramengroep voor de nacht. **Geen nieuw shaderprogramma, geen dynamisch licht.**
5. **Bouwen in plakken** van hooguit 8 ms per frame (een generator per model; de planner stopt als de langste stap er niet meer bij past), geometrie gedeeld per model en maat met een telling, niveau 0 wordt losgelaten als de camera ver weg is.
6. **Schakelaar** `?perfoff=herolandmarks` en een census (`__scene3d.census().hero`).
7. **Samen spelen:** statisch en deterministisch; het niveau hangt alleen van de eigen camera en de eigen kwaliteitsstand af; er gaat niets over het net.

## Afgewezen

- **Alle landmarks als GLB-bestanden uit een externe generator:** niet in de repo te toetsen op geslotenheid, maat, driehoeken en determinisme, vraagt downloads/assets buiten git en past niet bij "de wereld is data
  uit de kaart"; het bestaande Martinitoren-GLB (3.308 driehoeken, 70 meshes) is ook niet op de echte voetafdruk gebouwd. Het blijft als terugval achter de schakelaar.
- **Eén zwaar model per landmark zonder niveaus:** 15.000 tot 60.000 driehoeken op 1.500 m is verspilling; 16 landmarks tegelijk kost ruim 400.000 driehoeken en haalt de norm niet.
- **THREE.LOD met de standaardafstanden van `landmarkLodObject`:** geen hysterese en geen globale budgetten (drie heroes, 250.000 driehoeken, geheugen); daarom een eigen `HeroLOD` (een `THREE.LOD`
  waarvan `update` de renderer zelf aanroept) met zijn regels puur in `herolod.js`.
- **Dither-overgang tussen niveaus (zoals `lod3d.js`):** de landmarkmaterialen zijn door alle landmarks gedeeld; de dither-patch levert per materiaal een eigen programma en uniform op (de `customProgramCacheKey`),
  dus nieuwe shaderprogramma's, wat deze opdracht verbiedt. Hysterese in plaats daarvan; popping wordt in Electron gemeten.
- **Baksteenvoegen als echte geometrie over de hele muur:** een gevel van 1.000 m2 vraagt tienduizenden driehoeken voor iets dat de bestaande baksteentextuur en lichte banden (`courses`) al leveren.
- **Normaalmaps of parallax voor reliëf:** vraagt een nieuw materiaal (nieuw programma). De ramen met diepte zijn echte inspringende geometrie op niveau 0.
- **Billboard-impostor voor niveau 3:** vraagt een textuur per gezichtshoek, een bakstap en een nieuw materiaal; een blok met een spits (minder dan 200 driehoeken) is er goedkoop genoeg voor.
- **Alle bouwen in een keer bij het laden:** 15 modellen van 25.000 driehoeken in een frame is een hapering van tientallen milliseconden; daarom plakken.
- **Een apart heroobject naast het bestaande landmarkobject:** twee meshes op dezelfde plek (z-fight, dubbele draw calls). Het heromodel vervangt het object; zonder schakelaar blijft het oude pad intact.

## Gevolgen

- Het Martinitoren-GLB wordt niet meer getoond zolang de schakelaar aan staat (het hero-model vervangt het); `?perfoff=herolandmarks` brengt het terug.
- Een nieuw heromodel is een module met een `build`-generator, een `far`-generator, een regel in `heroregistry.js`, een voetafdruk in `herofootprints.js` en een hoogte; de test pakt hem vanzelf mee.
- Waar de data geen voetafdruk heeft (Noorderhaven-pakhuizen, bruggen, standbeelden) is er geen heromodel; dat staat in `docs/LANDMARKS-HERO.md`.

## Uitbreiding 19-12-2026: de provincie (haven, industrie, energie, kust)

- Dezelfde `HeroLOD`, dezelfde niveaus, budgetten en gedeelde materialen; de modellen staan op plaatsen uit de kaartdata (`heroprovincie_sites.js`, gegenereerd door `scripts/hero_provincie_sites.mjs`) en niet op een gebouw met een naam: `heroprovincie_layer3d.js` zet een `HeroLOD` op elke plaats binnen 4.200 m en verbergt de tegelgebouwen op de omtrek. Eén regel in `scene3d.js`; `?perfoff=herolandmarks` zet ook deze laag uit.
- Een model is een familie (tank, silo, schoorsteen, hal, datacenter, gemaal, enz.) op de echte omtrek van het gebouw (de polygoon, niet de omhullende rechthoek) en de hoogte uit 3D BAG. Gelijke gebouwen delen een model.
- Afgewezen: elk object een eigen handwerkmodel (173 modellen op 391 plaatsen, per familie een parametrisch model dat de omtrek volgt, haalt dat in de tijd en blijft toetsbaar); een tegelgebouw met de naam als sleutel (industrie heeft in de tegels geen naam). Het geheugenbudget blijft een harde grens: de som van alle hero-geometrie die op de client resident is, stad en provincie samen, blijft binnen 40 MB (bouwcache met LRU op afstand: hooguit 3 heroes op niveau 0, 4 resident en samen hoogstens 16 MB, massaniveaus binnen 400 tot 600 m en samen hoogstens 12 MB, de rest op de lage niveaus van enkele tientallen driehoeken; `herolod.js` `evictByBytes`, `herolayer3d.js` laat een massaniveau los voorbij 1.650 m). Aandeel van de provincie: 173 modellen op 391 plaatsen; in het slechtste scenario van de test (de camera loopt door Eemshaven, Delfzijl en Hoogkerk terwijl de 17 stadsheroes ook bestaan) is alle hero-geometrie samen 14,2 MB resident. De bovengrens van alle modellen op alle niveaus samen is 198 MB voor de provincie en 37,4 MB voor de stad en wordt nooit tegelijk resident. Het rekenmodel staat in docs/LANDMARKS-GEHEUGEN.md.
- Doc: `docs/LANDMARKS-HERO-PROVINCIE.md`; test `scripts/hero_provincie_test.mjs`; galerij `docs/hero-provincie.html`.

## Aanvulling (geheugen, v077-x)

Het getal "40 MB geometrie van alle modellen samen" was een som en geen budget: hij groeit met elk model. Het budget is wat er **tegelijk resident** is: **één harde grens van 40 MB** (`RESIDENT_BYTES`), afgedwongen door de bouwcache met een LRU op afstand (`evictByBytes`: niveau 0 binnen 16 MB, de massa binnen 12 MB, daarna alles samen binnen 40 MB; nooit wat binnen zijn eigen bereik staat) en door `evictHero0` (hooguit 4 niveau-0-geometrieen). Geen grens per groep of cluster en geen tweede cache naast `herolayer3d.js`. Afgewezen: een som verhogen naar 96 MB (stad 3, teruggezet) en een vast aantal massaniveaus per cluster (`nearestHero1`). Zie `docs/LANDMARKS-GEHEUGEN.md`; toets `scripts/hero_geheugen_test.mjs`.
