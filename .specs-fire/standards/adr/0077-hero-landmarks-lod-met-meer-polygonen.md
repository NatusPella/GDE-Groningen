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

## Aanvulling (geheugen, v077-x)

Het getal "40 MB geometrie van alle modellen samen" was een som en geen budget: hij groeit met elk model (bij 709 modellen 3,5 GB als alles tegelijk gebouwd was). Het budget is nu wat er **tegelijk resident** is: **40 MB**, met een bouwcache met regels (hooguit 4 x niveau 0, hooguit 20 x niveau 1 binnen 1,5 km met een hysterese van 4, silhouetten en verre niveaus; zie `docs/LANDMARKS-GEHEUGEN.md`). Gemeten in de simulatie met 709 modellen: 25 tot 27 MB, de absolute bovengrens 34,5 MB. Het driehoekenbudget in beeld (250.000) blijft, en telt sinds deze aanvulling alleen de heroes binnen het massaniveau (voorheen telde het alle geladen heroes mee, waardoor met honderden modellen geen enkele hero op niveau 0 mocht). Een eerdere versie van deze aanvulling verhoogde de som naar 96 MB; dat is teruggedraaid. Afgewezen: de nieuwe modellen onder 15.000 driehoeken houden (ze verdienen het heroniveau) en een tweede, eigen budget per branch (twee tellers voor hetzelfde geheugen; en een tweede cache verdubbelt het residente deel).
