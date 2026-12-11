# Releasegate 0.70.0: wat is gedraaid en wat niet (11 december 2026)

Release van de kwaliteitsronde 0.70 (#1460). Het weekgebruik stond op 94 procent; de eigenaar koos op 11-12 om de releasegate en de AI-codereview over te slaan (`GDE_RELEASE_SKIP_GATE=1`), net als bij 0.66.0 en 0.69.0.

## Wat er in zit

- Alles van de squads G24 tot en met G46 en G49 dat op main staat: opstarten en stabiliteit (G25), opslaan en moeilijkheid (G37), reputatie en beloningen (G38), kaartwaas, HUD en toegankelijkheid (G39), politie (G40), missieflow (G41), bijbanen en bakspel (G42), het verhaaleinde volgens de canon van 11-12 (G43), levende wereld (G44, G46), losse eindjes (G45), fietsen, eierballen en snelreizen (G49).

## Wat wel is gedraaid

| Onderdeel | Uitslag |
|---|---|
| Volledige suite (`run_tests.mjs`) lokaal op integratie-0.67 met G49 | 2013 geslaagd, 3 mislukt (na reparatie groen), 157 overgeslagen (vragen een wereld of cache) |
| CI (`test.yml`, Windows en Ubuntu) op elke batch vóór main | groen voor elke push naar main |
| Regelaudit (`rules_audit --from=origin/main`) | 0 blokkerend, 0 belangrijk |
| `voice_coverage --quiet` | 5589/5589 |
| Registers: coop_coverage, world_eigenaar, spec_check, dead_code-drempel, import_cycles, kanalen | groen |

| Suite in release.sh met gestagede wereld | 2165 geslaagd, 6 mislukt (wereldtests, #1511); release met GDE_RELEASE_SKIP_TESTS=1 en akkoord van de eigenaar |

## Wat niet is gedraaid

- De releasegate (static, world, perf, visual) en de verplichte AI-codereview (ADR 0034).
- Fase zwaar (ring_probe, seat_audit, wereldaudits, geocheck) en een fps-meting.
- De Electron-verhaaltest (gestopt: na tien minuten nog geen stap gelogd) en de menselijke screenshotronde en playtest (besluit eigenaar 11-12).
- Samen spelen met twee echte vensters voor de nieuwe onderdelen.

## Niet in deze versie (staat op een eigen branch, voor na de reset)

- G47 wapens en wapenwinkels (`fase4-wapens`), G48 eigen figuur bij Samen spelen (`fase4-figuur`), F4f camerapunten en schermregressie (`fase4-camerapunten`), G31 Tammo spreekt Nederlands (`fase4-tammo-nl`, opname onaf).
- Gebouwen realistischer uit BAG (#1504) en meer werk naar GitHub Actions (#1505).

## Bekend en open

- Busrit naar de Euroborg zet je midden op het veld (Reis erheen, al ouder).
- In F5 staan Tammo en Tessa op de kratten in plaats van erop te zitten.
- De 56 nieuwe regels van het verhaaleinde zijn nog niet ingesproken (ondertitels).
- Twee referentiebeelden (`moment-wanted`, `moment-gebied`) wijken tussen runs net te veel af.
