# Bugtriage 30-11 (ronde 4), cluster mensen

Branch `r4-mensen-30-11` vanaf origin/main (116aa2d52), niet gepusht. Geen Electron of Chrome gestart (zware machine): wat beeld vraagt is niet gezien en houdt zijn label.

| Issue | Uitkomst | Bewijs / reden |
|---|---|---|
| #1331 spookvoetgangers | gerepareerd (structureel), hertest in beeld blijft | De fadestap staat nu in `game/js/pedfade.js` (puur) op echte frametijd met een bovengrens; `scene3d.js` gebruikt hem. `scripts/pedfade_test.mjs` (15) toont animDt 0 met dt > 0: volledig in na 1 s, uit na ca. 0,6 s. Niet in een echte verhaalfilm gezien. |
| #1403 handobjecten | open (beeld) | handheld_test 348, animstate_test 277, handobjects_audit_test 526 gevallen groen. Open zoals de bouwer schreef: toast en andere procedurele poses (`applyPose`) voor modulaire acteurs, fiets- en autobestuurders, vlag en gouden bal in cutscenes. Dat vraagt beeld per scene. |
| #1426 Berend-scene | camerakant gerepareerd, slagboom niet te vinden | OSM-tegels hebben binnen 70 m van het Martinikerkhof alleen paaltjes (geen lift_gate); `roadclosures` heeft geen afzetting binnen 230 m. Test `berend_scene_map_test` (16) toetst dat nu ook. De rood-witte boom in het beeld komt dus uit een andere laag (scène of wegmeubilair-generator); zonder render niet te vinden. Voorstel: `scripts/ui/cutscene_render.mjs --only=M01.intro`, kijken welk object de boom is. |
| #1343 thuis | open (wacht-beeld) | flat_maten_test 22/22 groen (muren 2,5 m, camera erboven, balkon, deuren). Balkon van dichtbij en woonkamer in beweging niet in beeld gezien. |
| #1342 pinautomaat | gast ziet de aanhanger: gerepareerd; garagepijl open (beeld) | Nieuw EXTRA-stuk `MISC_AANHANGER` (tag 13): host stuurt de stand, `coopextra3d.js` tekent hem bij de gast, ruimt hem op bij een leeg stuk. Test in `coopextra_test` (30/30), `pinnen_aanhanger_test` 7/7. De garagepijl is nooit in Electron gezien. Gastbeeld niet in een echte sessie gezien. |
| #1338 intro-filmpje | open (ontwerpkeuze en beeld) | introwater_test 18/18 groen. Open: de grove wereldfietsen in de straat (eigen openingsmodel via het propregister is een ontwerpkeuze) en het donkere Tammo-beeld (niet bevestigd). |
| #1144 spreker in beeld | opgelost-bewezen in de pure controle, wacht-beeld blijft | cutscene_sprekers_test: 2693 sprekerregels in 440 cutscenes, zonder acteur 0, nooit in beeld 0 (3134 controles). Niet in beeld gezien. |
| #1145 spreker in de scène | idem | Zelfde test; M15.outro, M19.intro, M23.intro, M26.intro vallen daarin. |
| #1349 voertuigen en animaties | open (analyse) | Rest zit in beeldwerk zonder bewijs: donkere vlakken op hybride portieren (oorzaak niet bevestigd), hurkende reiziger in de bus, donkere raamlijst op het dak, quad-berijder te rechtop. Geen klein concreet stuk zonder render. |
| #1350 ragdoll en IK | open (analyse) | ragdoll_modular_test 4862 controles groen. Open: overrijden door een auto, handen aan stuur en wapen, voet op een helling, ragdoll bij Samen spelen. Vraagt het spel in beeld. |

Raakvlakken: `game/js/scene3d.js` (alleen de fadestap), `coopextra.js`, `coopextra3d.js`, `main.js` (een dep-regel en een import), `towtrailer.js` (commentaar).
Niet getest: de volledige suite, het gastbeeld van de aanhanger, een verhaalfilm met pauze.
