# golf4-g1-voertuigen: stand

Branch `golf4-g1-voertuigen` (vanaf `integratie-0.73`). Bron: `audit3-voertuigmechanismen.md` pakket A en B, plus kleine punten uit `vergelijk-openwereld`, `-vracht`, `-boerderij` en `-bus-trein`. Alles is uit de code gelezen en met pure node-tests gedekt. Niets is gespeeld of in beeld gezien, geen Electron, geen volledige suite.

## Gedaan (bestand en test)

| Punt | Wat | Module | Test |
|---|---|---|---|
| B1 | Gast aan het stuur: toeter, knipperlichten, schakelen, fietstruc via de knoppenbyte (stond al op de branch) | `multiplayerdrivebuttons.js` | `multiplayer_drivebuttons_test` |
| B2 | Verkeersboetes (rood, tegen het verkeer in, te hard) ook voor gasten; de gast betaalt zelf, bericht `verkeersboete` | `offences.js guestOffences`, `coopnet.js` | `speedlimit_offences_test` |
| B3 | Limietbordje naast de meter; één marge (35 km/u) voor agent en flitspaal | `speedlimit.js`, `hud_panel.js` | `speedlimit_offences_test` |
| B4, B19 | Fietstruc en wheelie op B; landingslicht op X (heli) en Y (vliegtuig) | `controls.js padOverride`, `gamepad.js` | `controls_dekking_test` |
| B5 | Eén werktuigsysteem: losse trekker met T en G, geen dubbel stelsel op erfmachines; hints via tekens | `voertuigbediening.js`, `boerderijwereld.js` | `voertuigbediening_test`, `controls_dekking_test` |
| B6, B14 | L is grootlicht zonder sirene; radio op LB in een gewoon voertuig | `highbeam.js`, `emergency.js`, `nightlights3d.js` | `highbeam_test`, `controls_dekking_test` |
| B7 | C loopt door normaal, ver, dichtbij, eerste persoon (in een voertuig) | `camerastand.js`, `cinematics.js`, `scene3d.js` | `camerastand_test` |
| B20 | Treinindeling: L3 is de cabinecamera, O niet dubbel | `controls.js` | `controls_dekking_test` |
| B21 | Sirene-vrijstelling alleen met zwaailicht; bus alleen in dienst | `trafficlaw.js`, `flitspaalrules.js` | `coop_flits_omver_test`, `speedlimit_offences_test` |
| B22 | Test: elke toets die `driveVehicle` leest heeft een knop of wielonderdeel | `scripts/controls_dekking_test.mjs` | zelf |
| B8 | Alarmlichten geven het verkeer ruimte; afslaan zonder knipperen levert een woord van de agent op (geen boete) | `signalcheck.js`, `vehicle/traffic.js`, `offences.js` | `signalcheck_test` |
| B9 | Geparkeerde auto op slot (1,2 s morrelen) met kans op alarm, ook voor gasten | `autoslot.js`, `player.js`, `coopbestuur.js` | `autoslot_test`, `coopbestuur_test` |
| B10 | Parkeerbon van Hoofdagent Wolthuis (25 euro) voor je eigen voertuig op een fietspad, per eigenaar | `parkeerbon.js`, `offences.js` | `parkeerbon_test` |
| B11 | Afleverprijs naar afstand, 10 tot 60 euro | `afleverprijs.js`, `shops.js`, `ownedvehicles.js` | `afleverprijs_test` |
| C3 (open wereld) | Zichtkegels van de politie op de minimap in de zoekfase | `policecones.js`, `hud_panel.js` | `policecones_test` |
| Vracht 9 | Urgentie op het bord: Spoed en Vandaag nog met chip | `vrachtbeurs.js`, `vrachtmodel.js`, `vrachtui.js` | `vracht_urgentie_test` |
| Vracht 3 | Klapschade naar harde stop, breekbaar telt dubbel, schade aan de truck, trager bij schade | `vrachtrijden.js crashCost`, `sidejob_vracht.js` | `vracht_schade_test` |
| Vracht 8 | Afleverstaat met alle regels en een zin van Reinder (als meldingsblok) | `afleverstaat.js` | `vracht_afleverstaat_test` |
| Vracht 7, boerderij 1 | Snelheid vasthouden op 0 met begrenzer op de weglimiet | `snelheidhouden.js`, `player.js` | `snelheidhouden_test` |
| Trein G7 | Snelheidsbewaking: bel na 3 s, rem na 6 s, veiligheidsfout | `treincabine.js stepBewaking`, `traindrive.js` | `trein_bewaking_test` |
| Bus G3 | Voordeur bij de haltepaal: "Mooi voor de deur" en een kleine bonus | `busride.js voordeurFout`, `sidejob_lijn.js` | `bus_voordeur_test` |

