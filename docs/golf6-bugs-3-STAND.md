# Stand golf6-bugs-3

Branch `golf6-bugs-3` (vanaf integratie-0.73). Geen push, merge of release. Niets in beeld of in Electron bekeken.

| Issue | Status | Commit / verwijzing | Test | Wat niet bekeken is |
|---|---|---|---|---|
| #1606 | deels gerepareerd (items 30, 31, 32, 40); blijft open voor 22 en 37 (rest) | zie `git log golf6-bugs-3 --grep=1606` | `input_reset_test`, `audio_scenario_failed_test` (bronscan), `heist_onend_test` (bronscan) | het horen van de radio en de scenariomuziek; het kraak-scène-pad in een echt spel |
| #1557 | al opgelost | `c90ff46cb` in integratie-0.73 (ook golf2-p14) | `missionmap_test` 116/116 | de beeldscene politie-buiten-zone nog niet gedraaid |
| #1612 | wacht op | B050 (instellingen) is al gedaan (`instellingen-niet-bewaard` in settings.js) | n.v.t. | dialoog bij hangend venster (desktop/main.js, Electron), gate zonder nooduitgang (eigenaarsbesluit), B19/B20 alleen door proberen |
| #1661 | wacht op | een deel (botsklassentabel, gemapte lantaarn, bomen) staat in golf5-h1-wereldfysica | n.v.t. | Samen-spelen-gat (props rond elke speler, botsers straatdetail) vraagt host en gast in een echt venster |
| #1586 | wacht op | heli-ringtocht gedaan (stand 22a); vliegschool voor een gast niet | n.v.t. | echt venster met gast |
| #1578 | wacht op | dive.js e.a. staan op main/integratie; open punten (kademuur, wrakken, animatie, doorzichtig water) vragen beeld | n.v.t. | alles |
| #1563 | wacht op | bus/taxi, rondvlucht en Kadedienst gedaan; kaartautomaat trein, rondvaart-eigen-toestel, vliegschool open | n.v.t. | volledige vlucht/vaart van een gast |
| #1514 | wacht op | veel gedaan door golf1-p03 en epic-squads | n.v.t. | de Wolthuis-balie (binnenset ontbreekt), decorscenes, fietsers, verhuisauto in beeld |
| #1201 | wacht op | warm vullicht en limowielen staan er | `trekkerlimo_wielen_test`, `scene_regie_test` | beeldrun (schaduwresolutie, tegenlicht) |
| #1016 | wacht op | popin-maatregelen op main | `streamplanner_test`, `streamsoepel_wiring_test` | meting met `scripts/qa/popin.mjs` op een stille machine |
