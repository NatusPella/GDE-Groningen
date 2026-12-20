# Top 5000 herkenbare gebouwen

Een tier tussen het gebouwprofiel (alle 510.766 panden, [GEBOUWEN-REALISME.md](GEBOUWEN-REALISME.md)) en de hero-modellen
([LANDMARKS-HERO.md](LANDMARKS-HERO.md), [LANDMARKS-PROVINCIE.md](LANDMARKS-PROVINCIE.md)): de 5000 panden die een speler het eerst
herkent, net iets beter dan procedureel. Geen hero's: een pand in een hero-lijst, een eigen landmarkmodel, een kit of een marktpand
doet niet mee. Spec: `.specs-fire/standards/wereld.md` (sectie "Top 5000"). Issue: #1460.

## Onderdelen

| Bestand | Wat |
|---|---|
| `scripts/world/top5000_selectie.mjs` | de selectie: score per pand, 5000 beste met een minimum per gemeente, schrijft `game/data/top5000.json.gz` |
| `scripts/lib/osmpbf.mjs` | pure PBF-lezer (geen afhankelijkheden): tags van ways, relations en knopen |
| `game/js/top5000types.js` | de typologiebibliotheek: 19 typen, 2 tot 5 varianten per type, bronvlaggen |
| `game/js/top5000.js` | de lijst (raster van 32 m), de straatbeeldtabel, de generator in drie niveaus |
| `game/data/top5000_straatbeeld.json` | wat straatbeelden per type lieten zien (aandelen; geen beelden) |
| `scripts/top5000_test.mjs` | de test (synthetisch per type en variant, de lijst, echte panden uit een gebouwde wereld) |
| `scripts/world/top5000_galerij.mjs` | maakt `docs/top5000-galerij.html` (plattegrond, gevelschema, feedbackknoppen) |

## Selectie

Alleen lezen, geen netwerk: de OSM-pbf van Groningen, de OSM-tegels van de provincie (voetafdrukken, water, pleinen, wegen), BAG, 3D BAG
(goot, nok, hoogste punt, dakvorm), de rijksmonumenten, de gevelkleurtabel en de gemeentegrenzen (allemaal onder `data/` van de
integratieboom). Deterministisch: dezelfde invoer geeft hetzelfde bestand.

Score per pand (een som):

- functie (FUNC_W): kerk 5, kasteel en raadhuis 6, molen en OV 5, cultuur 4,5, zorg 3,5, school, sport en dienst 3, flat, fabriek en
  horeca 2,5, winkel, boerderij en kantoor 2, parkeergarage 1,5, villa 1;
- rijksmonument +6, erfgoed +3, historisch +2,5, Wikidata +5, Wikipedia +3, een naam +1,5, een gemeten gevelkleur +3;
- grootte: 1,6 x log10(oppervlak) - 2,5; skyline (hoogste punt vanaf 15 m) tot +6;
- ligging: centrum van de stad of een kern +2 of +1,2, aan een plein +2, aan het water +1,5, op een kruispunt +1;
- vorm: een voetafdruk die zijn omhullende rechthoek slecht vult of veel hoeken heeft +1 of +1,5;
- bouwjaar: voor 1900 +2, voor 1940 +1.

Typering (`classify`): OSM-gebouwtype en -functie, POI's in het pand, de naam, het BAG-gebruiksdoel, bouwjaar en grootte. Een groot oud
woonhuis buiten de kernen (vanaf 350 m², voor 1950) is een boerderij. Kerken, kapellen, molens en kastelen staan meestal al als kit of
hero in de wereld; die vallen hier af, dus die typen zijn klein.

Minimum per gemeente: max(120, 0,6 x het aandeel van de gemeente in de kandidaten); daarna de beste score. Een pand zonder gemeente doet
niet mee. Een BAG-pand dat in OSM twee keer staat (een way en een relation) telt een keer.

