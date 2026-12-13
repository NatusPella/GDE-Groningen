# golf7-wens-3: stand per issue

Branch golf7-wens-3 (van integratie-0.73). Gerichte node-tests, geen Electron, geen beeld, geen fps-meting. Geen gesproken tekst toegevoegd (geen tts_jobs nodig).

| Issue | Status | Commit / bewijs | Test | Wat niet gezien is |
|---|---|---|---|---|
| #1134 dialoogvorm | al gebouwd (tags ov, cut, pause) | bcca67ff2 | dialoogvorm_test 22/22 | niet gehoord of in beeld; wacht-beeld |
| #1138 regie sleutelscenes | wacht op beeld en akkoord | regie-bouw staat op #1522, #1514, #1515, #1146 | regie-audit en cutscene_lint staan groen volgens issue | alle tien sleutelscenes in beeld |
| #1157 voetbal samen | al gebouwd (alle punten van het issue) | koppeling, derby, sponsorpanden, reis, testbankstap | voetbal_samen_test 11 groepen ok | echte Samen-wedstrijd met twee vensters |
| #1163 interieurs pakket 7 | al gebouwd, code en tests groen | de5d3e1ac, 84a8c056d | inbraak, binnen_gast, interieur- en flattests volgens issue | alle beelden; kaartlaag Betreedbaar (#1164) |
| #1185 spawn binnen | gedeeltelijk: flat en Bezit-woning (chooseHomePropertySpawn) gebouwd | b26e1a24b, 102a9e083, e41c31b79 | spawnbinnen_test 136 ok | Doorgaan na herstart, gast in sessie, andere huizen in beeld; Oma's kamer, havenkantoor en Tinus' schuur hebben nog geen interieur (nieuw interieur is beeld- en ontwerpwerk) |
| #1305 opening eindniveau | wacht op eigenaar (muziek, timing, audiosync, platformtest, akkoord) | akte1-eindniveau-23-11 | cutscenes_akte1_test, lint | alles in beeld en gehoor |
| #1307 eerste rit en besturing | wacht op mensen (5+ spelers, gamepad, touch, rijgevoel) | 65575417b, 3d63d7f19, 2fc39c9ab | eerste_rit_test 25, missiestart_test 30 ok | rit nooit nagespeeld in Electron |
| #1313 bus- en treinhaltes | al gebouwd (haltes, busdienst, machinist per speler) | 5c79cd02b, c3791a86d, a6ad1439a | busstop_world_test, buscoop_test | deuren, omroep en reizigers in beeld en gehoor |
| #1320 impostors | gedeeltelijk: bebouwing 2 tot 10 km | 391881ed8 | horizon_test 311 ok | beeld, GPU-shader, fps-meting; bomen en bos zijn niet gedaan |
| #1321 framebudget | al gebouwd (data, waakhond, workflow) | 1abe72b86, a7d175d0b | frame_budget_test 95/95 ok | kalibratie op een stille machine; 60 fps niet aangetoond |
| #1327 cutscene-sfx | gedeeltelijk gebouwd, in deze sessie een fout hersteld | zie git log golf7-wens-3 | cutscene_sfx_test faalde (M18.8, M18.9 zonder regel), nu 1584 ok, 0 gaten | niet beluisterd |
| #1368 eerste uur | gedeeltelijk gebouwd | 499b1ce39, 509b7bbad | stepdoel_test 283 | storyflow-/spelbotrun over het eerste uur en koude-lezertoets met mens |

Nieuwe issues: geen aangemaakt (bomen-impostors blijft binnen #1320).
