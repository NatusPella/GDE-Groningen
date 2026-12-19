# Interieurdekking per bouwtype (19-12)

Opdracht van de eigenaar (19-12): "interieurs overal waar die passen". Hoeveel panden kunnen een interieur krijgen, per bouwtype en per
soort, op de echte wereld. Epic #1150, #1555; de prestatie gaat voor (ADR 0078, [INTERIEUR-PERFORMANCE.md](INTERIEUR-PERFORMANCE.md)).
Eerdere rondes: [INTERIEURS-STAND-22-11.md](INTERIEURS-STAND-22-11.md).

**Meting:** `node scripts/interieur_dekking_audit.mjs --world=<game/world> --sample=8` (alleen lezen) op de wereld van 13-12 (370.144
panden): alle panden met een winkel of voorziening volledig, de rest 1 op 8 (48.006 panden gemeten, 78 tot 115 s). De audit gebruikt
dezelfde gevelbouwer en `planInterior` als het spel. Niets in beeld bekeken. Twee metingen op 19-12: de eerste (67,9%) na de kamerplanner,
de tweede (71%) na de kleinere schuren en garageboxen; de tabellen hieronder zijn de tweede.

**Ondergrens:** `scripts/interieur_dekking_ondergrens.json` met de test `scripts/interieur_dekking_ondergrens_test.mjs` (met een wereld:
de audit op 1 op 40 en elk type met genoeg panden in de steekproef haalt zijn grens; zonder wereld: alleen dat deze tabel de grenzen haalt).

## Totaal

**71%** van de panden kan een interieur krijgen (geschat 262.676 van 370.144; eerste meting 67,9%, 251.472). Grens: 68%.

## Per bouwtype

| Bouwtype | Panden | Gemeten | Betreedbaar | Geschat | Grens | Waarom niet (in de steekproef) |
| --- | --- | --- | --- | --- | --- | --- |
| yes | 174.042 | 22.328 | 54,2% | 94.530 | 50% | hal te klein 9.927, geen deur 74 |
| house | 157.800 | 20.204 | 91,4% | 144.311 | 88% | hal te klein 1.714, geen deur 3 |
| detached | 7.469 | 938 | 97% | 7.241 | 93% | hal te klein 29 |
| shed | 6.524 | 813 | 14% | 915 | 10% | hal te klein 699 |
| semidetached_house | 4.811 | 590 | 86,5% | 4.162 | 81% | hal te klein 80 |
| industrial | 4.783 | 727 | 91% | 4.362 | 85% | hal te klein 54, geen deur 2 |
| construction | 3.890 | 482 | 0% | 0 | - | bouwplaats (bewust dicht) |
| garage | 3.449 | 398 | 27,6% | 953 | 22% | hal te klein 288 |
| apartments | 3.311 | 500 | 95,5% | 3.160 | 90% | hal te klein 15, geen deur 9 |
| retail | 1.218 | 568 | 94,9% | 1.167 | 90% | hal te klein 18 |
| commercial | 709 | 145 | 96,6% | 685 | 90% | hal te klein 5 |
| static_caravan | 230 | 33 | 0% | 0 | - | caravan (bewust dicht) |
| church | 229 | 22 | 100% | 229 | 95% | - |
| houseboat | 218 | 30 | 0% | 0 | - | woonboot (bewust dicht) |
| school | 185 | 21 | 100% | 185 | 95% | - |
| service | 176 | 32 | 34,4% | 61 | - | hal te klein 21 |
| farm_auxiliary | 154 | 18 | 94,4% | 145 | - | hal te klein 1 |
| storage_tank | 151 | 17 | 0% | 0 | - | tank (bewust dicht) |
| outbuilding | 123 | 11 | 36,4% | 45 | - | hal te klein 7 |
| office | 118 | 34 | 100% | 118 | 95% | - |
| greenhouse | 108 | 11 | 100% | 108 | - | - |

Typen onder de 100 panden (hut, barn, farm, civic, hotel, warehouse, stable, sports_centre en kleiner) staan in de JSON-uitvoer van de
audit; ze zijn te klein voor een grens in de test.

## Per soort (geschat uit de steekproef, hele provincie)

| Soort | Panden met een interieur |
| --- | --- |
| woning (ook appartement, studentenkamer) | 200.916 |
| bijgebouw en bedrijfshal (garage: schuur, garagebox, stal, kas, werkplaats, magazijn, molen) | 61.678 |
| winkel (supermarkt, bakker, slager, snackbar, kleding, fietsen, bloemist, kapper, elektronica, tweedehands, souvenir, kiosk) | 14.348 |
| horeca (cafe, kroeg, restaurant) | 2.742 |
| publiek (gemeente, politie, apotheek, ziekenhuis, school, hotel, sportschool, museum, bioscoop, aula, raadhuis, borg, brandweer) | 1.160 |
| kerk (kerk, kapel, gebedshuis) | 280 |
| kantoor | 85 |
| station | 5 |

(Deze schatting telt per bouwtype de soorten in de steekproef op en schaalt ze naar het aantal panden; de eerste meting telde anders en
is daarom niet direct te vergelijken.)

## Wat de cijfers zeggen

- **De grootste groep die dicht blijft is klein:** 9.927 van de 22.328 gemeten panden zonder type (`yes`) en 699 van de 813 schuren
  hebben geen hal van de minimale maat. Sinds de tweede meting is die maat voor bijgebouwen ongeveer 3 bij 3 m als vloeroppervlak: een
  garagebox vanaf 2,6 bij 4 m binnen (de deur in de kopgevel, zodat de box smal en diep is), een schuur vanaf 3 bij 2,75 m (was 3 bij 3).
  Een tuinhuis van 2,5 bij 3 m buiten is binnen 1,9 bij 2,4 m: een kast, geen kamer. Kleiner gaan we bewust niet (besluit 22-11, ADR 0049).
- **Vergeleken met 22-11** (81,7% op de toenmalige wereld) is het aandeel lager: de wereld van 13-12 heeft de BAG-typen (ADR 0070), en
  veel panden die toen `yes` met een woninghal waren, zijn nu kleine bijgebouwen. De regels van de interieurs zijn niet strenger geworden;
  de meting voor en na de wijzigingen van 19-12 is gelijk (68,0% en 67,9%).
- **Nieuw op 19-12:** grotere woningen van een laag krijgen kamers uit de kamerplanner (gang, keuken, badkamer, slaapkamers, toilet), met
  meubels per bouwperiode. Winkels krijgen achterin een magazijn en een personeelsruimte, cafés en restaurants een keuken en toiletten,
  gemeentehuis, politiebureau, apotheek, brandweer, bibliotheek en sportschool hun achterkamers. Winkels, horeca en publieke gebouwen
  hebben openingstijden (een opdracht of bijbaan houdt zijn pand altijd open). Dat verandert de dekking niet, wel wat je binnen ziet.
- **Flats (#1556):** een appartementencomplex (`apartments`, 95,5% betreedbaar) heeft een portiek met de woning op de begane grond.
  Vanaf drie lagen staat er in de portiek een lift en kun je naar boven: elke verdieping is een gang met de lift, het trappenhuis en de
  voordeuren met nummer en naambordje (`interiorflat.js`). In de test (74 complexen van 2 tot 13 lagen) kregen er 65 een lift; de rest
  heeft twee lagen of een portiek smaller dan 4,2 m. De appartementen zelf blijven dicht: aanbellen geeft een reactie van de bewoner.
