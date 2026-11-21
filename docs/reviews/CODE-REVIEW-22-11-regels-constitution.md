# Code-review 22-11: regels en constitution

- Aspect: constitution 1 t/m 10, licenties en credits, naamtaal (ADR 0027), geheimen, externe aanroepen, workflow-rechten.
- Snapshot: `origin/main` = `3a1fa5b615788e05410c21f5ef2f3ceb1d16f02e`, vergeleken met `v0.64.0` (game, desktop, scripts, web, .github).
- Alleen gelezen en gemeten; geen gamecode gewijzigd, geen Electron gestart. Niets in beeld gezien.

## Wat is gecontroleerd en schoon bevonden

| Controle | Uitkomst |
| --- | --- |
| `node scripts/secrets_scan.mjs` (werkboom en 14.074 commits) | 0 treffers |
| Eigen patroonscan op de diff (sleutels, tokens, e-mailadressen, `.env`, LiteLLM/OpenRouter buiten TTS) | niets; `.env` staat in `.gitignore` en is niet getrackt |
| `node scripts/release/rules_audit.mjs --from=v0.64.0` | 0 blokkerend, 97 belangrijk (91x "Escapade" als merkrisico: de verzonnen automerknaam, vals alarm; 3x typografie; 2x toetsnaam als woord; 1x "Xbox" in glyphdata, geen speltekst), 6 nit |
| `audio_licenties_test` en `licenties_bouw --check` | 4827 controles ok; manifest, `AUDIO-LICENTIES.md` en `audiocredits.js` kloppen |
| Eigen controle `sfx/manifest.json` | 375 clips, allemaal met herkomst; 317x CC0, 52x CC BY 4.0, 6x CC BY 3.0; geen NC of ND; auteur-handle komt overeen met de bron-URL; `by`-vlag klopt in alle 320 credits |
| Echte namen in credits | alleen handles; de eigenaar staat als NatusPella |
| Phosphor (ADR 0041) en Kenney | MIT-tekst in `licenses/`, vermelding in `credits.js` en `docs/ICONEN-LICENTIE.md`; Kenney-glyphs CC0 in `NOTICE.md` |
| `spec_check` en `voice_coverage` | 0 fouten; 3106/3106 |
| Merken, winter/sneeuw/ijs, "de Grunn", Engels, geweld/bloed, gaswinning in nieuwe speltekst en data | geen treffers (alleen commentaarregels die de regel zelf noemen) |
| Personages (Terpstra, Hoving-Kok, Wierenga, Oldenhuis) | verzonnen; geen echte persoon herkend |
| Externe aanroepen in `game/js`, `desktop`, `web` (nieuw sinds v0.64.0) | alleen `gtfs.ovapi.nl/nl/trainUpdates.pb` (live treinen, #1085). `bezitlive.js` haalt alleen lokale wereldbestanden op. Uitzetter `liveTreinen` bestaat (standaard aan, zoals de bussen), terugval op het rooster, geen opvraag in DEV, storytest, autoplay en trailer; in de webbuild geen opvraag |
| Samen spelen (nieuw: snelle zinnen #1159, verhuisd-naar #1059, niveau `d` in de sessielijst #1169, IP-code niet meer op schijf #1011) | vaste zinnenlijst zonder vrije tekst, onbekend id valt weg, tempolimiet, dempen en blokkeren zonder opslag; `d` alleen uit drie woorden; geen nieuwe externe host |
| Workflows | alle release-workflows hebben de owner-guard (`github.actor == github.repository_owner`); `test.yml` heeft alleen `contents: read`; geen `secrets.*`; geen `pull_request_target` |

## Bevindingen

### 1. belangrijk: de credits zeggen dat Alleen spelen het netwerk niet gebruikt, terwijl live bussen en treinen standaard opvragen

- Bestand: `game/js/credits.js:104` (de speler ziet dit onder Over). Dezelfde bewering staat in `docs/PRIVACY-EN-CREDITS.md` (rij Desktopapp) en `game/js/onlineconsent.js:24`.
- Oorzaak: de tekst is bij de startkeuze van 21-11 herschreven ("Alleen spelen gebruikt het netwerk niet"), maar `main.js:310-327` start `treinLive` en `busLive` los van die keuze. In Electron gelden de live-opvragen ook bij Alleen spelen.
- Falend scenario: speler kiest Alleen spelen in de desktopapp met standaardinstellingen. Het spel doet elke minuut een GET naar OVapi (ca. 1 MB) en een naar de busbron. De credits beloven in dezelfde alinea "geen netwerk" en "live busposities staan standaard aan". De live treinen (#1085) staan in die alinea niet; alleen de uitleg bij de schakelaar noemt ze. Constitutie 4 vraagt een eerlijke melding en een uitzetter; de uitzetter is er, de melding klopt niet.
- Fix: schrijf dat Alleen spelen het netwerk niet voor Samen spelen gebruikt (of laat de zin vervallen) en noem live bussen en live treinen samen, met hun uitzetters. Pas `PRIVACY-EN-CREDITS.md` mee aan.

### 2. belangrijk: de live treinen worden elke minuut opgevraagd, ook als het resultaat nooit gebruikt wordt

- Bestand: `game/js/main.js:323-327` (`treinBord`), per beeld aangeroepen op `main.js:1460`.
- Oorzaak: `treinLive.tick(treinCodes(treinRooster))` staat onvoorwaardelijk in `treinBord`. In Samen spelen is `world.coopRole` gezet: dan geven `treinLiveStand` en `live:` bewust `null` (iedereen rekent zonder live vertraging), maar de opvraag gaat gewoon door. Ook ver van elk station loopt hij door.
- Falend scenario: een host in een Samen-spelen-sessie speelt twee uur zonder een station te zien: 120 opvragen van ca. 1 MB naar een externe host, het antwoord wordt weggegooid, en het IP-adres van de speler gaat naar OVapi bovenop STUN en brokers.
- Fix: `tick` alleen aanroepen als `!world.coopRole` en er een station in beeld of binnen bereik is; anders `tick(false)`.

### 3. belangrijk (poort werkt niet): de naamtaal-poort (ADR 0027) mist het meeste

- Bestand: `scripts/naamtaal_check.mjs:16-33` (lijsten `NL` en `COOP`); alleen `game/js` wordt bekeken (`:6`).
- Reproductie: `nederlandseNaam` op `bezitcoop.js`, `voetbalsamen.js`, `samenposten.js`, `snacklive.js`, `kapperkeuze.js` en `jellebaas.js` geeft steeds `false`; `coopNaam` op `bezitcoop.js` ook (het regex `^coop|coop[A-Z_]` ziet een achtervoegsel niet).
- Effect: sinds v0.64.0 zijn ca. 81 nieuwe modules in `game/js` met Nederlandse stam toegevoegd (`bezit*` 15, `voetbal*` ca. 40, `snack*`, `spullen*`, `uitleg*`, `ovhint*`, `busbron`, `busmelding`, `radiokeuze`, `navpijl`, `karakterbonus`, `kapperkeuze`, `jellebaas`, `samenposten`) en `game/js/bezitcoop.js` is een nieuwe coop-naam. De poort meldt "235 nieuwe bestanden, 0 fouten". Ook in nieuwe bestanden staan Nederlandse identifiers (`livetrains.js`: `leesBody`, `meldSleutel`, `varintGroot`; `trainlive.js`: `kiesFetch`, `wis`). Nieuwe scripts met coop in de naam worden niet bekeken: `scripts/bezitcoop_test.mjs`, `scripts/coopwedstrijd_voetbal_test.mjs`, `scripts/interior_coop_test.mjs`, `scripts/coop_coverage_audit.mjs` (en `_test`).
- Opmerking: de baseline-verversing in 16b9c2e0b nam alleen bestanden op die al in v0.64.0 stonden (43 Nederlandse namen, 0 nieuwe); dat is dus geen omzeiling.
- Fix: `coop` als losse tekst toetsen in nieuwe bestandsnamen (`/coop/i`), een bredere Nederlandse woordenlijst of een Engelse allowlist gebruiken, en `scripts/` meenemen. Daarna beslist de eigenaar of de bestaande 81 een uitzondering krijgen of hernoemd worden.

### 4. nit: dempen en blokkeren gaat op naam en valt weg bij een naamwijziging

- Bestand: `game/js/multiplayerphrases.js:64-66` (`keyOf`).
- Scenario: speler A blokkeert "Piet" (sleutel `n:piet`). Piet verlaat de sessie en komt terug als "Piet2" (de naam is te wijzigen): `muteStateOf` geeft `gewoon`, de blokkade is weg. Twee spelers met dezelfde naam delen een blokkade. De zinnen zijn een vaste lijst, dus de schade is klein, maar constitutie 10 vraagt blokkeren dat standhoudt.
- Fix: sleutel op de publieke hostsleutel of identiteit van de speler (die er sinds #795 is) en de naam alleen als terugval.

### 5. nit: de CC BY-vermelding in het spel mist titel en licentielink

- Bestand: `game/js/credits.js:51-52` (`geluidenHtml`).
- Het spel toont eigen omschrijving, handle, "CC BY 4.0" en het Freesound-id; de originele titel en de licentie-URL staan alleen in `docs/AUDIO-LICENTIES.md`. CC BY vraagt titel (als gegeven), auteur, bronlink en licentielink op een redelijke manier. Het id geeft de bronlink indirect; de licentielink ontbreekt.
- Fix: de licentienaam als link of de URL erbij in de lijstregel van de 50 CC BY-bronnen.

### 6. nit: verzonnen clubnamen die een echte merknaam met een letter verhullen

- Bestand: `game/js/voetbalclubs.js:38-41`: "Mancheester Eenheid", "De Chelzeeërs", "De Duivelsmilanezen", "De Heilige Parijzenaars", "De Beierse Bierbazen", "De Oudere Dames". Constitutie 2 staat parodieën met verzonnen namen toe; de eerste twee zijn bijna letterlijk de echte clubnaam. De eigenaar beslist of dat parodie genoeg is. Los daarvan: `game/js/penalty.js:25,389` noemt "FC Grunn-achtig" terwijl `voetbalclubs.js:2` de voorvoegsels FC en SV verbiedt.

### 7. nit: workflowrechten en invoer in `pages-deploy.yml`

- `.github/workflows/pages-deploy.yml:43-46`: `pages: write` en `id-token: write` staan op workflowniveau, dus ook voor de `build`-job die code van `inputs.ref` bouwt, apt-pakketten installeert en van een CDN leest. Alleen `deploy` heeft ze nodig; zet ze daar en laat de bovenste `permissions` op `contents: read`.
- Regel 65 en 73: `${{ inputs.ref }}` staat rechtstreeks in een `run:`-regel (scriptinjectie als ref een aanhalingsteken bevat). Alleen de eigenaar kan starten (owner-guard), dus laag risico; geef de waarde via `env:` door.
- Acties staan op tag (`@v4`), niet op sha, en `node-version: lts/*` is niet vastgezet.

### 8. nit: kleine details

- `desktop/livetrains.cjs:16` (en `livebussen.cjs:15`): `redirect: follow`. Een omleiding naar een andere host wordt gevolgd, terwijl het doel "alleen de vaste url" is. Gebruik `redirect: error` of controleer de eindhost.
- `game/js/net/diagnose.js:73-79` (`maskeer`): een samengeperst IPv6-adres blijft staan (`2001:db8::1` komt ongewijzigd terug; bij `fe80::a1b2:c3d4:e5f6:1234` blijft `fe80::` over). Nu komt alleen een poort uit de kandidaten in het rapport, dus geen actuele lek; maak het regex robuuster voor het geval een foutmelding een adres bevat.
- `game/js/hudcards.js:249` ("Klik of druk op Enter") en `game/js/radio.js:146` ("houd Shift ingedrukt"): toets als woord in spelertekst (ui-taal; ook gemeld door `rules_audit`). `game/js/gpudiag.js` noemt "Windows" in de uitleg bij Technische info: een echte merknaam in spelertekst, al is het een technische hint.

## Niet gedaan of niet bekeken

- Niets in beeld of in Electron gezien; geen Samen-spelen-test gedraaid.
- Niet elke nieuwe voice-clip beluisterd en niet elke nieuwe regel in `storydata` en `voicelines` gelezen op echte personen: er is gescand op merken, namen met hoofdletter midden in de zin (lijst nagelopen), Engels, winter, "de Grunn", geweld en gaswinning.
- De claim "CC0 volgens OVapi" (`docs/LICENTIES.md:81`) is niet tegen de bron gecontroleerd (geen netwerk in deze ronde).
- Muziek en TTS van Gemini vallen onder de bestaande kanttekeningen in `docs/LICENTIES.md`; niet opnieuw beoordeeld.
