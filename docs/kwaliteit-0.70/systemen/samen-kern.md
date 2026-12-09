# Audit 0.70: de kern van Samen spelen

Kwaliteitsronde #1460. Branch `au-samen-kern-09-12`, vanaf `origin/main` (5caaeda3f). De vraag: kan een groep vrienden
soepel samen beginnen, bij elkaar blijven, samen kiezen, weggaan en terugkomen, en eerlijk beloond worden?
Referentie (intern): de multiplayer van een boerderijsimulator en van een open-wereld-misdaadspel online (lobby, samen
rijden, sessiebeheer).

Bewijs: code, de pure tests (alle `scripts/coop*_test.mjs`, `scripts/coop/*_test.mjs`, de loopbaan- en samentests: groen na
de fixes hieronder, op de al bekende `coop_coverage_audit_test` na, die in `kw-samen-spelen-09-12` al gefixt is) en twee echte
sessies met twee Electron-vensters (host + 1 gast, route direct over 127.0.0.1, `scripts/coop/testbank.mjs --suite=samenqa
--fasen=qamensen[,qahalte]`), gestaged met de eigen JS en de wereld van `au-verhaal-types`. In beide runs stonden de
gebouwen rond de startplek nog niet (de geleende wereld streamde traag op een drukke machine) en was de minimap leeg bij host
en gast; dat zegt niets over Samen spelen. Geluid: `--stil`, niet gehoord.

## Cijfers

Schaal 1-5. "Samen" = werkt het echt met een gast.

| Systeem | Doel | Lus | Feedback | Beloning | Samenhang | Samen | Oordeel |
|---|---|---|---|---|---|---|---|
| Sessie, lobby en startkeuze (`lobby.js`, `launchchoice.js`, `samenhub.js`) | 4 | 4 | 3 | – | 4 | 4 | POLISH |
| Sessie van één (`coopsolo.js`) | 4 | 5 | 4 | – | 5 | 4 | AF |
| Meedoen en groepen (`coopmeedoen.js`, `coopmissie.js`, `coopgroep.js`) | 4 | 3 | 3 | 4 | 4 | 3 | POLISH |
| Groepsbonus 1+1=3 en uitbetaling (`groepsbonus.js`, `coopbeloning.js`, `deelMetGasten`) | 4 | 4 | 4 | 3 (was 2) | 3 | 4 | POLISH |
| Hostwissel (`coophostwissel*.js`) | 4 | 3 | 4 | 2 | 3 | 3 | HALF |
| Samen rijden (`coopbestuur.js`, meerijden in `coopnet.js`) | 4 | 3 | 3 | – | 4 | 3 | POLISH |
| Roepjes en pings (`coopping.js`) | 4 | 4 | 4 | – | 4 | 4 | AF |
| Snelle zinnen en doel delen (`multiplayerphrases.js`, `multiplayergoal.js`) | 3 | 4 | 3 | – | 3 | 3 | POLISH |
| Samen kiezen (`difficultyvote.js`, stemming in `coopgroep.js`) | 4 | 4 | 3 | – | 4 | 4 | POLISH |
| Opslaan in een sessie (`coopsave.js`, `guestsave.js`) | 4 | 4 | 4 | 4 | 4 | 4 | POLISH |
| Spelerslijst en verbinding (`coopspelersui.js`, `partnerhud.js`, `samensignaal.js`) | 4 | 4 | 3 (was 2) | – | 4 | 3 | POLISH |
| Bij elkaar blijven (`coopfoci.js`, `groepwarp.js`) | 4 | 3 | 3 | – | 4 | 3 | POLISH |
| Online toestemming (`onlineconsent.js`) | 4 | 4 | 4 | – | 4 | 4 | AF |

Telling: AF 3, POLISH 9, HALF 1, KAPOT 0. Met #1465 erbij was "Spelerslijst en verbinding" en de hele gastervaring KAPOT:
een gast zag geen minimap, geld, gezondheid of Spelers-knop. Dat is gefixt (zie hieronder).

## Gefixt in deze branch

- **#1465 gast zonder HUD (oorzaak gevonden en gefixt).** `story.js` zet bij stap M00 (de opening van een nieuw spel)
  `opening-wacht` op de body; die CSS-regel maakt alles in `#hud` behalve de schaderand onzichtbaar tot de film begint, en
  alleen de verhaaltik haalt hem weg. Een gast die meedoet draait `updateGameplay` (en dus `updateStory`) niet meer, dus de
  klasse bleef de hele sessie staan. Daarom zag de gast in het scorekaartbeeld van de wolfbeet alleen de rode rand: dat is
  het enige kind dat de regel uitzondert. Fix: `updateGastLokaal` (`coopgastlokaal.js`) haalt de klasse elk beeld weg; de
  film van de gastheer verbergt de HUD zelf (`cine-hide-hud`). Gemeten in de testbank: vóór de fix body
  `game-started opening-wacht`, HUD-opacity 0; na de fix `game-started`, opacity 1, minimap en Spelers-pil in beeld
  (`beeld/samen-kern/01-gast-voor-fix-geen-hud.jpg`, `02-gast-na-fix-hud-terug.jpg`). Test in `coopgastlokaal_test`.
  Commit 4e491b0c6.
