# Herkenningspunten in de provincie (#820)

> **Naslag.** De regels voor de wereld staan in [`.specs-fire/standards/wereld.md`](../.specs-fire/standards/wereld.md); dit document legt de bron, de teller en de grens van het album uit. Bij verschil wint de spec.

De provincie heeft naast de 151 veroverbare plekken een lichte verzamellaag: **583 herkenningspunten** die de speler onderweg tegenkomt. Je hoeft ze niet te zoeken van een lijstje; je komt ze tegen als je er langs rijdt of loopt.

## Wat telt mee

De punten komen uit `game/landmarkkits.json`, dezelfde bron als de modellen van de kerken, molens en borgen. Per punt staan naam, wereldcoördinaten (RD New) en soort in `game/js/herkenningspunten.js`:

| Soort | Aantal |
|---|---|
| Kerken | 353 |
| Molens | 96 |
| Fabrieken | 40 |
| Borgen | 23 |
| Scholen | 23 |
| Stations | 22 |
| Torens | 10 |
| Museums, flats, kapellen, boerderijen, vuurtorens, watertorens | 16 |

`game/js/herkenningspunten.js` is **gegenereerd** met `node scripts/gen_herkenningspunten.mjs`. Pas je de kits aan, draai dan dat script opnieuw; een test (`scripts/herkenningspunten_test.mjs`) bewaakt dat de twee niet uit elkaar lopen.

## Ontdekken en tellen

- Kom je binnen **70 m** van een punt, dan telt het één keer mee. De tracker doet dat in de bestaande 0,5 s-ronde (`achievementtracker.js`), met een ruimtelijke index (`herkenningsalbum.js`) zodat niet elke frame alle 583 punten worden langslopen.
- De vondst staat in de prestatieset `herkenningspunten` (opslagsleutel `gde-prestaties-v1`), met naam plus plek als sleutel: er zijn 583 punten maar 490 unieke namen, dus twee kerken met dezelfde naam tellen allebei. Per speler, save-compatibel en zonder nieuwe opslagsleutel.
- Bij een vondst verschijnt één korte melding met de stand van die soort, bijvoorbeeld "Herkenningspunt: Martinitoren · 12/353 kerken". De melding is lokaal; er gaat niets over het net.
- **Te doen › Verzamelen** heeft een rij **Herkenningspunten**: de totale stand, de stand per soort en een route naar het dichtstbijzijnde nog niet geziene punt. Kies je die route, dan werkt hij als elke andere plek (waypoint, "Op de kaart").

Er hangt geen geld of loopbaanpunt aan vast: het is een verkenlaag, geen economie. Wie alle punten heeft, ziet de rij op "klaar" staan.

## Waarom zo

De UX-top100 noemt "grote lege open ruimtes zonder landmarks of bestemmingen" (punt 74); de review van 6-11 noemt dezelfde leegte in de provincie. De punten zelf lagen er al, maar hadden geen doel. Eén teller per soort maakt van "er langs rijden" een kleine ontdekking zonder dat er nieuwe wereldcontent, nieuwe missies of een nieuwe opslagsleutel nodig zijn.

## Tests

- `node scripts/herkenningspunten_test.mjs` — data tegenover `landmarkkits.json`, de telling, de straal en de dichtstbijzijnde-keuze.
- `node scripts/docs_index_test.mjs` en `node scripts/docs_taal_test.mjs` — deze pagina staat in de index en is Nederlands.
- `node scripts/achievementtracker_test.mjs` (indien aanwezig) en de gewone tracker-tests dekken de aanroep in de wereldronde.
