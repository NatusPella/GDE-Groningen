# Code review 21-11: multiplayer en privacy (v0.64.0 .. origin/main 828ec9f57)

Aspect: Samen spelen (docs/MULTIPLAYER-VISIE.md, docs/COOP-GAST.md), constitution 4 en 10, live bussen, nieuwe features met een Samen-spelen-regel.
Reviewer: AI-agent, alleen lezen plus kleine node-controles (geen Electron, geen builds, geen wereldtests).
Basis: 399 commits, 984 bestanden. Gelezen: de multiplayer-, privacy- en busbestanden hieronder volledig of als diff; zie "Dekking".
Status: BEVESTIGD = gelezen in de code en waar mogelijk met een node-run aangetoond; PLAUSIBEL = logisch uit de code maar niet uitgevoerd.

## Samenvatting

| Ernst | Aantal |
|---|---|
| blokkerend | 0 |
| belangrijk | 3 |
| nit | 4 |
| vragen (geen fout) | 4 |

Geen blokkerende fout gevonden voor dit aspect. De privacykant is in orde: de IP-code (GDE2-...) wordt niet meer opgeslagen, de live-bussenopvraag stuurt niets van de speler mee, en `game/js/net/` (versleuteling, brokers, toestemming) is in dit bereik ongewijzigd.

## Bevindingen (gesorteerd op ernst)

| # | Ernst | Status | Plek | Kort |
|---|---|---|---|---|
| 1 | belangrijk | BEVESTIGD | `game/js/penalty.js:453-461`, `game/js/coopwedstrijdpunt.js:30-39` | Host accepteert elk aantal doelpunten van een gast (tot 999999); plek en prijs gaan naar wie liegt |
| 2 | belangrijk | BEVESTIGD | `game/js/missionlanes.js:225-263`, `game/js/missions.js:774,978,1242`, `game/js/fatbikedodge.js:13-15` | Fatbikes (M08): een geraakte gast krijgt geen melding, geen teller en geen herstart; de host ziet de melding alsof hij zelf geraakt is |
| 3 | belangrijk | BEVESTIGD | `docs/BEKENDE-BEPERKINGEN-0.65.md:5-9`, `docs/COOP-GAST.md:432`, branch `samen-overname-21-11` (NIET gemerged) | Hard wegvallen van wie het spel opende splitst de groep; de oplossing staat niet in main en de spelersnotities zwijgen erover |
| 4 | nit | BEVESTIGD (niet uitbuitbaar) | `game/js/pannenkoek.js` (updateHud), `hengelen.js:247`, `skatepark.js:525` | Namen van medespelers gaan zonder `esc()` in `innerHTML` van het bord |
| 5 | nit | PLAUSIBEL | `game/js/pausemenu.js:769`, `game/js/livebussen.js:88-96` | Instellingentekst "er worden geen gegevens van jou verstuurd" is net te sterk: het IP-adres gaat onvermijdelijk naar de busbron |
| 6 | nit | PLAUSIBEL | `desktop/main.js` (`render-process-gone`, +21 regels) | Automatische `webContents.reload()` midden in een Samen-spelen-sessie laat de sessie vallen (bij de host: de hele groep) |
| 7 | nit | PLAUSIBEL (bestaand, niet in de diff) | `game/js/missionlanes.js:239-241` | Pantser van de host (`world.armor`) wordt aangesproken als een gast door een fatbike geraakt wordt (alleen buiten de M08-ontwijkstand) |

### 1. Penaltyserie: de host controleert het aantal doelpunten niet (belangrijk, BEVESTIGD)

- Plek: `game/js/penalty.js:453-461` (`registreerWedstrijd('penalty', { opties: () => ({ beurten: 1, naEerste: 120, format }) ... })`), `game/js/coopwedstrijdpunt.js:30-39` (`meldPunt`, grens `MAX_PUNT = 999999`), host-ontvangst `game/js/multiplayerwedstrijd.js:767`.
- Wat: een serie heeft vijf schoten (`SCHOTEN`), maar de gedeelde punt-wedstrijd accepteert per beurt elk geheel getal tot 999999. De penalty geeft geen eigen maximum mee, dus `meldPunt` heeft niets om tegen te toetsen. `PRIJZEN_PUNT = [0, 90, 55, 30, 15]` betaalt op plek.
- Faalscenario (met node nagelopen): `maakPunt('penalty', [slot0, slot1], { beurten: 1 })`, dan `meldPunt(sc, 0, 0, 5)` en `meldPunt(sc, 1, 0, 999999)` geven beide `true`; `uitslagPunt` zet slot 1 op plek 1 met "999.999 punten" en slot 0 op plek 2. Een aangepaste of buggy client (de gast rekent zijn eigen schoten) pakt zo de eerste prijs en de ranglijst van iedereen is onwaar. De prijs wordt door de host uitbetaald (`betaalGast`), dus de verdeling verschuift ten koste van de eerlijke spelers.
- Zelfde ontwerpgat voor pannenkoek (`wedGastPunt`) en eerder skatepark en hengelen; daar is een plausibele bovengrens lastiger, bij de penalty is hij exact (5).
- Oplossing: laat `registreerWedstrijd` een `max` per beurt meegeven (`opties.max`, penalty: `SCHOTEN`) en weiger of klem in `meldPunt` boven die grens. Eén extra regel in `scripts/penalty_test.mjs` of `coopwedstrijd_test.mjs`.