Uitgesloten (run van 19-12, tweede ronde): de hero-lijsten van de andere v077-takken 748 (zie "Dubbele dekking"), hero 13 (het midden van
het pand in de gedraaide voetafdruk van een hero, plus 2 m), eigen model of marktpand 758, kit 196. Kandidaten na uitsluiting: 16.151.
Tegen de eerste ronde vielen er 286 panden af; de volgende kandidaten op score namen hun plek in.

### Dubbele dekking

`scripts/world/top5000_heroes.mjs` leest met `git show` (alleen lezen, niets samengevoegd) de hero-documenten van zes takken en schrijft
de sleutels naar `scripts/world/top5000_heroes.json`: BAG-pand-id's (16 cijfers), OSM-way-id's (`way/n`, `OSM n` en elke kolom met OSM
in de kop) en voor de stations de kaartplek van elk station waar iets gebouwd is.

| tak | document | BAG | OSM | plekken |
|---|---|---:|---:|---:|
| v077-x-hero-stad2 | docs/LANDMARKS-HERO-STAD2.md | 0 | 252 | 0 |
| v077-x-hero-steden | docs/LANDMARKS-HERO-STEDEN.md | 224 | 284 | 0 |
| v077-x-landmarks3 | docs/LANDMARKS-STAD-3.md | 7 | 12 | 0 |
| v077-x-hero-provincie | docs/LANDMARKS-HERO-PROVINCIE.md | 0 | 137 | 0 |
| v077-x-hero-erfgoed | docs/LANDMARKS-HERO-ERFGOED.md | 234 | 236 | 0 |
| v077-x-stations | docs/STATIONS-HERO.md | 9 | 40 | 23 |

De selectie sluit een pand uit als zijn BAG-id of OSM-way in die lijst staat, als het binnen 30 m van een station ligt, of als het een
OV-pand binnen 150 m van een station is (het stationsgebouw staat niet op de perronplek). De test (`scripts/top5000_test.mjs`, deel 3b)
toetst dat geen lijstpand een hero-sleutel of een stationsplek heeft (0 van 1.416 sleutels en 23 stations), en dat geen van de 941
hero-panden die hij in de tegels terugvindt de tier krijgt, ook niet als de hero op OSM-id staat en de lijst op BAG-id (of andersom).
Daarbij kwam een kerk in Uithuizen boven: de lijst had op dat midden een oude OSM-way als kantoor. Nu doet een tegelpand met een andere
OSM-way dan het lijstpand niet mee, net als bij een ander BAG-nummer.

Klaar voor het gebouwregister (ADR 0090, `gebouwregister.js` op v077-a-gebouwregister): `top5000Bron(regel)` geeft de bron zoals hij
zich straks registreert (soort `top5000`, sleutel `bag:` + 16 cijfers of `osm:n`, een plek van 6 m, bouwer `top5000`, LOD-soort
`building5000`), en `kiesTop5000(pand, x, y, sterker)` is de pure keuze die `top5000For` nu al gebruikt: het lijstpand op zijn plek,
tenzij een sterkere bron (gameplay, hero, kit) een van zijn sleutels heeft. De test geeft daar de hero-lijsten aan mee.

Bestand: `game/data/top5000.json.gz`, 106,7 kB (109.272 bytes). Kolommen `id, x, y, t, v, s, f, lv, jaar, goot, nok, kleur, hmax`:
het BAG-nummer (of een OSM-id als er geen BAG is), het midden in wereldmeters, type, variant, score, bronvlaggen (bitmasker), lagen,
bouwjaar, goot en nok in dm, de gevelkleur-id en het hoogste punt. Geen namen, geen architect, geen bedrijfsnamen. Score 2,06 tot 39,65.

### Verdeling per type

| type | panden | varianten |
|---|---:|---:|
| villa (villa of herenhuis) | 1.102 | 5 |
| flat | 838 | 4 |
| horeca | 701 | 3 |
| winkel | 673 | 3 |
| boerderij | 426 | 3 |
| zorg | 305 | 3 |
| kantoor | 305 | 4 |
| school | 165 | 4 |
| fabriek | 157 | 4 |
| sport | 134 | 3 |
| cultuur | 105 | 3 |
| dienst (brandweer, politie, post) | 48 | 3 |
| raadhuis | 18 | 2 |
| kerk | 7 | 4 |
| kapel | 4 | 2 |
| kasteel | 4 | 2 |
| parkeergarage | 4 | 2 |
| ov | 2 | 2 |
| molen | 2 | 2 |

