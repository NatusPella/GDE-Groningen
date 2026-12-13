# golf7-wens-12: stand per issue (13-12)

Pakket: #1315, #1316, #1317, #1319, #1325, #1353, #1357, #1366, #1372, #1373, #1374, #1375.
Basis: integratie-0.73. Onderzocht op de code en met de bestaande node-tests (hieronder opnieuw gedraaid, groen). Geen nieuwe code: elk issue is in integratie-0.73 al zover gebouwd als zonder Electron, beeld, meting of eigenaarsbesluit kan. Alles hieronder wacht dus op beeld, gehoor, meting of een besluit. Geen Electron gedraaid; niets in beeld gezien.

| Issue | Status | Test (opnieuw gedraaid) | Wat niet gezien is / wacht op |
|---|---|---|---|
| #1315 verkeersgedrag | al gebouwd (trafficreact.js, reactToHumanDrivers, carStartle) | trafficreact_test 87 ok | vuist, uitwijken en schrikkende voetgangers niet in beeld; politie op rood/te hard blijft bewust een boete zonder ster (offences.js), een canon- of ontwerpkeuze |
| #1316 straatgebeurtenissen | al gebouwd (streetevents, streeteventlive, streetevents3d) | streetevents_test 513 ok | parkeerruzie en lekke band in het spel niet gezien; zeldzaamheid niet gespeeld |
| #1317 CPU en pop-in | gedeeltelijk gebouwd (frame_budget, findHall, gras) | frame_budget_test 95 ok | ensureDetail spreiden, GC-bron, SURF_*-herlinks en 60 fps vragen een stille meetmachine (wacht-meting) |
| #1319 gebakken licht en AO | al gebouwd (bakedao.js, f2addb175) | bakedao_test 22 ok | de eis +10 fps en het beeld zijn niet gemeten (wacht-meting, wacht-beeld) |
| #1325 regieronde | al gebouwd (21 scenes, code op main) | cutscene-audits volgens eerdere comments | wacht op controle in beeld en op het gehoor (label hertest) en akkoord van de eigenaar |
| #1353 straatdetail | gedeeltelijk gebouwd (streetdetail.js, 26 soorten incl. huisnummer, brievenbus, carport, pallets, speeltoestel) | streetdetail_test 46 ok | nog kaal: gevel- en dakdetails, boerderijerf, duikers, straatnaamborden met tekst; vergt beeld en tekstures |
| #1357 verhaal 40-80 uur | wacht op canon/eigenaar (verhaalbijbel, aktestructuur raakt canon en stapvolgorde); niets aangeraakt | n.v.t. | canonbesluit van de eigenaar |
| #1366 outfits Quaternius | gedeeltelijk gebouwd (castoutfits.js, 74 van 94 figuren) | castoutfits_test 6 ok | modelwerk voor outfits, audit op 5/20/60 m, beeldscenes cast-kleding-1 en -2 staan klaar (wacht-beeld) |
| #1372 thuis groeit mee | gedeeltelijk gebouwd (citystate.js met cityday-aanroep, homegrowth.js en homegrowthlive.js) | citystate_test 46, homegrowth_test 10 ok | museum en hoeve als echte binnenkant, 720p/1080p, zfight_meting (wacht-beeld) |
| #1373 loopbaan boer | gedeeltelijk gebouwd (schenking, N5/N5.2, rangen, rangscenes, Oogstfeest in evenementtaken) | farm_gift_test 8 ok, evenementtaken_test 5 ok | B6 bietenrooier (voertuigmodel), hoeve niet automatisch thuis, B10 (akkoord eigenaar), TTS van 21 rangregels door de coordinator |
| #1374 loopbaan voetbal | gedeeltelijk gebouwd (V0-V9, clubnet via coopnet, Verkoop-knop in clubui) | voetbalclub_tcp_test en voetbal-suites volgens commits | Medespelers-lijstje in een venster en een echte sessie met twee spelers niet gezien; V10 beeldronde is voor de coordinator |
| #1375 loopbaan vervoer | gedeeltelijk gebouwd (D1-D3, rangmomenten, wagenpark, crewroles, roer, scheduledline op echte buslijn) | crewroles_test 9 ok | koppeling met AI-bussen in de wereld, humorvarianten, beeld (wacht-beeld) |

## Samen spelen
Niets nieuws in dit pakket; de regels per issue staan in de eerdere stand-comments en docs/COOP-GAST.md (voortgang en beloning per speler, geen hostrecht).
