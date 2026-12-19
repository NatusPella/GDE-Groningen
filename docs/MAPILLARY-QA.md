# Mapillary-wereldcontrole: objecten en beeld-voor-beeld

Twee controles die de wereld naast Mapillary leggen (CC BY-SA 4.0; bronvermelding staat in elk rapport). Alleen voor de
ONTWIKKELING: het spel haalt niets op (constitution 4). Het token komt uitsluitend uit `scripts/lib/mapillary_token.mjs`
(MAPILLARY*-variabelen van de omgeving, een `.env` of `~/.gde/mapillary.token`) en staat nooit in uitvoer. Geen foto's in git,
docs of galerijen: miniaturen en spelbeelden staan onder `data/cache/mapillary-qa/` en `.scr/`, beide buiten git.
Test: `node scripts/mapillary_qa_test.mjs` (fixtures, geen netwerk, geen Electron).

Eerste uitkomst en de voorstellen: [MAPILLARY-OBJECTEN-19-12.md](MAPILLARY-OBJECTEN-19-12.md) en
[mapillary-objecten.html](mapillary-objecten.html) (zelfstandig, met feedbackknoppen en een kopieerknop).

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
  alle negen gebieden ongeveer 10 minuten. De hele provincie (`--gebied=provincie`, 1,1 x 0,6 graad, circa 6600 vakken) kost ruim 2 uur en blijft ver onder
  Search 10.000/min; Entities 60.000/min en Tiles 50.000/dag worden niet geraakt (de vector tiles gebruiken we niet). Doe de provincie per klasse of per streek in delen: de cache onthoudt.

Wat de spelkant niet meetelt (staat ook in elk rapport): de plaatsing van `streetclutter.js` (per cel, vraagt de hele kaart), de nachtverlichting van
`nightlights3d.js` (regel van 28 m langs de weg) en de borden van `roadsignrules.js`. Lantaarns, borden en bushaltes zijn dus een ondergrens.

## Deel 2: beeld voor beeld (node plus een Electron-run)

```
# 1. de steekproef (netwerk, eenmalig; ~10 min): schrijft scripts/qa/mapillary_pariteit_punten.json (id, positie in RD, kijkrichting, beeldhoek, categorie)
node scripts/qa/mapillary_pariteit.mjs --stap=punten --per-cat=25
# 2. camerapunten voor de bestaande beeldregressie (node, direct klaar)
node scripts/qa/mapillary_pariteit.mjs --stap=cameras --out=<ronde>\pariteit
# 3. NACHTRONDE, Electron, exclusief slot (het spel op dezelfde plek, richting en beeldhoek; dag, helder; ~1 uur voor ~300 punten):
node scripts/kwaliteit/beeldregressie.mjs --run --punten=<ronde>\pariteit\camerapunten.json --out=<ronde>\pariteit\electron --game-dir=<stage>\game --geen-vergelijk
# 4. miniaturen ophalen (netwerk, ~5 min, hervatbaar; PNG via System.Drawing, dus op Windows)
node scripts/qa/mapillary_pariteit.mjs --stap=beelden
# 5. vergelijken (node, seconden): rapport, 40 slechtste, beoordelingspakket
node scripts/qa/mapillary_pariteit.mjs --stap=vergelijk --out=<ronde>\pariteit [--docs]
```

Stap 3 is het enige Electron-deel: het gebruikt het bestaande opnameraamwerk (`scripts/kwaliteit/beeldregressie.mjs --run`, soort `wereld` met `camAbs`/`kijkAbs`/`fov`,
vaste klok 13, helder, vaste tijdstap en seed). `--droog` draait de hele keten op gegenereerde beelden: `node scripts/qa/mapillary_pariteit.mjs --stap=alles --droog --out=<map>`.

- Steekproef: 10 categorieen (binnenstad, winkelstraat, station, woonwijk, industrie, dorp, platteland, ring, kust, bruggen), 25 punten per categorie, onderling minstens 120 m,
  hoogstens 3 per opnamereeks, alleen perspectiefbeelden van mei t/m september vanaf 2020 (het spel is altijd zomer). Bruggen en viaducten komen uit de wereld zelf (ROADS met `bridge`).
  Oogpunt 2,5 m; de verticale beeldhoek volgt uit `camera_parameters` (horizontale hoek bij 16:9).
- Metrieken (goedkoop, op 128 x 72): kleurpalet in Lab met een lucht- en grondmasker, bovenrandprofiel, helderheidsritme per rij en kolom, wegbreedte en horizon,
  aandeel groen, grijs en rood-bruin. Score 0 tot 1 per punt en per categorie (gewichten in `GEWICHT` van `scripts/qa/lib/pariteit_lib.mjs`).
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
  voeg({ onderdeel: 'pariteit', id: 'opname', titel: 'Mapillary-pariteit: spelbeelden op de plek van 300 Mapillary-beelden', cmd: node, cwd: ROOT, ms: 150 * 60e3, args: ['scripts/kwaliteit/beeldregressie.mjs', '--run', `--punten=${path.join(d, 'camerapunten.json')}`, `--out=${path.join(d, 'electron')}`, `--game-dir=${game}`, '--geen-vergelijk'] });
  voeg({ onderdeel: 'pariteit', id: 'vergelijk', titel: 'Mapillary-pariteit: vergelijken (node, miniaturen uit data/cache)', cmd: node, cwd: ROOT, ms: 30 * 60e3, args: ['scripts/qa/mapillary_pariteit.mjs', '--stap=vergelijk', `--out=${d}`] });
}
```

De miniaturen (stap 4) halen we vooraf op (netwerk, geen Electron nodig); stap 1 ook. Alleen stap 3 vraagt het Electron-slot.

## Wat nog niet is gedaan

- Het Electron-deel is niet gedraaid (het slot is gereserveerd); de camerapunten en de metrieken zijn alleen op fixtures en gegenereerde beelden getest.
- De spelkant van deel 1 telt alleen wat de tegels en de pure regels geven; een telling uit de levende scene (`__scene3d`: lantaarns, borden, haltes) staat niet in dit pakket.
- De steekproef gebruikt de eerste 2000 beelden per vak van 0,005 graad; zeer drukke vakken zijn dus een steekproef van een steekproef.
