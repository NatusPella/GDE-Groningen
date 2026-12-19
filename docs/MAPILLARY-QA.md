# Mapillary-wereldcontrole: objecten en beeld-voor-beeld

Twee controles die de wereld naast Mapillary leggen (CC BY-SA 4.0; bronvermelding staat in elk rapport). Alleen voor de
ONTWIKKELING: het spel haalt niets op (constitution 4). Het token komt uitsluitend uit `scripts/lib/mapillary_token.mjs`
(MAPILLARY*-variabelen van de omgeving, een `.env` of `~/.gde/mapillary.token`) en staat nooit in uitvoer. Geen foto's in git,
docs of galerijen: miniaturen en spelbeelden staan onder `data/cache/mapillary-qa/` en `.scr/`, beide buiten git.
Test: `node scripts/mapillary_qa_test.mjs` (fixtures, geen netwerk, geen Electron).

Eerste uitkomst en de voorstellen: [MAPILLARY-OBJECTEN-19-12.md](MAPILLARY-OBJECTEN-19-12.md) en
[mapillary-objecten.html](mapillary-objecten.html) (zelfstandig, met feedbackknoppen en een kopieerknop).

## Eerste uitkomst deel 1 (19-12, wereld van integratie-0.74)

Negen gebieden en een provinciesteekproef van 170 vakken (volledige tabellen: [MAPILLARY-OBJECTEN-19-12.md](MAPILLARY-OBJECTEN-19-12.md)). Provincie, dekking = echt object met een spelobject binnen 6 m:

| Klasse | Echt | Spel | Dekking | Precisie (waarneembaar) | Mediaan fout |
|---|---:|---:|---:|---:|---:|
| Lantaarnpaal | 2307 | 567 | 3% | 44% | 3,3 m |
| Verkeerslicht | 259 | 33 | 5% | 44% | 4,3 m |
| Zebrapad | 315 | 51 | 7% | 59% | 4,3 m |
| Haaientanden | 154 | 50 | 8% | 53% | 4,8 m |
| Bank | 252 | 182 | 0% | 2% | 5,3 m |
| Afvalbak | 702 | 61 | 1% | 14% | 4,8 m |
| Fietsenrek | 45 | 13 | 0% | 0% | - |
| Brievenbus | 132 | 2011 | 5% | 1% | 2,8 m |
| Verkeersbord (alleen 30 en voorrang) | 3696 | 683 | 1% | 22% | 3,8 m |

Wat daaruit volgt: de wereld heeft slechts enkele procenten van wat Mapillary ziet, in de binnenstad en de wijken van de stad praktisch niets (gemapte OSM-objecten);
beter in Winsum (lantaarn 33%, zebrapad 27%, haaientanden 18%), langs de ring (verkeerslicht 24%, zebrapad 18%) en Vinkhuizen (zebrapad 18%). Waar het spel een zebrapad,
haaientanden, lantaarn of verkeerslicht heeft, ligt ongeveer de helft op een echte plek. De mediane fout van de gekoppelde paren is 3 tot 5 m bij een straal van 6 m: wat
bijna klopt, klopt op een paar meter, preciezer zegt deze maat niet. Brievenbussen zijn juist veel te veel (2011 in het spel tegen 132 echte: de regel voor de voortuin).
Zonder spelcategorie: paal/nutspaal (1381), reclame en winkelborden (1792), putdeksels (560), straatkolken (464), wegpijlen (318), stopstrepen (119), kegels (570), camera's (54), brandkranen (74).
Mapillary kent geen vangrail-, hek-, paaltje-, halte- of laadpaalklasse: daar is geen controle mogelijk (spel: 5577 vangrailstukken, 5312 hekstukken, 218 laadpalen in de steekproef).

Voorstellen, op volgorde van opbrengst:
1. Lantaarns, banken, afvalbakken, fietsenrekken, zebrapaden en verkeerslichten bijplaatsen vanuit de Mapillary-posities, naar het patroon van `scripts/data/mapillary_borden.mjs` (afgeleid bestand in `game/data`, ontdubbeld, alleen recente waarnemingen), eerst in de stad en de dorpen.
2. De brievenbusregel van het straatdetail terugbrengen (nu ruim 15 keer de echte aantallen).
3. Een tweede meting uit de levende scene (`__scene3d`) voor lantaarns (nightlights3d), borden (roadsignrules) en haltes: dit pakket ziet ze niet.
4. Markeringen en kleine straatdetails (wegpijlen, stopstrepen, putdeksels, straatkolken) als vlakke decals uit dezelfde data, alleen als beeldkwaliteit op straatniveau dat vraagt.

## Deel 1: objecten tegen de kaartdata (alleen node)

