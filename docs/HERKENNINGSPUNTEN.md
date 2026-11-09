# Herkenningspunten-album (#820)

> Naslag. De regels voor de wereld en het spel staan in de canonieke specs,
> met name [`.specs-fire/standards/wereld.md`](../.specs-fire/standards/wereld.md)
> en [`.specs-fire/standards/mechanica.md`](../.specs-fire/standards/mechanica.md).
> Dit document legt vast hoe het album en zijn databestand in elkaar zitten.

Het album geeft de bestaande herkenningspunten in de provincie een doel: rijd
langs een kerk, molen, borg of ander benoemd punt en hij komt eenmalig in je
album. De speler hoeft niets te verzamelen of te kopen; het gaat om langskomen.

## Het databestand

`game/js/herkenningspunten.js` wordt **gegenereerd** uit
`game/landmarkkits.json` en niet met de hand geschreven:

```
node scripts/gen_herkenningspunten.mjs          # schrijven
node scripts/gen_herkenningspunten.mjs --check  # controleren (draait ook in de test)
```

De selectie is: elk punt met een **naam** en geldige coördinaten. Dat zijn
**583 punten**; punten zonder naam leveren geen leesbare melding op en vallen af.
De generator schrijft ook de vaste soortvolgorde, zodat album en Te doen dezelfde
indeling houden.

| Soort | Aantal |
|---|---:|
| kerk | 353 |
| molen | 96 |
| borg | 23 |
| toren | 10 |
| museum | 5 |
| kapel | 3 |
| vuurtoren | 2 |
| watertoren | 1 |
| fabriek | 40 |
| school | 23 |
| boerderij | 2 |
| station | 22 |
| flat | 3 |
| **totaal** | **583** |

## In het spel

- `game/js/herkenningsalbum.js` is puur: `albumStand(gezien)` geeft het totaal,
  het aantal gezien en de stand per soort; `dichtstbijzijnde(x, y, …)` geeft het
  dichtstbijzijnde nog niet geziene punt (optioneel binnen een straal of per
  soort).
- De tracker (`achievementtracker.js`) kijkt elke halve seconde of de speler
  (of het voertuig) binnen **70 m** van een nog niet gezien punt is. Zo ja, dan
  gaat het id eenmalig in de prestatieset `herkenningspunten` via
  `recordUnique` (save-compatibel) en meldt de HUD: "Martinitoren gezien ·
  1/353 kerk".
- In **Te doen > Verzamelen** staat de rij **Herkenningspunten** met
  `x van 583 gezien`, een teller per soort en een knop die de route zet naar het
  dichtstbijzijnde punt dat je nog niet zag.

## Samen spelen

Ontdekkingen zijn **per speler**: de teller staat in de eigen prestatieset en de
melding is lokaal. Er gaat geen netwerkbericht over en er verandert niets aan de
wereld of de beloning; een gast kan zijn eigen album vullen terwijl hij meespeelt.

## Tests

- `node scripts/herkenningspunten_test.mjs` — databestand gelijk aan de bron,
  583 punten, unieke id's, albumtellingen en de dichtstbijzijnde-selectie.
- `node scripts/gen_herkenningspunten.mjs --check` — databestand loopt niet
  achter op `landmarkkits.json`.
- `node scripts/docs_index_test.mjs` — dit document staat in de docs-ingang.

## Nog niet gedaan

Niet in het spel in beeld gebracht: de meldingsdichtheid bij snel rijden, de
70 m-straal en de leesbaarheid van de Te-doen-rij zijn niet op een scherm
gecontroleerd. Dat hoort bij de playtest (#116).
