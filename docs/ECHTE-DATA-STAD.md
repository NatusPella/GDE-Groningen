# Echte data voor de stad: stadsmeubilair, CBS-buurtprofielen en openingstijden

Stand 19-12 (branch `v077-d-stad`, issue 'Echte data: stadsmeubilair, CBS-buurtprofielen en openingstijden', Refs #1460).
Constitution 4: het spel haalt tijdens het spelen niets op bij een externe dienst. Alle data hieronder is tijdens de ONTWIKKELING opgehaald (1 verzoek
per seconde, `User-Agent: GDE-Groningen-dev/1.0`, geen persoonsgegevens), de ruwe bestanden staan buiten git (`data/cache/...`) en alleen de compacte
afgeleiden staan in de repo. Het spel leest alleen zijn eigen bestanden. Samen spelen: alles is statisch en per plek deterministisch, voor elke speler
gelijk; er gaat niets over het net en er is geen hostrecht.

## Bronnen

| Wat | Bron | Licentie | Opgehaald | Bestand in git |
|---|---|---|---|---|
| Bomen, lichtmasten, bushaltes (abri's), afvalcontainers (rest, glas, papier, textiel), speelplekken, laadpalen, fonteinen, bruggen, verkeerslichten | Gemeente Groningen, dataportaal data.groningen.nl, WFS `maps.groningen.nl/geoserver/geo-data/ows` (EPSG:28992) | CC BY 4.0 (naamsvermelding: Gemeente Groningen) | 19-12-2026 | `godot/data-src/city/stadsmeubilair_groningen.json.gz` (1,0 MB) |
| Buurtcijfers (inwoners, leeftijd, huishoudens, auto's, stedelijkheid, afstanden, bedrijven) | CBS Wijk- en Buurtkaart 2024 via PDOK (`api.pdok.nl/cbs/wijken-en-buurten-2024`) | CC BY 4.0 (naamsvermelding: CBS, PDOK) | 19-12-2026 | `game/data/buurtprofielen.json` (300 kB, 70 kB gzip) |
| Openingstijden (`opening_hours`) | OpenStreetMap-bijdragers, het Geofabrik-extract `groningen-latest.osm.pbf` (lokaal bestand) | ODbL | extract van 18-12-2026 | `game/data/openingstijden.json` (107 kB) |

Voor `docs/DATA-BRONNEN.md` (staat nog niet in deze branch): neem de drie regels hierboven over. Credits: de bron- en licentieregels horen in
`docs/LICENTIES.md` en het creditsscherm als 'Gemeente Groningen (CC BY 4.0), CBS en PDOK (CC BY 4.0), OpenStreetMap-bijdragers (ODbL)'.
De WFS-lagen die er wel zijn maar niet gebruikt worden: Eikenbomen, Kappenkaart, Monumenten, Reuzenbalsemien en Reuzenberenklauw (geen speldoel).
Banken, afvalbakken (bovengronds), fietsenrekken, drinkwaterpunten en openbare toiletten staan NIET in de open data van de gemeente; die komen alleen
uit OSM (extract_province.py bewaart ze al als `furniture`). Een bank in een speelplek komt wel uit de gemeentelaag (380 stuks).

## 1. Stadsmeubilair

**Methode.** `scripts/world/fetch_stadsmeubilair.mjs <cachemap>` haalt de twaalf WFS-lagen op (een verzoek per laag, 1,2 s tussenpoos), daarna maakt
`scripts/world/build_stadsmeubilair.mjs <cachemap>` het compacte bestand: RD naar spelkader (`game/js/rdnew.js`), per 1 km-tegel (de `tileKey` van
`gdt.js`) gehele decimeters vanaf de tegelhoek. Bomen krijgen een spelsoort uit de Latijnse geslachtsnaam (`soortVoor`, `GENUS_SOORT`), een hoogte uit
de hoogteklasse van de gemeente (het midden van de klasse, in dm) en het kiemjaar. Een kroondiameter geeft de gemeente niet; het spel rekent de kroon
uit soort en hoogte. Alleen gemeentelijke bomen (42 particuliere en ProRail-bomen vallen af).

| Laag | In het bestand | Hoe getekend |
|---|---|---|
| Bomen | 125.844 | boomrij `[x, y, soort, hoogte dm, 0]` in `data.trees` (vervangt de OSM-boom binnen 2 m; een bos- of parkvulboom binnen 4 m vervalt) |
| Lichtmasten (en brugverlichting) | 39.138 | meubelrij `k: 'lamp'`; `nightlights3d.js` laat ze eerst hun plek innemen, de regellantaarns vullen de gaten (`lampTooClose`) |
| Abri's | 286 | `k: 'shelter'` |
| Afvalcontainers | 1.972 | `k: 'bin'` (`v`: restafval, glas, papier, textiel) |
| Speelplekken: banken / speeltoestellen / balspel / fitness / tafeltennis | 380 / 2.509 / 363 / 159 / 56 | bank = `k: 'bench'`; speeltoestel = detaillaag (`streetfurniture3d.js detailSteps`, naast de regelspeeltoestellen); de rest alleen in het bestand |
| Laadpalen | 640 | detaillaag, `k: 'laadpaal'` |
| Fonteinen, bruggen, verkeerslichten | 34 / 436 / 1.479 | alleen in het bestand (geen prop, de bruggen en lichten volgen uit OSM) |

**Wat de stad nu al heeft** (volgens de bouwcode; niet in een gebouwde wereld nagegaan, de coördinator controleert het met `tegelprobe.mjs --kind=furniture` voor en na). De stadstegels bevatten waarschijnlijk geen OSM-meubilair: `stad_laag.mjs` bouwt alleen water, groen, bomen en gebouwen uit OSM, het
meubilair binnen de dekking van de stad komt uit `game/stad.json` (12 rijen) en `build_province.mjs` laat het OSM-meubilair binnen die dekking weg
(`outsideCover`). De gemeentedata vult dan een gat: binnen de stad staan alleen regellantaarns en -banken, geen gemeten. Voor de bomen is er wel OSM (5.727 in het gebied), en daar is de samenvoeging van belang.

**Samenvoeging** (`scripts/world/gemeente_meubilair.mjs mergeGemeente`, aangeroepen door `stad_na.mjs tidyCity` voor de stad; uit met
`GDE_GEEN_GEMEENTE=1`): binnen 2 m van een OSM-object van dezelfde soort is hetzelfde object (de OSM-rij blijft bij meubilair, de gemeenteboom wint bij
bomen omdat hij soort en hoogte heeft). Daarna het plaatsingsfilter `maakPlaatsingsfilter`: niet in een gebouw, op een rijbaan (rand = de helft van
de wegbreedte minus 1 m) of in water; voet- en fietspaden tellen alleen op hun hartlijn. Alleen wat binnen de dekking van de stadskaart valt
(`citycover.mjs`) gaat in de stad; de overlaytegels van `build_province.mjs` (buiten de stad, bv. de dorpen van de gemeente) kennen de gemeentedata niet.
Runtime: `?perfoff=stadsmeubilair` laat de meubelrijen met `gem: 1` weg (lampen, banken, abri's, containers, speeltoestellen, laadpalen); de bomen
zitten in de tegels en gaan alleen weg met `GDE_GEEN_GEMEENTE=1` bij de bouw.

**Audit** (`node scripts/world/stadsmeubilair_audit.mjs <packmap, bv. data/cache/_neu/province> [--strict]`, test `scripts/stadsmeubilair_test.mjs`).
Dekking: de aantallen in het bestand zijn gelijk aan de bron. Projectie: van de 5.727 OSM-bomen in het gebied ligt 45% binnen 2 m en 57% binnen
6 m van een gemeenteboom (de twee bronnen leggen dezelfde bomen op dezelfde plek); van de 953 OSM-lantaarns 24% binnen 2 m en 32% binnen 6 m (de
gemeente beheert niet alle masten). Positie tegen OSM-wegen, -gebouwen en -water (het filter laat deze weg):

| Soort | Aantal | Gebouw | Rijbaan | Water | Afgekeurd |
|---|---|---|---|---|---|
| Bomen | 125.844 | 67 | 1.318 | 898 | 1,8% |
| Lichtmasten | 39.138 | 161 | 2.672 | 235 | 7,8% |
| Abri's | 286 | 2 | 22 | 0 | 8,4% |
| Containers | 1.972 | 66 | 302 | 9 | 19% (staan vaak aan de rand van de straat) |
| Banken | 380 | 5 | 39 | 3 | 12% |
| Speeltoestellen | 2.509 | 28 | 48 | 11 | 3,5% |

(Afgekeurd is een bovengrens: de OSM-hartlijn en de gedachte wegbreedte zijn niet nauwkeurig; het filter in de bouw gebruikt de echte wegbreedtes van de
stadskaart. De bomen die in water vallen liggen vooral langs de grachten en in de randen van het Noorderplantsoen.)

**Groei van de tegels** (geschat uit de aantallen, niet met een wereldbouw gemeten: geen zware wereldbouw in deze ronde). Drukste tegel: 4.270 tot 4.300 bomen,
1.133 lichtmasten, 144 speelplekken; mediaan 293 bomen en 102 masten per tegel (184 tegels met bomen). Bij ongeveer 10 byte per boomrij en 20 byte per
meubelrij groeit de drukste stadstegel met ruim 60 kB en alle tegels samen met ongeveer 2 MB ongecomprimeerd. De bomen gaan door dezelfde instanced
bomen (`greenery.js`), de masten door `nightlights3d.js` (`LAMP_MAX`, `LAMP_VIEW`), het meubilair door de bestaande vensterbudgetten van
`streetfurniture3d.js`. De coördinator meet de echte tegelgrootte en de eerste-bezoek-bytes na de wereldbouw hieronder.

## 2. CBS-buurtprofielen

**Methode.** `scripts/world/fetch_cbs_buurten.mjs <cachemap>` (12 pagina's van 100 buurten, 1,1 s tussenpoos, bbox 6,15/52,83/7,25/53,57), daarna
`scripts/world/build_buurtprofielen.mjs <cachemap>`: 1.161 buurten, per buurt het middelpunt en de straal in het spelkader, een vereenvoudigde omtrek (30 m,
delta-gecodeerd) en klassen: leeftijd (0-15, 15-25, 25-45, 45-65, 65+ in %), inwoners, huishoudens, dichtheid, huishoudgrootte, % eenpersoons,
% met kinderen, auto's per huishouden, stedelijkheid (CBS-klasse 1-5), woningwaarde ALLEEN als klasse 1-5, studenten als % van de inwoners (wo, hbo, mbo
samen), afstand tot supermarkt, school, café en station, en bedrijven (totaal en handel/horeca). Het CBS onderdrukt kleine aantallen (-99997): dat is `null`
en valt terug op het landelijk gemiddelde. Geen individuele gegevens en geen postcodes (de test bewaakt dat).

**Gebruik.** `game/js/buurtmix.js`: `buurtMix(x, y)` geeft per plek leeftijdsverdeling, student-, gezins- en eenpersoonsaandeel, auto en fiets
(`fietsAutoVerhouding`), stedelijkheid, voetgangers (0..1), winkeldichtheid (0..1), geluid (0..1) en `npcFactor`. De data laadt bij de eerste aanroep op de
achtergrond uit het eigen bestand van het spel (tot dan de standaardwaarden). Gekoppeld in `pedestrians.js`: het doel van de wandelaars krijgt de
factor `npcFactor` (0,7 in een dorp tot 1 in de binnenstad, dus NOOIT boven het gewone doel en de prestatiegrens `scaledTarget`), en elke nieuwe voorbijganger
krijgt `leeftijdsgroep` (kind, jong, volwassen, midden, oud, deterministisch per positie via `hash2`) en een tempo (`paceMul`: ouderen 0,8, kinderen 0,92,
jongeren 1,06). `?perfoff=buurtmix` zet beide uit. Klaar voor de branches die nog niet in deze basis zitten (geen merge):
`rolGewichten(mix)` voor de rolpools en het kledingrooster (`outfitrol.js` op `v077-x-kleding`: student, kind, oudere, werkend, gezin, forens),
`fietsAutoVerhouding(mix)` voor de wijkvloot (`fleetdata.js` op `v077-x-voertuigen`) en `geluidVanBuurt(x, y)` voor de stedelijke basislaag van het geluid.
Test `scripts/buurtmix_test.mjs`: elke stadsbuurt vindt zichzelf terug, een steekproef van 20.000 trekkingen volgt de verdeling binnen 1,5 procentpunt,
de studentenbuurten (Oosterpoort, Paddepoel, de Binnenstad) hebben duidelijk meer 15-34-jarigen en studenten dan Hoogkerk en Haren, Haren meer ouderen, de
Binnenstad minder auto's, meer fietsen, meer zaken en meer geluid.

## 3. Echte openingstijden (OSM)

**Extractie.** `facilities_raw.json.gz` bewaarde `opening_hours` al voor de voorzieningen die het kent (1.578 elementen in het extract). Voor alle zaken
schrijft `extract_province.py` nu ook `openingtimes_raw.json.gz` (elke node of way met `opening_hours` of `opening_hours:kitchen`, alleen met soortlabels:
geen namen, adressen of telefoonnummers). Dit is NIET gedraaid (pyosmium ontbreekt in de werkomgeving); commando voor de coördinator:

```
data/cache/venv/bin/python scripts/world/extract_province.py --out data/cache/province
node scripts/world/build_openingstijden.mjs data/cache/province
```

(`build_openingstijden.mjs` valt terug op `facilities_raw.json.gz` zolang `openingtimes_raw.json.gz` er niet is; de huidige 1.443 zaken komen daaruit:
1.578 met de tag, 124 zonder herkenbare soort, 11 onleesbaar of alleen 'op afspraak'.)

**Parser** (`game/js/openinghours.js`, 74 gevallen in `scripts/openinghours_test.mjs`): `24/7`, dagenbereiken en -lijsten (ook rond: `Sa-Mo`), meerdere
bereiken per dag, `off`/`closed`/`open`, nachten over middernacht, `10:00+`, `sunrise`/`sunset` (+ uren), `PH off` en `PH 10:00-14:00`, aanvullende
regels met een komma, commentaar, `||`-terugval. Altijd zomer: regels met maanden tellen alleen als juli erin valt, datum- en jaarregels, `week`, `SH` en
`Su[1]` worden overgeslagen. Feestdagen volgen de spelkalender: in de spelmaanden (aug/sep) valt geen nationale feestdag, dus `PH_DAYS` is leeg.

**Gebruik** (`game/js/openingreal.js`, 66 gevallen in `scripts/openingreal_test.mjs`): de index zoekt op plek en soort (22 m) de echte tag van de zaak;
zonder tag geldt de typestandaard in dezelfde syntaxis (supermarkt ma-za 08-21 en zo 12-20, bakker 07-17, kapper di-za 09-18, café 11-02, kantoor ma-vr
09-17, enzovoort). `closedLine` geeft 'Gesloten. Open van 09:00 tot 21:00.', 's avonds 'Gesloten. Morgen open van ...' en op zaterdagavond 'Gesloten. Open op
maandag van ...'. Een eigen pand (Bezit), scene- of missiepand is altijd open (`ctx.always`).

**Koppeling aan `interioropening.js`** (branch `v077-g-interieur`, niet gemerged: de module staat niet in deze basis). Dezelfde namen en volgorde, met een
extra argument `ctx = { day, hour, x, y, holiday, always }` (`day` = `weekdayOf(dag)` uit `calendar.js`, `x, y` = de plek van het pand):

```js
// interioropening.js na de merge: vervang de tabel en de drie functies door een doorverwijzing
export { openingOf, isOpenAt, closedLine, todayHours, sourceOf, laadOpeningstijden } from './openingreal.js';
```

en in `interiorrules.js doorState`: `isOpenAt(kind, sub, hour, { day: weekdayOf(dayNumber), x: b.cx, y: b.cy, always: pandIsEigenOfMissie })`, bij dicht
`closedLine(kind, sub, { day, hour, x, y })` voor de deur-cue. `laadOpeningstijden(base)` een keer aanroepen bij het laden van de wereld (eigen bestand,
107 kB). Zonder geladen bestand werkt alles met de typestandaard.

## Wereldbouw-commando's voor de coördinator

1. (alleen met een nieuwe OSM-extractie) `data/cache/venv/bin/python scripts/world/extract_province.py --out data/cache/province`, dan
   `node scripts/world/build_openingstijden.mjs data/cache/province`.
2. (alleen met nieuwe gemeentedata) `node scripts/world/fetch_stadsmeubilair.mjs data/cache/gemeente-groningen` en `node scripts/world/build_stadsmeubilair.mjs data/cache/gemeente-groningen`;
   `node scripts/world/fetch_cbs_buurten.mjs data/cache/cbs` en `node scripts/world/build_buurtprofielen.mjs data/cache/cbs`.
3. Wereldbouw met de gewone stage (`cd desktop && node build.mjs`, of `world-build.yml`): `stad_na.mjs tidyCity` voegt de gemeentebomen en het meubilair toe
   (`GDE_STAD_LOG=1` toont de tellers onder `gemeente`; `GDE_GEEN_GEMEENTE=1` laat het weg voor een A/B van de tegelgrootte).
4. Daarna: `node scripts/world/stadsmeubilair_audit.mjs data/cache/province --strict`, de tegelgrootte tegen de vorige bouw (eerste-bezoek-bytes), en een
   perfmeting `?perfoff=stadsmeubilair` tegen zonder (alleen de meubelrijen; de bomen zitten in de tegels). Fps-metingen blijven exclusief.
5. Credits en `docs/DATA-BRONNEN.md` / `docs/LICENTIES.md`: de drie bronregels bovenaan.

## Niet getest, niet bekeken

Niets is in beeld gezien en er is geen wereldbouw of Electron gedraaid. Niet gemeten: de werkelijke tegelgroei, de bouwtijd van `tidyCity` met 126k bomen
(de samenvoeging zelf kost ca. 0,5 s op een lege stad), de framerate met de extra bomen en masten, en de overlaytegels buiten de stadsdekking (daar komt
geen gemeentedata). Niet gekoppeld: `interioropening.js` (andere branch), de rolpools van de interieurs, het kledingrooster en de wijkvloot (andere branches),
het geluidsbed per buurt, en de rijen voor fonteinen, bruggen en verkeerslichten van de gemeente.
