# Samen spelen: audit "niets alleen voor de host" (13-12)

Besluit eigenaar 13-12 (dwingend): er mag NIETS zijn wat alleen de host kan; elke speler is gelijkwaardig; het enige wat de host meer mag is spelers kicken ([AGENTS.md](../AGENTS.md), "Multiplayer bij ontwerp"). Tijd, reizen, slapen, laden, cheats en pauzeren zijn gezamenlijke keuzes. Het gezocht-niveau is per speler (`coopgezocht.js`, al zo).

**Hoe gemeten.** Twee bronnen, beide door `scripts/coop/hostonly_scan.mjs` gelezen: de registers (`coopstatus.js`: alles wat niet "werkt" is, met de route uit `DEELS_KEUZE`; `coopgast.js` `GAST_REGELS`: nee en deels) en de code in `game/js` (rolcontroles `coopRole === 'client'`/`'host'`, zinnen "alleen de host / de gastheer / wie het spel opende", markeringen host-only). De test `scripts/coop/hostonly_audit_test.mjs` (in `scripts/coop/`) laat falen zodra een NIEUW pad bijkomt dat niet in `scripts/coop/hostonly_baseline.json` en in dit document staat. Een pad bewust toevoegen kan alleen met een bevinding hieronder en een issue; oplossen is beter: maak het voor iedereen.

