# golf7-wens-4: stand per issue

Branch `golf7-wens-4` (vanaf integratie-0.73). Onderzoek van twaalf wensen. Geen code gewijzigd: alles wat zonder Electron, beeld, meting of eigenaarsbesluit te bouwen is, staat al in integratie-0.73. Getest met node op 13-12: parkedfade_test 53, lodspeed_test 171, zitcam_test 8, zitten_test 179, missionwindow_test 6/6, multiplayerfigure_test 29/29, livebussen_test ok, softlock_coop_test 19/19.

| Issue | Status | Commit of bewijs | Test | Niet gezien / wat nodig is |
|---|---|---|---|---|
| #1388 TTS-rondes | al gebouwd (poort, rondes, kostenraming, niveaumeting) | a17e0fa46, 07901e140, 523933e18 | `voice_coverage` | Opnemen zelf wacht op tekstakkoord en kosten (eigenaar); nog niet beluisterd |
| #1400 Zitten | al gebouwd (register, E, rust, T, kerkbankcamera, controller) | 987034448, d38759c4c | zitten_test, zitcam_test | Kerkbankcamera en twee spelers niet in beeld gezien (wacht-beeld) |
| #1423 Geparkeerde auto's LOD | al gebouwd (zachte overgang, snelheids-LOD) | 1dfda052f, 8b66949ef | parkedfade_test, lodspeed_test | Meting voor en na met `scripts/qa/popin.mjs` (meting, exclusief Electron) |
| #1450 Softlockvangnet | gedeeltelijk (model, bronchecks, 109 van 283 live) | zie docs/SOFTLOCK-VRIJ-01-12.md | softlock_coop_test | Livesweep over 283 stappen en twee echte instanties (wacht-beeld) |
| #1485 S5 missievariatie | al gebouwd; het open punt M24 `def.window` is vervallen (besluit eigenaar 11-12: geen tijdsdruk) | d41e4bbc5 | missionwindow_test | M13, M20 en M30 met de hand en voetbal in Electron niet gespeeld |
| #1489 G24 bugs missies en plekken | umbrella, de losse bugs hebben eigen issues | n.v.t. | n.v.t. | Per bug beeld nodig; niet hier te bouwen |
| #1492 G26 UI-afwerking | al gebouwd (voor zover aangevinkt); rest is in #1497 overgenomen | n.v.t. | n.v.t. | #1399 is in #1497 gezien; overige regels zijn in #1497 afgehandeld of hertest |
| #1493 G34 live bussen | al gebouwd (terugval, uitzetter, hostwissel) | 58762626c | livebussen_test, livebussen_hostwissel_test | Beeld en sessie met twee spelers niet gezien |
| #1494 G28 spelgevoel | umbrella van 15 issues met eigen stand | n.v.t. | n.v.t. | Beeldbewijs staat in docs/kwaliteit-0.70/fase4/G28 |
| #1497 G36 UI-afwerking 2 | gedeeltelijk | n.v.t. | n.v.t. | #1233 en #1010 zijn hertest (beeld) |
| #1498 G40 politie en gezocht | al gebouwd (alle punten, beeldrun) | 53b9b74e5, 9a264a2f3, 12ebb1b5b, a06bdb4eb | wantedlevels-tests | Kan dicht na de merge |
| #1502 G48 figuurkeuze | al gebouwd; alleen de testbankstap met twee echte vensters mist | n.v.t. | multiplayerfigure_test 29/29 | Twee Electron-vensters (wacht-beeld) |

Samen spelen: geen nieuwe regels, omdat er niets is gebouwd. De bestaande regels staan in de genoemde issues en in docs/COOP-GAST.md.