```
node scripts/qa/mapillary_objecten.mjs --gebied=paddepoel,binnenstad --uit=.scr/mo [--klasse=bank,afvalbak] [--docs]
node scripts/qa/mapillary_objecten.mjs --gebied=alle --uit=.scr/mo --alleen-nieuw     # herhaalbaar: wat al een resultaat heeft wordt overgeslagen
node scripts/qa/mapillary_objecten.mjs --gebied=6.50,53.20,6.60,53.30 --uit=.scr/mo   # een eigen vak (w,s,e,n)
node scripts/qa/mapillary_objecten.mjs --droog --uit=<map>                            # fixtures: geen netwerk, geen echte wereld
```

- Gebieden (`scripts/qa/lib/gebieden.mjs`): paddepoel, binnenstad, helpman, vinkhuizen, oosterpoort, dorp (Winsum), platteland, ring (A7), kust (Lauwersoog).
- Mapillary: `graph.mapillary.com/map_features` per vak van 0,01 graad (onder de grens van 0,01 vierkante graad; een vak met 5000 treffers splitst zich),
  `object_values=object--*,marking--discrete--*,...`. Elk vak komt eenmaal in `data/cache/mapillary-qa/mf/` (herhaald draaien kost niets);
  `--ververs` haalt opnieuw op. Het spel zelf: de `.gdp`-tegels van `GAME_WORLD` (standaard de wereld van integratie-0.74), alleen-lezen:
  de gemapte straatmeubilair-rijen en de regels die het spel per tegel toepast (`furnitureForTile` met de spelopties, `detailForTile`).
- Per klasse en gebied: dekking (echt object met een spelobject binnen 6 m), precisie (spelobject met een echt object binnen 6 m), precisie
  (waarneembaar: alleen spelobjecten waar Mapillary binnen 40 m iets zag), mediane en P90-fout, en de grootste afwijkingen met RD- en WGS84-coordinaten.
- Uitvoer in `--uit`: `gebied-<naam>.json`, `rapport.md`, `rapport.html`. Met `--docs` ook `docs/MAPILLARY-OBJECTEN-19-12.md` en `docs/mapillary-objecten.html`.
- Duur en limieten: de client doet hoogstens 2 verzoeken per seconde, met backoff bij 429 en 5xx: een gebied van 6 vakken kost ongeveer 1 minuut,
  alle negen gebieden ongeveer 10 minuten. De provincie (`--gebied=provincie`) is een steekproef: het middelste vak van 0,01 graad in elk blok van 0,05 graad (264 blokken, 170 met wereld; `--blok=<graden>` kiest een andere maaswijdte) en kost ongeveer 25 minuten, waarvan de meeste tijd het lezen van de wereld is; hervatbaar per blok. Alle vakken van de provincie zouden circa 6600 verzoeken zijn: ruim onder Search 10.000/min; Entities 60.000/min en Tiles 50.000/dag worden niet geraakt (de vector tiles gebruiken we niet).

Wat de spelkant niet meetelt (staat ook in elk rapport): de plaatsing van `streetclutter.js` (per cel, vraagt de hele kaart), de nachtverlichting van
`nightlights3d.js` (regel van 28 m langs de weg) en de borden van `roadsignrules.js`. Lantaarns, borden en bushaltes zijn dus een ondergrens.

## Deel 2: beeld voor beeld (node plus een Electron-run)

```
# 1. de steekproef (netwerk, eenmalig; ~10 min): schrijft scripts/qa/mapillary_pariteit_punten.json (id, positie in RD, kijkrichting, beeldhoek, categorie)
node scripts/qa/mapillary_pariteit.mjs --stap=punten --per-cat=37
# 2. camerapunten voor de bestaande beeldregressie (node, direct klaar)
node scripts/qa/mapillary_pariteit.mjs --stap=cameras --out=<ronde>\pariteit
# 3. NACHTRONDE, Electron, exclusief slot (het spel op dezelfde plek, richting en beeldhoek; dag, helder; naar schatting 1,5 tot 3 uur voor ~300 punten; de standaardlimiet van 40 minuten is te kort, vandaar --limiet-min):
node scripts/kwaliteit/beeldregressie.mjs --run --punten=<ronde>\pariteit\camerapunten.json --out=<ronde>\pariteit\electron --game-dir=<stage>\game --geen-vergelijk --limiet-min=200
# 4. miniaturen ophalen (netwerk, ~5 min, hervatbaar; PNG via System.Drawing, dus op Windows)
node scripts/qa/mapillary_pariteit.mjs --stap=beelden
# 5. vergelijken (node, seconden): rapport, 40 slechtste, beoordelingspakket
node scripts/qa/mapillary_pariteit.mjs --stap=vergelijk --out=<ronde>\pariteit [--docs]
```

