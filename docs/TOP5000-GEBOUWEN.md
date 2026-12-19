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

Uitgesloten (run van 19-12): hero 23 (het midden van het pand in de gedraaide voetafdruk van een hero, plus 2 m), eigen model of
marktpand 1.142, kit 240. Kandidaten na uitsluiting: 16.461 uit 316.064 tegelpanden.

Bestand: `game/data/top5000.json.gz`, 107,8 kB (110.362 bytes). Kolommen `id, x, y, t, v, s, f, lv, jaar, goot, nok, kleur, hmax`:
het BAG-nummer (of een OSM-id als er geen BAG is), het midden in wereldmeters, type, variant, score, bronvlaggen (bitmasker), lagen,
bouwjaar, goot en nok in dm, de gevelkleur-id en het hoogste punt. Geen namen, geen architect, geen bedrijfsnamen. Score 2,06 tot 39,65.

### Verdeling per type

| type | panden | varianten |
|---|---:|---:|
| villa (villa of herenhuis) | 1.123 | 5 |
| flat | 760 | 4 |
| winkel | 696 | 3 |
| horeca | 663 | 3 |
| boerderij | 439 | 3 |
| zorg | 317 | 3 |
| kantoor | 302 | 4 |
| fabriek | 175 | 4 |
| school | 167 | 4 |
| sport | 139 | 3 |
| cultuur | 113 | 3 |
| dienst (brandweer, politie, post) | 48 | 3 |
| raadhuis | 20 | 2 |
| kerk | 9 | 4 |
| kapel | 8 | 2 |
| kasteel | 7 | 2 |
| parkeergarage | 7 | 2 |
| ov | 5 | 2 |
| molen | 2 | 2 |

### Verdeling per gemeente

| gemeente | panden | minimum |
|---|---:|---:|
| Groningen | 2.329 | 754 |
| Het Hogeland | 643 | 319 |
| Westerkwartier | 396 | 396 |
| Eemsdelta | 373 | 294 |
| Midden-Groningen | 371 | 371 |
| Oldambt | 255 | 253 |
| Stadskanaal | 194 | 194 |
| Westerwolde | 187 | 187 |
| Veendam | 144 | 144 |
| Pekela | 108 | 120 |

Pekela heeft minder kandidaten dan het minimum. Bronvlaggen: rijksmonument 1.866, erfgoed 492, historisch 169, Wikidata 271,
Wikipedia 96, naam 2.255, gemeten gevelkleur 442, centrum 2.880, plein 52, kruispunt 901, water 1.472, skyline 2.350, vorm 3.362,
3D BAG-dak 4.941.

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
- Drie niveaus in een `THREE.LOD`: dichtbij (tot 60 m) 1.500 tot 6.000 driehoeken, afstand (60 tot 220 m) 200 tot 800, silhouet
  (vanaf 220 m) hoogstens 100. Per kwaliteitsstand (`QUALITY`, gezet door `scene3d.js`): Hoog zo, Middel het nabije niveau tot 45 m,
  Laag zonder nabij niveau (het afstandsniveau vanaf 0 m). Een volume dat het plafond zou overschrijden, valt weg; de volgorde is de prioriteit.
- `?perfoff=top5000` zet de tier uit (ook `window.__perfOffDyn`). Geen schakelaar in Instellingen. Zonder lijst tekent alles het gewone
  profiel.
- Samen spelen: de tier is wereldmodel, deterministisch uit de lijst en het pand-id; er gaat niets over het net en iedere speler bouwt
  hetzelfde. Een gast ziet dus hetzelfde als de host.

## Straatbeelden (Mapillary)

Per type de best scorende lijstpanden (tot 8 per type, verspreid over de varianten): 141 panden gezocht, 72 met een beeld dat naar het
pand kijkt (op 8 tot 90 m, kijkrichting binnen 30 graden), ongeveer 50 met het pand goed in beeld. De beelden zijn met het oog beoordeeld
en alleen de aandelen per type staan in `game/data/top5000_straatbeeld.json`: witte kozijnen (vooral 19e-eeuwse winkel-, horeca-, villa-
en woonpanden, 70 tot 80 procent), gepleisterde gevels (wit tot creme, 15 tot 30 procent in de binnenstad) en speklagen (neorenaissance,
vooral cultuur, dienst, raadhuis en school). Moderne kantoren, zorg en scholen zijn glas en metaal; die regels gelden daarom alleen voor
panden van voor 1940. Geen beelden, geen beeldnummers, geen personen of kentekens in de repo; de cache staat buiten git
(`data/cache/mapillary-top5000/`).

