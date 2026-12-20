# Hero-landmarks: meer polygonen voor de herkenbare gebouwen van Groningen

Besluit en afgewezen alternatieven: [ADR 0077](../.specs-fire/standards/adr/0077-hero-landmarks-lod-met-meer-polygonen.md). Spec: `.specs-fire/standards/wereld.md`.
Galerij met de cijfers en silhouetten: [landmarks-galerij.html](landmarks-galerij.html). Issue: "Hero-landmarks met meer polygonen (stad Groningen)", epic #1460.

## Doel

De eigenaar vond de AI-video van Groningen iets rijker dan de wereld, en de voertuigen zijn al op meer polygonen gebouwd. Voor de landmarks geldt hetzelfde:
de Martinitoren, de Martinikerk, het Stadhuis en de rest krijgen een **heroniveau** van 15.000 tot 60.000 driehoeken (de detailklasse van de voertuigen),
dat alleen dichtbij bestaat. Het kost niets op afstand en blijft binnen de prestatienorm (ADR 0074: stabiel 30 fps of beter, geen frame boven 33,3 ms).

## Niveaus en afstanden

| Niveau | Wat | Driehoeken | Afstand tot de camera |
|---|---|---|---|
| 0 hero | ramen met diepte (inspringende vensterbanken en pieren), kroonlijsten met tandlijsten, balustrades met balusters, dakpannenribben, kruisbloemen, torenspitsen, klokken, galmgaten met lamellen | 15.000 tot 60.000 (kleinere gebouwen vanaf 6.000) | tot 80 m (Midden), 160 m (Hoog), 180 m (Ultra), x `reach` (1 tot 1,6 voor grote gebouwen); Laag heeft geen niveau 0 |
| 1 massa | volumes, daken, torens, ramen als een vlak; geen kleine ornamenten | ca. 1.000 tot 6.500 (de meeste 2.000 tot 4.500) | tot 400 m |
| 2 silhouet | de vorm die de landmark altijd had (`landmarks3d.js` niveau 2, ca. 800); zonder oude vorm staat niveau 1 ervoor in | ca. 800 | tot 1.500 m |
| 3 ver | een blok en een torenspits | minder dan 200 (gemeten 24 tot 100) | daarbuiten |

Overgangen hebben **hysterese** van 8%: naar een fijner niveau pas onder `grens x 0,92`, naar een grover pas boven `grens x 1,08` (`herolod.js`, `pickLevel`).
Een overgang met dither (zoals `lod3d.js`) kan hier niet: de landmarkmaterialen zijn gedeeld door alle landmarks en een dither-patch zou voor elk een eigen shaderprogramma maken.
Het springen tussen niveaus is dus alleen met de hysterese beperkt; meten in Electron staat onderaan.

## Budgetten (allemaal in `herolod.js`, getest in `scripts/landmarks_hero_test.mjs` en `scenebudget_test.mjs`)

- **Hooguit 3 heroniveaus tegelijk** (`MAX_HERO0`), de dichtstbijzijnde eerst.
- **Hooguit 250.000 driehoeken** van alle heroes samen in beeld (`TRI_BUDGET`; het slechtste geval nu: drie zwaarste op niveau 0 plus de rest op niveau 1 = ca. 164.000, na de modelgatenronde van 19-12).
- **Geheugen:** alle geometrie van alle modellen samen 37 MB bij 78 bytes per driehoek, silhouet en verre niveaus meegeteld (budget 40 MB; dit is de bovengrens als alles tegelijk resident zou zijn, in het spel is het 6 tot 10 MB); in het spel staat er hooguit vier keer niveau 0 tegelijk in het geheugen en
  het wordt na 2,2 x de heroafstand losgelaten (`evictHero0`); geometrie is **gedeeld** per model en maat (de vier Euroborg-tribunes zijn twee maten) met een telling.
- **Bouwen in plakken** (`herobuild.js`): een model is een generator die tussen gevels en daken `yield`; de planner draait hooguit 8 ms per frame en stopt een plak als de langste stap
  die tot nu toe is gezien er niet meer bij past. De langste stap van elk model in node is 1 tot 6 ms (de test eist 8 ms).