### Verdeling per gemeente

| gemeente | panden | minimum |
|---|---:|---:|
| Groningen | 2.329 | 754 |
| Het Hogeland | 642 | 319 |
| Westerkwartier | 396 | 396 |
| Eemsdelta | 370 | 294 |
| Midden-Groningen | 371 | 371 |
| Oldambt | 261 | 253 |
| Stadskanaal | 194 | 194 |
| Westerwolde | 187 | 187 |
| Veendam | 144 | 144 |
| Pekela | 106 | 120 |

Pekela heeft minder kandidaten dan het minimum. Bronvlaggen: rijksmonument 1.788, erfgoed 433, historisch 121, Wikidata 234,
Wikipedia 67, naam 2.167, gemeten gevelkleur 356, centrum 2.924, plein 51, kruispunt 903, water 1.460, skyline 2.284, vorm 3.303,
3D BAG-dak 4.946.

## Generator

Het gewone pad (`models3d_buildings.js` `buildBuildingMeshRaw`) bouwt eerst de schil en de gevel met het archetype van de typologie
(geen etalage in een bank, geen glazen hal op een kerk), het gevelritme van de variant, de lagen uit de data en de wandhoogte uit de
gemeten goot (schuin dak) of nok (plat dak). Een schuin dak krijgt de nok uit de 3D BAG. Daarna legt `buildTop5000` de typologielaag:
plint, kroon (met tandlijst of attiek), lisenen, banden (in een hal de paneelnaden), speklagen, omlijsting boven de ramen, hoekblokken,
risaliet met fronton, topgevel, trapgevel of attiek, entree (portaal, trap, stoep, luifel, kap, luik), kroning (toren, dakruiter,
lantaarn, koepel, schoorsteen, opbouw, molenkap), schoorstenen, regenpijpen en goten, en een gevelvlak (galerij, balkons, loggia's,
erker, silo's, lamellen) en dakkapellen op een schuin dak (in een proef van 2.502 lijstpanden hadden 1.654 een variant met dakkapellen en kregen 485 ze; 979 hebben volgens de data een plat dak, 137 een te laag dak). Elk onderdeel is een gesloten volume. Alles op de echte voetafdruk (ook L, T en U, via de open randen van
`roofwings.js`), deterministisch per pand-id.

- Precedentie: hero, landmarkmodel, marktpand en kit gaan voor; het tegelpand met een ander BAG-nummer dan het lijstpand doet niet mee.
- Kleur: een gemeten gevel (foto, tekst, OSM) wint; anders de wandklasse van de variant (`WALL_TONES`, geen nieuwe kleur), en de
  straatbeeldtabel voor witte kozijnen, pleister en speklagen.
- Materialen: alleen `detailMaterial` en `glassMaterial` (twee groepen), geen nieuw programma. De UV is nul (zie de commentaarregel in
  `top5000.js`).
