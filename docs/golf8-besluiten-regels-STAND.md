# golf8-besluiten-regels: stand (13-12)

Besluiten 7 t/m 15 en 17 t/m 19 uit docs/BESLUITEN-NODIG-13-12.md (alles met ja goedgekeurd). Branch golf8-besluiten-regels, gebouwd op integratie-0.73. Commithashes: zie `git log --oneline` (onderwerp noemt het besluit).

| Besluit | Stand | Test |
|---|---|---|
| 7 | Niets gebouwd, alleen genoteerd: tot twee sterren bij een schot is niet gedaan. | n.v.t. |
| 8 | Gedaan: `verzoekBlok(world, slot)` in coopmissie.js en multiplayerwedstrijd.js telt voor een gast alleen zijn eigen `coopWanted`. | coopmissie_test, coopcheck434_test, eerste_uren_gast_test (gastgevallen) |
| 9 | Vastgelegd: de stemming bestond al; ADR 0069 kreeg een aanvulling, geen aparte hostregel. | multiplayerkick_test |
| 10 | Gedaan: in het vliegtuig is Y uitstappen (F), het roer blijft op de D-pad; docs herbouwd. | pad_extra_test, controller_ingame_audit |
| 11 | Gedaan: politieauto, bus en ambulance voor elke speler; verhaalstap overslaan als groepsstem (`verhaalstap`); groepsbonus boven de norm (`normVoorGroep`). NIET gedaan: de vijf DEELS_KEUZE-activiteiten (safehuis, geheimen, wandeling, snackketen, evenementen) staan nog als alleen-host in de audit. | coopbestuur_test, vehicleregister_test, coopvoertuig_status_test, samenstem_test, groepsbonus_norm_test |
| 12/13 | Gedaan: terugdraaien binnen 60 s voor kapper, kleding en wapens (munitie telt mee); prestaties pas na de termijn. | purchaseundo_test (57 stappen) |
| 14 | Gedaan: LT+A herhaalt de laatste actie, LT+Y wisselt snel naar een eigen voertuig. Gat: voor een gast in Samen spelen werkt LT+Y niet (Y blijft uitstappen); een wens-issue is nog niet aangemaakt. | padcombo_test, pad_extra_test |
| 15 | Gedaan: tabellen in economy.js verdubbeld (ring 500/300/160/60, Hogelandrit 200/300/400, drift 50/120/240), prijzen ongemoeid. De Hogelandrit krijgt in de economiesim een eigen plafond van 3.600 per uur (norm 3.000) met reden. | racebeloning_test, economie_bronnen_test |
| 17 | Gedaan: zelf getekende kartbaan bij Zernike (`ontwerp: 1`, ca. 530 m, op open terrein gemeten op de gebouwde wereld: minstens 38 m van gebouw, weg en water). Geen echte baan geclaimd. Samen spelen: kaartdata, elke speler heeft hem in zijn eigen spel; kart-voortgang is per speler. | sportplekken_test |
| 18 | Gedaan: padelparken zonder echte kooi (en Wagenborgen met afwijkende vlakken) hebben twee banen van 20 x 10, `geschat: 1`. | sportplekken_test |
| 19 | Gedaan: Eelde en Losdorp negen korte holes in een slang van 3 x 3, `geschat: 1`. | sportplekken_test |

Bouwen: `node scripts/world/build_sportplekken.mjs` (`--check` pint het bestand). Nog niet in beeld gezien: de kartbaan, de padelbanen en de golfholes zijn niet in Electron bekeken.

Bekend en niet van deze branch: eerste_uren_gast_test faalt op de lengte van MISSIE_TEKST.hostStartVooruit; sidejobcontext_test faalt op een regex rond startJob (beide al zo op integratie-0.73).