- **Schakelaar:** `?perfoff=herolandmarks` zet alles uit: de oude niveaus (en voor de Martinitoren het GLB-model) staan er weer. Zonder hero-object verandert er niets.
- Geen nieuwe shaders, geen dynamische lichten: dezelfde zes gedeelde landmarkmaterialen (`landmarkmaterials.js`), hoekkleuren per hoekpunt, de planaire meter-UV's voor de baksteen- en pannentextuur.
  Verlichte ramen 's nachts zijn de bestaande `G_LIT`-groep (ramen die branden, een derde per hash) en `setLandmarkNight`.

## Bouwbibliotheek (`game/js/landmarks/herokit.js`)

Alles is een **gesloten massief** (de manifold-test controleert dat elke rand precies eenmaal per richting voorkomt): `ext` (een profiel in een vlak, uitgetrokken), `fbox`/`blk` (balken),
`frus` (kegel, cilinder, afgeknot), `pyr`, `gable` (zadeldak met pannenribben), `hip` (schilddak met nok).
Daarbovenop: `windowWall` (muur uit pieren, borstweringen en lateien met echt inspringende ramen, ronde en spitse bogen met spandrels), `windowPane`, `louvre` (galmgat met lamellen), `cornice` (tandlijst),
`pilaster`, `column`, `balustrade`, `stepGable` (trapgevel), `courses` (metselwerkvoegen als lichte banden), `turret`, `pinnacle`, `crockets`, `disc` (klok), `lantern` (gaslantaarn), `rectBox(Steps)`.
Het detailniveau zit in `B.hero` en `B.sides(n)`; niveau 1 laat kleine delen weg en halveert de zijden.

## Modellen en echte maten

Elk model past op de **echte voetafdruk** (de minimale omhullende rechthoek van de BAG-omtrek, `outlineBox`) en past binnen die maten + 3 m (test). Plaats en hoek komen uit de kaartdata
(`herofootprints.js`, voor de tests; het spel gebruikt de levende omtrek). Een gebouw krijgt zijn heromodel alleen op die plek (60 m): een "Stadhuis" in een ander dorp niet.
De hoogtes zijn afgerond uit openbare bronnen (Wikipedia, gemeente- en rijksmonumentenregister); de test eist 5% nauwkeurigheid op **deze** waarden. Wie een betere bron heeft past `realH` in de module aan.