### 2. Fatbikes ontwijken: de gast merkt niets van zijn eigen raakgrens (belangrijk, BEVESTIGD)

- Plek: `game/js/missionlanes.js:225-263` (`updateLaneBikes`), `:136-170` (`updateDodge`), `game/js/missions.js:774,978,1242` (HUD en nasleep lezen alleen sleutel `'host'`).
- Wat: de tellers zijn per speler (`dodgeKey` geeft `'g' + slot` voor een gast), maar alles wat de speler te zien krijgt loopt via `world.addMessage`, en dat is lokaal bij de host (`coopMeld(slot, tekst)` is het kanaal naar een gast, `coopnet.js:408`). In `updateLaneBikes` staat geen `coopMeld`. Het herstartpunt wordt alleen toegepast als `!p.gast` (`:260`).
- Faalscenario: een gast wordt twee keer door een fatbike geraakt. De host krijgt "Au! Geschept door een fatbike (2x)" en "Twee keer geraakt: je valt om en staat weer op. Het stuk begint opnieuw." op zijn eigen scherm (alsof hij zelf geraakt is). De gast krijgt geen tekst, ziet zijn eigen "Ontweken/Geraakt" niet (`lanes.dodgeStatus()` kent geen sleutel) en wordt niet teruggezet; alleen `hits` gaat intern op 0 en `restarts` omhoog. De herstart is voor een gast dus een stille no-op, terwijl de comment in `fatbikedodge.js:13-15` zegt dat "een gast de melding ziet en zichzelf terugzet". Zulke code bestaat niet (gezocht in `missionlanes.js` en `coop*.js`).
- CHANGELOG.md:20 vermeldt eerlijk "alleen het lichaam van dit apparaat wordt bij een herstart teruggezet", maar niet dat de gast ook geen meldingen en HUD krijgt. Het staat ook in COOP-GAST.md:435 onder "Niet in vensters bewezen".
- Oplossing: bij `p.gast` de tekst via `world.coopMeld(p.slot, ...)` sturen (max 90 tekens; de huidige teksten passen) en `addMessage` alleen voor de host; voor de herstart de plek van de gast via de bestaande host-teleport van de gastfiguur, of de herstart voor gasten expliciet uit de tekst halen. Corrigeer de comment in `fatbikedodge.js`.

### 3. Overname bij hard wegvallen: niet in main, en niet gemeld aan spelers (belangrijk, BEVESTIGD)