- Twee lagen, geen LOD per pand (19-12, na de meting van de dichtste straat: +0,31 miljoen driehoeken en +257 tekenaanroepen met een
  `THREE.LOD` per pand):
  - de basis: kroning, risaliet en schoorstenen, als gewone kindmesh van het pand. De gebouwbatcher (`staticbatch3d.js`) voegt hem per
    cel van 48 m samen met de rest van het pand en de multidraw-pool (`multidraw3d.js`) tekent hem in dezelfde aanroep: geen extra
    tekenaanroep. Plafond per stand (Hoog 220, Middel 140, Laag 64 driehoeken voor een pand van 14 x 14 m), naar de wortel van het
    oppervlak kleiner of groter (0,5 tot 1,6 keer).
  - het nabije detail: gevelvlak, kroon, plint, entree, dakkapellen, lisenen, banden, omlijsting, speklagen, hoeken en pijpen (1.500 tot
    6.000 driehoeken samen met de basis), alleen voor de dichtstbijzijnde panden: Hoog 10 tot 60 m en samen hoogstens 34.000 driehoeken,
    Middel 5 tot 45 m en 16.000, Laag geen. Bij belasting minder (`gfxprofile.js` cpuLevel 1, 2, 3: 70, 50, 30 procent; een renderschaal
    onder 0,85: nog eens 60 procent). `top5000near.js` kiest ze in `onBeforeRender` (eens per beeld, opnieuw na 4 m of 30 beelden),
    bouwt hooguit twee per beeld lui, bewaart er hooguit 48, en voegt ze samen tot een mesh met twee groepen: twee tekenaanroepen.
  - de gevel zelf wordt niet zwaarder dan het profiel: bij een hogere gemeten wand (meer lagen) wordt de travee breder, zodat het aantal
    ramen per gevel gelijk blijft; op Laag houdt het pand het aantal lagen van het profiel.
  Een volume dat het plafond zou overschrijden, valt weg; de volgorde is de prioriteit.
- `?perfoff=top5000` zet de tier uit (ook `window.__perfOffDyn`). Geen schakelaar in Instellingen. Zonder lijst tekent alles het gewone
  profiel.
- Samen spelen: de tier is wereldmodel, deterministisch uit de lijst en het pand-id; er gaat niets over het net en iedere speler bouwt
  hetzelfde. Een gast ziet dus hetzelfde als de host.

## Straatbeelden (Mapillary)

Twee rondes. De eerste: per type de best scorende lijstpanden (tot 8 per type), 141 panden gezocht, 72 met een beeld dat naar het pand
kijkt. De tweede (19-12): per hoofdtype minstens 25 panden met beeld, waar het kon van twee kanten (twee beelden met een kijkrichting
minstens 60 graden uiteen, op 8 tot 90 m, binnen 30 graden naar het pand). Samen met het oog beoordeeld op bladen van twaalf beelden.

| type | panden gezocht | met beeld | beelden |
|---|---:|---:|---:|
| villa | 46 | 25 | 37 |
| flat | 40 | 25 | 33 |
| winkel | 31 | 25 | 39 |
| horeca | 27 | 25 | 42 |
| boerderij | 171 | 25 | 30 |
| zorg | 70 | 25 | 34 |
| kantoor | 34 | 25 | 45 |
| fabriek | 71 | 25 | 40 |
| school | 42 | 25 | 35 |
| sport | 91 | 25 | 33 |
| cultuur | 35 | 25 | 40 |
| totaal | 658 | 275 | 408 |

Boerderijen en sporthallen liggen vaak ver van de weg of achter bomen: daar waren veel meer panden nodig. Een deel van de beelden is
onbruikbaar (nacht, water, regen op de ruit, het pand achter een busje); wat overblijft is genoeg voor aandelen per type, niet voor
een oordeel per pand. Kerk, kapel, kasteel, molen en ov kregen geen eigen ronde: die vallen onder de typeregels of de hero- en kitagents.

Wat de beelden lieten zien, en wat er in de regels is veranderd (`game/data/top5000_straatbeeld.json`, versie 2):

- **Licht kozijn ook in nieuwbouw** (nieuw veld `kozijnWitNieuw`): moderne baksteenflats en woonzorg hebben vaak wit of licht
  kozijn (flat 0,55, boerderij 0,6, villa 0,5); kantoren, fabrieken en sporthallen minder (0,2 tot 0,3: donker aluminium).
- **Dakkapellen als aandeel** (nieuw veld `dakkapel`): niet elk schuin dak van een variant met dakkapellen heeft ze; villa en zorg
  ongeveer de helft, winkel 0,3, fabriek en sport 0,2.
- **Oude panden**: witte kozijnen bij villa (0,9), horeca (0,85), boerderij (0,85), zorg en winkel (0,8); pleister bij villa (0,4),
  horeca (0,35), winkel en cultuur (0,3); speklagen vooral bij cultuur en school (neorenaissance) en winkels rond 1900.
