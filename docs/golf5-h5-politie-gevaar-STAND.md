# golf5-h5-politie-gevaar: stand

Branch `golf5-h5-politie-gevaar`, afgetakt van `integratie-0.73` (bf627278e). Bron: audit npc-verkeer, pakket A en B (LEESWERK: elke bevinding eerst in de code gecontroleerd). Niets is gespeeld, niets gemeten.

## GEDAAN

| Wat | Bestanden | Test | Commit |
|---|---|---|---|
| Agent op jacht loopt naar de laatst geziene plek met een route, geen burgerroutine (winkel, bank, binnengaan) | `game/js/pedroutes.js` (copDuty, destFor, arrive), `game/js/police/copfoot.js` | `scripts/pursuit_sim_test.mjs`, `scripts/politie_gevaar_test.mjs` | 4f9c0ad93 |
| Seek via de routeplanner als gebouw of water de rechte lijn dichthoudt | `game/js/pedestrians.js` (case 'seek') | idem | 4f9c0ad93 |
| Greep zonder geweld (1,2 s struikelen, afkoeltijd 6 s), sprintadem tijdens gezocht (4,5 s, daarna 4,2 m/s) | `game/js/police/copfoot.js`, `game/js/player.js`, `pedestrians.js` | `pursuit_sim_test.mjs` (footChase) | 4f9c0ad93 |
| Politieboot vraagt een zichtlijn | `game/js/police.js` (anyUnitSees) | `politie_gevaar_test.mjs` (bronscan, boatSees) | 4f9c0ad93 |
| Schoten van gasten laten voetgangers schrikken; richtende gast laat voetgangers vluchten; gast te voet wordt gegroet | `game/js/gevaarlijst.js`, `pedestrians.js` (gatherEvents, aiming, greetGuests) | `politie_gevaar_test.mjs` | 8033fbe6a |
| Verkeer merkt schoten en knallen: gas (6 s x1,5) of wegduiken (4 s stil), vast per auto, via `reactSeated` | `game/js/vehicle/shotreact.js`, `occupants.js`, `vehicle/traffic.js` | `politie_gevaar_test.mjs` | 8033fbe6a |
| `maintainPedestrians` haalt niemand weg rond een verre gast (afstand tot dichtstbijzijnde focus) | `game/js/coopfoci.js` (pedStaysNear), `streetpopulation.js` | `politie_gevaar_test.mjs` | 8033fbe6a |
| Evenementpubliek buiten het wandelaarsbudget, niet opgeruimd als overschot, los na afloop | `game/js/evenementenlive.js` (crowdReleased), `pedestrians.js` | `politie_gevaar_test.mjs` | 8033fbe6a |
| Opstaan na aanrijding vlucht voor de dader; film en angry kijken naar de dichtstbijzijnde speler; diefstal door een gast | `game/js/gevaarlijst.js`, `pedestrians.js` | `politie_gevaar_test.mjs` | bb64b75fc |
| Beeldscenes `h5-agent-loopt-naar-laatst-gezien`, `h5-verre-gast-straat-blijft` | `scripts/beeld/scenes.json` | niet gedraaid | zie git log |
| Issue getuigenvoorstel (label eigenaar) | #1680 | n.v.t. | n.v.t. |

Changelogregels staan onder `[Unreleased]` (drie regels, golf5-h5).

## BEZIG

Niets.

## VOLGENDE STAPPEN

1. Voetgangers vluchten niet de rijbaan op en het verkeer remt voor mensen op de rijbaan (audit 3). `pedestrians.js` (`flee`, `steerClear`), `vehicle/traffic.js` (`walkerAheadLimit`). Test: pure paniek-sim, nul doden door AI-verkeer.
2. Dieren schrikken van schoten (audit 13): `wildlife.js`, `provinceanimals.js`, `countrylife.js`, lezen dezelfde `gatherEvents`-lijst. Test: pure test op de vluchtkeuze per soort.
3. Decorpubliek (`crowd.js`, `worldlife.js`) wordt echte vluchters bij een gevaargebeurtenis (audit 8, eerste stap). Grotere stap (instanced tekening).
4. Vluchtsnelheid hoger voor de eerste 3 s (audit 20): `pedestrians.js` FLEE_SPEED, sprintdrempel animstate.
5. Greep en struikeling voor een gast als doelwit: nu alleen op het lichaam waarop `applyGrab` schrijft (de speler zelf). De gast simuleert zijn eigen lichaam; een bericht of de snapshot is nodig voor de struikeling van een gast (`coopnet.js`, gedeeld bestand).
6. Verkeer: derde reactie (uitstappen en wegrennen, `ejectDriver`) uit audit 4.

## BESLUITEN EN VALKUILEN

- Niet gemeten: fps en GPU. De nieuwe lussen zijn klein (`bronnenVan` per frame is een lijst van het aantal spelers; `straightBlocked` hoogstens elke 0,5 s per agent in seek; `shotAlarm` loopt eenmaal per schot over de voertuigen).
- Niet in beeld bekeken: alles. De twee beeldscenes zijn niet gedraaid (geen Electron).
- Het getuigenvoorstel (tot twee sterren bij een schot) is NIET gebouwd (besluit eigenaar "niet te snel politie"): issue #1680.
- Agenten in `seek` zien je alleen met zichtlijn (`_sees`), dus de route-in-seek geldt vooral bij water of een lange omweg; de gebouwen-omweg loopt via `wander` naar de laatst geziene plek. Dit is zo gelaten.
- `copDuty` geldt ook voor agenten zonder `anchor` terwijl `world.police.searching` niet aan staat. In de zoekfase blijft de oude waypointlus (binnen de zoekcirkel) staan.
- Een agent zonder jacht (wanted 0) kreeg ook geen binnengaan, bank of etalage meer: `arrive` en de routestops slaan agenten over. Een agent loopt dan hooguit rond; politie.js roept hem terug.
- Greep: `grabMinSpeed` 3,6 (boven het arrestatietempo van 3,4), struikelen 1,2 s op 40% van 3,0 m/s: daarna houdt de bestaande arrestatieregel (police.js) hem aan. Afstemmen na een speelsessie.
- Gast-schoten gebruiken `world.coopWapens[slot].teller` (coopwapen.js); de eerste blik op een gast telt niet mee. Een gast-diefstal slaat eigen, opdracht- en verhaalvoertuigen over (`EIGEN` in gevaarlijst.js); een gast kan geen bezette auto afpakken (weigerReden: 'bezet'), dus 'hadDriver' is altijd false.
- `world.coopFigures`/`coopWapens` bestaan alleen bij de host; een gast zelf draait `updatePedestrians` niet (zie memory coop-vrijdag-r51).
- Gedeelde bestanden aangeraakt met kleine wijzigingen: `pedestrians.js` (golf4-g2-npc raakte dezelfde bestanden: de greetGuests-functie staat bewust onderaan en de bestaande `greetWalkingPlayer` is ongewijzigd), `CHANGELOG.md`, `scripts/beeld/scenes.json`. `coopnet.js`, `scene3d.js`, `main.js`, `coop_coverage.json` zijn niet aangeraakt.
- Geen nieuwe gesproken tekst, dus geen `tts_jobs_golf5-h5-politie-gevaar.json`. De melding "Een agent grijpt je vast: je struikelt." is alleen tekst op het scherm.
