# golf11-hostonly-gelijk: stand (13-12)

Besluit 11 (niets alleen voor de host), vervolg op golf8-besluiten-regels (tip 067e5085e). Branch golf11-hostonly-gelijk.

## GEDAAN

| Activiteit | Oorzaak host-only | Oplossing | Test |
|---|---|---|---|
| geheimen | niet in `GAST_ACTIVITEITEN` (coopgast.js): `tickActivitiesGast` en E van een gast sloegen hem over; register `DEELS_KEUZE` host-only | in `GAST_ACTIVITEITEN`, register `werkt`, naam in `BEZIG_NAAM` (wie in het kamertje zit is bezig); vondsten staan in `prestaties` (per save, `GAST_VELDEN`) | hostonly_gelijk_test |
| wandeling | idem | idem; lichaam loopt gewoon (geen LICHAAM_LOKAAL nodig), record per speler | hostonly_gelijk_test |
| snackketen | idem; de kassa tikte voor een gast alleen te voet | idem, plus `tickAlways` telt mee in `tickActivitiesGast` (kassa's vullen ook in een voertuig); keten in `gde-snackketen-v1` | hostonly_gelijk_test |
| evenementen | idem; de markeringen rekenden met de eigen kalender i.p.v. de dag van de gastheer | idem, plus `evenementDag(w)` (world.coopDag, evenementenact.js); gezien-lijst per speler (G16) | hostonly_gelijk_test |
| safehuis | al gelijk getrokken in #1561 (`gastDeur`, eigen sleutel); de audit stond niet op host-only | geen codewijziging; test en docs bevestigen het (COOP-GAST rij bijgewerkt) | hostonly_gelijk_test, safehuis_gast_test |
| LT+Y gast | `wisselVoertuig` gaf false voor een gast | bericht `wissel` naar de gastheer; `bestuurWissel` (coopbestuur.js) stapt uit en in zijn dichtstbijzijnde andere meegenomen voertuig (`coopBezit.slot`); `volgendVoertuig` kreeg een `eigen`-parameter | coopbestuur_test, padcombo_test |

Ook bijgewerkt: hostonly-baseline (via `--schrijf`, zag ook de eerdere golf8-rolcontrole in voertuigwissel.js), COOP-GAST.md, COOP-HOSTONLY-AUDIT.md, coop_coverage.json (padcombo en voertuigwissel stonden nog bij geen systeem: coop_coverage_audit_test was rood), docs/COOP-DEKKING-21-11.md, controller-docs, CHANGELOG.

## BEZIG
Niets.

## VOLGENDE STAPPEN
- Nog niet in beeld gezien (geen Electron): de vier activiteiten bij een gast op het eigen scherm en LT+Y met een echte gast. Gast-geheimen: het kamertje gebruikt de camera-override van de minigame-camera; gecontroleerd alleen op bron.
- De overige host-only items van #1564 (kermis, drift, racers enzovoort) zijn al in andere rondes opgelost of hebben een eigen issue.

## BESLUITEN EN VALKUILEN
- De vier activiteiten staan op `werkt` en hebben geen DEELS_KEUZE meer; `coopstatus_test` eist nu minstens drie deels-activiteiten (vaardienst, safehuis, thuis).
- LT+Y voor een gast wisselt alleen tussen voertuigen die hij zelf meenam (coopBezit van zijn slot), niet naar de auto's van de host of een medespeler.
- Valkuil: backslashes in heredocs via Bash worden opgegeten; regexes in tests vermeden.
