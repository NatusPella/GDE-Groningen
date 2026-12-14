# golf12-toestand: stand

Branch golf12-toestand (vanaf integratie-0.73). Issues #1603 #1604 #1605 #1606 #1647 #1648 #1611 #1529 #1557.

## GEDAAN
- #1647 bevinding 1, 16 en 8 (deels): `speeltijd.js` (klokstap gemeten aan echte tijd), boerderijTijd gebruikt het; `finance.js` ledgerNacht + dagquota pas na 180 s speeltijd. Tests: speeltijd_test, finance_test, boerderij_test, percelen_test, economie_bronnen_test, cashvan_buit_test.

## BEZIG
- (zie VOLGENDE STAPPEN)

## VOLGENDE STAPPEN
1. #1557 en #1529: al in integratie (c90ff46cb, b49c0ecde); controleren en stand-comment.
2. #1611: storyshop B5 is al opgelost (cs-<personage>:incognito); test dekt het.
3. #1603 29/17, #1605 36/23, #1606 40, #1604 39-rest waar zonder beeld kan.
4. #1648 geldnorm: goktabel onder 1,0 testen.

## BESLUITEN EN VALKUILEN
- Een sprong van de klok is geen speeltijd: de klokstap wordt gekapt op wat de echte tijd (w.time) en het tempo (clockpace) toelaten.
- coop_coverage.json niet aangepast: geen nieuw systeem, boerderij en kasboek zijn al per speler.

## Niet in beeld gezien
Alles hierboven: alleen pure tests en bronscans, geen Electron.