- **Beloning alleen voor wie meedoet** (besluit coördinator). `deelMetGasten` (`coopnet.js`) viel zonder groep terug op
  *elke* verbonden gast: elke oogstverkoop van de host (`boerderijlive.js`, 4 plekken), de carbid- en botsautoprijs,
  drift, padel solo, ringrace en regatta solo, de kaartjescontrole, de vliegschool, de streekuitdaging, uitdagingen
  (`postgame.js`) en de medaillebonus gaven iedere gast het volle bedrag, ook wie aan de andere kant van de provincie liep.
  Met vier spelers verdiende de groep zo vier keer de oogst. Nu: zonder groep-id, zonder lopende opdracht en zonder
  `slots` betaalt de host niemand uit; bus, trekker, trein, arena en kraak noemen hun deelnemers zelf. Negen testbestanden
  die een missie-uitbetaling nabootsten zetten nu een lopende opdracht; een nieuwe test in `coopdeel_test`. Spec
  `multiplayer.md` en changelog bijgewerkt. Commit 7fa971dec.
- Spelfout "haperd" in de spelerslijst en boven de partner (`coopspelers.js`, `partnerhud.js`): nu "hapert". Commit b7694be5e.
- De testbank logt in `qamensen` voortaan de body-klassen en de HUD-opacity van de gast (`qa-mensen-gast-hud`), zodat een
  regressie van #1465 meteen in `events.jsonl` staat.

## Taken per systeem

### Sessie, lobby en startkeuze (POLISH)

Gezien in beeld: hoofdmenu, Samen spelen (Een spel openen, Meedoen, Openbare sessies), de naamkaart, de wachtkamer met
twee spelers en "Spel starten" (`beeld/samen-kern/03`, `04`). De stroom is helder en Nederlands.
- De knop "MAXIMAAL 8 SPELERS: WIJZIG NAAR 12" leest als een opdracht; liever "Spelers: 8 (wijzig)". `lobby.js` view. S, nieuw.
- Toast "Gastspeler doet mee." ligt over de knoppenbalk en de knoptekst is afgekapt. S, bestaand #1001.
- Een directe route toont de code met IP-adres (`GDE2-127.0.0.1:41000-…`) aan de host; dat mag (alleen medespelers), maar de
  kamercode is de standaard en zou ook in de uitleg voorop moeten staan. S, nieuw (controleren).

### Meedoen en groepen (POLISH)

- "Meedoen?" is 10 s en geen antwoord is nee. Wie net in een menu zit of even wegkijkt, mist een hele opdracht en zijn
  beloning. In de referenties blijft een uitnodiging staan tot je hem wegklikt of de activiteit start. Voorstel: 20 s en
  een tweede kans (opnieuw vragen bij de volgende stap als het een open stuk is, `lateInstapVoor`). `coopmeedoen.js`. S-M, nieuw (ontwerpkeuze, eigenaar).
- `krijgtDeel` telt een gast die nooit gevraagd is (late gast) als deelnemer, terwijl `meespelers` hem toeschouwer noemt.
  Na de fix hierboven alleen nog binnen een lopende opdracht; trek de twee gelijk. `coopmeedoen.js:168`. S, nieuw.
- Twee door de host gesimuleerde opdrachten naast elkaar kan nog niet (keten per groep). L, bestaand #492.

### Groepsbonus en uitbetaling (POLISH)

- 1+1=3 geldt voor missies, bijbanen, de trein en wedstrijden, maar niet voor het loonwerk op de akker van de host
  (`boerderijwereld.js:757`) of de oogst. Juist "samen boeren" levert dus niets extra op. S, nieuw.
- Het loonwerk komt pas bij "klaar" (`werkStapWereld`); bij wegvallen of hostwissel krijgt de gast niets voor 90% van een
  veld. Per strook of per hectare uitbetalen met een gebeurtenis-id. M, nieuw (ook in de scorekaart).

### Hostwissel (HALF)

- De groepsstand van "Meedoen?" gaat niet mee: na de overdracht start de nieuwe host de opdracht opnieuw en vraagt iedereen
  weer 10 s J/N; wie dat mist, verliest de beloning van een opdracht waar hij al aan meedeed. `coophostwisselnet.js:58`
  (snapshot zonder `n.meedoen`), `coopnet.js nodigUit`. M, bestaand #452.
- De boerderijstaat (trekker met werktuig, `S.werk`, voortgang op het veld) gaat niet mee; de trekker komt als kale auto
  terug en wordt als `missionCar` nooit opgeruimd. `coophostwisselwereld.js:18,116`. M, nieuw (scorekaart punt 5).