- **Winkel**: etalage in de plint bij bijna alle winkelpanden (de variant had die al); een luifel bij ongeveer 0,15 (niet ingebouwd).
  Wederopbouwwinkels (1953 tot 1958) hebben grijze en witte betonbanden.
- **Boerderij**: de Groningse kop-hals-romp met een hoog schild- of zadeldak op de schuur; het voorhuis is vaak een rood bakstenen
  herenhuis met wit kozijn en een schilddak. Dat dak is gemeten in de 3D BAG, maar de tegel zei vaak "flat": zie de beeldvergelijking.
- **Variant per tijdvak**: een pand ouder dan elke variant van zijn type (een 18e-eeuws pand dat nu school is) kreeg een willekeurige
  variant, soms het scholencomplex van na 1975. Nu krijgt het de variant met het dichtstbijzijnde tijdvak (60 panden anders).

Alleen aandelen per type staan in de repo; geen beelden, geen beeldnummers, geen personen of kentekens. De cache (beelden, bladen,
het manifest met beeldnummers) staat buiten git in `data/cache/mapillary-top5000/`.

### Beeldvergelijking (100 panden)

De pijplijn van branch v077-x-herovergelijk (`scripts/world/gebouw_beeldvergelijk.mjs`, met de bibliotheken voor camera, render en
score) op 100 lijstpanden: per pand tot drie Mapillary-beelden, een render van het pand met de tier vanaf dezelfde camera, en een score op
palet, ritme, rand en dak. 72 panden hadden een bruikbaar beeld (28 geen).

| | ok | verdacht | gemiddelde score |
|---|---:|---:|---:|
| eerst | 52 | 20 | 0,519 |
| na de reparaties | 50 | 22 | 0,510 |

Wat de uitschieters waren, en wat er gerepareerd is:

- **Plat dak op een boerderij of borg** (kop-hals-romp, havezate): de tegel zegt `flat`, de 3D BAG meet een nok 5 m boven de goot. Nu gaat
  het gemeten schuine dak voor de tegelklasse, met een overspanning tot 26 m (was 16). In beeld nagekeken: de boerderij en de borg hebben
  nu een schilddak.
- **Variant uit het verkeerde tijdvak** (school uit 1800 als scholencomplex na 1975): zie hierboven.
- **Palet te anders** (30 van de verdachten): bijna altijd een pand dat klein of aan de rand van het beeld staat, met bomen, lucht of een
  auto ervoor. De score is dan vooral de straat, niet het pand. Niet als fout van de generator behandeld.

De score is grof: de camera komt uit de beeldgegevens (positie en kijkrichting tot een paar meter en graden nauwkeurig), en het pand
beslaat vaak minder dan 5 procent van het beeld. Het gemiddelde zakte iets (0,519 naar 0,510) doordat een pand met een schuin dak in
de render een ander silhouet heeft dan in een beeld waar het half achter bomen staat. Daarom zijn de reparaties getoetst aan wat de
beelden zelf laten zien en niet aan de score. Opnieuw draaien kan alleen met de bibliotheken van die branch (buiten git:
`data/cache/mapillary-top5000/tool/t5vergelijk.mjs`).