**Wat al gelijkwaardig is** (geen bevinding): winkelen voor jezelf (kleding, eten, automaten), de telefoon en nieuwsticker, hengelen, boeren, wapens en schade vanuit je eigen lichaam, de meeste bijbanen en wedstrijden (`coopbijbaan.js`, `multiplayerwedstrijd.js`), gezocht per speler, cheats en de moeilijkheid via een gezamenlijke stemming die ook een gast kan starten (`coopgroep.js groepAkkoord`: `coopStemVerzoek`), slapen via dezelfde stemming, beloning en voortgang per speler (#429), tijd en reizen springen de klok niet voor anderen.

## Bevindingen

Elke bevinding heeft een issue (`bug`, `impact-hoog`) met de overdracht aan de pakket-squad die het onderdeel kent. Status 13-12: allemaal open; hieronder wat in de eigen scope van pakket 15 ligt.

| Bevinding | Wat alleen de host kan | Issue |
|---|---|---|
| Kopen en verkopen van voertuigen, wapens, tuning en lak | `shops.js` (693, 718, 731, 760, 863), `garages.js` 338, `ownedvehicles.js` 528; regel `voertuig-kopen` = nee | #1560 |
| Veilig huis en thuis | de deur, kamer, slapen, kleren, voertuigen, onderduiken (safehuis, thuis); inbreken sluit hierop aan (#1401) | #1561 |
| Gesprekken | praten met voorbijgangers en personages (regel `gesprekken` = nee) | #1562 |
| Reizen en toestellen | de E bij een halte (`fasttravel.js`), kaartteleport (`mapview.js`), vluchtdienst, vaardienst, vliegschool, hogelandrit | #1563 |
| Activiteiten en minigames | geheimen, wandeling, snackketen, evenementen: opgelost in golf11 (`GAST_ACTIVITEITEN`, `hostonly_gelijk_test.mjs`); foodtruck (opgelost in v077-s-host2: een gast doet zijn eigen dienst, `fjordgast.js`). Kermis, drift, waterski, racers, fierljep, koe, skûtsje en heli staan in het register op werkt (golf2 p22a en p22b) | #1564 |
| Kermis, drift, waterski, hogelandrit | opgelost: kermis, drift en waterski werken per speler (register werkt); botsauto's en eigen voertuigen met physics in de wereld van wie het spel opende waren de oorzaak (#1564, #1559) | #1581 |
| Racers (De Fjord) | opgelost (golf2 p22a): een eigen wagen per speler, test `scripts/coop/racers_gast_tcp_test.mjs` | #1582 |
| Fierljeppen en koe-uitdaging | opgelost (golf2 p22b): de hub draait per speler (`gastTick`), zie COOP-GAST.md | #1583 |
| Skûtsje-duel | opgelost (golf2 p22b): een eigen skûtsje met eigen physics per speler, de brug via de host | #1585 |
| Heli-uitdaging en vliegschool | opgelost (golf2 p22a): de heli staat op werkt in het register (`heliringwedstrijd.js`); de lessen blijven voor wie het spel opende, met meerijden als passagier (TOELICHTING) | #1586 |
| Missiestappen en voertuigrollen | trein en boot (nee), blast en stunt (deels), politieauto, trein, ballonbrander, bus- en lijndienst, een opdracht via de telefoon, filmpje overslaan | #1565 |
| Interface voor laden, overdragen en bewaren | een laad-stemming starten (`pausemenu.js`, `saveslotsui.js`: alleen host), overdragen aanbieden (`coophostwisselnet.js`: "Alleen wie het spel opende kan het overdragen") | #1566 |

Opgelost in deze ronde: de figuur van een speler ging bij een hostwissel verloren (de nieuwe host gaf een andere figuur, een speler die zichzelf was kreeg een verhaalfiguur); nu houdt iedereen zijn figuur (`coopnet.js huidigeFiguur`, test `scripts/coop/figuur_net_test.mjs`, #1502). Dat is geen host-only-pad maar een gelijkwaardigheidsfout bij de wissel.

Beoordeeld 15-12 (integratie 0.74): `multiplayervoorspel.js` kreeg twee rolcontroles (`coopRole !== 'client'`, #1697, het voertuig van een gast voorspeld). Dat is geen host-only-recht maar het omgekeerde: de gast voorspelt zijn eigen voertuig, de host rijdt het gewoon en beslist niets extra. Baseline bijgewerkt.

Beoordeeld 16-12 (integratie 0.74): `breakables.js` `footKicks` kreeg een rolcontrole (`coopRole === 'client'`, #1661). Dat is geen host-only-recht maar ontdubbeling: een gast telt de schoppen van de andere spelers niet zelf, want die schoppen op hun eigen machine en het breekbericht komt al binnen; elke speler schopt zijn eigen props.

Beoordeeld 19-12 (integratie 0.74, v077-b-workers): `story.js` kreeg een rolcontrole (`coopRole === 'client' && coopOpeningOverslaan`, #1709). Dat is geen host-only-recht maar een keuze per speler: een gast die in de wachtkamer 'opening overslaan' koos ziet zijn eigen kopie van de opening niet. De opening van de gezamenlijke wereld valt pas weg als iedereen overslaat (`openingVoorIedereenOver`), dus ook de host beslist daar niets alleen. Baseline bijgewerkt.

Beoordeeld 25-12 (integratie 0.72): `pausemenu.js` (Nu) en `todoui.js` kregen elk een rolcontrole om bij een gast te tonen van wie het verhaal is, en `story.js` om bij een gezamenlijke missie het overslaan goed te tellen. Geen van de drie geeft de host een extra recht: twee zijn alleen weergave, de derde volgt de bestaande gezamenlijke keuze. Baseline bijgewerkt.

Beoordeeld 26-12 (#1431): `home.js` `lobbyDoorFirst` kreeg een rolcontrole (`coopRole === 'client'`). Dat is geen nieuw host-only-recht: een gast heeft de deurhandeling al niet (#1561), dus zijn E blijft bij het voertuig naast hem in plaats van niets te doen.

Beoordeeld 26-12 (#1565, boeren): een gast kon zijn oogst niet laten afleveren en een gekocht veld niet met de gele knop oogsten (`boerderijui.js`, `bezitvelden.js`); een volle schuur zette het boeren vast. Beide zijn alleen eigen opslag en eigen geld, dus nu voor iedereen gelijk. De ene rolcontrole die bleef (`boerderijui.js`) kiest alleen de uitlegtekst.

## Zo blijft het schoon

- Nieuwe missie, bijbaan, minigame of functie: eerst de Samen-spelen-regel (AGENTS.md); is het "alleen host", dan is dat een bug, geen keuze.
- Een nieuwe rolcontrole of zin "alleen de host" laat `hostonly_audit_test.mjs` falen. Lost de wijziging juist een pad op, dan daalt een teller: draai `node scripts/coop/hostonly_scan.mjs --schrijf` en commit de baseline in dezelfde commit.
- De test hoort bij de lichte fase (`scripts/coop/*_test.mjs`).

## Gegenereerd

<!-- hostonly:begin (gegenereerd door scripts/coop/hostonly_scan.mjs --schrijf) -->

| Register | Onderdeel | Stand |
|---|---|---|
| activiteit | safehuis | deels (lokaal) |
| activiteit | thuis | deels (lokaal) |
| minigame | duif | deels |
| regel | bijbanen | deels |
| regel | eigen-voertuig | deels |
| regel | minigames | deels |
| regel | missies | deels |
| regel | moeilijkheid | deels |
| regel | sturen | deels |
| voertuig | trein | deels |

Code: 122 bestanden in game/js met een rolcontrole, een "alleen de host"-zin of een host-only-markering (190 rolcontroles, 34 zinnen, 52 markeringen). Per bestand: scripts/coop/hostonly_baseline.json.

<!-- hostonly:end -->

3 nieuwe rolcontroles bij integratie-0.74 (#1697): `multiplayervoorspel.js` (2) en `coopclient.js` (1) kiezen alleen of de gast zijn eigen lopen voorspelt; het is geen hostrecht en geen privilege, elke gast doet het voor zichzelf.

1 nieuwe rolcontrole in `multiplayervoorspel.js` (#1697, `eigenVoertuigStand`): ook die kiest alleen of de gast zijn eigen voertuig vooruit tekent; geen hostrecht, elke gast doet het voor zichzelf.
