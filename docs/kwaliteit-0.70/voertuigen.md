# Scorekaart 0.70: voertuigen en rijden

Kwaliteitsronde 0.70 (#1460), fase 1 (meten en bewijzen). Systeem: auto's, motor, fiets, scooter, bus, trekker, trein, boot en heli; rijgevoel,
camera, modellen en LOD's, in- en uitstappen, schade, AI-verkeer en kruispunten. Referentie (alleen intern): rijgevoel, camera en verkeer van een
grote open-wereld-actiegame; voor trekkers en werkvoertuigen een boerderijsimulator.

Branch `kw-voertuigen-09-12` (vanaf origin/main 5caaeda3f). Build: eigen stage van deze branch (`desktop/build/stage1`, JS van main, wereld uit de
stage van `ux-d-01-12` van 01-12); voor de hertest van de fix `stage2`.

## Hoe er gemeten is

- **Echt spel in Electron** (1600x900, wegwerpprofiel in `.scr/`, eigen slot, `--stil`): nieuw meetscript `scripts/qa/tester_voertuigen.page.js`
  (via `node scripts/qa/tester_bugs.mjs --check=voertuigen`). Met een nep-controller: per voertuig leveren via de garage (`deliverOwnedVehicle`), naast
  de flank gaan staan, instappen met Y, volgcamera, 5 s gas, bocht, remmen, uitstappen met Y; daarnaast eerste persoon, een klap tegen een gevel,
  de nacht, verkeer bij het Martinikerkhof, LOD-afstanden, een snelle rit en de trein. Drie runs (`vt1`, `vt2`, `vt3`), 520 s per volledige run.
- **Pop-in**: `scripts/qa/popin.mjs --only=cdrive,a7` (autorit door het centrum en over de provinciale weg).
- **Taxirit en treinrit**: `scripts/qa/taxirit_beeld.mjs` (twee keer) en een losse diagnose van `start3dRit`.
- **Node-tests en audits** (met de wereld en `data/cache/province`): zie de tabel onderaan.
- **Belasting**: tijdens de runs draaiden andere agents (3 Electrons tegelijk, CPU 76%, minder dan 1 GB vrij). De beeldtijden hieronder zijn dus
  **geen fps-meting**; ze zeggen alleen iets over verschillen binnen dezelfde run (nulmeting te voet: mediaan 35 tot 41 ms).

## Cijfers

| Punt | Cijfer | Waarom (kort) |
|---|---|---|
| (a) Beeld | **3** | Modellen zijn netjes en herkenbaar (hatch, bestelbus, bus, trekker, boot, heli: beelden 01, 05), koplampen en lichtkegel 's nachts kloppen. Maar de volgcamera hangt in boomkruinen (02), de eerste persoon in de sedan is een donker dashboardblok zonder zichtbaar stuur (04), en geparkeerde auto's poppen binnen 60 m in beeld (#1410). |
| (b) Geluid | **2** (niet beluisterd) | Alles liep met `--stil`. Uit de code en de docs: alleen heli, vliegtuig en motorboot hebben opnames; auto, motor, bus en trekker zijn synth (`audio.js`). Tests groen (`cutscene_voertuiggeluid_test` 1538/1538, `radiovehicle_test` 423, `enginesputter_test` 16), maar niets is gehoord. |
| (c) Flow / softlock-vrij | **3** | Alle voertuigen zijn te leveren, in te stappen en te besturen; geen crash, geen consolefout, geen NaN in drie runs. Wel: instappen met Y lukte in 10 van 15 pogingen niet binnen 6 s (oorzaak niet vastgesteld), uit de speedboot in de ligplaats kwam ik met Y in twee runs niet, en de treincabine kreeg ik niet in. |
| (d) Samen spelen | **3** (alleen tests) | `coopvoertuigen` 5/5, `coopmeerijden` 5 groepen, `coopfiets` 14, `coopboot` 8, `cooptrein` 109/109, `gasttrein` 20/20, `coop_voertuigid` 4/4: groen. Ontwerp (docs/COOP-GAST.md): gast stapt zelf in vrije voertuigen, rijdt mee, krijgt het stuur met Y; trein, bus en voertuigen van de opener niet zelf. Geen live sessie gespeeld. |
| (e) Prestaties / laden | **2** | Pop-in van geparkeerde auto's (a7: 57 verschijningen, 23 binnen 60 m, 1,4 per seconde). De eerste rit na het laden hapert (hatch p95 356 ms, sport max 606 ms; latere ritten mediaan 24 tot 35 ms in dezelfde run). LOD-dekking binnen 140 m op de a7 40% (centrum 98%). |
| (f) Diepte en plezier t.o.v. de referentie | **2** | Rijden voelt vlot (motor 128 km/u in 5 s, handrem-drift, vering, schade-fases), maar: schade is te mild (frontaal 105 km/u tegen een gevel kost 4%, vier klappen geen wrak), AI-verkeer schaaft gevels en reageert weinig, motorgeluid is synth, de trekker is in de stad een auto met een andere vorm (werktuigen zijn wens #1420). |

## Top-10 problemen (op spelerimpact)

| # | Wat | Waar | Bewijs | Grootte | Issue |
|---|---|---|---|---|---|
| 1 | Geparkeerde auto's poppen tijdens het rijden binnen 60 m in beeld | `parkedcars.js`, `parked3d.js`, `scene3d.js` | `popin.mjs` a7: categorie `parked-cars` 57 zichtbaar nieuw, 23 binnen 60 m, 5 binnen 10 m (centrumrit: 12, 2 dichtbij); `.scr/popin/popin-kw.json` | M | #1410, #1423 |
| 2 | De volgcamera komt in boomkruinen terecht (beeld is een groen vlak) | `scene3d.js` volgcamera; de taxirit en `cutscenehost.js` hebben al een boomwacht (`treeBlocksPoint`), de speelcamera niet | beeld 02 (`02-volgcam-in-boomkruin.jpg`, sportwagen op 47 km/u onder de bomen van het Martinikerkhof) | S tot M | nieuw (raakt #1324) |
| 3 | Instappen met Y (controller) lukt vaak niet: 10 van 15 pogingen op 1,2 m naast de flank stapten niet in binnen 6 s (wel bij motor, bus, boot en een sedan) | `player.js` `interact`/`deurVrij`, `vehicle/enter.js` | `.scr/vt2/result.json` (`yWerkteNiet`), drie runs; oorzaak niet vastgesteld: kan aan de kant (passagierskant, stoeprand), het fietsenrek of de metgezel liggen ("Hoge vijf"-prompt in beeld bij het verkeer-shot) | S tot M (eerst reproduceren) | nieuw |
| 4 | Schade is te mild voor een actiegame: frontaal 29 m/s (105 km/u) tegen een gevel kost 3,8%, na vier klappen 95,5%, geen wrak | `vehicle.js` `applyImpactDamage`, `CRASH_DAMAGE_SCALE`, `assistDamage` (#1169) | sectie `klap` in `vt1`/`vt2`; beeld 06 (alleen een lichte deuk) | M (ontwerpkeuze: per moeilijkheid) | nieuw |
| 5 | AI-verkeer schaaft gevels en rijdt naast de weg; harde botsingen op een gelijkwaardig kruispunt; 30 s stilstand bij een verkeerslicht | `vehicle/traffic.js` (pure pursuit in bochten) | `STRICT=1 verkeer_wereld_test`: 37 schaafjes, 10 keer >3,5 m naast het wegdek (Martinikerkhof, Pelsterstraat, servicewegen Oostwijk, Molenstreek); `junction_sim_test`: 4 harde botsingen (1 rotonde, 3 gelijkwaardig 728,-2441), langste stilstand 30 s bij 459,-2617 | M | #1049 |
| 6 | Taxirit: een hoek van de taxi staat in 1,0% van de beelden in een gebouw (grens 0,3%) | `reisrit3d.js`, `ridepath.js` | `taxirit_clipping_test` 1 van 6 mislukt (19 van 1820 frames; passagiersoog in gebouw of boom 14); `taxirit_wereld_audit` 3 van 200 routes met punten in een gebouw (binnen de grens) | M | #1020 |
| 7 | Eerste persoon in sedan en taxi: een grote donkere dashboardkap vult de onderste helft, het stuur is niet te zien | `cabin3d.js` indeling sedan | beeld 04 | S | nieuw (bevinding 9 uit `docs/VOERTUIGEN-AUDIT-28-11.md`, nooit een issue) |
| 8 | Speedboot in de ligplaats: 4 s vol gas geeft 0,6 tot 1,5 m/s en uitstappen met Y lukte in twee runs niet (de test zette de speler er daarna zelf uit) | `vehicle_boat.js`, `player.js` uitstappen bij de kade | `rit > boot` in `vt1`/`vt2` (`uitgestapt: false`) | S (eerst reproduceren; mogelijk een softlock) | nieuw |
| 9 | De eerste rit na het laden hapert: hatch p95 356 ms en max 468 tot 1672 ms, sport max 606 ms; latere ritten in dezelfde run mediaan 24 tot 35 ms | voorverwarmen van voertuigmodellen en shaders | `vt1`, `vt2`, `vt3` sectie `rit > hatch` tegen `klap`/`boot` | M | raakt #1052, #1016 |
| 10 | Motor en auto klinken uit een synth; alleen heli, vliegtuig en motorboot hebben opnames | `audio.js`, `sfx/aircraft.js` | `docs/AUDIO-VOERTUIGEN.md`; niet beluisterd | M | nieuw (wens) |

Kleinere punten:
- **Nacht, bestelbus**: bij remmen bij 14 km/u vooruit branden achter twee felle witte lampen (lijken achteruitrijlichten) naast de remlichten (beeld 07). Nagaan of de achteruitrijlamp aan het rempedaal hangt. S, nieuw.
- **Heli**: de camera maakte 20 sprongen groter dan 0,6 m (max 23 m) in 25 s vliegen, en de heli werd 261 m van de speler geleverd (de rest op 3 tot 5 m). Niet in beeld beoordeeld; nagaan. S.
- **Motor (stormvogel)**: camerasprongen tot 6,5 m (11 keer) bij 36,7 m/s in de stad. S.
- **Popin-route**: in de a7-beelden van `popin.mjs` hangt het portier van de Escapade open bij 107 km/u (`.scr/popin/shots-kw-a7-3.png`); dat script zet de speler zelf in de auto, dus mogelijk een artefact van het harnas. Nagaan.
- **`scripts/qa/taxirit_beeld.mjs` meet niet meer**: de rit start daar tijdens de intro-montage (`kijk.ouders: intro-montage`, klok 06:26) en valt terug op de oude scène (beeld 08). Een losse aanroep van `start3dRit` na het overslaan van de filmpjes start de echte 3D-taxirit wel (`actief: true`). Het meetscript moet eerst de intro overslaan; #926 is daarmee niet in beeld hertest.

## Wat gefixt is (in deze branch)

- **Voertuignaam onder het stuntbord** (commit 9b4b1f6d2): bij instappen schoof de naamkaart ("Klusbus", "Trekker", "Kanselier") half onder het
  Stuntavond-bord rechts (beeld 09). Zoals al bij de telefoonkaart wijkt de naam nu als het stuntbord zichtbaar is (`hud_panel.css`, 1 regel).
  In beeld hertest op een eigen stage (beeld 10). `hud_overlap_test` 20/20, `hudcards_layout_test` 8/8. Samen spelen: alleen lokale HUD, niets over het net.
- **Meetscript** `scripts/qa/tester_voertuigen.page.js` (zelfde commit): herhaalbaar voor de polish-squad (`--opts='{"only":"hatch,klap"}'`).

## Tests en audits (deze ronde)

Groen: `vehicles_complete_test` 938/938, `vehiclelod_test`, `vehiclelod_shape_test`, `vehiclelod_volgorde_test`, `motorbike_test`, `voertuigen_audit_test`,
`vehicle_zfight_test` (24), `vehicledamage_test`, `vehicle_wreck_test` 15/15, `vehicleenter_test` 4/4, `vehicledoors_test`, `fietsschade_test` 3/3,
`treinrit_stations_test`, `heli_camera_test` 406, `helictl_test`, `heli_hover_test` 22, `trekkercam_test`, `bus_handling_test`, `motortraffic_test`,
`car_wheel_sight_test` 6/6, `trein_lod_test`, `perron_trein_test` 9/9, `junction_sim_test` 17/17, `network_drive_test` 2/2 (1318 wegen, 2580 ritten),
`drive_audit` (3841 wegen, 7646 ritten, 0 fout; 2 bekende botsingen, 8 zijschampjes), `voertuigbediening_test`, `vehiclehit_test` 8/8, `vehicle_finite_test`,
`taxirit_wereld_audit` 3/3, de coöp-tests hierboven.

Rood: `taxirit_clipping_test` (1 van 6, punt 6), `STRICT=1 verkeer_wereld_test` (4/6, punt 5; zonder STRICT is dit de bekende rest van #1049).

## Nog niet bekeken

- Geluid (alles liep gedempt); de trein besturen (geen cabine binnen gekregen in de run); de 3D-taxirit en -treinrit in beeld (#926, #1020);
  perrons in beeld (#1348); de sportmotor van dichtbij (#1418); LOD 1 van bestelbus, ambulance en stationwagen in beeld (#1416: de LOD-shots
  belandden achter een bord en in de Martinikerk); de cinematic met auto en trekker (#1201); de fiets uit een stalling en een omgeduwde fiets (#1018).
- Samen spelen live (host, gast, weggaan, aansluiten): alleen de node-tests.
- Fps op een stille machine: niet gemeten (zie Belasting).
- Trekker op het land met werktuigen, maaidorser en laadmachine; vliegtuig; kart; politiepaard; rondvaart met passagiers.
- Regen en nat wegdek (grip), bruggen open/dicht met verkeer.

## Voorgestelde polish-volgorde

1. Instappen met Y reproduceren en repareren (punt 3) en de boot-ligplaats (punt 8): mogelijke softlocks, klein.
2. Volgcamera met dezelfde boomwacht als de taxirit (punt 2) en de camerasprongen van motor en heli: veel beeldwinst, klein.
3. Pop-in van geparkeerde auto's (#1410/#1423) en voorverwarmen van voertuigmodellen voor de eerste rit (punt 1 en 9).
4. Eerste persoon in sedan en taxi (punt 7) en de witte achterlampen bij remmen.
5. AI-verkeer in bochten en op gelijkwaardige kruispunten (#1049) en de taxi-clipping (#1020).
6. Schadebalans per moeilijkheid (punt 4): ontwerpkeuze, met het reviewer-panel.
7. Opnames voor motor en auto (punt 10), daarna een luistertest.
8. `taxirit_beeld.mjs` laten wachten tot de intro voorbij is en dan #926 in beeld hertesten.

Samen spelen: deze ronde voegt geen netwerkgedrag toe (een CSS-regel voor de lokale HUD en een meetscript).