Bron: straatbeelden van Mapillary-bijdragers, CC BY-SA 4.0 (https://www.mapillary.com). Het token laadt alleen
`scripts/lib/mapillary_token.mjs` (branch v077-d-mapillary), alleen als header naar graph.mapillary.com.

## Galerij

`docs/top5000-galerij.html` (485 kB, zelfstandig, geen CDN): per type tot 60 panden (760 in totaal), hoogste score eerst. Links de
voetafdruk uit de tegels, rechts een gevelschema van de generator. Per pand Goed, Aanpassen of Weg en een tekstveld; het oordeel blijft in
de browser (`localStorage`, sleutel `top5000-galerij-feedback`) en **Kopieer mijn feedback** zet alles als tabel op het klembord. Opnieuw
maken: `node scripts/world/top5000_galerij.mjs --world=<map met tegels>`.

## Prestaties (node, 19-12)

Gemeten met `node scripts/top5000_test.mjs --n=30` op de gebouwde wereld van de hoofdmap (13-12, 450.545 tegelpanden; 4.981 van de 5000
lijstpanden gevonden op hun plek), steekproef 411 panden (de 30 best scorende per type).

| meting | waarde |
|---|---|
| bouwtijd tier per pand (beste van twee) | gemiddeld 0,89 tot 0,96 ms over drie runs, mediaan 0,82 ms, p99 2,9 tot 3,7 ms |
| bouwtijd tier, enkele meting (met GC-pauzes) | gemiddeld 1,45 ms, p99 11,8 ms |
| heel pand met tier / zonder | gemiddeld 15,8 / 10,2 ms (p99 102 / 68 ms) |
| driehoeken dichtbij, gemiddeld per type | 2.423 (fabriek) tot 5.940 (raadhuis); 368 van 411 panden >= 1.500 |
| driehoeken afstand / silhouet | 180 tot 653 / 0 tot 48 |
| gesloten volumes, omtrek >= 99 %, Jaccard >= 0,9 | 411, 410, 411 van 411 |
| nok binnen 5 % van de 3D BAG | 407 van 409 |
| gevelkleur uit de data | 67 van 67 |
| tegelgroei | 0 bytes (de tier leest de tegels zoals ze zijn); de lijst is 107,8 kB, de straatbeeldtabel 2 kB |
| dichte straat (binnenstad, 250 m ten oosten van de Grote Markt; alles binnen 250 m, zonder frustum) | 596 panden, 315 met tier; Hoog 1,00 miljoen driehoeken met, 0,70 miljoen zonder (+0,30 miljoen, tier 0,23 miljoen); Middel tier 0,19 miljoen; Laag tier 0,07 miljoen; +257 tekenaanroepen |

De bouwtijd per pand haalt het doel van 1 ms gemiddeld; een groot pand (veel ramen, kozijnen en hoeken) zit op 2 tot 3 ms. De dichte
straat is een bovengrens: de LOD tekent dichtbij alleen tot 60 m en de camera ziet niet alles. Wat er in een echte straat bij 30 fps
gebeurt, moet in Electron gemeten worden (tekenaanroepen per lijstpand: een extra mesh met twee groepen).

## Niet gezien

Alles hierboven is gemeten in node; niets is in Electron of in beeld bekeken (behalve de galerij, als schema). In Electron beoordelen:
of de tier de gevels herkenbaar beter maakt, of er z-fighting is met de gevelgenerator (kozijnen, banden op ramen), de overgangen tussen
de drie niveaus (bij 60 en 220 m, met 10 procent hysterese), de fps in de binnenstad met en zonder `?perfoff=top5000`, en of de witte kozijnen
en pleistergevels passen bij de buren. Interieurs komen later.
