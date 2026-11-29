# Bugtriage 29-11: cluster wereld-spoor-verkeer

Branch `triage-wereld-spoor-verkeer-29-11` (vanaf origin/main 4a5981300). Alle tests gedraaid met een junction naar de prebuilt wereld. Beeld/geluid is niet bekeken; waar dat telt staat het erbij.

| Issue | Oordeel | Bewijs | Open / niet gezien |
|---|---|---|---|
| #1348 stations en snelheid | deels opgelost-bewezen | Snelheid: `train_speed_test` 21 controles (nieuw: door de speler bestuurde trein bij dt 1/60 tot 1 s onder 24 x 1,45 m/s), `ambient_trains_test` 55. Perrons: `perron_vloer_test` 17, `perrons_test` 55/55 (alle stations, landperrons volgen de lijn). | Doorvallen op een perron is nergens aangetoond (0 proefpunten zonder vloer); issue blijft open tot een speler een plek noemt. Gebogen landperron niet in beeld bekeken. |
| #1339 viaduct en snelheid | opgelost-bewezen | `viaduct_doorloop_test` 22 (kuil bij de Moesstraat gevuld, 0 onderbrekingen), `train_speed_test`, `ambient_trains_test`. | Provincie-rails hebben geen hoogteprofiel; viaduct in beeld alleen als voor/na van 28-11. |
| #1083 boten op sloot | opgelost-bewezen | `boot_spawn_test` 17/17 (vast 122, AI 1327), `bootplek_test`. | Niet opnieuw in beeld bekeken. |
| #1080 heli-pad boven gebouwen | opgelost-bewezen | `airprofile_test` 164 controles op de echte stad. | Niet in beeld bekeken (camerapunten van 24-11 bestaan). |
| #1047 AI langs gevels, water | opgelost-bewezen (restpunt naar #1049) | `roadfit_test` 27/27, `verkeer_wereld_test` 6/6 (4 x 180 s). | Water-gevallen: niet apart herteld; de gevelrest zit in #1049. |
| #1049 hoeken en gevelschaafjes | open | De boogaanpak en rijstrookklem staan op main (861 naar 632 schaafjes over 24 zaden). Vaste plekken: Pelsterstraat/Vismarkt, stomp Molenstreek (187,-2537), Stalstraat (gevel op 1,65 m). | Wegdata (gevel dichter bij de hartlijn dan een auto) plus keren aan doodlopend einde; vraagt ontwerpkeuze (weg dicht voor auto's of verbreden). Niet aangepast. |
| #1045 wereldaudit | opgelost-bewezen (met vaste bovengrenzen) | `world_misplaced_test` 11 groen (33 gebouwen en bomen vallen bij laden weg), `world_audit --strict` exit 0 (op weg 146 naar 18, in water 7 naar 2 bewust: gemaal en fabriek). | Een herbouw verandert niets: de bron (OSM) heeft deze situaties. Niet in beeld bekeken. |
| #1032 flits bij verloren context | gerepareerd, niet bij de speler gezien | `gpuherstel_test` ok; code (watchContext, sluier, render-process-gone) staat op main. | Sluier nooit in beeld gezien; hypotheses belichtingssprong en shaderherbouw niet bij Nikky bekeken. Blijft open. |
| #1059 hostwissel (split-brain) | opgelost-bewezen in vensters (twee gasten) | `coop/overname_hard_test` 10/10, `coophostwissel_test` 135, `coophostwisselwereld_test` 14/14; testbankrun ov4 ALLES OK. | Niet over echt internet, niet met drie gasten bekeken. |

Eigen commits: `train_speed_test` uitgebreid (Refs #1348).