Stap 3 is het enige Electron-deel: het gebruikt het bestaande opnameraamwerk (`scripts/kwaliteit/beeldregressie.mjs --run`, soort `wereld` met `camAbs`/`kijkAbs`/`fov`,
vaste klok 13, helder, vaste tijdstap en seed). `--droog` draait de hele keten op gegenereerde beelden: `node scripts/qa/mapillary_pariteit.mjs --stap=alles --droog --out=<map>`.

- Steekproef: 10 categorieen (binnenstad, winkelstraat, station, woonwijk, industrie, dorp, platteland, ring, kust, bruggen), tot 37 punten per categorie (nu 304 punten; dunne categorieen als kust en winkelstraat halen er minder), onderling minstens 120 m,
  hoogstens 3 per opnamereeks, alleen perspectiefbeelden van mei t/m september vanaf 2020 (het spel is altijd zomer). Bruggen en viaducten komen uit de wereld zelf (ROADS met `bridge`).
  Oogpunt 2,5 m; de verticale beeldhoek volgt uit `camera_parameters` (horizontale hoek bij 16:9).
- Metrieken (goedkoop, op 128 x 72): kleurpalet in Lab met een lucht- en grondmasker, bovenrandprofiel, helderheidsritme per rij en kolom, wegbreedte en horizon,
  aandeel groen, grijs en rood-bruin. Score 0 tot 1 per punt en per categorie (gewichten in `GEWICHT` van `scripts/qa/lib/pariteit_lib.mjs`). Nulmeting op de 304 echte beelden van de steekproef: twee willekeurige beelden scoren gemiddeld 0,43 (zelfde beeld 1,0), dus een spelbeeld rond 0,45 heeft niets met de plek te maken; hoe hoog een goed spelbeeld scoort is nog niet gemeten (geen Electron-run), de drempels kiest de eerste nachtronde.
- Uitvoer: `mapillary-pariteit.html` (zonder foto's: scores, 40 slechtste punten met schema's, tekst, feedbackknoppen en een kopieerknop), `mapillary-pariteit.md`,
  `pariteit-resultaat.json` en `pakket/` (de 20 slechtste: `mapillary.png`, `spel.png`, `beschrijving.txt` en `index.json`; buiten git) voor een beoordelaar met beeld.
- Een lage score is een aanwijzing, geen oordeel: kijk het pakket. De metrieken zien geen borden, bomen of gebouwtypen.

### Haak in de Electron-ronde (voor de coordinator, niet hier gemerged)

`scripts/qa/electron_ronde.mjs` staat op `v077-o-arch`; om een `--onderdeel=pariteit` toe te voegen na de merge van die tak: `'pariteit'` in `ONDERDELEN` (volgorde 6,5 in `volgorde`)
en een blok in `maakPlan` naast `if (wil('beeld'))`:

```js
if (wil('pariteit')) {
  const d = path.join(out, 'pariteit');
  voeg({ onderdeel: 'pariteit', id: 'cameras', titel: 'Mapillary-pariteit: camerapunten (node)', cmd: node, cwd: ROOT, ms: 5 * 60e3, args: ['scripts/qa/mapillary_pariteit.mjs', '--stap=cameras', `--out=${d}`] });
  voeg({ onderdeel: 'pariteit', id: 'opname', titel: 'Mapillary-pariteit: spelbeelden op de plek van 300 Mapillary-beelden', cmd: node, cwd: ROOT, ms: 210 * 60e3, args: ['scripts/kwaliteit/beeldregressie.mjs', '--run', `--punten=${path.join(d, 'camerapunten.json')}`, `--out=${path.join(d, 'electron')}`, `--game-dir=${game}`, '--geen-vergelijk', '--limiet-min=200'] });
  voeg({ onderdeel: 'pariteit', id: 'vergelijk', titel: 'Mapillary-pariteit: vergelijken (node, miniaturen uit data/cache)', cmd: node, cwd: ROOT, ms: 30 * 60e3, args: ['scripts/qa/mapillary_pariteit.mjs', '--stap=vergelijk', `--out=${d}`] });
}
```

De miniaturen (stap 4) halen we vooraf op (netwerk, geen Electron nodig); stap 1 ook. Alleen stap 3 vraagt het Electron-slot.

## Wat nog niet is gedaan

- Het Electron-deel is niet gedraaid (het slot is gereserveerd); de camerapunten en de metrieken zijn alleen op fixtures en gegenereerde beelden getest.
- De spelkant van deel 1 telt alleen wat de tegels en de pure regels geven; een telling uit de levende scene (`__scene3d`: lantaarns, borden, haltes) staat niet in dit pakket.
- De steekproef gebruikt de eerste 2000 beelden per vak van 0,005 graad; zeer drukke vakken zijn dus een steekproef van een steekproef.
