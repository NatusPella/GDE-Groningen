# Modelgaten 19-12: open zijkanten dicht, Forum op zijn echte vorm

Melding van de eigenaar (19-12): "Sommige gebouwen die jij gemaakt hebt hebben open zijkanten" en "Het Forum heeft een
specifieke vorm". Dit document is het rapport van de modelgatenaudit en de stand na de reparatie. Spec: `wereld.md`
(hero-landmarks), ADR 0077. Issue: zie #1460 en het issue "Hero-landmarks: open zijkanten dichten en Forum Groningen naar
echte vorm".

Alles hieronder is gemeten in node, zonder GPU. **Niets is in beeld bekeken**: geen Electron in deze ronde.

## De audit

`node scripts/world/modelgaten_audit.mjs [--strict] [--json] [--write-doc] [--sample=2000] [--src=<data/cache/province>] [--only=hero,sil,kit,detail,sample]`

Gemeten worden alle hero-niveaus (0, 1 en ver), het oude silhouet van niveau 2 (landmarks3d.js), alle provincie-kits
(`scripts/lib/provincekits_cases.mjs`, niveau 0, 1 en 2), de gebouwdetail-proefstraat en een steekproef van echte
voetafdrukken. Per model:

- **Zijkantdekking.** Het eigen bovenaanzicht wordt een raster van 0,5 m. Een cel is bezet als er iets hoger dan 1 m staat.
  Vanuit elke lege cel naast een bezette cel gaan om de meter horizontale stralen naar binnen, van 0,5 m tot net onder de top.
  - De straaldiepte is een kwart van de kleinste maat, tussen 1,5 en 6 m.
  - Een straal die niets raakt telt alleen als gat als hij daar onder het gebouw staat: boven, links en rechts van hem zit dan
    iets. Een straal langs een paal, een mast of onder een overstek langs de gevel telt niet.
  - Een straal moet in open lucht beginnen, dus niet in de schuine voet van een molenromp of aarden wal.
  - De norm is 99%.
- **Ontbrekend gevelvlak:** een aaneengesloten strook randcellen van 2 m of meer waar de meeste stralen doorgaan.
- **Open randen per massief:** het HeroBuilder-massief moet gesloten zijn. Kits zijn driehoekensoep: hun open randen zijn
  T-naden en tellen niet.
- **Achterkanten:** de eerste geraakte driehoek wijst van de straal af. Dit is ter informatie: alle materialen zijn
  dubbelzijdig.
- **Dubbele vlakken:** dezelfde driehoek twee keer.
- **Zwevende delen:** een aaneengesloten groep onderdelen (bounding box met 0,1 m speling) die de grond niet raakt, met een
  grootste maat van 0,3 m of meer.
- **Vorm:** de Jaccard-index van het bovenaanzicht tegen de BAG-omtrek, alleen voor heroes (niveau 0).

`--strict` faalt als een hero- of kitmodel onder de norm komt. De bewust open delen tellen niet mee.
`scripts/modelgaten_test.mjs` draait de audit strikt en keurt de open-lijst.

## Voor en na

| | Modellen | Met minstens een gatstraal | Onder 99% | Ontbrekend gevelvlak | Zwevend deel | Ergens fout |
|---|---|---|---|---|---|---|
| Heroes voor (97238d4e0) | 54 | 18 | 16 | 16 | 18 | **24** |
| Heroes na | 54 | 14 | 0 | 0 | 0 | **0** |
| Kits voor (97238d4e0) | 90 | 24 | 18 | 7 | 18 | **32** |
| Kits na | 90 | 10 | 6 (bewust open) | 1 (bewust open) | 0 | **0** (6 op de open-lijst) |

De "voor"-rij is opnieuw gemeten met dezelfde audit op de modellen van commit 97238d4e0.

### Wat er stuk was (heroes)

- **Euroborg** (85 tot 89%, 1.372 zwevende delen). De tribunerijen hingen als losse treden in de lucht. Er waren geen
  eindwanden en de achterwand was te laag.
  - Nu: rijen die naar achter oplopen, elk een massief blok vanaf de grond, een omloop, eindwanden tot onder het dak, en een
    achterwand tot de dakrand.
  - De tribune is bewust open naar het veld (`euroborgOpen`).
