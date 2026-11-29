# Bugtriage 29-11: cluster voertuigen en personages

Branch `triage-voertuigen-personages-29-11` (vanaf origin/main 4a5981300, niet gepusht). Per issue: bewezen met een test of niet; beeld is niet bekeken (geen Electron in deze ronde, geen wereldkopie), dus alles wat op beeld wacht houdt het label `hertest` of `wacht-beeld`.

| Issue | Oordeel | Bewijs |
| --- | --- | --- |
| #1418 sportmotor | gerepareerd (beeld niet gezien) | Oorzaak: de lean draait de hele figuur om voetniveau, dus het bekken lag op x 0,13 midden in tank en kuip. Zitpositie van de sportmotor aangepast (heup op het zadel, borst achter de tank, hand op de clip-ons). Test in `motorbike_test.mjs` faalt op de oude stand en slaagt nu. Commit 194885b18. |
| #1417 sedan en taxi, stuur | opgelost-bewezen | Stuurstand van 29-11 (9cfc7eb16, taxi-interieur) zet de ring tussen oog en paneel. Nieuwe test `car_wheel_sight_test.mjs`: geen stuurpunt ligt achter paneel of dashboard vanuit het oog (6 voertuigen). Commit 384299ce8, Closes. |
| #1416 LOD 1 bestelbus, ambulance, wagon | gerepareerd (beeld niet gezien) | De bovengrens `lodMax` (1300 tot 1500) liet vertexclustering de romp uithollen (dekking van de bestelbus 0,70). Grens 2600: dekking 0,99 / 0,95 / 1,00. Nieuwe test `vehiclelod_shape_test.mjs`; `vehiclelod_test` en `vehiclelod_volgorde_test` groen. Roze veeg niet in beeld bevestigd. Commit 435412806. |
| #1414 naamkaart | opgelost-bewezen | Op main (70916636f, db5ed0ec2); `namecard_layout_test` 7/7, eerder in Electron 720p en 1080p bekeken door de bouwer. |
| #1413 duiven te groot | opgelost-bewezen | Op main (ef14cdb92); `pigeonmodel_test` 22/22 (duif 0,3 tot 0,5 m, meeuw 0,6 m, alle LOD even lang). Eenden en zwaluwen niet apart gemeten. |
| #1351 Tammo's staart | opgelost-bewezen | Op main (5200eb18c, f8821c036); `modulartail_test` 329 controles, Tammo zonder staartonderdeel op elk kort kapsel en LOD. |
| #1350 ragdoll en IK | open (niet te beoordelen zonder spel) | `ragdoll_modular_test` 4743 controles groen. Open volgens de bouwer: overrijden door een auto, handen aan stuur en wapen, voet op helling, ragdoll bij Samen spelen. |
| #1349 audit animaties en voertuigen | open | Audit van 25-11 en 28-11 grotendeels gerepareerd (shader, interieurrechthoeken, knipperlichten, windmolens, gele platen); wat rest staat in de afzonderlijke voertuigissues (#1416 en volgende). Geen eigen test voor het geheel. |
| #1403 voorwerpen in handen | open voor hertest | `handheld_test` 348, `animstate_test` 277 en `handobjects_audit_test` (526 gevallen, slechtste palm 4,5 cm) groen. Wat de eigenaar in het spel ziet is de maat: hertest. |
| #1331 spookvoetgangers | niet te beoordelen | Fix (fade op echte tijd, 51f9c7dfd) staat op main, maar `syncPedestrianMeshes` zit in scene3d (GL) en heeft geen test; een verhaalfilm in beeld is nodig. |
| #1338 introfilmpje | open (deels) | Werkboot en fiets in het water (5912ebdb6, `introwater_test` 18/18 groen). Rest uit de bouwerscomment: grove wereldfietsen op straat en een donker beeld bij de Tammo-kaart, niet in beeld bevestigd. |
| #1201 cinematic zwarte auto | open | Limowielen 0,38 m (`trekkerlimo_wielen_test` groen). Vullicht tegen het tegenlicht en hogere schaduwresolutie niet gedaan: vraagt beeld. |
| #1198 spraakbellen | open voor hertest | `overlap_fixes_test` 73/73 en `hud_layout_issues_test` 80 groen; een spreker op een dijk of in een kuil en 1920x1080 in Electron niet bekeken. |
| #1076 nepinterieurs | open voor hertest | `interiorglass_test`, `staticbatch_normals_test` groen; de eerstepersoonsafstanden (40 tot 140 m) en moiré in etalageruiten in beeld ontbreken. |

Raakvlakken: `models3d_vehicles.js` (zitstand sportmotor, `lodMax` van van, ambulance en wagon); geen bestanden van lopende agents.