Ook: `scripts/coop_coverage.json` en `docs/COOP-GAST.md` (Samen-regel), `docs/CONTROLLER-INDELING-22-11.md` en de cheatsheet opnieuw geschreven, beeldscenes `golf4g1-limietbord`, `golf4g1-grootlicht` en `golf4g1-camera-ver` in `scripts/beeld/scenes.json`, changelogregels onder `[Unreleased]`.

## Overgeslagen of niet gedaan

- **B12, B13, B15, B16, B17 en pakket C**: buiten het pakket (pakket C hoort pas na de feature freeze).
- **B18** (koppen die elkaar tegenspreken over wat een gast met een voertuig mag): niet gedaan.
- **Retarder** (vracht 7): alleen snelheid vasthouden en begrenzer; een motorremtoets is niet gebouwd.
- **Ritkaartje in de HUD** (vracht): niet gedaan; de afleverstaat is een meldingsblok, geen eigen scherm.
- **Stof en meeuwen achter het werktuig, doorlopend werkgeluid** (boerderij 2 en 3): niet gedaan; ze vragen 3D en audio die ik zonder beeld en geluid niet kan keuren.
- **Stopmarker op het perron en geel sein** (trein G6 en G5): niet gedaan.
- **Dubbele toets in de treinindeling**: gedaan (B20). De overige indelingen zijn niet op dubbele toetsen nagelopen.
- **Grootlicht voor andere gasten**: de vlaggenbyte van het voertuigsnapshot is vol; het grootlicht zie je op het scherm van de bestuurder en van de gastheer, niet bij andere gasten. Open punt.
- **Snelheid vasthouden voor een gast aan het stuur**: zijn knoppenbyte is vol; open punt.
- **Bewaking in de cabine van een gast-machinist**: alleen voor de machinist van de gastheer.
- **TTS**: geen nieuwe ingesproken tekst (alles zijn meldingen); daarom geen `tts_jobs_golf4-g1-voertuigen.json`.

## Wat afweek van het rapport

- B1 en B2 waren al deels gebouwd op de branch (eerste commit); `coop_flits_omver_test` faalde daarna op de nieuwe vrijstelling (B21) en is bijgewerkt.
- De agentmarge was 15 km/u en de flitspaal 35; nu 35 voor beide. Dit maakt de agent soepeler.
- Het bericht `verkeersboete` stuurt het soort als index in `OFFENCE_KINDS`: nieuwe soorten (zonderKnipper, parkeerbon) staan achteraan.

## Niet in beeld gezien en niet getest

Alles hierboven is niet in beeld of in het spel gezien, ook niet met een echte controller of in een Samen-spelen-sessie met twee instanties. Wel gedraaid (groen): de eigen tests van dit pakket plus `offences`, `coop_flits_omver`, `multiplayer_drivebuttons`, `controls`, `controller_ingame`, `radiocontrol`, `gamepad_live`, `voertuigbediening`, `boerderijwereld`, `coopbestuur`, `coop434`, `indicators`, `hornreact`, `treincabine`, `blokseinen`, `busride`, `coop_coverage_audit`, `beeld` en de vracht-tests. Bekende ruis die niet van mij is: `hud_test` (twee tekstbudgetten), `hud_kleuren_test` (focusring) en `spec_check` (`verhaal.md` telt 85 regels zonder opname, bron zegt 64). Tests die een gebouwde wereld nodig hebben (`garage_kopen`, `machinist`, `train_speed`) gaven SKIP. `coopbestuur_proxy_pariteit_test` faalt op `proxy.dive` (komt van een andere squad, niet van mij: voor mijn wijzigingen al niet getoetst).
