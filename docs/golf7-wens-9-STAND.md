# golf7-wens-9: stand per issue (13-12)

Branch `golf7-wens-9` op integratie-0.73 (fast-forward bijgewerkt tot 09f76c7c9). Geen code gewijzigd: bij alle twaalf issues staat het bouwbare deel al in integratie-0.73; wat openstaat vraagt beeld, een meting op een stille machine of een eigenaarsbesluit. Niets in beeld bekeken, geen Electron, geen fps-meting.

| Issue | Status | Commit (al aanwezig) | Test | Wat niet gezien is / wat nodig is |
|---|---|---|---|---|
| #1048 verkeers-AI afval | al gebouwd (deels) | f9a726739, e14d0db5a, 570535e7e | `verkeer_alloc_test` (nu opnieuw gemeten: 7,2 KB per auto-stap, 3,1 ms gemiddeld, p99 19 ms, wereld uit de hoofdmap via GAME_WORLD) | De rest van het afval zit volgens de steekproef in followSpeedLimit, vehiclesNear en lanePoint; de steekproef rekent niet betrouwbaar toe. Vervolg: een eigen teller per functie. Niet gedaan. |
| #1061 Samen in echte vensters | al gebouwd | 8d1060216, 3456db74e | `hostwissel_test`, keuring 67/67 | Workflow `samen-vensters.yml` is nog niet gedraaid: de coordinator moet pushen en starten. |
| #1064 UI via DS3 | gedeeltelijk, al gebouwd | e8bb76e2f, cb9db7d25 | `ds3_ratel_test` | Restant is glas (111, vooral de structuurklasse `.gm`) en displaylettertypen met clamp: smaakwerk met beeld. |
| #1067 discard in boommaterialen | wacht op meting | e78c4fc75 (A-schakelaars) | `perf_code2_test` | GPU-meting Laag en Midden op een stille machine (`fpslaad.mjs`, `perfoff=boomfade+gevelfade`) of Actions `perf-metingen.yml`. |
| #1072 opstart bundelen | gedeeltelijk, al gebouwd | 6ad8a49bc, d687d81cb, ADR 0066 | `esbuildbundle_test` | Gemeten in Actions (bundel -0,5 s tot boot, -8 % tot titel). Wacht op akkoord eigenaar om de bundel in releases aan te zetten en een speelrun op de bundel. |
| #1085 live treinen | al gebouwd | 4d84cc873, 20f940435, c53c1cc4f | `trainservice_wereld_test` 34/34, `livetrains_test` | Echte feed en beeld van het vertrekbord. |
| #1100 Bezit 5 markering | al gebouwd | zie `docs/BEZIT-STAND-22-11.md` | `bezitmarker_test`, `bezit3d_mock_test`, `bezit_perf_test` | Bordtekst, grenslijn, kaartpins en fps met 200 palen in beeld. |
| #1101 Bezit 6 percelen | al gebouwd | f0fa03183 e.a. | `boerderij_test`, `bezitbeheer_test` | Beheerscherm met kudde, AI-personeel in beeld. |
| #1102 Bezit 7 bedrijven | al gebouwd | 00c8eaa4e e.a. | `bezitkoop_test`, `bezit_exploits_test` | Bedrijvenscherm met omzet, personeel en klanten in beeld. |
| #1114 voetbal Samen | al gebouwd | 1ef152fd3, 36e0856ae | `coopwedstrijd_voetbal_test`, `voetbal_samen_test` | Twee vensters; bug #1567 (competitieronde van een gast) staat apart open. |
| #1146 cutscene-lint | gedeeltelijk, al gebouwd | de9c2a3db, 1abc6fed4 | `cutscene_lint_test` | Lint staat op 100/100, 0 blokkerend, 10 belangrijk. NIEUW GEVONDEN: `node scripts/cutscene_lint.mjs` faalt op integratie-0.73 met 7 vondsten boven de regiebaseline: CS-C13 (spreker van achteren) in h11-inschrijving, M30.outro en story-opening-verhuisdag; CS-C14 (shot korter dan 1,2 s) in M16.outro, M20.outro en N5; CS-V06 (loopt door escapade) in story-opening-verhuisdag. Oplossen vraagt camera- en plaatsingskeuzes per scene met beeld; de baseline mag alleen dalen. |
| #1150 Interieurs | al gebouwd (pakketten 1 tot 7 deels) | 84a8c056d, a928381ff, ec2cfbc65 | `interior_budget`, `binnen_gast_test`, `spawnbinnen_test` | Beeld van alle scenes `p10-*`. Kaartlaag Betreedbaar is #1164; flats met meerdere woningen is #1402; missiestarts binnen raken de stapvolgorde van het verhaal en blijven bij de eigenaar. |

## Samen spelen
Er is geen nieuw gedrag, dus geen nieuwe regel. Bestaande regels per issue staan in de changelog en `docs/COOP-GAST.md`.
