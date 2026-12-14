# golf12-toestand: stand

Branch golf12-toestand (vanaf integratie-0.73). Issues #1603 #1604 #1605 #1606 #1647 #1648 #1611 #1529 #1557.

## GEDAAN
- #1647 bevinding 1, 16 en 8 (deels): `speeltijd.js` (klokstap gemeten aan echte tijd), boerderijTijd gebruikt het; `finance.js` ledgerNacht + dagquota pas na 180 s speeltijd. Tests: speeltijd_test, finance_test, boerderij_test, percelen_test, economie_bronnen_test, cashvan_buit_test.

- #1648: Duivenkraslot onder de inleg (gokdata.js, gok_norm_test).
- #1603: 17 en 26 (afstandTotDichtstbij, foci_afstand_test), 29 (coopwachtplek.js, coopwachtplek_test).
- #1605: 23 (lightphase.js), 25 (copPedOpruimen), 36 (spelerneer.js).
- #1604: 39 deels (spraak stopt na laden, speech_test).
- #1606: 40 (input.reset laat de controller los, invoer_reset_test).
- Al in de integratie en nu gecontroleerd: #1557 (c90ff46cb), #1529 (b49c0ecde), #1611 B5 (cs-<personage>:incognito, storyshop_incognito_test).

## BEZIG
- niets

## VOLGENDE STAPPEN
1. #1647 rest: kalender, meubels en boerderij als een gebeurtenis 'speluren voorbij' (nu alleen boerderij en kasboekquota); Bezit passief inkomen rekent via de boerderijklok.
2. #1648: loonstapel (zes bonussen, plafond), inbraak dagquotum, akker huren tegenover eigen machines, normtest voor alle 45 bijbanen.
3. #1603: 16 (hostwissel pas na expliciet akkoord) en 27 (Iedereen stoppen); beide raken coopnet en de regel geen host-only: eerst ontwerp.
4. #1604: 12, 19, 20 en de rest van 39 (banter, radio, stationtravel).
5. #1605: 33 (animstate), 22/30/31/32 in #1606.
6. #1611: B1/B2/B12/B18 (OUTFITS weg uit shops.js raakt save_migration_test en storytest).

## BESLUITEN EN VALKUILEN
- Een sprong van de klok is geen speeltijd: de klokstap wordt gekapt op wat de echte tijd (w.time) en het tempo (clockpace) toelaten.
- coop_coverage.json niet aangepast: geen nieuw systeem, boerderij en kasboek zijn al per speler.

## Niet in beeld gezien
Alles hierboven: alleen pure tests en bronscans, geen Electron.
