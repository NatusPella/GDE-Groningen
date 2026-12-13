# golf7-wens-11: stand per issue

Opmerking: in dezelfde worktree werkten twee sessies met dezelfde opdracht door elkaar; de commits hieronder zijn van beide. Eén sessie draaide een eigen opzet voor #1181 terug in de veronderstelling dat de prestatie al bestond; dat klopte niet en de prestatie is opnieuw aangebracht (d1c8730b4, hernoemd in het commit erna).

| Issue | Status | Commit | Test | Niet gezien |
| --- | --- | --- | --- | --- |
| #1181 | gedeeltelijk: prestatie "Er is altijd wat te doen" (vijf verschillende evenementen gezien, per speler, set wereldleven) | d1c8730b4 en de hernoeming erna | scripts/worldlifeachievement_test.mjs | beeld; open blijven: straatgebeurtenissen met handeling en beloning, evenementen en geheimen per speler in Samen spelen |
| #1184 | wacht op: wereldbouw en meting; shopids.js en shopids_wereld_test bestaan al, id uit positie vraagt een gelijkheidstest tegen de gebakken wereld | n.v.t. | n.v.t. | alles in de wereld |
| #1213 | gedeeltelijk: hud-golf (CSS en wrapper), hud-sim (echte sh-hud-wrapper) en hud-prompts (missieprompt als fixture) gerepareerd; hud-prompts blijft leeg omdat de primaire hint een wereld-gebonden marker is (camera nodig) | 8886bbab5 | scripts/ui_critic_test.mjs, drie schermen headless gerenderd en bekeken (golf en sim) | prompts, doelbalk, wanted, snelheid, luchtroute, minigame-HUD's |
| #1236 | gedeeltelijk: loopbaankeuzekaart erbij; inline-CSS en ui-schaal stonden al in het harnas | c82893162 | scripts/ui_critic_test.mjs | naamkaart (blijft leeg), eindkaarten, prestatietoast |
| #1260 | gedeeltelijk: kapper, kledingkast, pashokje, tuning-werkplaats en vertrekbord in de catalogus; alle vijf headless gerenderd (pashokje en vertrekbord bekeken). De telefoon is Verhaal > Personages (stond al) | 879497164 | scripts/ui_critic_test.mjs | kapper, kast, tuning beeld niet beoordeeld; in het pashokje staat de tekst "{6}" ongevuld (toetsplaatje wordt in het harnas niet ingevuld, nog te bevestigen) |
| #1284 | wacht op: Electron en beeld (jacht draaien en beoordelen) | n.v.t. | n.v.t. | alles |
| #1301, #1302 | al gebouwd (beeldregressie, videoqa, workflow meetmachine.yml in golf1-p18); wacht op een groene run in Actions | n.v.t. | n.v.t. | run |
| #1306, #1308 | wacht op: beeld, spelen en eigenaar (acceptatie eigenaar en 5 playtesters) | n.v.t. | n.v.t. | alles |
| #1310 | gedeeltelijk: pak-animatie aangestuurd (opgeraapt wapen zet pickup 1,1 s); push en duwen bestaan als toestand maar de game kent geen duwmechaniek | c8cdc6918 | scripts/animatie_handeling_test.mjs, animstate_test, animatie_scenarios_test | beeld |
| #1311 | al gebouwd (lipsync, moods, knipperen); wacht op beeld voor ogen en Tammo's blik | n.v.t. | lipsync_scenes_test | ogen, Tammo's blik |

Samen spelen: de harnasschermen zijn lokaal; de prestatie en de pak-animatie zijn per speler en gaan niet over het net; niets is hostrecht.
