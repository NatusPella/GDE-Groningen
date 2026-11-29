# Bugtriage 29-11: cluster missies-logica

Branch `triage-missies-logica-29-11` vanaf origin/main (4a5981300). Alle genoemde tests zijn op die stand gedraaid en slagen.
Niets in beeld of geluid bekeken door deze ronde; waar een beeldcontrole nog ontbreekt staat dat erbij.

| Issue | Oordeel | Bewijs / reden |
|---|---|---|
| #1342 pinautomaat-busje | open (code klaar, geen beeld) | `pinnen_aanhanger_test` 7/7. De garagepijl is nooit in Electron gezien; een gast ziet de aanhanger nog niet (Samen spelen). |
| #1299 restlijst fable-ronde | open (verzamelissue) | Punt 2, 5 tot 10, 15 tot 18 staan op main met tests (zie #1294 tot #1296, #1285, #1297). Open: 1, 3, 4 (beeld en playtest), 11 en 12 (#1016, #1292), 13 (zie #1298), 14 (#1287). |
| #1298 holle tests | open, grotendeels gedaan | `guestsave_behavior_test` 8/8, `pvpvertraging_test` (echte ClientSession), `savemigrate_fuzz_test` 4640/4640, `threeskip_test`. Open: `politie_dichtheid_test` koppeling in `police.js` blijft bronregex (`trySpawnPolice` is niet los aan te roepen zonder wereld met wegen; `country_vehicles_test` draait `updatePolice` wel) en de ca. 45 andere tests die bronbestanden als tekst lezen. |
| #1297 tijd en invoer | open, hertest weg | `remap_modifier_test`, `holdlatch_dt_test`, `pad_wegval_test` 3/3, `safehuis_slaapdag_test` 6/6. Open: vermoeden 2 (een missie die de klok meer dan 4 uur terugzet telt als nacht) is een ontwerpkeuze; de dag blijft begrensd door de verhaalgrenzen. |
| #1296 geld en politie | open, hertest weg | `pandinruil_test` 10/10, `cashvan_dader_test`, `crime_warmte_test`, `coopbestuur_test` 26 groepen. Open: vermoeden 2 (gast die de geldwagen opblies kan de zak niet oprapen; in `docs/COOP-GAST.md` als bewuste regel vastgelegd, een beloning per speler vraagt een netbericht). |
| #1295 opslag | opgelost-bewezen, dicht | `opslag_dood_test` 22/22, `opslag_rondgang_test` 6/6, `oudmigratie_modes_test` 3/3, `compat_saves_test` 74/74, `saveveilig_test`, `saveveilig_laatstegoed_test`. Vermoeden 3 (copyNewerLegacy) is bewust zo uit #590. |
| #1294 missielogica | opgelost-bewezen, dicht | `mission_chase_release_test`, `mission_checkpoint_tags_test`, `missioncheckpoint_test` 71/71. Bijbanen, races en heist waren nooit onderdeel van de vondsten. |
| #1285 kogel en dt | opgelost-bewezen, dicht | `kogel_treffer_test` (30 fps en gast op hoogte), `framedecay_test`, `pendingswing_cancel_test`, `taxi_zonderweg_test`. |
| #1033 heli-missie | open | `heli_missie_test` 95/95, `heli_hover_test` 22 (vandaag, #1377). Open: de vangst boven de Dollard in M12 niet in beeld; ontwerpvragen: stap gaat na 10 s over als het helidek bezet blijft (`updateHeliStage`, bewust fail-open), politie tijdens de vlucht. |
| #1025 duivenspot | open | `pigeonguide_test` ok. Open: de ingesproken regel noemt W/S en Shift (nieuwe opname nodig, coordinator), controller en Rustig drukwerk. |
| #1023 meerijden op auto | opgelost-bewezen, dicht | `perchrijden_test` 20/20 plus meting in het spel (53 m op een rijdende taxi, 24-11). |
| #1020 taxi door gebouw | open (niet te reproduceren) | `ridepath_test` 6/6, `ritpad_test` 24/24, `filmauto_voetganger_test` 9/9. 160 metingen in het spel: nooit in een gebouw. Eén route in `taxirit_wereld_audit` loopt door een gebouw (de wegpunten zelf, data). `taxirit_wereld_audit` nu niet opnieuw gedraaid (wereldjunction nodig). |
| #1018 fiets uit stalling | open | `rideprops_test` 3/3, `fietsschade_test` 3/3. Open: omgeduwde fiets niet in beeld, een vierde rekfiets naast een gepakte stapte niet op (niet onderzocht). Opmerking: de Samen-spelen-haak (`main.js`, `rijProp: rideProp`) gebruikt niet `rideFirstFree`, dus een gast krijgt geen buurfiets als de claim mislukt. |
| #958 klimmen uit water | open, hertest blijft | `zwemklim_test` 22 controles; audit 24-11: 0 slechte plekken. Wacht op een korte hertest langs een tweede kade. |
| #990 kaartontdekking | open | `kaartontdekking_test` 46/46, `kaartonthulling_test` 15, `gebieden_test` 52/52. Open: de visuele fouten uit hertest 3 (grof gepixeld vlak west van de stad, harde rechte snede in de onthulde wig; het masker is 80 m per pixel in `mapview.js` `DISCOVERY_RES_M`), plus geluid op de minimap. Beeldwerk, niet gezien. |

Geen codewijzigingen in deze ronde: alles wat repareerbaar was stond al op main.