Bron: straatbeelden van Mapillary-bijdragers, CC BY-SA 4.0 (https://www.mapillary.com). Het token laadt alleen
`scripts/lib/mapillary_token.mjs` (branch v077-d-mapillary), alleen als header naar graph.mapillary.com.

## Galerij

`docs/top5000-galerij.html` (448 kB, zelfstandig, geen CDN): per type tot 60 panden (747 in totaal), hoogste score eerst. Links de
voetafdruk uit de tegels, rechts een gevelschema van de generator. Per pand Goed, Aanpassen of Weg en een tekstveld; het oordeel blijft in
de browser (`localStorage`, sleutel `top5000-galerij-feedback`) en **Kopieer mijn feedback** zet alles als tabel op het klembord. Opnieuw
maken: `node scripts/world/top5000_galerij.mjs --world=<map met tegels>`.

## Prestaties (node, 19-12)

Gemeten met `node scripts/top5000_test.mjs --n=30` op de gebouwde wereld van de hoofdmap (13-12, 450.545 tegelpanden; 4.986 van de 5000
lijstpanden gevonden op hun plek), steekproef 397 panden (de 30 best scorende per type).

| meting | waarde |
|---|---|
| bouwtijd tier per pand (basis en nabij detail, beste van twee) | gemiddeld 0,60 ms, mediaan 0,53 ms, p99 1,8 ms |
| bouwtijd tier, enkele meting (met GC-pauzes) | gemiddeld 1,14 ms |
| heel pand met tier / zonder (de basis; het nabije detail komt later) | gemiddeld 6,5 / 9,9 ms |
| driehoeken nabij detail, gemiddeld per type | 684 (ov) tot 5.903 (raadhuis); 342 van 397 panden >= 1.500 met de basis |
| driehoeken basis (Hoog) | 0 tot 140 gemiddeld per type |
| gesloten volumes, omtrek >= 99 %, Jaccard >= 0,9 | 397 van 397 |
| nok binnen 5 % van de 3D BAG | 391 van 394 |
| gevelkleur uit de data | 43 van 43 |
| tegelgroei | 0 bytes (de tier leest de tegels zoals ze zijn); de lijst is 106,7 kB, de straatbeeldtabel 2 kB |

### De dichtste straat

Dezelfde meting als eerst: het venster van 250 m met de meeste lijstpanden (binnenstad, rond (375, 125)), alles binnen 250 m gebouwd,
zonder frustum, met de camera in het midden voor de keuze van de nabije panden; 596 panden, 321 met tier. Tekenaanroepen zoals de
gebouwbatcher ze maakt: per cel van 48 m en materiaal (zonder multidraw-pool), of per materiaal (met de pool); het gebouwdetailpakket
(een LOD per pand binnen zijn straal) en het nabije detail van de top 5000 tellen los. Vergeleken met hetzelfde zonder tier, per stand.

| | driehoeken erbij | waarvan tier | tekenaanroepen erbij (cel / pool) |
|---|---:|---:|---:|
| eerst (LOD per pand, Hoog) | +305.805 | 236.900 | +257 (een mesh per pand) |
| Hoog | -31.996 | 46.872 (basis 12.888, nabij 33.984 voor 9 panden) | -52 / -54 |
| Middel | -21.558 | 27.220 (basis 12.844, nabij 14.376 voor 5 panden) | -32 / -34 |
| Laag | -46.100 | 11.308 (alleen de basis) | +3 / +1 |
| Hoog bij belasting (cpuLevel 2, renderschaal 0,8) | -57.016 | 21.852 (3 nabije panden) | -52 / -54 |

Na de dakreparatie (schuin dak uit de 3D BAG in plaats van een plat dak met dakrand en installaties) heeft de straat met tier zelfs
minder driehoeken dan zonder; de vorige meting, vóór die reparatie: Hoog +25.927, Middel +37.805, Laag +2.367.

Doel van de coördinator: hooguit +0,10 / +0,06 / +0,02 miljoen driehoeken en +30 tekenaanroepen; de test toetst dat. Dat er minder
tekenaanroepen zijn dan zonder tier, komt doordat een lijstpand het gebouwdetailpakket (een eigen LOD-mesh) niet meer krijgt. Op Middel
is de winst kleiner dan op Hoog omdat het gebouwdetailpakket daar al lichter is.

## Niet gezien

Alles hierboven is gemeten in node; niets is in Electron of in beeld bekeken (behalve de galerij, als schema). In Electron beoordelen:
of de tier de gevels herkenbaar beter maakt, of er z-fighting is met de gevelgenerator (kozijnen, banden op ramen), het opduiken van het nabije
detail als de camera beweegt (een pand krijgt zijn detail in een keer, zonder overgang), de fps in de binnenstad met en zonder `?perfoff=top5000`, en of de witte kozijnen
en pleistergevels passen bij de buren. Interieurs komen later.
