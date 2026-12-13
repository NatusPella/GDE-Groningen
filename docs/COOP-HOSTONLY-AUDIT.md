# Samen spelen: audit "niets alleen voor de host" (13-12)

Besluit eigenaar 13-12 (dwingend): er mag NIETS zijn wat alleen de host kan; elke speler is gelijkwaardig; het enige wat de host meer mag is spelers kicken ([AGENTS.md](../AGENTS.md), "Multiplayer bij ontwerp"). Tijd, reizen, slapen, laden, cheats en pauzeren zijn gezamenlijke keuzes. Het gezocht-niveau is per speler (`coopgezocht.js`, al zo).

**Hoe gemeten.** Twee bronnen, beide door `scripts/coop/hostonly_scan.mjs` gelezen: de registers (`coopstatus.js`: alles wat niet "werkt" is, met de route uit `DEELS_KEUZE`; `coopgast.js` `GAST_REGELS`: nee en deels) en de code in `game/js` (rolcontroles `coopRole === 'client'`/`'host'`, zinnen "alleen de host / de gastheer / wie het spel opende", markeringen host-only). De test `scripts/coop/hostonly_audit_test.mjs` (in `scripts/coop/`) laat falen zodra een NIEUW pad bijkomt dat niet in `scripts/coop/hostonly_baseline.json` en in dit document staat. Een pad bewust toevoegen kan alleen met een bevinding hieronder en een issue; oplossen is beter: maak het voor iedereen.

**Wat al gelijkwaardig is** (geen bevinding): winkelen voor jezelf (kleding, eten, automaten), de telefoon en nieuwsticker, hengelen, boeren, wapens en schade vanuit je eigen lichaam, de meeste bijbanen en wedstrijden (`coopbijbaan.js`, `multiplayerwedstrijd.js`), gezocht per speler, cheats en de moeilijkheid via een gezamenlijke stemming die ook een gast kan starten (`coopgroep.js groepAkkoord`: `coopStemVerzoek`), slapen via dezelfde stemming, beloning en voortgang per speler (#429), tijd en reizen springen de klok niet voor anderen.

## Bevindingen

Elke bevinding heeft een issue (`bug`, `impact-hoog`) met de overdracht aan de pakket-squad die het onderdeel kent. Status 13-12: allemaal open; hieronder wat in de eigen scope van pakket 15 ligt.

| Bevinding | Wat alleen de host kan | Issue |
|---|---|---|
| Kopen en verkopen van voertuigen, wapens, tuning en lak | `shops.js` (693, 718, 731, 760, 863), `garages.js` 338, `ownedvehicles.js` 528; regel `voertuig-kopen`. Opgelost 13-12: voertuigen, boten, heli's en wapens kopen en verkopen voor een gast (eigen garage, kopie bij de host, test `scripts/coop/gastbezit_test.mjs`); tuning, lak en huren in een werkplaats staan nog open | #1560 |
| Veilig huis en thuis | de deur, kamer, slapen, kleren, voertuigen, onderduiken (safehuis, thuis); inbreken sluit hierop aan (#1401). Deels opgelost 13-12: de deur (kopen, kleren, slapen en onderduiken via de stemming) werkt voor een gast; de kamer, de garage en bezoek bij een medespeler staan nog open | #1561 |
| Gesprekken | praten met voorbijgangers en personages (regel `gesprekken`; opgelost 13-12: er bestaat geen gesprek dat alleen de host kan voeren, het register zei het verkeerd, nu ja) | #1562 |
| Reizen en toestellen | de E bij een halte (`fasttravel.js`; deels opgelost 13-12: bushalte en taxistandplaats werken voor een gast, de kaartautomaat van de trein nog niet), kaartteleport (`mapview.js`, een cheat), vluchtdienst, vaardienst, vliegschool, hogelandrit (eigen toestel voor een gast: nog open) | #1563 |
| Activiteiten en minigames | geheimen, wandeling, snackketen, evenementen (host-only); kermis, drift, waterski, racers, fierljep, koe, skutsje, heli (nee); foodtruck (deels) | #1564 |
| Missiestappen en voertuigrollen | trein en boot (nee), blast en stunt (deels), politieauto, trein, ballonbrander, bus- en lijndienst, een opdracht via de telefoon, filmpje overslaan | #1565 |
| Interface voor laden, overdragen en bewaren | een laad-stemming starten (opgelost 13-12: een gast stelt het ook voor, knop "Stel voor aan iedereen"), overdragen (een gast vraagt de host via de spelerslijst, `vraagOverdracht`; de host beslist), bewaren als gast blijft zijn eigen verdiensten (docs/COOP-OPSLAAN.md, bewust) | #1566 |

Opgelost in deze ronde: de figuur van een speler ging bij een hostwissel verloren (de nieuwe host gaf een andere figuur, een speler die zichzelf was kreeg een verhaalfiguur); nu houdt iedereen zijn figuur (`coopnet.js huidigeFiguur`, test `scripts/coop/figuur_net_test.mjs`, #1502). Dat is geen host-only-pad maar een gelijkwaardigheidsfout bij de wissel.

## Zo blijft het schoon

- Nieuwe missie, bijbaan, minigame of functie: eerst de Samen-spelen-regel (AGENTS.md); is het "alleen host", dan is dat een bug, geen keuze.
- Een nieuwe rolcontrole of zin "alleen de host" laat `hostonly_audit_test.mjs` falen. Lost de wijziging juist een pad op, dan daalt een teller: draai `node scripts/coop/hostonly_scan.mjs --schrijf` en commit de baseline in dezelfde commit.
- De test hoort bij de lichte fase (`scripts/coop/*_test.mjs`).

## Gegenereerd

<!-- hostonly:begin (gegenereerd door scripts/coop/hostonly_scan.mjs --schrijf) -->

| Register | Onderdeel | Stand |
|---|---|---|
| activiteit | drift | nee |
| activiteit | evenementen | deels (host-only) |
| activiteit | geheimen | deels (host-only) |
| activiteit | hogelandrit | nee |
| activiteit | kermis | nee |
| activiteit | safehuis | deels (lokaal) |
| activiteit | snackketen | deels (host-only) |
| activiteit | thuis | deels (lokaal) |
| activiteit | vaardienst | deels (host-only) |
| activiteit | vliegschool | nee |
| activiteit | vluchtdienst | deels (host-only) |
| activiteit | voetbaltraining | deels (lokaal) |
| activiteit | wandeling | deels (host-only) |
| activiteit | waterski | nee |
| minigame | duif | deels |
| minigame | heli | nee |
| minigame | kermis | nee |
| minigame | pg_fierljep | nee |
| minigame | pg_foodtruck | deels |
| minigame | pg_koe | nee |
| minigame | pg_skutsje | nee |
| minigame | racers | nee |
| missie | boat | nee |
| missie | stunt | deels |
| regel | bijbanen | deels |
| regel | eigen-voertuig | deels |
| regel | minigames | deels |
| regel | missies | deels |
| regel | moeilijkheid | deels |
| regel | sturen | deels |
| regel | voertuig-kopen | deels |
| stap | blast | deels |
| stap | train | nee |
| voertuig | ballon | deels |
| voertuig | politie | deels |
| voertuig | trein | deels |

Code: 104 bestanden in game/js met een rolcontrole, een "alleen de host"-zin of een host-only-markering (151 rolcontroles, 35 zinnen, 48 markeringen). Per bestand: scripts/coop/hostonly_baseline.json.

<!-- hostonly:end -->
