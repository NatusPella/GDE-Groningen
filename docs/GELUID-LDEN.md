# Omgevingsgeluid uit de geluidskaarten (Lden)

Het omgevingsgeluid van het spel volgt waar het in het echt lawaaiig en stil is. De gegevens zitten ingebouwd in
`game/data/geluid_lden.bin` (117 kB); het spel haalt zelf niets op. Code: `game/js/sfx/omgevingsgeluid.js` (puur),
koppeling in `game/js/sfx/ambience.js`, test `scripts/omgevingsgeluid_test.mjs`, bouwscript `scripts/data/geluid_lden_bouw.mjs`.

## Bron en licentie

- Geluidbelastingkaarten Lden (24-uursgemiddelde met avond- en nachttoeslag) van het RIVM, via Atlas Leefomgeving
  (`https://data.rivm.nl/geo/alo/wcs`, WCS 2.0.1, GeoTIFF, 10 m, RD New). Open data; de dienst meldt geen gebruiksbeperking (AccessConstraints en Fees: NONE).
  Naamsvermelding in docs/DATA-BRONNEN.md.
- Gebruikte lagen (datum van de laag in de naam):

| Bron in het spel | Laag | Opmerking |
| --- | --- | --- |
| weg | `rivm_20250101_Geluid_lden_wegverkeer_2022` | rijkswegen en gemeentelijke wegen (peiljaar 2022) |
| spoor | `rivm_20250101_Geluid_lden_treinverkeer_2023` | peiljaar 2023 |
| industrie | `rivm_20250801_Geluid_lden_industrie_2024` | peiljaar 2024; de WMS toont deze laag niet, de WCS wel |
| lucht | `rivm_20241201_Geluid_lden_vliegverkeer_2022` | uint8 (0 = geen gegevens); Eelde en de verre vliegroutes |

Windturbines en alle bronnen samen zijn niet opgenomen. Ruwe downloads staan buiten git.

## Methode

1. Per bron leest het script de WCS in blokken van 10 x 10 km (1 verzoek per seconde, User-Agent `GDE-Groningen-dev/1.0`, geen
   persoonsgegevens). De waarde van een pixel is direct het Lden in dB (geen kleur terug te lezen uit een legenda: de WCS levert de
   getallen zelf; een WMS-kleur zou alleen klassen geven).
2. Raster in RD New: west 195.000, noord 619.000, 332 kolommen x 300 rijen van 250 m (x 195.000 tot 278.000, y 544.000 tot 619.000 =
   de provincie met marge). Elke cel krijgt de **energiegemiddelde** waarde van de 25 x 25 pixels erin:
   `10 * log10(gemiddelde van 10^(L/10))`, waarbij een pixel zonder gegevens als nul energie telt. Een smalle snelweg in een cel
   telt dus naar verhouding mee.
3. Klasse = `round((Lden - 35) / 2.5)`, begrensd op 0..255. **Klasse 0 = onder 35 dB (afgerond) of geen gegevens**; klasse k > 0 is
   `35 + 2,5 * k` dB (1 = 37,5 dB, 10 = 60 dB, 20 = 85 dB). In de code telt klasse 0 als 30 dB bij het interpoleren.
4. Per bron een run-length-stroom van (waarde, aantal)-paren (aantal 1 tot 255), samen met de kop in een bestand.

## Bestandsformaat (`geluid_lden.bin`, little endian)

| Offset | Grootte | Inhoud |
| --- | --- | --- |
| 0 | 4 | `GLDN` |
| 4 | 1 | versie (1) |
| 5 | 1 | aantal bronnen (4) |
| 6, 8, 10 | 2 elk | kolommen, rijen, celgrootte in m |
| 12, 16 | 4 elk | RD x van de westrand, RD y van de noordrand |
| 20, 21 | 1 elk | dB-basis (35), dB-stap x 10 (25) |
| 22 | 14 per bron | id (10 tekens, met nullen aangevuld) en lengte van de stroom (u32) |
| daarna | | de run-length-stromen in dezelfde volgorde; rij 0 is het noorden |

Rij r is spelframe-y: `y = -(RD_y - 582075)`, dus een hogere rij ligt zuidelijker en een hogere y in het spel. Het inlezen gaat in
de browser met `fetch` (relatief aan de spelmap, zoals `sportplekken.json`) en in Node met een buffer (`parseGeluid`).

## In het spel

`omgevingsNiveaus(x, y, uur, opties, out)` geeft per laag een doelniveau 0..1, monotoon in dB (vloeiend tussen een onder- en bovengrens):

| Laag | Van tot (dB) | Bijzonderheid |
| --- | --- | --- |
| weg | 42 tot 72 | vanaf 58 dB nooit onder 0,3 (nabij de snelweg nooit stilte); 's nachts ca. 80 procent |
| spoor | 45 tot 72 | 's nachts ca. 78 procent |
| industrie | 42 tot 68 | nauwelijks dagritme (nacht 91 procent) |
| lucht | 40 tot 65 | 's nachts 20 procent |
| bed (stilte) | 1 min niveau van de luidste bron (35 tot 62 dB) | vogels overdag, wind altijd; hoog op het platteland |

`ambience.js` zet er een ondergrens mee onder bestaande lussen (verkeersbed, industriebed, polderbed, vogels); geen nieuwe opnames. De laag
`lucht` wordt nog niet gebruikt: er is geen continue vliegtuiglus, de losse vliegtuigen blijven bij `aircraft.js`.

Instelling: Instellingen, Geluid: "Omgevingsgeluid volgt de echte wereld" (sleutel `omgevingsgeluid`, standaard aan, lokaal per speler). Uitzetter
voor metingen: `?perfoff=omgevingsgeluid`. Samen spelen: elke speler rekent het zelf uit van de eigen plek; er gaan geen berichten over het net.

## Opnieuw bouwen

```
node scripts/data/geluid_lden_bouw.mjs --cache=<map buiten git>
```

Ongeveer 290 verzoeken, ruim vijf minuten. Daarna `node scripts/omgevingsgeluid_test.mjs`.

## Beperkingen

- 250 m is grof: een smalle weg of spoorlijn verspreidt zich over de cel. De bilineaire interpolatie in dB maakt de overgang zacht.
- De kaarten rekenen met gemiddelden over het hele jaar; de dagritmes in de code zijn een schatting.
- Het deel van de provincie buiten het RIVM-dekkingsgebied (Duitsland) heeft klasse 0.
