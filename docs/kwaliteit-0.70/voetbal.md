# Kwaliteitsronde 0.70: voetbal (scorekaart, fase 1)

Hoort bij #1460. Systeem: de voetbalcarrière en de wedstrijden zelf (besturing, balfysica, AI, camera, presentatie, voortgang, menu's). Branch `kw-voetbal-09-12`, gemeten op 09-12 met de JS van deze branch en de gestagede wereld van `kw-verhaal` (zelfde dag).

**Hoe gemeten.** Eén Electron-run met een slot (`--audio-graph`, de audiotap, 1920x1080, wegwerpprofiel, carrière in een opslag in het geheugen) met eigen scènes (`.scr/kw_scenes.js`, niet in git): de echte ingang (lopen naar de spelerspoort, E, de wedstrijdkaart), een hele wedstrijd 5 tegen 5 *zonder iets over te slaan* (fasen, frametijden, geluid, rust, einde, terug in de wereld), stoppen halverwege bij 11 tegen 11, alle zeven tabbladen van de carrière en een carrièrewedstrijd op een sportpark (Winsum). Daarnaast alle 45 voetbaltests (groen), `voetbal_botsim` (100 wedstrijden, 5 tegen 5 en 11 tegen 11), `voetbal_carriere_sim` (drie seizoenen, drie strategieën) en twee eigen balansmetingen (vorming tegen vorming, maatjes tegen tegenstander per moeilijkheid).

**Machine.** Drie Electron-instanties van andere agents liepen tegelijk; de fps-cijfers zijn dus een ondergrens, geen exclusieve meting.

## Cijfers