- **Stadsschouwburg** (87,6%, 407 zwevend). De toneeltoren had drie open wanden. De balustrade hing boven de kroonlijst en
  er zat een spleet onder het schilddak.
- **Peperbus** (88,2%). De zijbeuken en het schip waren open aan de westkant en het transept aan twee kanten. Er was ook een
  z-fight bij het transept.
- **Provinciehuis** (88,9%). Het voorhuis had geen zijgevels en de lantaarn zweefde.
- **Prinsenhof** (91,8%): de hoofdvleugel had geen kopgevels.
- **Academiegebouw** (93,0%). De voorvleugel had open kopgevels, er hingen hoekblokken voor de ramen en de torentrommel
  zweefde 0,9 m.
- **Der Aa-kerk** (94,3%). De westgevel was een doos die door het dak stak. Nu zijn er vijfhoekige topgevels aan beide
  einden.
- **Stadhuis en Korenbeurs** (513 en 409 zwevende delen). Er zat een spleet tussen kroonlijst en schilddak; het dak en de
  balustrade zitten nu op de kroonlijst.
- **Pakhuizen:** de takel en de ketting hingen los.

### Wat er stuk was (kits)

- **Kerkkoor** (romaans en gotisch: 96 en 97%). De halve cilinder van de apsis lag een kwartslag gedraaid: half in het schip,
  met het open snijvlak naar buiten.
- **Zadeldak van een kerktoren:** de topgevels stopten bij de muur, waardoor er een wigvormige spleet onder elk dakvlak zat.
- **Fabriekshal** (centrale, visafslag, scheepslift). Het steile vlak van elke shedkap ontbrak. De kopgevels waren
  rechthoeken die boven het dakvlak uitstaken.
- **Zwevende delen:**
  - de schoren van de wipmolen en de windmotor, en het platform van de wipmolen
  - de staart en de kast van de windmotor
  - de lier van de stellingmolen
  - de lampen aan de gevel van de borgen en het gemaal
  - het torentje van het streekstation
  - de kisten van de visafslag
  - de leidingbrug en de ramen van de centrale
  - de ladder bij de sluis
  - de banken van het dorpshuis
- **Wipmolen niveau 1:** de kap hing boven een te lage bok.
- **Grondzeiler:** de aarden wal was boven open.

## Bewust open

Wie door een bewust open deel kijkt, ziet erachter een gesloten muur, het maaiveld of het water.

| Model | Ondergrens | Waarom |
|---|---|---|
| Euroborg (hero, alle niveaus) | 99% buiten het open vak | de tribune is open naar het veld (`euroborgOpen` in euroborg.js); achter het veld staat de tegenoverliggende tribune |
| church:klokkenstoel L0 | 90% | vrijstaande klokkenstoel: vier palen met schoren en een open klokkenkamer; erachter staat de kerk |
| church:klokkenstoel L1 | 97% | dezelfde klokkenstoel op niveau 1 |
| fort:bolwerk L0 | 93% | de wachttoren staat op vier palen; onder de kast door zie je het bolwerk |
| fort:bolwerk L1 | 86%, 1 vlak | de wachttoren op niveau 1, zonder schoren en ladder |
| pub:dorpshuis L0 | 97% | het terras: parasols op een paal, open onder de schermen |
| opvang:zeehond L0 | 98% | de vlonder op palen langs de gevel en het open bassin |

De lijst staat in `scripts/lib/modelgaten_lib.mjs` (`KIT_OPEN`). De test eist dat elk item er nog terecht op staat: een
item dat de norm haalt moet van de lijst af.

## Forum Groningen

Het Forum staat nu op pand **0014100022188313** (OSM way 133261674, `ref:bag`).

- **Hoogte.** De 3D BAG geeft een maaiveld van 3,81 m NAP, een hoogste punt van 52,87 m NAP en een mediane dakhoogte van
  52,19 m NAP. Dat is 49,1 m boven het maaiveld; OSM zegt 45 m.
- **Kleur:** natuursteen 0x5c4b3e met een donkere voet 0x3f2b21, uit de gevelkleurdata (w133261674, bron: foto).
- **Wat niet meetelt:** de ondergrondse parkeergarage (way 1353687744, laag -3) en het tweede pand 0014100022188314, dat
  geen 3D BAG-hoogte heeft en vermoedelijk ondergronds ligt.