- MARKERING: branch `samen-overname-21-11` is NIET gemerged (4 commits vooruit op main: 21b08302b, 3cb19cfa8, fcc9fbba0, 316932e23; `git log origin/main..samen-overname-21-11` toont ze). Zij brengt begrensde pogingen met uitstel, `verhuisd-naar` (versleutelde verwijzing onder de oude kamercode, `rtcroom.js`), split-brain-herstel (`soloTik`), melding bij stoppende bijbaan of opdracht en een wachtende opening (#1059, #1060), plus `scripts/coop/overname_hard_test.mjs`.
- Wat main nu doet: `docs/COOP-GAST.md:432` en CHANGELOG.md:140 zeggen eerlijk dat de testbanksuite `overname` rood is: de gasten kiezen dezelfde opvolger, maar sluiten niet bij hem aan; na 30 s wordt elke gast host van een eigen lege sessie (drie runs, steeds hetzelfde, ICE `failed`).
- Gat in de eerlijkheid naar de speler: `docs/BEKENDE-BEPERKINGEN-0.65.md` (de lijst "voor wie de nieuwe versie speelt") noemt dit niet. De sectie Samen spelen zegt alleen dat een vierspelerssessie nu is gedraaid en dat opnieuw verbinden na een hostwissel alleen met pure tests is geprobeerd (achterhaald door de suite `overdracht`). CHANGELOG.md:1031 (oudere release) belooft zelfs dat de overname werkt.
- Faalscenario: de host sluit het spel of de laptop gaat in slaap (geen afscheid). Drie gasten zitten na ~30 s ieder in een eigen lege sessie, zonder wereld van de groep; per-speler-voortgang (#429) blijft gelukkig van de speler zelf.
- Oplossing: kies vóór de release (a) de branch reviewen en mergen (zie vraag 4), of (b) een regel onder "Samen spelen" in `docs/BEKENDE-BEPERKINGEN-0.65.md` en de releasenotes: "Valt wie het spel opende hard weg, dan komen de anderen niet bij een nieuwe host: start opnieuw samen." De geplande overdracht via de knop werkt wel (suite `overdracht` groen).

### 4. Namen in `innerHTML` zonder `esc()` (nit, BEVESTIGD, niet uitbuitbaar)

- Plek: `game/js/pannenkoek.js` (`updateHud`: `online.map((r) => ... r.naam ...)` in `board.set({ row })`; `createBoard` zet `innerHTML`), eerder al `hengelen.js:247` en `skatepark.js:525`.
- Gecontroleerd: de naam komt van de host (`deeln`), die hem door `tekst()` haalt (`multiplayerwedstrijd.js:52`, verwijdert `<`, `>` en stuurtekens) en eerder door `schoonNaam` (`net/serverlijst.js:147`, whitelist zonder `<>"`; `&` mag wel en geeft hooguit een entiteit). Dus geen scriptinjectie vandaag.
- Waarom toch melden: de veiligheid hangt aan twee filters in andere bestanden. Oplossing: `esc()` zoals `coopspelersui.js` dat consequent doet. Klein.

### 5. Instellingentekst Live bussen (nit, PLAUSIBEL)

- `game/js/pausemenu.js:769`: "er worden geen gegevens van jou verstuurd". De opvraag zelf is schoon (GET, `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`, vaste url, geen id) en de eigenaar heeft OPHALEN goedgekeurd (AGENTS 24-10). Maar een verzoek laat het IP-adres van de speler bij `gtfs.ovapi.nl` achter. Oplossing: de tekst eerlijk maken ("de bron ziet alleen dat er een verzoek komt, zoals bij elke website"). Vraag voor de eigenaar of dit woordgebruik gewenst is.

### 6. Renderproces-herlaad midden in een sessie (nit, PLAUSIBEL)

- `desktop/main.js` (nieuw, +21 regels): na `render-process-gone` laadt het venster zichzelf maximaal 2 keer per minuut opnieuw. Voor een enkelspeler is dat zacht; voor de host van een Samen-spelen-sessie betekent een reload dat de hub stopt en de gasten wegvallen (zie bevinding 3), voor een gast dat hij de sessie verlaat zonder melding.
- Oplossing (optioneel): alleen herladen als er geen `coopNet` is (een IPC-vraag aan de pagina volstaat), of na de herlaad een duidelijke melding. Niet verifieerbaar zonder Electron.

### 7. Pantser van de host leeg door een geraakte gast (nit, PLAUSIBEL, bestaand)

- `game/js/missionlanes.js:239`: `if (world.armor > 0) { ... world.armor -= a; dmg -= a; }` draait voor elke geraakte `p`, ook een gast (staat al in v0.64.0, niet in de diff). In de nieuwe M08-ontwijkstand is `dmg = 0`, dus daar gebeurt het niet; bij de oudere fatbike-opdracht (`def.type === 'fatbike'` zonder `dodge`) betaalt het pantser van de host voor de gast. Oplossing: pantser alleen bij `isHost` aanspreken.

## Vragen (geen bevindingen)

1. Bezorgen met verdeelde adressen (`bezorgteam.js`, `sidejob_bezorger.js`): `EXTRA_BASIS = 9` per extra adres geldt voor iedere meedoende speler. Is het de bedoeling dat een groep van vier per bestelling 27 euro basis meer verdient dan een solo-bezorger, terwijl de beloning al per speler vol is (#429)? Het schaalt met het aantal spelers en niet met inspanning.
2. `penalty` en `pannenkoek` zijn "niet in vensters bewezen" (COOP-GAST.md:435). Is dat acceptabel voor de release, of moet minstens de penalty-sessie met een echte gast gedraaid worden (zie bevinding 1)?
3. Een gast ziet bij live bussen zijn eigen opvraag op de kaart, de host rekent de bussen in de wereld (docs/BUSSEN-LIVE-21-11.md:38-41): de kaartmarker en het 3D-model van dezelfde lijn kunnen tot ca. 60 s uit elkaar liggen. De doc zegt het; is dat voor de gast acceptabel?
4. Branch `samen-overname-21-11`: wie reviewt de 385 regels (vooral `soloTik` en `soloSluitAan` in `coophostwisselnet.js`: een tijdelijke host stopt zijn eigen hub en verplaatst zijn gasten met `HW.VERBIND`)? Ik heb de diff gelezen maar niet doorgerekend, zie Dekking.

## Wat goed is (kort, voor de context)

- Constitution 10: `coopsave.js` bewaart een directe code (GDE2-..., bevat het IP) alleen in het geheugen (`ipGeheugen`) en haalt een eerder bewaarde weg bij het lezen; `lobby.js:391` en `samenhub.js:146` tonen hem nooit. Alle schrijfpaden (`samenpanel.js`, `sessionboot.js`, `multiplayerhostwisselui.js`) lopen via `toSession` en `writeSession`; hoofdletters zijn gelijk omdat `toSession` ze afdwingt. Er is geen ander `setItem` voor een code in `lobbyui.js` (alleen id's van favorieten, `^[a-z0-9]{8,16}$`).
- Live bussen (`livebussen.js`, `buslive.js`, `desktop/livebussen.cjs`): vaste url, GET, geen cookies of referrer, 8 s time-out, 3 MB-grens, uitzetter (`liveBussen`) en terugval op het rooster, nu met +-15 % spreiding en 10 minuten rust bij 429 of 503. De gast vraagt zelf op (gedocumenteerd) en stuurt niets over het net.
- Protocol: `KAPOT_SOORTEN` is achteraan uitgebreid (`placesign`, `wegwijzer`); de index gaat over de draad, oudere indexen blijven gelijk en `s < KAPOT_SOORTEN.length` laat onbekende waarden vallen. De sleutel `kind@x10,y10` komt overeen met de collider-sleutel van `streetfurniture.js` (`bord_omver_test.mjs`).
- Invoer van gasten: `coopbijbaan.js` (`doelEvent` en `leesBijbaan`) beperkt de nieuwe `dots` tot 3 punten met eindige getallen; teksten gaan door `tekst()` (stuurtekens en `<>` eruit, lengtegrens); kleur is regex-gefilterd.
- Per speler (#429): het bijbaaneinde gaat nu ook naar wie J zei (`bijbaanEind`), beloning blijft per speler; `samenposten.js` en `missieposten.js` zijn puur en deterministisch en laten wie wegvalt de groep niet blokkeren.

## Dekking: wat ik niet (volledig) heb gereviewed

- **Niet gelezen of alleen langs gelopen:** `game/js/scene3d.js` (-825), `gpudiag.js`, `gpuherstel.js`, `prewarm3d.js`, `cull3d.js`, `airline3d.js`, `startcompile.js`, `traffic.js` (alleen de diff op determinisme gescand: wegindex en `roadFitsBody` draaien op de host, gasten spiegelen voertuigen; geen coop-regressie gezien; de graaf-delta zelf is voor een ander aspect), `roadindex.js`, `worldpalette.js`, het menu (`pausemenu.js`, `spullen.js`), de AAA-akten (`akte34_beats.js`, `bijbaanbeats.js`), TTS en geluid.
- **Alleen op structuur gelezen:** `penalty.js` (alleen de Samen-spelen-delen), `pannenkoek.js`, `fatbikedodge.js` (de pure logica leek in orde; geen determinismetest uitgevoerd), `pigeonguide.js` (alleen de Samen-regel), `playerstatus.js` en `coopspelersui.js` (op `esc()` en dataverzameling beoordeeld, niet op layout).
- **Niet in een draaiend spel gezien:** geen Electron, dus wachtkamer, wachtscherm, de vier-vensters-suites en alles wat "nog niet bekeken" heet zijn niet door mij bevestigd; ik las alleen de docs en tests en deed één kleine node-run op `coopwedstrijdpunt.js` (bevinding 1). Geen tests uitgevoerd die de wereld opbouwen.
- **Branch `samen-overname-21-11`:** alleen `git diff origin/main...samen-overname-21-11` doorgelezen (385 regels); geen run van `overname_hard_test.mjs`. Beoordeel hem apart voor het mergen.
- **Niet gewijzigd in dit bereik en dus niet beoordeeld:** `game/js/net/` (rtcroom, sigcrypto, brokers, session) op main, `coopidentiteit.js`, `coopnet.js` (behalve tekstregels), de sessielijst (#438) en de toestemmingsmelding (#95): ik ga uit van de bestaande goedkeuring. Het sessienamenfilter (`schoonNaam`) en rate limits op gastberichten zijn niet gewijzigd en niet opnieuw getest. Het geldigheidsvenster van tegels en verkeer is niet apart op determinisme gecontroleerd.
- **Geheimen:** `.env` niet gelezen; geen `secrets_scan` gedraaid.
- **Werkwijze:** geen bestanden in de werkboom gewijzigd, geen push en geen merge; het rapport is gecommit op de eigen branch `review-multiplayer-21-11` (zonder de gedeelde werkboom te raken).