| Landmark | Sleutel (`b.landmark` of `b.name`) | Kaartpunt (x, y) | Voetafdruk (m) | Hoogte (m) | Opmerking |
|---|---|---|---|---|---|
| Martinitoren | Martinitoren | 213,78 / 9,98 | 16,9 x 16,5 | 97 | opdracht van de eigenaar; vervangt ook het oude GLB-model zolang de schakelaar aan staat |
| Martinikerk | Martinikerk | 258,78 / -7,45 | 82,2 x 39,3 | 36,2 | op de BAG-omtrek (19-12): baksteen schip met steunberen, het grote westraam, koor oostelijk, vieringtorentje; de toren is de Martinitoren ernaast |
| Goudkantoor | Goudkantoor | 86,43 / 111,28 | 10,5 x 9,9 | 17,8 | klein: 6.000 tot 9.000 driehoeken; plan via `fitPlan` op de voetafdruk |
| Stadhuis | Stadhuis (alleen op de Grote Markt) | 133,68 / 106,89 | 39,7 x 36,3 | 26,9 | neoclassicistisch met zes zuilen, timpaan en trap; `fitPlan` |
| Hoofdstation | Hoofdstation Groningen | -46,94 / 952,82 | 121,6 x 21,7 | 32 | op de BAG-omtrek (19-12): middenhal, risalieten en eindpaviljoens met torens; zonder logo; de perronkappen zijn eigen overkappingen |
| Euroborg | Euroborg (vier tribunes) | 1803 / 1386 en drie meer | 135,7 x 25,2 en 131,6 x 28,1 | 36 | per tribune: gevel met vinnen, hellende rijen, dak, lichtmasten, vlaggen |
| Groninger Museum | Groninger Museum | 79,89 / 802,2 | 140 x 46,8 | 32 | op de omtrek uit stad.json (19-12): drie eilanden met brug, bonte panelen, gouden toren, trommel |
| Forum | Forum Groningen | 356,5 / 57,74 | 81,4 x 37,8 | 49 | echte vorm (19-12): BAG-omtrek van pand 0014100022188313, 3D BAG-hoogte 49 m, glazen plint onder de overstek, hellende kroon, dakterras; Jaccard 0,985 (docs/FORUM-VORM.html) |
| Academiegebouw | Academiegebouw | -155,34 / -34,73 | 148,6 x 74,3 | 59,1 | op de BAG-omtrek (19-12): vleugels zoals het pand ze heeft, toren midden op de lange voorgevel, trapgevels, dakkapellen |
| Der Aa-kerk | Der Aa-kerk | -170,34 / 340,09 | 67,6 x 37 | 72,8 | op de BAG-omtrek (19-12); westtoren met klokkenverdieping en spits (3D BAG-top) |
| Prinsenhof | Prinsenhof | 257,2 / -152,86 | 77,7 x 33,6 | 18,8 | op de BAG-omtrek (19-12): baksteenvleugels, trappentorentje tot de top |
| Provinciehuis | Provinciehuis | 326,39 / -45,63 | 63,2 x 57,3 | 38,6 | op de BAG-omtrek (19-12); toren met klok en koperen lantaarn; het Aa-Paleis is dit gebouw |
| Provinciehuis, nieuwbouw | (naamloos BAG-pand van 1995, `provinciehuis-nieuwbouw`) | achter het Provinciehuis | twee panden | 28,6 | eigen volume op de echte contour (19-12): lichte natuursteenpanelen tussen lintramen op vijf verdiepingen, plat dak met installaties, glazen trappenhuis tot de 3D BAG-top; duidelijk anders dan het oude gebouw |
| Pakhuis Overijssel en Pakhuis Friesland | Pakhuis Overijssel, Pakhuis Friesland | -932,08 / 531,02 en -919,41 / 530,2 | 23,9 x 9,7 en 14,4 x 12,7 | 16,9 en 19,2 | kleine pakhuizen met luiken, trapgevel, takelbalk en kraan; 4.000 tot 7.000 driehoeken; elk een eigen entry (`pakhuis`, `pakhuis-friesland`), `fitPlan` |
| Korenbeurs | Korenbeurs | -105,49 / 311,24 | 61,5 x 25,1 | 16,6 | op de BAG-omtrek (19-12); neoclassicistisch met portiek |
| Stadsschouwburg | Stadsschouwburg | 466,73 / -157,19 | 61,4 x 29,6 | 28,8 | op de BAG-omtrek (19-12); neoclassicistisch met portiek en een hoog toneelhuis erachter |
| Sint-Jozefkathedraal (de Peperbus) | Sint-Jozefkathedraal | 532,56 / 504,08 | 55,6 x 32,7 | 66 | op de BAG-omtrek (19-12); de ronde westtoren met kegeldak op de uitstulping van de omtrek is de "peperbus" |

De driehoekstabel per niveau staat in de galerij (gegenereerd: `node scripts/landmarks_hero_gallery.mjs`).

**Vorm (19-12).** `scripts/hero_vorm_test.mjs` meet elk heromodel tegen de vereniging van de BAG-panden van zijn complex
(`scripts/world/hero_complex.mjs`): Jaccard >= 0,9 van het bovenaanzicht en de top binnen 5% van de 3D BAG. Uitzonderingen
met reden in de test: de Martinitoren (0,87) en Euroborg #1/#3 (0,81); de Peperbus houdt 66 m. De omtrekken staan in
`game/js/landmarks/herooutlines.js` (gegenereerd door `scripts/world/hero_outlines.mjs`), de bouwstenen (omtrekprisma,
afstandsdak, ramen langs de omtrek, `fitPlan`) in `herooutline.js`. Tabel en stand: docs/MODELGATEN-19-12.md.

### Nog niet gedaan (eerlijk)

- **Noorderhaven-pakhuizen en Waagstraat/Vismarkt-gevels:** de kaartdata heeft hier geen benoemde panden met bruikbare omtrekken (het zijn rijen huizen zonder naam); zonder voetafdruk geen
  plaatsing. De twee benoemde pakhuizen die de data wel kent (Pakhuis Overijssel en Friesland, aan de Westerhaven) zijn gedaan. Aanpak voor later: een gevelrij-module die over een straatlijn werkt (`herokit.stepGable` en `windowWall` zijn er al).
