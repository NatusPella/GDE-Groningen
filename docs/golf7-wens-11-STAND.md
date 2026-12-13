# golf7-wens-11: stand per issue

Opmerking: in dezelfde worktree werkte tegelijk een tweede agent (zelfde opdracht). Die pakte #1181 (worldlifeprestatie.js), #1213 en #1310 (pak-animatie); die staan daar, niet hier. Dit bestand beschrijft wat deze sessie deed.

| Issue | Status | Commit | Test | Niet gezien |
| --- | --- | --- | --- | --- |
| #1260 | gedeeltelijk: kapper, kledingkast, pashokje, tuning en vertrekbord in de catalogus | 879497164 | scripts/ui_critic_test.mjs | alle beelden (harnas vraagt Electron) |
| #1236 | gedeeltelijk: loopbaankeuzekaart erbij; inline-CSS, ui-schaal, naamkaart en prestatiekaarten stonden al | c82893162 | scripts/ui_critic_test.mjs | beelden; de prestatietoast zelf (niet exporteerbaar) en de eindkaart-varianten |
| #1181 | al gebouwd: prestatie wereld_levend (set wereldleven) bestond al; eigen opzet teruggedraaid | n.v.t. | scripts/worldlifeprestatie_test.mjs (andere agent) | beeld |
| #1184 | wacht op: wereldbouw en meting; shopids.js en shopids_wereld_test bestaan al | n.v.t. | n.v.t. | alles in de wereld |
| #1213 | door de andere agent (8886bbab5) | zie log | ui_critic_test | beelden |
| #1284 | wacht op: Electron en beeld | n.v.t. | n.v.t. | alles |
| #1301, #1302 | al gebouwd (machine en workflow), wacht op een groene run in Actions | n.v.t. | n.v.t. | run |
| #1306, #1308 | wacht op: beeld, spelen en eigenaar | n.v.t. | n.v.t. | alles |
| #1310 | door de andere agent (c8cdc6918, pak-animatie) | zie log | animatie_handeling_test | beeld |
| #1311 | al gebouwd (lipsync, moods, knipperen); wacht op beeld voor ogen en blik | n.v.t. | lipsync_scenes_test | ogen, Tammo's blik |

Samen spelen: alle wijzigingen hier zijn lokale harnasschermen per speler; niets over het net, geen hostrecht.