| Punt | Cijfer | Bewijs |
|---|---|---|
| (a) Beeld | **3** | De tv-laag is sterk: wedstrijdkaart, opstelling met formatieveld, rust- en eindverslag met statistiek, scorebord, radar, ondertitels van het commentaar (beelden 02, 04, 07, 09, 12). Het sportpark in Winsum met tijdelijk veld, banken, publiek langs de lijn en reclameborden leest goed (08). Maar: tegenstanders op 30 m zijn poppetjes van een paar pixels, het publiek in de Euroborg is een veld van losse blokjes zonder tribunegevoel, en tot deze ronde stond er bij 11 tegen 11 een tweede paar doelen achter de echte (06), stond "Tammo · jij" terwijl je als Tessa speelt (02) en zei de uitslag "Missie mislukt" (05). |
| (b) Geluid | **3** | In één wedstrijd: 31 fluitsignalen, 76 trappen, 25 keeperacties, net, paal, publiek (gejuich, zucht, spreekkoor), 40 ingesproken commentaarregels van twee commentatoren, geen clipping (max. piek 0,61, 0 blokken op 1,0), nooit stil. Maar: tijdens de wedstrijd gingen er **5.276 treinhoorn-gebeurtenissen** in de geluidsrij (zes treinen bij haltes kilometers verderop, elk elke 0,4 s; bij de Euroborg zelf niet hoorbaar, wel bij die haltes, zie probleem 2 en #1467). Muziek tijdens het spel kwam niet als mediabestand voorbij (alleen bij het einde: Tegenwind); niet vastgesteld of de wedstrijdmuziek speelt. |
| (c) Flow, softlock-vrij | **4** | Hele wedstrijd: intro 9 s, aftrap, 12 herstarts, 2 doelpunten, rust 10 s, tweede helft, eind 12 s, terug in de wereld na 324 s; de speler loopt meteen weer (4,5 m in 1,5 s), geen camera-override, niet gepauzeerd. Stoppen met Escape geeft "Stoppen?" (Doorgaan/Stoppen), daarna terug bij de poort en een herstart werkt. Carrièrewedstrijd: start, rust, eind, banner, geld (+€35), stand en ronde bijgewerkt. Botsim: 0 vastlopers, 0 NaN in 200 wedstrijden. Min: de wedstrijdklok loopt door onder de stopvraag (ook solo), en de verhaalknop "Sla deze stap over" ligt over het eindverslag (07-eind). |
| (d) Samen spelen | **2** | Alleen pure tests: `coopwedstrijd_voetbal_test` (42 controles, derby met vier bots), `voetbal_samen_test`, `voetbal_test` (invoer samenvoegen, snapshot, uitslag). De regel staat in docs/COOP-GAST.md, maar daar staat zelf "Niet in een echt venster bewezen"; ook niet in deze ronde. Er is geen TCP-test zoals voor pannenkoeken (`samenwedstrijd_tcp_test` dekt voetbal niet) en geen testbankstap. De camera voor een gast in team 1 (derby) is nooit bekeken. |
| (e) Prestaties, laden | **2** | 5 tegen 5 in de Euroborg: eerste helft gemiddeld 23,9 fps, p95 66,7 ms, 628 van 3.662 beelden boven 50 ms, piek 467 ms; tweede helft 37,6 fps, p95 33,5 ms. Opstelling/intro: 18,2 fps met een piek van 633 ms. 11 tegen 11 (8 s): 33,5 fps. Sportpark Winsum, 11 tegen 11: 25,1 fps, p99 200 ms. Starten zelf is snel (62 ms tot de sim, 14 s tot de aftrap, waarvan 9 s opstelling). Op een gedeelde machine, dus eerst exclusief herhalen; maar het verschil tussen de helften wijst op werk in de eerste minuten (bouw, streaming of de geluidsrij). |
| (f) Diepte en plezier tegen de referentie | **2** | De breedte is er (carrière met drie klassen, beker, transfers, training, tactiek, coachen, sponsors, clubbezit, tenue, commentaar, kaarten, wissels, herhaling). Het spel zelf houdt dat niet: zie de balansproblemen hieronder (de maatjes winnen niets voor je, vormingen zijn valkuilen, 42 schoten per 3 minuten) en een carrière waarin zelf spelen per uur minder oplevert dan uitrekenen en een rating in drie seizoenen (28,8 uur) maar 7 punten stijgt. De besturing (stick, sprint, pass, lang, schot laden, tackle, wissel) is er maar heeft geen skills, geen kopbal op commando, geen doorsteekpass en geen schotrichting los van de looprichting; de doelman is niet bestuurbaar. |

## Top 10 problemen (op spelerimpact)

| # | Wat | Waar | Bewijs | Grootte | Issue |
|---|---|---|---|---|---|
| 1 | **Je team wint niet zonder jou, en jij kunt weinig.** Bij Standaard spelen de computermaatjes precies even sterk als de tegenstander (60 wedstrijden: 21-18-21). Eén mens die niet perfect speelt verliest dus vaak; in de meetwedstrijd 0-2 bij 2 tegen 27 schoten. Een speler die net begint heeft geen kans; in de referentie trekt je team je mee op de lage standen. | `voetbalrules.js` `mateLevel`, `AI_LEVELS` | `.scr/lvl.mjs`: ontspannen 32-23-5, standaard 21-18-21, uitdagend 5-14-41; beeld 04, 09 | S (afstemmen) | nieuw |
| 2 | **Treinhoorn-storm (buiten voetbal, wel gevonden tijdens de wedstrijd):** 5.276 `train_horn`-gebeurtenissen in 6,5 minuut; de verificatierun toont zes vaste plekken (haltes, 2 tot 27 km van de Euroborg) die elk elke 0,4 s toeteren. De opname heeft 500 m bereik en geen tussenpoos: wie bij zo'n halte staat, hoort een hoorn per 0,4 s. Ook mogelijk een deel van de lage fps. | `railway.js` `stapRooster` (vermoedelijk) | run1 en run2 (tap op `world.audioEvents`) | S | **#1467** (nieuw, bug) |
| 3 | **Vormingen zijn valkuilen.** 5 tegen 5: 2-2 wint van 3-1 49 tegen 16 (120 wedstrijden); 3-1 maakt 35 doelpunten tegen 82. 11 tegen 11: 4-4-2 wint van 3-5-2 27 tegen 7. Wie tactiek kiest (een kernbelofte van de carrière) maakt zijn team zwakker zonder het te weten. | `voetbalrules.js` `FORMATIONS`, `ROL_PARAMS`, `STIJL_DIEPTE` | `.scr/bias2.mjs` | M | nieuw |
| 4 | **Prestaties in de Euroborg:** 24 fps gemiddeld in de eerste helft, 628 haperingen boven 50 ms, pieken tot 0,6 s bij de opstelling; 25 fps op het sportpark. Een voetbalspel leeft van vloeiende beweging. | `voetbal.js` (bouw, publiek, tv-laag), `arenacrowd3d.js` | run1 `ft1`, `introFt`, `ftPark` | M | #1116 (prestaties), nieuw voor de piek |
| 5 | **Te veel schoten, te weinig voetbal:** gemiddeld 42 schoten en 25 reddingen per wedstrijd van 2 x 90 s (5 tegen 5), 22 van 27 schoten op doel in de meetwedstrijd. Het voelt als flipperen voor het doel; de referentie heeft er een paar per helft. | `voetbalai.js` (durf, schotkeuze), `voetbalbal.js` | `voetbal_botsim` (gemSchoten 42,4; gemRedd 25,5) | M | nieuw |
| 6 | **Zelf spelen loont niet in de carrière.** Uitrekenen geeft €875 per actief uur, zelf spelen €421; een winst in de Talentenklasse is €55 (vriendschappelijk verlies: €5). Rating 36 → 43 in drie seizoenen (28,8 uur speeltijd). | `voetbalcarriere.js` `PAY`, `payFor`; `voetbalontwikkeling.js` | `voetbal_carriere_sim` | S (getallen) | #1116 |
| 7 | **Samen spelen nooit in een venster bewezen** (host, gast, wegvallen, aansluiten, derby-camera voor team 1). | `voetbal.js`, `voetbalsamen.js`, `multiplayerwedstrijd.js` | docs/COOP-GAST.md: "Niet in een echt venster bewezen" | M | #1114 |
| 8 | **Uitslag als "Missie mislukt"**: een verloren of gelijkgespeelde wedstrijd kreeg de rode missieband. **Gerepareerd** (label Eindsignaal). | `cinematics.js` `showBanner`, `voetbal.js` | beeld 05 (voor) | S | gefixt in deze branch |
| 9 | **Verkeerde of dubbele teksten**: "Tammo · jij" terwijl je als Tessa speelt; "Tessa: Tessa tegen de keeper: ..."; "De Hoekers · · 1 reddingen"; je eigen club "Thuis" bij een uitwedstrijd. **Gerepareerd.** De dubbele naam kwam doordat de lijst de standaardnamen van de sim gebruikte (Tammo, Sjoerd) terwijl het veld de namen van het rooster toont, en doordat de wissel naar Tessa pas na het maken van de sim gebeurde. Nog open: de verhaalknop "Sla deze stap over" ligt over het eindverslag; de klok loopt door onder "Stoppen?". | `voetbal.js`, `voetbalpresentatie.js` | beelden 02, 09 (voor), 12 (na) | S | gefixt / nieuw (rest) |
| 10 | **Tweede paar doelen op het veld** bij 11 tegen 11 in de Euroborg: het getekende OSM-veld van het stadion (102 m, doelen op 51 m, `soccerfield3d.js`) bleef onder het wedstrijdveld (90 m) staan; alleen de carrière zette het uit. Ook het penaltydoel staat daar. **Gerepareerd** (beide uit tijdens een Euroborgwedstrijd). | `voetbal.js`, `soccerfield3d.js`, `penalty.js` | beeld 06 (voor), 11 (na) | S | gefixt in deze branch |

Kleiner, niet in de top 10: tegenstanders zijn op afstand moeilijk te volgen (dunne poppetjes, geen spelersindicator boven tegenstanders); het publiek in de Euroborg leest als blokjes; de wedstrijdkaart noemt "Veldspeler" maar niet welke positie; geen kopbal of doorsteekpass op een eigen knop.

## Gerepareerd in deze branch

- `2f348c6dc` `showBanner` kreeg een optioneel `klein`-label; voetbal geeft "Eindsignaal" (vrije wedstrijd en carrière; beeld 05 voor, 10 na).
- `561d78a6c` de wissel naar Tessa vóór `makeMatch`; het penaltydoel verborgen tijdens een Euroborgwedstrijd; de bel van Tessa zonder dubbele naam; Man van de match zonder losse punt en met enkelvoud; Uit/Thuis klopt bij een uitwedstrijd in de carrière.
- `1206ac3df` de opstelling gebruikt de namen van het veld (`buildRoster`): "Tessa · jij".
- `f9fdcd5c8` het OSM-veld van de Euroborg gaat uit tijdens een wedstrijd daar (geen tweede doelen meer).
- Nieuwe bug gemeld: #1467 (treinhoorn-storm).
- Getest: `node --check` op de vier bestanden, `voetbal_test`, `voetbal_uitzending_test`, `penalty_test`, `voetbal_verfijn_test`, `voetbal_opruimen_test`, `voetbal_controls_test`, `football_kickoff_test`, `bigmoment_test`, `voetbal_rook_test`, `karakterbonus_test`, `footballroster_test`, `soccerfield_test`, `undef_check`: alle groen. In beeld nagekeken: zie "Verificatie" hieronder.

## Verificatie

Twee korte Electron-runs na de fixes (1280x720, gestaged na elke wijziging): de opstelling bij 11 tegen 11 zegt "Jij speelt als Tessa, aanvaller, rugnummer 10" en de rij "Tessa · jij" (beeld 12); achter het zuiddoel staat geen tweede doel meer (beeld 11); de banner na een gelijkspel heet "Eindsignaal · GELIJKSPEL" (beeld 10); een uitwedstrijd in Winsum zet "Uit" bij De Hoekers en "Thuis" bij de tegenstander (gemeten in de DOM; het beeld viel samen met de overgang en is niet bewaard). De Man-van-de-match-regel en de bel van Tessa zijn alleen met de tests en de code nagekeken, niet opnieuw in beeld.

## Nog niet bekeken

- Samen spelen in vensters (host, gast, wegvallen, later aansluiten, derby, camera voor team 1).
- Controller en aanraakknoppen tijdens een echte wedstrijd; toetsenbord alleen met synthetische toetsen (een echte speler stuurt de bal niet in deze meting: de mens deed vooral niets).
- Of de treinhoorn echt hoorbaar is (de opname bleef onder de clipgrens en de sfx-`gap` begrenst; niet beluisterd).
- Of de wedstrijdmuziek (`footballmusic.js`, zeven nummers) speelt: in de mediaplay-log kwam alleen het eindnummer voorbij.
- Een exclusieve fps-meting (deze liep naast drie andere Electrons).
- Training, penaltyserie, coachen, transfers, sponsors en clubbezit in beeld (alleen het tabblad Club en Tactiek gezien); doelpuntviering, herhaling en vuurwerk (zie de beeldcontrole van 29-11).
- Avondwedstrijd, regen, 720p en telefoon (29-11 wel bekeken, nu niet opnieuw).
- Een volledig seizoen in het echte spel (alleen de sim-testbank).

## Voorgestelde polish-volgorde

1. Treinhoorn-storm (#1467): klein, raakt geluid bij zes haltes en mogelijk fps in de hele wereld.
2. Balans van de wedstrijd (1, 3, 5): maatjes een stap beter dan de tegenstander op Standaard, vormingen gelijk trekken met `bias2.mjs` als meetlat (doel: geen paar boven 60-40), minder schoten (doel 10-16 per wedstrijd). Alles in pure code met de botsim als bewijs.
3. Fps in de Euroborg en op het park (4): exclusief meten, dan de piek bij de opstelling en de eerste helft verklaren.
4. Carrière-economie (6): spelen moet per uur meer opleveren dan uitrekenen; groei per seizoen zichtbaar.
5. Samen spelen in vensters (7): één testbankrun host plus gast, met wegvallen en aansluiten.
6. Kleine HUD-zaken: verhaalknop weg tijdens de wedstrijd, klok stil onder "Stoppen?" bij solo.