- Te bevestigen: `zetOpdracht` → `missionDebug.hervat` → `start()` zet de verhaalketen van de nieuwe host op de opdracht
  van de oude host (`coophostwisselwereld.js:50`, `missions.js:3961`). Wie in zijn eigen verhaal achterloopt, kan zo een stap
  overslaan of terugspringen. De tests stubben `hervat`. M, nieuw (eerst een test met een echte keten).
- Een PvP-arena eindigt bij een hostwissel zonder melding (`pvpArenaReset`, niet in `kanOverdragen`). S, nieuw.

### Samen rijden (POLISH)

- In de scorekaartrun kwam de auto met het stuur bij de gast 1,8 m vooruit; hier niet opnieuw gemeten (`gastrit` niet
  gedraaid). Meten met een vrije machine. S, bestaand (scorekaart punt 9).
- Een gast ziet zichzelf op zijn eigen scherm als Tammo en de host ook als Tammo (twee identieke figuren,
  `beeld/samen-kern/02`); de host ziet de gast wel met zijn eigen avatar. Het eigen lichaam van de gast hoort zijn gekozen
  avatar te tonen. M, nieuw (scorekaart punt 4; de oorzaak zit in de lokale speler van de gast, niet alleen in plek 0).

### Snelle zinnen en doel delen (POLISH)

- Opt-in en standaard uit (`samenZinnen: false`). Wie het niet aanzette, ziet een gedeeld doel van een vriend niet en de
  deler hoort daar niets over. Toon de afzender "X wil een doel delen; zet Snelle zinnen aan" of laat doel delen buiten de
  opt-in. `coopnet.js:1793`, `multiplayergoal.js`. S, nieuw.

### Samen kiezen (POLISH)

- De stemming over de moeilijkheid duurt 10 s en geen antwoord is nee; met vier spelers haalt een voorstel het zelden.
  Zelfde opmerking als bij Meedoen. `difficultyvote.js`, `groepAkkoord`. S, nieuw (ontwerpkeuze).

### Opslaan in een sessie (POLISH)

- Te bevestigen: `wijken`, `visitedLandmarks` en `streken` staan niet in `GAST_VELDEN` (`coopsave.js:68`), dus de
  60-s-checkpoint van een gast bewaart zijn ontdekkingen niet; sluit hij de app midden in een sessie, dan zijn ze weg.
  Hangt samen met #1464 (gast verkent niets). S, bestaand #1464.

### Spelerslijst en verbinding (POLISH)

- `samensignaal.js:26` zegt "Het ligt aan zijn internet, niet aan dat van jou": een rondgang-ping kan dat niet weten. S, nieuw.
- Een speler zonder bekende avatar valt terug op de naam "Tessa" (`partnerhud.js:108`); twee zulke spelers zien er gelijk uit. S, nieuw.
- Naamlabels zweven ver boven de figuur (op het dak van de bus). S, scorekaart punt 10.

### Bij elkaar blijven (POLISH)

- `warpGasten` haalt bij elke verhaalsprong en elke herkansing iedere gast mee, ook wie in een eigen activiteit, een
  bijbaan of een voertuig zit (het voertuig blijft achter). Dat botst met "spelers mogen uit elkaar" (`coopfoci.js`) en met
  wie N zei. Alleen deelnemers van de opdracht meenemen, en wie bezig is een melding geven. `groepwarp.js:42`,
  `storytravel.js:58`. M, nieuw.

## Wat ik niet heb bekeken

- Hostwissel, weggaan en terugkomen (`--suite=langweg`), samen rijden (`gastrit`), stemmen en doel delen: alleen code en
  pure tests, niet in beeld.
- Drie of vier spelers in echte vensters, een echte verbinding over internet of de openbare brokers.
- Geluid (testbank `--stil`).
- De qahalte-fase liep (ALLES OK), maar zijn beeld staat op de startplek; de gast was niet bij de bushalte te zien.

## Bewijs en commando's

- `node scripts/coop/testbank.mjs --stage=<stage> --suite=samenqa --fasen=qamensen --gasten=1 --stil`: ALLES OK, voor en na de fix.
- `node scripts/coop_licht_test.mjs`: 29/31; de twee TCP-tests (`gaten_tcp`, `regressie_tcp`) vielen op de nieuwe beloningsregel en zijn daarna aangepast en los groen (5/5, 86 controles).
- `coopdeel_test` 11/11, `coopgaten_test` 19/19, `coop/regressie_test` 467 controles, `coop/vrijdag_test` 22/22,
  `loopbaan_coop_test` 10/10, `loopbaan_voortgang_samen_test` 17/17, `coopgastlokaal_test` 5/5, `coopspelers_test` 13/13,
  `partnerhud_test` 14/14; hostwissel-, opslag-, foci- en warptests groen (23 bestanden).