Wat het model nu heeft:

- De omtrek van de BAG, schaal 1 op 1 in het lokale vlak van de voetafdruk.
- Een glazen plint van 8,4 m die aan de plein- en westkant 5 m terugligt onder een grote overstek. De onderkant van de
  overstek loopt schuin naar de volle omtrek op 12,6 m.
- Een natuurstenen romp tot 33,6 m met vijf verdiepingen ongelijke ramen. Er zijn een paar dubbelhoge ramen, en elk raam
  heeft een stenen omlijsting en een diepe neggekant.
- Een kroon van facetten die naar binnen hellen, met glasbanden.
- Een dak dat van west (45,5 m) naar oost (49 m) oploopt, met een stenen dakrand en een dakterras aan de hoge kant (glazen
  borstwering, plantenbakken).
- Het oude silhouet van niveau 2 vervalt (`ownSilhouette`). Niveau 1 neemt dat over, zodat de vorm op elke afstand klopt.

| Forum | Voor | Na |
|---|---|---|
| Driehoeken niveau 0 | 27.060 | 23.168 |
| Driehoeken niveau 1 | 3.724 | 3.560 |
| Driehoeken ver (niveau 3) | 20 | 64 |
| Jaccard tegen de BAG-omtrek | 0,757 | **0,985** (niveau 1: 0,988, ver: 0,992) |
| Top boven maaiveld | 45 m | 50,1 m (dakterrasborstwering; dakrand 49 m; 3D BAG 49,1 m: 2% verschil) |
| Zijkantdekking, gesloten, zwevend, dubbel | 100% / ja / 0 / 0 | 100% / ja / 0 / 0 |

Test: `node scripts/forum_vorm_test.mjs` (32 controles). Beeld: [FORUM-VORM.html](FORUM-VORM.html) toont de omtrek van het
model over de BAG-omtrek, een hoogtekaart en een 3D-weergave.

## Driehoeken per niveau, voor en na

"Voor" is de stand aan het begin van deze opdracht; "na" is na de dichte schillen en de vormronde (heroes op hun
BAG-omtrek). L3 is het verre niveau.

| Model | L0 voor | L0 na | L1 voor | L1 na | L3 na |
|---|---|---|---|---|---|
| Martinitoren | 25.396 | 25.396 | 4.264 | 4.264 | 76 |
| Martinikerk | 18.532 | 8.602 | 1.620 | 2.902 | 48 |
| Goudkantoor | 6.204 | 6.108 | 2.268 | 2.172 | 20 |
| Stadhuis | 29.592 | 29.640 | 2.672 | 2.672 | 20 |
| Hoofdstation | 31.720 | 16.850 | 3.432 | 2.306 | 84 |
| Euroborg (#1) | 21.552 | 22.680 | 1.056 | 1.092 | 24 |
| Groninger Museum | 15.688 | 17.532 | 1.556 | 2.644 | 156 |
| Forum | 27.060 | 23.168 | 3.724 | 3.560 | 64 |
| Academiegebouw | 58.260 | 48.110 | 6.108 | 5.650 | 120 |
| Der Aa-kerk | 20.032 | 15.622 | 2.560 | 4.274 | 72 |
| Prinsenhof | 26.476 | 14.290 | 3.016 | 1.388 | 80 |
| Provinciehuis | 42.812 | 29.382 | 4.504 | 3.398 | 100 |
| Provinciehuis, nieuwbouw 1995 (nieuw) | - | 48.512 | - | 2.540 | 76 |
| Pakhuis Overijssel | 6.776 | 6.776 | 932 | 932 | 20 |
| Pakhuis Friesland | 4.976 | 4.976 | 788 | 788 | 20 |
| Korenbeurs | 28.544 | 20.330 | 2.032 | 1.534 | 20 |
| Stadsschouwburg | 30.332 | 19.098 | 2.356 | 2.170 | 40 |
| Peperbus | 26.072 | 16.194 | 1.540 | 2.718 | 84 |

- Alles blijft binnen ADR 0077. Niveau 0 ligt tussen 15.000 en 60.000, met deze uitzonderingen per entry: de kleine
  Goudkantoor en de pakhuizen, en sinds deze ronde ook de Martinikerk en het Hoofdstation (tri0 vanaf 6.000). Hun romp is
  nu een gesloten omtrekschil in plaats van losse blokken. Het verre niveau blijft onder 200.
- Alle heroes samen in geheugen: 34,3 MB (budget 40 MB). Het slechtste geval in beeld is 159.066 driehoeken (budget
  250.000).
- Er zijn geen nieuwe materialen of shaderprogramma's. Per landmark blijft het aantal tekenaanroepen gelijk (dezelfde zes
  groepen). Eén uitzondering: de nieuwbouw van het Provinciehuis is nu een eigen hero met een eigen object, op verzoek van
  de coördinator. Die heeft dus zijn eigen tekenaanroepen.