- **De blauwe loopbrug, de Verbindingskanaalbrug, de Visserbrug:** bruggen zijn geen gebouwen; ze komen uit de bruggenlaag (`roadstructures3d.js`), niet uit deze laag. Aparte opdracht.
- **Het Witte Paard (Ome Loeks), Ebbingekwartier:** geen voetafdruk; een standbeeld is een prop (propregister), het Ebbingekwartier zijn losse BAG-panden. Latere ronde.
- **Een eigen verre impostor met textuur:** niveau 3 is nu geometrie (blok + spits), geen billboard. Een billboard vraagt een textuurtoestand per gezichtshoek; dat staat in ADR 0077 als afgewezen voor nu.
- **Cross-fade tussen niveaus:** niet mogelijk zonder extra shaderprogramma's (zie boven).

## Bewijs zonder beeld (tests)

`scripts/landmarks_hero_test.mjs` (alles zonder browser):
driehoeken per niveau binnen de grenzen; omhullende binnen de voetafdruk + 3 m; hoogte binnen 5%; alle massieven gesloten (manifold, ook op niveau 1); z-fight-paren (coplanaire, zichtbare overlap,
zoals `zfight_audit` maar op massieven; elke overlap <= 1 m2 en samen <= 40 m2 per model); geen NaN; deterministisch (twee bouwen, dezelfde punten); langste bouwstap <= 8 ms;
totaalbudget en geheugen; de LOD-regels met hysterese; de plakplanner met een nepklok; de laag met een nepcamera (niveaus, hooguit drie op niveau 0, laten vallen van niveau 0, census).
`scripts/scenebudget_test.mjs` bewaakt het totaal. `__scene3d.census().hero` geeft in het spel: instanties, niveaus, getoonde en resident driehoeken, geheugen, wachtrij, langste plak.

## Samen spelen

De modellen zijn **statisch en deterministisch**: dezelfde voetafdruk geeft dezelfde driehoeken, voor elke speler gelijk, en er gaat niets over het net. Welk niveau een speler ziet hangt alleen
van zijn eigen camera en zijn eigen kwaliteitsstand af. Er is dus geen snapshot, geen EXTRA-bericht, geen beloning en geen voortgang; een gast die laat aansluit bouwt gewoon zelf.
De test `scripts/landmarks_hero_test.mjs` dekt het determinisme; `scripts/coop_coverage.json` rekent `landmarks/*` bij "Beeld, performance, build en tooling zonder spelregel".

## Wat in Electron gemeten moet worden

1. Frametijd (p95 en maximum) bij het naderen van de Martinitoren van 1.500 m naar 20 m, Hoog en Ultra, met de Grote Markt in beeld (drie heroes tegelijk: Martinitoren, Martinikerk, Stadhuis of Goudkantoor).
2. Het bouwen: de eerste keer dat niveau 0 en 1 gebouwd worden (`__scene3d.census().hero.maxSliceMs` en de hitchlog); geen frame boven 33,3 ms.
3. Popping tussen niveaus (zonder cross-fade): bij 400 m, 160 m en 1.500 m, en de hysterese bij heen en weer lopen.
4. Het beeld zelf: of de modellen herkenbaar zijn, of 's nachts de ramen branden, of de ramen met diepte schaduw/lichtval goed laten zien. **Niets hiervan is in beeld bekeken**; alleen de silhouetten in de galerij zijn gecontroleerd op getallen.
5. GPU-geheugen: `census().hero.residentMB` (in de test 8 MB resident met drie heroes; 37 MB als alles tegelijk resident zou zijn).
6. Kwaliteitsstanden: Laag (geen niveau 0), Midden (80 m), Hoog (160 m), Ultra (180 m) en `?perfoff=herolandmarks` als A/B.

## Vergelijking met straatbeelden (19-12)

De herogebouwen zijn vergeleken met Mapillary-straatbeelden en vrije Commons-foto's; afwijkingen, herstel en wat niet te beoordelen was staan in [HERO-VERGELIJK-19-12.md](HERO-VERGELIJK-19-12.md) en (zonder foto's, met feedbackknoppen) in [hero-vergelijk.html](hero-vergelijk.html); de kerken in [KERKEN-VERGELIJK.md](KERKEN-VERGELIJK.md); de herbruikbare pijplijn in [GEBOUW-BEELDVERGELIJK-19-12.md](GEBOUW-BEELDVERGELIJK-19-12.md). Test: `node scripts/hero_vergelijk_test.mjs`.
