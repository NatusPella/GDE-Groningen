# Interieurdekking per bouwtype (19-12)

Opdracht van de eigenaar (19-12): "interieurs overal waar die passen". Hoeveel panden kunnen een interieur krijgen, per bouwtype en per
soort, op de echte wereld. Epic #1150, #1555; de prestatie gaat voor (ADR 0078, [INTERIEUR-PERFORMANCE.md](INTERIEUR-PERFORMANCE.md)).
Eerdere rondes: [INTERIEURS-STAND-22-11.md](INTERIEURS-STAND-22-11.md).

**Meting:** `node scripts/interieur_dekking_audit.mjs --world=<game/world> --sample=8` (alleen lezen) op de wereld van 13-12 (370.144
panden): alle panden met een winkel of voorziening volledig, de rest 1 op 8 (48.006 panden gemeten, 115 s). De audit gebruikt dezelfde
gevelbouwer en `planInterior` als het spel. Niets in beeld bekeken.

**Ondergrens:** `scripts/interieur_dekking_ondergrens.json` met de test `scripts/interieur_dekking_ondergrens_test.mjs` (met een wereld:
de audit op 1 op 40 en elk type met genoeg panden in de steekproef haalt zijn grens; zonder wereld: alleen dat deze tabel de grenzen haalt).

## Totaal

**67,9%** van de panden kan een interieur krijgen (geschat 251.472 van 370.144). Grens: 65%. De meting op 1 op 40 gaf 68,0%.

## Per bouwtype

| Bouwtype | Panden | Gemeten | Betreedbaar | Geschat | Grens | Waarom niet (in de steekproef) |
| --- | --- | --- | --- | --- | --- | --- |
| yes | 174.042 | 22.328 | 48% | 83.728 | 44% | hal te klein 11.281, geen deur 74 |
| house | 157.800 | 20.204 | 91,4% | 144.311 | 88% | hal te klein 1.714, geen deur 3 |
| detached | 7.469 | 938 | 97% | 7.241 | 93% | hal te klein 29 |
| shed | 6.524 | 813 | 12,7% | 827 | 9% | hal te klein 710 |
| semidetached_house | 4.811 | 590 | 86,5% | 4.162 | 81% | hal te klein 80 |
| industrial | 4.783 | 727 | 90,5% | 4.337 | 85% | hal te klein 57, geen deur 2 |
| construction | 3.890 | 482 | 0% | 0 | - | bouwplaats (bewust dicht) |
| garage | 3.449 | 398 | 20,1% | 693 | 15% | hal te klein 318 |
| apartments | 3.311 | 500 | 95,5% | 3.160 | 90% | hal te klein 15, geen deur 9 |
| retail | 1.218 | 568 | 94,9% | 1.167 | 90% | hal te klein 18 |
| commercial | 709 | 145 | 96,6% | 685 | 90% | hal te klein 5 |
| church | 229 | 22 | 100% | 229 | 95% | - |
| school | 185 | 21 | 100% | 185 | 95% | - |
| office | 118 | 34 | 100% | 118 | 95% | - |
| static_caravan | 230 | 33 | 0% | 0 | - | caravan (bewust dicht) |
| houseboat | 218 | 30 | 0% | 0 | - | woonboot (bewust dicht) |
| service | 176 | 32 | 31,3% | 55 | - | hal te klein 22 |
| farm_auxiliary | 154 | 18 | 94,4% | 145 | - | te weinig gemeten voor een grens |
| storage_tank | 151 | 17 | 0% | 0 | - | tank (bewust dicht) |
| outbuilding | 123 | 11 | 18,2% | 22 | - | te weinig gemeten |
| greenhouse | 108 | 11 | 100% | 108 | - | te weinig gemeten |

Typen onder de 100 panden (hut, barn, farm, civic, hotel, warehouse, stable, sports_centre en kleiner) staan in de JSON-uitvoer van de
audit; ze zijn te klein voor een grens in de test.

## Per soort (geschat, hele provincie)

| Soort | Panden met een interieur |
| --- | --- |
| woning (ook appartement, studentenkamer) | 194.466 |
| bijgebouw en bedrijfshal (garage: schuur, garagebox, stal, kas, werkplaats, magazijn, molen) | 47.014 |
| winkel (supermarkt, bakker, slager, snackbar, kleding, fietsen, bloemist, kapper, elektronica, tweedehands, souvenir, kiosk) | 6.259 |
| horeca (cafe, kroeg, restaurant) | 2.456 |
| publiek (gemeente, politie, apotheek, ziekenhuis, school, hotel, sportschool, museum, bioscoop, aula, raadhuis, borg, brandweer) | 964 |
| kerk (kerk, kapel, gebedshuis) | 255 |
| kantoor | 57 |
| station | 1 |

## Wat de cijfers zeggen

- **De grootste groep die dicht blijft is klein:** 11.281 van de 22.328 gemeten panden zonder type (`yes`) en 710 van de 813 schuren
  hebben geen hal van de minimale maat (een woning zonder type 3,4 bij 4,5 m, een schuur 2,0 bij 2,2 m). Dat zijn tuinhuisjes en hokken;
  de maat verlagen maakt van een hok een kamer waarin je niet kunt lopen. Bewust zo gelaten (ADR 0049).
- **Vergeleken met 22-11** (81,7% op de toenmalige wereld) is het aandeel lager: de wereld van 13-12 heeft de BAG-typen (ADR 0070), en
  veel panden die toen `yes` met een woninghal waren, zijn nu kleine bijgebouwen. De regels van de interieurs zijn niet strenger geworden;
  de meting voor en na de wijzigingen van 19-12 is gelijk (68,0% en 67,9%).
- **Nieuw op 19-12:** grotere woningen van een laag krijgen kamers uit de kamerplanner (gang, keuken, badkamer, slaapkamers, toilet), met
  meubels per bouwperiode. Winkels, horeca en publieke gebouwen hebben openingstijden. Dat verandert de dekking niet, wel wat je binnen ziet.
- **Flats:** een appartementencomplex heeft een portiek met de woning op de begane grond. De kamerplanner kan een trappenhuis en een lift
  aan de gang leggen (getest), maar het spel bouwt nog geen verdiepingen van een flat: dat blijft open (#1556).