- Hoe lang een generatorstap duurt, staat in `landmarks_hero_test`: ten hoogste 8 ms per stap, beste van 5 runs. Het dak
  (`roofOn`) en de ramen (`windowsOn`) geven daarvoor tussendoor de beurt terug. De census meldde bij een koude start een
  langste stap tot 25 ms; die wordt niet getest.

## Vorm van de heroes tegen hun BAG-complex (Jaccard, `scripts/hero_vorm_test.mjs`)

**Het complex.** `scripts/world/hero_complex.mjs` zoekt per hero alle BAG-panden en OSM-gebouwdelen die bij het gebouw
horen:
- panden met dezelfde naam of wikidata;
- een naamloos pand van hetzelfde bouwjaar, dat voor minstens 80% in de voetafdruk ligt en er op 1 m na aan grenst;
- geen overkappingen (building=roof), woningen of flats.

Uitkomst:
- Elke hero is in de BAG één pand.
- Uitzondering is de nieuwbouw van het Provinciehuis. Die krijgt een tweede pand van 1995 (280 m²).
- De perronkappen van het Hoofdstation zijn eigen overkappingen en horen niet bij het complex.

De lage scores van de vorige meting kwamen dus niet doordat de referentie te klein was. Het model week af: het volgde een
grove doos uit stad.json en niet de echte contour.

**Wat er gedaan is.**
- `game/js/landmarks/herooutline.js` is de gedeelde toolkit.
- `scripts/world/hero_outlines.mjs` schrijft de echte omtrekken naar `herooutlines.js`.
- Op die omtrek zijn opnieuw gebouwd: het Academiegebouw, het Prinsenhof, het Provinciehuis met de nieuwbouw als eigen
  volume, de Martinikerk, de Der Aa-kerk, de Peperbus, de Korenbeurs, de Stadsschouwburg, het Hoofdstation en het Groninger
  Museum.
  - Elk volume is een gesloten prisma.
  - Het dak is een afstandsdak (`roofOn`): de hoogte is de afstand tot de gevel.
  - Rondom zit een boeiboord.
- Rechthoekige modellen met uitstekende delen gaan door `fitPlan` (Goudkantoor, Stadhuis, pakhuizen). Die schaalt het
  plan van de massieve delen naar de voetafdruk. Een hijsbalk of kraan telt daarbij niet mee.
- Hoogtes komen uit de 3D BAG (hmax min maaiveld) of uit de OSM-tag.

| Model | Jaccard voor | Jaccard na (L0) | Top / doel (m) | Opmerking |
|---|---|---|---|---|
| Groninger Museum | 0,622 | 0,991 | 32,0 / - | de eilanden op de omtrek uit stad.json |
| Forum | 0,985 | 0,985 | 50,1 / 49,1 | |
| Pakhuis Friesland | 0,829 | 0,984 | 18,5 / 19,2 | eigen entry, `fitPlan` |
| Provinciehuis | **0,258** | 0,973 | 38,6 / 38,6 | |
| Pakhuis Overijssel | 0,826 | 0,971 | 16,3 / 16,9 | `fitPlan` |
| Goudkantoor | 0,692 | 0,950 | 18,5 / 17,8 | `fitPlan` |
| Provinciehuis, nieuwbouw | - | 0,947 | 28,6 / 28,6 | eigen volume (1995), twee panden |
| Stadhuis | 0,807 | 0,938 | 27,3 / 27,0 | `fitPlan` |
| Martinikerk | 0,744 | 0,937 | 36,2 / 36,2 | koor nu aan de oostkant |
| Academiegebouw | **0,327** | 0,933 | 59,1 / 59,1 | toren midden op de lange voorgevel |
| Stadsschouwburg | 0,763 | 0,929 | 28,8 / 28,8 | toneeltoren tot de top |
| Euroborg #2 / #4 | 0,927 | 0,927 | 36,0 / - | |
| Korenbeurs | 0,793 | 0,924 | 16,5 / 16,6 | |
| Der Aa-kerk | 0,766 | 0,919 | 72,8 / 72,8 | alleen de spits groeit mee |
| Prinsenhof | **0,242** | 0,917 | 18,8 / 18,8 | traptorentje tot de top |
| Hoofdstation | 0,663 | 0,914 | 32,0 / 32,0 | perronkappen niet meer in het model |
| Peperbus | 0,634 | 0,913 | 66,0 / 66 | ronde toren op de uitstulping |
| Martinitoren | 0,869 | 0,869 | 97,0 / 97 | **uitzondering** |
| Euroborg #1 / #3 | 0,811 | 0,811 | 36,0 / - | **uitzondering** |

