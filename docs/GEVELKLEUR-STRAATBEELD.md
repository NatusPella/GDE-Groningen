# Gevelkleur: bronnen en kwaliteit

Naslag bij `game/js/streetviewfacade.js` (de straatbeeldkleur) en, op de branch `v077-g-realisme`, `buildingprofile.js` (de rest van de keten). Volledige methode en limieten: [ECHTE-DATA-STRAATBEELD.md](ECHTE-DATA-STRAATBEELD.md) (issue #1726).

## Voorrang van de bronnen per pand

1. **Handmatige override** van de landmarks (`wallSrc: 'landmark'`): altijd wint die.
2. **Straatbeeld** (`wallSrc: 'straatbeeld'`, `game/data/gevelkleuren_straatbeeld.json.gz`): alleen als minstens 2 beelden het eens zijn (`n >= 2`).
3. OSM-kleur of -materiaal (`building:colour`, `building:material`), daarna de schatting per stijl, gebruik en streek.

`applyStreetViewWall(profile, rec, nearestWall)` zet de kleur in het profiel; `nearestWall` is de functie van `buildingprofile.js`, zodat de gevelklasse (baksteen, pleister, beton) bij de gemeten kleur past.

## Wat gemeten is (19-12-2026)

| | aantal |
|---|---|
| panden bekeken (de top 1000 van `top_gebouwen.mjs` en daarna de binnenstad binnen 1,2 km van de Grote Markt, hoogstens 2000) | 2.000 |
| zonder bruikbaar beeld (geen beeld 5 tot 30 m ervoor met kijkrichting binnen 35 graden) | 969 |
| gevelvlak niet (voldoende) in beeld of afgedekt, of geen kleur | 1.398 beeld-pogingen vielen af |
| **panden met een kleur** | **646** (176 uit de top 1000) |
| waarvan **betrouwbaarheid >= 2** (de beelden zijn het eens binnen 16 per kanaal) | **124** (32 uit de top 1000) |
| betrouwbaarheid 3 of meer | 21 |

De betrouwbaarheid is het aantal beelden dat onderling binnen 16 (gemiddeld verschil per kanaal) van de mediaan ligt; de spreiding is het grootste verschil binnen die beelden. Een pand met slechts een beeld (522) staat niet in het spel.

## Foutenquote (steekproef met het oog)

Beoordeeld met contactbladen (`--bladen=8`: de miniatuur met de omtrek van het masker in rood, de kleur per beeld en het eindresultaat; `data/cache/mapillary/bladen`, buiten git): 3 bladen van 12 uit de 124 betrouwbare panden, dus 36 panden (29%). Oordeel per pand: past de kleur bij het pand dat in het masker staat?

- **ca. 25% fout (9 van 36)**; 75% is herkenbaar de kleur van het pand (baksteen blijft baksteen, crème blijft crème).
- Systematische fouten: (1) **witte en crème gevels worden grijs-bruin** (schaduw, overtrokken lucht, een wit pand naast een rood); (2) **nachtopnames en dashcams** met slechte belichting geven donkere kleuren; (3) het masker kan op de buurman vallen als de pose van het beeld niet scherp is; (4) bomen, fietsen en auto's voor de gevel trekken de kleur mee (donkergroen en lichte lucht worden eruit gefilterd, de rest niet).
- Eerdere versies waren slechter: met de ruwe kompashoek (`compass_angle`, soms 180 graden ernaast) viel het masker vaak naast het pand; met de herberekende pose (`computed_rotation`, `camera_parameters`) en 5 beelden per pand per gevel is de uitkomst bruikbaar.

Advies: gebruik de straatbeeldkleur alleen voor `n >= 2` (staat zo in `streetViewWall`), en overweeg `n >= 3` (21 panden) voor een dunnere maar zuiverder set. Een pand dat de eigenaar kent (landmark) blijft handmatig.

## Herhalen

```
node scripts/data/mapillary_gevel.mjs --osm=<map met c*_*.json.gz> --top=<top1000.json> --max=2000 --beelden=5 --bladen=8
```

Hervatbaar: de beeldlijst per vak (`data/cache/mapillary/beelden2`), de miniaturen (`img`) en de resultaten staan in de cache, buiten git. De miniaturen komen niet in de repo.

## Licentie en bron

Mapillary-bijdragers, CC BY-SA 4.0. De repo bevat alleen per pand het middelpunt, een kleur, het aantal beelden en de spreiding: geen foto's en geen bijdragers. Zie [DATA-BRONNEN.md](DATA-BRONNEN.md) en [LICENTIES.md](LICENTIES.md).
