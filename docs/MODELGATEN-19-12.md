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

| Model | L0 voor | L0 na | L1 voor | L1 na |
|---|---|---|---|---|
| Martinitoren | 25.396 | 25.396 | 4.264 | 4.264 |
| Martinikerk | 18.532 | 18.532 | 1.620 | 1.620 |
| Goudkantoor | 6.204 | 6.204 | 2.268 | 2.268 |
| Stadhuis | 29.592 | 29.592 | 2.672 | 2.672 |
| Hoofdstation | 31.720 | 31.720 | 3.432 | 3.432 |
| Euroborg (#1 / #2) | 21.552 / 21.084 | 22.680 / 22.212 | 1.056 / 1.044 | 1.092 / 1.080 |
| Groninger Museum | 15.688 | 15.688 | 1.556 | 1.556 |
| Forum | 27.060 | 23.168 | 3.724 | 3.560 |
| Academiegebouw | 58.260 | 57.180 | 6.108 | 6.276 |
| Der Aa-kerk | 20.032 | 20.052 | 2.560 | 2.580 |
| Prinsenhof | 26.476 | 28.084 | 3.016 | 3.304 |
| Provinciehuis | 42.812 | 46.332 | 4.504 | 4.960 |
| Pakhuis Overijssel | 6.776 | 6.776 | 932 | 932 |
| Pakhuis Friesland | 4.976 | 4.976 | 788 | 788 |
| Korenbeurs | 28.544 | 29.504 | 2.032 | 2.128 |
| Stadsschouwburg | 30.332 | 31.724 | 2.356 | 2.524 |
| Peperbus | 26.072 | 26.660 | 1.540 | 1.624 |

- Alles blijft binnen de grenzen van ADR 0077: niveau 0 tussen 15.000 en 60.000, met uitzondering van de kleine Goudkantoor
  en pakhuizen, en het verre niveau onder 200.
- Alle heroes samen in geheugen: 37,9 MB (budget 40 MB). Het slechtste geval in beeld is 164.372 driehoeken (budget
  250.000).
- Er zijn geen nieuwe materialen of shaderprogramma's. Het aantal tekenaanroepen per landmark blijft gelijk: dezelfde zes
  groepen.

## Vorm van de 17 heroes tegen de BAG (Jaccard, niveau 0)

| Model | Pand | Jaccard | Opmerking |
|---|---|---|---|
| Forum | 0014100022188313 | 0,985 | echte vorm (deze ronde) |
| Euroborg #2 | (stad.json) | 0,927 | |
| Martinitoren | 0014100010924795 | 0,869 | vierkante toren tegen de BAG-omtrek; oorzaak van het verschil niet onderzocht |
| Pakhuis Friesland / Overijssel | 0014100010952825 / 0014100010949216 | 0,829 / 0,826 | rechthoekig model |
| Euroborg #1 | (stad.json) | 0,811 | |
| Stadhuis | 0014100010934570 | 0,807 | |
| Korenbeurs | 0014100010923298 | 0,793 | |
| Der Aa-kerk | 0014100010932088 | 0,766 | |
| Stadsschouwburg | 0014100010949652 | 0,763 | |
| Martinikerk | 0014100010953153 | 0,744 | |
| Goudkantoor | 0014100010938867 | 0,692 | |
| Hoofdstation | 0014100010938997 | 0,663 | niet onderzocht |
| Peperbus | 0014100010941689 | 0,634 | niet onderzocht |
| Groninger Museum | (stad.json) | 0,622 | omtrek uit stad.json, niet uit de BAG |
| Academiegebouw | 0014100010960215 | **0,327** | vermoedelijk: het model beslaat meer dan dit ene pand (het complex staat in meer panden) |
| Provinciehuis | 0014100010909149 | **0,258** | idem |
| Prinsenhof | 0014100010938866 | **0,242** | idem: het pand is één vleugel van het hof |

Niet hersteld in deze ronde. Snel was het niet: de drie laagste zijn vermoedelijk complexen van meer panden (niet per pand nagegaan), en het model volgt de
voetafdruk van stad.json, niet één pand. Een herstel vraagt per gebouw de omtrekken van alle panden van het complex
(`scripts/world/hero_bag_footprints.mjs` kan dat uitbreiden) en een herbouw van de vleugels. Kandidaten voor een volgende
ronde, op volgorde: Prinsenhof, Provinciehuis, Academiegebouw, Hoofdstation, Groninger Museum, Peperbus.

## Gewone gebouwen (gebouwdetail en roofwings)

- **Proefstraat (40 panden, vijf tijdperken):** 99,94% dekking, 9 gatstralen van de 15.482, geen ontbrekend gevelvlak,
  niets zwevend.
- **Steekproef van 2.000 echte voetafdrukken** (OSM/BAG, zes cellen rond de stad, elk n-de pand):
  - dekking 99,91% (820 gatstralen van de 920.811)
  - 7 ontbrekende gevelvlakken, 1 zwevend deel, 720 dubbele vlakken
  - 99 panden onder 99%
  - De ergste zijn kleine schuren en bergingen van 2 tot 4 m. Daar telt één hoekkolom onder de dakgoot al voor 7 tot 9%. Dit
    is vermoedelijk een meetgrens bij de hoek, niet in beeld nagekeken.
  - De zeven ontbrekende gevelvlakken zijn nog niet per pand onderzocht.
  - `--strict` met `--sample` faalt nu (meer dan 1% onder de norm); de test gebruikt de steekproef daarom niet.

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
- De Jaccard van het Prinsenhof, het Provinciehuis en het Academiegebouw (zie hierboven).
- De zeven ontbrekende gevelvlakken in de steekproef, en de 99 kleine panden onder 99%.