Niveau 1 haalt dezelfde waarden (zie `hero_vorm_test --verbose`). De test keurt Jaccard ≥ 0,9 en een top binnen 5% van
de 3D BAG en van `realH`.

**Uitzonderingen, met reden:**
- **Martinitoren (0,869).** De BAG-omtrek heeft de traptoren en de steunberen als uitstulpingen; het model is de vierkante
  toren. De toren blijft zoals hij is (opdracht). Hoogte 97 m: de 3D BAG meet 90,2 m, de spits valt tussen de laserpunten.
- **Euroborg #1 en #3 (0,811).** De lange tribunes hebben in de handlaag afgeschuinde hoeken; het tribunemodel (rijen, dak,
  masten) staat op de rechthoek. Een poging om het plan naar de omtrek te buigen (warpPlan) liet stoelblokken zweven en gaf
  86% dekking; die is teruggedraaid.
- **Peperbus, hoogte 66 m.** De 3D BAG meet 56,1 m (de slanke spits valt tussen de laserpunten), de OSM-tag zegt 76 m; het
  model houdt de bekende 66 m.

**Driehoeken:** zie de tabel hierboven. Alles is binnen ADR 0077 en de modellen zijn gesloten schillen (`modelgaten_test`
517/517).

## Gewone gebouwen (gebouwdetail en roofwings)

- **Proefstraat (40 panden, vijf tijdperken):** 99,94% dekking, 9 gatstralen van de 15.482, geen ontbrekend gevelvlak,
  niets zwevend.
- **Steekproef van 2.000 echte voetafdrukken** (OSM/BAG, zes cellen rond de stad, elk n-de pand):
  - dekking 99,91% (820 gatstralen van de 920.811)
  - 7 ontbrekende gevelvlakken, 99 panden onder 99%

**Oorzaak: een meetgrens, geen fout in de generator.** Per pand nagegaan:
- **De 7 ontbrekende gevelvlakken** zijn allemaal L-woningen met een inham van 1,5 tot 4 m.
  - De voetafdruk vult 85 tot 88% van zijn rechthoek, net boven `RIDGE_MIN_FILL` (0,85).
  - Daarom krijgen ze een zadeldak over die hele rechthoek (models3d_buildings.js, `addPitchedRoof`).
  - Onder dat dak ligt de inham als een open veranda. Zijn muren staan er wel.
  - De straal van de audit gaat maar 1,5 tot 2,5 m diep, een kwart van de kleinste maat. Hij komt daardoor niet bij die
    muren en telt een gat.
- **De 92 andere panden onder 99%** zijn bergingen en schuurtjes van 1,5 tot 7 m.
  - Een straal langs de gevel onder de overstek vindt binnen 1,5 m geen vlak.
  - Aan weerszijden zit wel iets, dus de audit telt hem als ingesloten.
- **Controle:** alle 99 opnieuw gemeten met 8 m diepte. Ze komen dan op 100% dekking, zonder ontbrekend vlak.

**Gedaan:**
- `modelgaten_audit.mjs` meet een pand onder de norm nu nog eens met 8 m diepte. Wat dan dicht is, telt als `depthOnly`
  en niet als fout.
