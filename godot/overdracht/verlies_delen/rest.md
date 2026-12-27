Data (port van JS):

| Categorie | x van y |
|---|---|
| Radiozenders | 9 van 9 (alleen in voertuig) |
| Radionieuws | 300 van 300; verhaalnieuws 0 van 13; dynamisch nieuws 0 |
| Reclamespots | 48 van 48 (20 radioads zijn dood in JS) |
| Praatregels radio | 63 in talk.json, 4 programma's van 4 |
| Muziek gmusic | 64 van 64 nummers; jingles 3 van 4 |
| Scenario-loops | 20 van 24 bereikbaar (thuis, spanning, race, pvp niet) |
| SFX-opnames | 375 van 375 in sfx.json; 161 aangeroepen; ±105 bereikbaar |
| Voetstapbestanden | 12 van 60 hoorbaar |
| Procedurele effecten | 15 eigen synth tegen 145 in FX_INFO |
| SFX_MAP-gebeurtenissen | 100 in JS, niet als tabel overgenomen |
| Nieuwsclips | 12 van 20 |
| Politieroepen | 15 van 30 bestanden (3 van 6 roepen) |
| NPC-straatzinnen | 34 van 34 x 3 stemmen (102) |
| Stemclips voicelines | 15.143 bestanden; 3.628 door portdata genoemd (lines 3.592, banter 25, story 11) plus radio (347 van 360 teksten aanwezig) en transport-omroep. jobs 52, sms 31, hints 457, atc 155, loopbaan 24, dayroutine 115: nooit afgespeeld (geen aanroeper) |
| Geluidsondertitels | ±40 prefixen tegen 51 labels |
| Diersoorten | 15 van 20 |
| Vissoorten | 29 van 29 (0 van 29 3D-modellen) |
| Duivenplekken | 2 van 6 |
| Sfeeronderdelen | 0 van 13 (duiven alleen als decor) |
| Waterplek-soorten | 0 van 12 |
| Weerreacties | 17 van 25 |

Cutscene-sfx: 14 aanroepen in de portdata (10 soorten: bell, caw, door_open, horn, splash, fx, flap, splat, shout, bonk); geen enkele bestaat als sleutel, dus alle 14 stil.

## Grootste verliezen

1. Geluidsaansluiting in Gde.Game (code bestaat, speler hoort niets): SetFeet zonder ondergrond (48 van 60 stapbestanden stil); SetEnvironment zonder Density/Green/Rural/Open/WaterDistance (water en kikkers nooit, rest vaste stadsstraat); SetVehicle zonder Slip/Surface (geen banden/drift/kasseien, MaxSpeed vast 40); AudioPlaces.Station=null en Lock niet ingevuld (5 trein-stationsklanken en sluis stil); 14 van 14 cutscene-sfx stil.
2. Radio: alleen in voertuig (JS ook te voet), geen aan/uit, wiel, zenderkaart, NowPlaying, zender per voertuig, samen-spelen-stemmen; zender/geschiedenis niet bewaard (Save/Load zonder aanroeper). 8 radiomodules AFWEZIG.
3. Sfeerlaag op de kaart (4 modules, 1.380 regels, 13 onderdelen) ontbreekt volledig.
4. Omgevingsklank: streek, wijk (6), interieur (25 pandsoorten), Lden-kaart, lagenplan, carillon/uurslag, galm: allemaal weg.
5. Stadion/voetbalgeluid (31 klanken + regels) afwezig; wedstrijdmuziek alleen als radiozender.
6. Stings en UI-taal: 21 missie-klanken, 29 UI-klanken, 17 wereld-foley, minigame-foley vrijwel weg.
7. Stemmen: ±830 clips (hints, jobs, sms, atc, dayroutine, loopbaan) zonder aanroeper.
8. Duif-modus 110 regels tegen 1.941 + gids/hints: geen missie, zwerm, meeuw, save; 2 van 6 plekken.
9. Natuur: eenden, zwanen, reigers, zeehonden, grachtvissen; ambient treinen; decorheli/ballonnen; wolkenschaduw; boomwind; waterplekken (12 soorten).
10. Voertuig- en watergeluid van anderen (verkeersstemmen, zeil/peddels, rem, schraap), fx3d (slipsporen, rook, puin), visboek-scherm, dagstaat bij bed.

## Herstelpakketten

| # | Pakket | JS-bronnen | Godot-doel | Omvang |
|---|---|---|---|---|
| 1 | Geluidsaansluitingen repareren | sfx/foley, ambience, linkups, cutscenesfx | Gde.Game/Main.Hud.cs, Main.Modules.cs (AudioPlaces), Cutscenes | S |
| 2 | Radio compleet (te voet, aan/uit, wiel, kaart, save, voertuigzender, samen, verhaalnieuws) | radio*.js, audio/radio.js | Gde.Game/Audio (Radio), Ui, data-src/audio | L |
| 3 | SFX-tabel en stings | sfx/sfxmap, haken, stingen, missiebank, uibank, uitaal, worldbank, minigamefoley, fxbank | Audio/Pure (AudioCues, Synth of gerenderde ogg's) | L |
| 4 | Omgevingsklank | sfx/lagenplan, streekklank, wijkklank, binnenklank, omgevingsgeluid, sfxfeel | Audio/AudioDirector.Ambience + Pure | M |
| 5 | Stadiongeluid | sfx/arenabank, arenasound, footballmusic | Audio (nieuw partial), Football-events | M |
| 6 | Sfeerlaag | ambience*.js | nieuwe map Gde.Game/Ambience (of Baker) | L |
| 7 | Stemmen aansluiten (hints, jobs, sms, atc, dayroutine) | speech.js, betrokken spelmodules | Phone, SideJobs, Craft/AtcSystem (overlap met andere delen) | M |
| 8 | Duif-modus | pigeon*.js, birds.js | Craft/PigeonSystem, City/BirdView | L |
| 9 | Wild en water-dieren, visboek-scherm, vismodellen, dierenhoek-upgrades | wildlife, dierenregister/bezit, visboekui, fishmodels | Simulation/Countryside, Game/Countryside, Menu | M |
| 10 | Lucht, weer, nacht, water | skyprops*, cloudshadow, nightrules, treewind*, waterplekken*, ambienttrains, fx3d | Atmosphere, shaders, Transit, Baker | L |
| 11 | Voertuig- en watergeluid | audio/vehiclevoices, water, remgeluid, cutstil, cutmix | Audio/AudioDirector.Vehicle | M |
| 12 | Dagstaat bij bed | dagstaatbed, dagmetingbron | Simulation/Economy, Ui | S |

Niet nagegaan: niets gedraaid of beluisterd; oordelen met ? alleen op naam/kop. "±105 bereikbaar" is een schatting uit de ontbrekende parameters.