- Uitkomst: 0 van de 2.000 panden onder de norm, 99 alleen door de meetdiepte.

**Niet gedaan:**
- Of een zadeldak over een inham van 4 m er goed uitziet, is niet in beeld bekeken.
- Een hoger `RIDGE_MIN_FILL`, of een dak per vleugel, is een ontwerpkeuze en geen gatenfix.

## Provincie-kits: vorm tegen de OSM-omtrek (steekproef)

Gemeten met dezelfde Jaccard (plan boven 1 m, ook boven 4 m) op echte items uit `game/landmarkkits.json`, geplaatst zoals
`landmarklayer3d.js` dat doet:

| Kit | Items | Mediaan | Onder 0,9 | Onder 0,7 |
|---|---|---|---|---|
| Kerken (elke tiende) | 34 | 0,69 | 34 | 18 |
| Kapellen | 4 | 0,56 | 4 | 4 |
| Borgen (alle met omtrek) | 23 | 0,73 | 23 | 11 |
| Molens (elke derde met omtrek) | 23 | 0,48 | 23 | 21 |
| Torens met omtrek | 13 | 0,58 | 12 | 10 |
| Boerderijen | 22 | 0,61 | 22 | 15 |

Geen kit haalt 0,9. Dat is zo ontworpen: een kit is een parametrisch model in de draaiing en de rechthoek van de omtrek
(`outlineBox`) en volgt de omtrek zelf niet.

Oorzaken, per soort:
- **Kerken.**
  - Het schip vult de rechthoek. Toren en koor komen er deels buiten.
  - De maat is begrensd: lengte 10 tot 60 m, breedte 6 tot 24 m.
  - Een kerk op een wierde krijgt de terp als plan (bij de slechtste drie: 0,09 tot 0,13 boven 1 m, 0,51 tot 0,55 boven
    4 m).
- **Borgen.**
  - De maat is begrensd: lengte 14 tot 70 m, breedte 9 tot 36 m. Verder volgen ze de vaste opzet van hun ontwerp.
  - Piloersemaborg (55 × 41 m) is bijvoorbeeld als 40 × 27 m gebouwd.
  - De Prinsenhof en de Martinitoren staan ook in de kitlijst. Die liggen in de stad; aangenomen is dat de stad ze niet uit
    de kits haalt (ommelandlandmarks.js). Dat is niet nagegaan.
- **Molens.**
  - De OSM-omtrek is alleen de romp, 30 tot 45 m².
  - Het model heeft ook de stelling en de steert, ruim 100 m² plan.
  - Een lage Jaccard is hier dus verwacht en geen fout.
- **Torens en boerderijen.**
  - Een omtrek van 4 m² krijgt de standaardtoren.
  - De kop-hals-romp volgt een L- of T-vormige omtrek niet.

Een reparatie zou elke kit op zijn omtrek zetten, zoals hierboven bij de heroes. Voor honderden kerken en boerderijen kan
dat niet snel. Het is gerapporteerd en niet gerepareerd.

## Oude silhouetten (niveau 2)

Het oude silhouet uit landmarks3d.js is voor de meeste heroes 99,5 tot 100%. De uitschieters:

- Euroborg #1 en #3: 96,7%
- Peperbus: 96,6%, met 8 zwevende delen

Die zie je pas van ver, en ze zijn niet hersteld. Het Forum gebruikt geen oud silhouet meer.

## Tabel (audit --write-doc)

De 25 slechtste hero-, silhouet- en kitniveaus na deze ronde, plus de proefstraat en de steekproef:

<!-- tabel:begin -->
| Model | Groep | Driehoeken | Dekking | Gatstralen | Gevel mist | Open randen | Achter | Dubbel | Zwevend |
|---|---|---|---|---|---|---|---|---|---|
| fort:bolwerk L1 | kit | 206 | 87.6% | 21/170 | 1 | 12 | 0 | 0 | 0 |
| church:klokkenstoel L0 | kit | 1158 | 92.4% | 57/752 | 0 | 106 | 0 | 0 | 0 |
| fort:bolwerk L0 | kit | 826 | 94.5% | 9/165 | 0 | 12 | 0 | 0 | 0 |
| peperbus L2-oud | sil | 917 | 96.6% | 206/6063 | 1 | 222 | 5814 | 0 | 8 |
| euroborg#1 L2-oud | sil | 680 | 96.7% | 377/11378 | 0 | 410 | 10940 | 0 | 0 |
| euroborg#3 L2-oud | sil | 680 | 96.7% | 379/11519 | 0 | 410 | 11066 | 0 | 0 |
| pub:dorpshuis L0 | kit | 834 | 98.0% | 8/396 | 0 | 10 | 0 | 0 | 0 |
| opvang:zeehond L0 | kit | 938 | 98.5% | 10/658 | 0 | 10 | 0 | 0 | 0 |
| church:klokkenstoel L1 | kit | 230 | 98.7% | 8/620 | 0 | 24 | 0 | 0 | 0 |
| provinciehuis L1 | hero | 4960 | 99.1% | 82/8932 | 0 | 0 | 0 | 0 | 0 |
| borg:nienoord L0 | kit | 4645 | 99.1% | 20/2269 | 0 | 39 | 1 | 0 | 0 |
| provinciehuis L0 | hero | 46332 | 99.3% | 63/8932 | 0 | 0 | 0 | 0 | 0 |
| mill:stellingmolen L0 | kit | 1228 | 99.4% | 3/470 | 0 | 6 | 0 | 0 | 0 |
| peperbus L0 | hero | 26660 | 99.4% | 46/8136 | 0 | 0 | 0 | 0 | 0 |
| prinsenhof L0 | hero | 28084 | 99.5% | 30/5499 | 0 | 0 | 0 | 0 | 0 |
| prinsenhof L1 | hero | 3304 | 99.5% | 30/5504 | 0 | 0 | 0 | 0 | 0 |
| stadsschouwburg L2-oud | sil | 286 | 99.5% | 42/8081 | 0 | 178 | 7937 | 0 | 0 |
| martinikerk L1 | hero | 1620 | 99.5% | 42/9085 | 0 | 0 | 0 | 8 | 0 |
| martinikerk L0 | hero | 18532 | 99.5% | 42/9195 | 0 | 0 | 0 | 8 | 0 |
| sluis:oever L0 | kit | 462 | 99.6% | 1/227 | 0 | 4 | 0 | 0 | 0 |
| stadhuis L2-oud | sil | 565 | 99.7% | 22/6418 | 0 | 191 | 6263 | 0 | 0 |
| church:klokkenstoel L2 | kit | 30 | 99.8% | 2/828 | 0 | 10 | 0 | 0 | 0 |
| academiegebouw L1 | hero | 6276 | 99.8% | 26/15658 | 0 | 0 | 0 | 0 | 0 |
| academiegebouw L0 | hero | 57180 | 99.8% | 26/15776 | 0 | 0 | 0 | 0 | 0 |
| peperbus L1 | hero | 1624 | 99.9% | 8/8217 | 0 | 0 | 0 | 0 | 0 |
| gebouwdetail-straat (40 panden) | detail | 38398 | 99.94% | 9/15482 | 0 | 38000 | 9 | 0 | 0 |
| steekproef 2000 echte voetafdrukken | sample | 1723388 | 99.91% | 820/920811 | 7 | 1647252 | 555 | 720 | 1 |
<!-- tabel:eind -->

## Niet gezien, nog te doen

- **Niets is in beeld bekeken.** In Electron beoordelen:
  - het Forum van dichtbij en van het plein: de overstek, de ramen, de kroon en het dakterras
  - de Euroborg-tribune
  - de toneeltoren van de Stadsschouwburg
  - de kopgevels van het Prinsenhof, het Provinciehuis en het Academiegebouw
  - het kerkkoor in een dorp
  - de shedkap van een fabriek
  - de wipmolen
  - de sprong tussen niveau 0, 1 en ver bij het Forum (het oude silhouet is weg)
- Alle heroes op hun nieuwe omtrek in beeld: dakvormen (afstandsdak), de nieuwbouw van het Provinciehuis naast het oude
  gebouw, de gevel van het Hoofdstation aan het plein, de eilanden van het Groninger Museum, het koor van de Martinikerk.
- De Martinitoren en de Euroborg #1/#3 blijven onder 0,9 (zie de uitzonderingen).
- De provincie-kits volgen hun omtrek niet (zie hierboven); een herbouw per kit staat open.
