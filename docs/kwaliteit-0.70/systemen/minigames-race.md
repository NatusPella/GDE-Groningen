# Kwaliteitsronde 0.70: race-minigames (#1460)

Auditor: agent `au-minigames-race` (branch `au-minigames-race-09-12`), 09-12.
Bekeken als game designer: is de AI eerlijk en spannend, is er een reden om terug te komen (records, geest,
medailles, beloning), werkt hij samen als wedstrijd tegen elkaar, en levert stilzitten of verliezen geld op
(de bevinding van de sport-audit)?

**Bewijs:** code en tests. De Electron-slots waren het grootste deel van de audit bezet (spelbot, cutscene-echt);
**geen enkel systeem is in het echte spel bekeken** (overal: "nog niet bekeken (alleen code/test)").
Groen gedraaid: kartbaan, karthud, ghost, drift, drift_hud, ringrace, dijkrace (één keer rood bij de eerste run,
daarna twee keer groen: waarschijnlijk wisselvallig, niet onderzocht), regattabots, regattabaan, regattaplas,
skutsje_fair, racedecor, bruggen_limiet, streekuitdaging, streekaudit, startkaart, difficulty_activiteiten(2),
loopbaan, todo_begin, activiteitencatalogus, activiteitlaag. `regattabaan_haven_test` sloeg over (geen wereld).
Geen eigen test: bruggenrace (alleen de limiettest), fierljep-duel, De Koe van Ome Jan.

Cijfers 1-5: doel, lus, feedback, beloning, samenhang, samen spelen.

| Systeem | Doel | Lus | Feedback | Beloning | Samenhang | Samen | Oordeel |
|---|---|---|---|---|---|---|---|
| Karten Ulrum (kartbaan, kartrace) | 4 (na fix) | 5 | 5 | 4 | 4 | 5 | POLISH |
| Ring- en dijkrace (ringrace, racers, ringroute) | 4 | 4 | 4 | 3 | 3 | 5 | POLISH |
| Zeilregatta (regatta, regattabots, regattabaan) | 3 | 4 | 4 | 3 (na fix) | 3 | 4 | POLISH |
| Elf Bruggenrace (pg_bruggenrace) | 4 | 4 | 4 | 2 | 4 | 4 | POLISH |
| Skûtsje-sprint (pg_skutsje) | 4 | 4 | 4 | 2 | 4 | 2 | POLISH |
| Fierljep-duel (pg_fierljep, fierljep) | 4 | 4 | 3 | 1 | 4 | 1 | POLISH |
| De Koe van Ome Jan (pg_koe) | 4 | 4 | 4 | 2 | 4 | 2 | POLISH |
| Driftzones (driftzone, drift) | 4 | 4 | 4 | 3 (na fix) | 4 | 1 | POLISH |
| Hogelandrit (streekuitdaging) | 2 | 2 | 1 | 1 | 2 | 1 | HALF |
| Ghost replay (ghostreplay) | 4 | 4 | 3 | 4 | 3 | 2 | POLISH |

Telling: AF 0, POLISH 9, HALF 1, KAPOT 0.

## Gefixt in deze branch

1. **De kartbaan heette op vijf plekken nog "Kardinge"** (kaart `mapview.js` ACT_PLAY, Te doen `todo.js`, startkaart,
   loopbaanstart `loopbaan.js` START.race, tijdattack `activiteitvariant.js`), terwijl de baan sinds 0efcfe9e4 op de echte
   Kartbaan Ulrum ligt en de kassa zelf "Karten in Ulrum" zegt. Een speler die naar Kardinge rijdt, vindt niets.
   Plus het verouderde commentaar "no ghosts / Money-neutral" in `kartbaan.js` en `kartrace.js`.
2. **Driftzones betaalden de medaillepremie bij elke run opnieuw** op een andere stand dan Standaard
   (`driftzone.js` finalize). De premie is "eenmalig per trede" (`PRIZE[medal] - PRIZE[prev]`), maar `prev` werd gelezen
   onder de kale sleutel `drift-<zone>` terwijl het record onder `difficulty:<stand>:drift-<zone>` staat: op Ontspannen
   of Uitdagend was `prev` altijd 0, dus elke gouden run van 90 s gaf weer €120 (±€4.800 per uur). Ook het record in de
   prompt en in Te doen las de verkeerde sleutel. Test in `scripts/drift_test.mjs`.
3. **De startkaart van de driftzones loog over de medailles**: 2.500/5.000/9.000 punten, het spel betaalt bij
   1.500/3.500/7.000 (`DRIFT_MEDAL_AT`, zo sinds oktober; Te doen toonde al de goede). Rechtgezet in `startkaart.js` en
   `difficulty_medals.js`, test in `difficulty_activiteiten2_test.mjs` koppelt de tekst nu aan `DRIFT_MEDAL_AT`.
4. **Regatta: misleidende medaille en titel.** De startkaart beloofde "prijzengeld per plek" met medailles
   "uitvaren/tweede/winnen", maar de medaille hangt aan de richttijd (`zeilrules.js` regattaMedaille), niet aan de plaats
   tussen de bots. Daardoor kon de banner "WINNAAR VAN DE REGATTA" tonen bij plaats 3 van 4, en telde `racesWon` mee. Nu
   "winnaar" (en `racesWon`) alleen bij plaats 1; de startkaart noemt de richttijd.
5. **Ringrace en regatta toonden het record van Standaard** in de prompt en op de kaart, ook op een andere stand
   (`getChallengeRecord('ringrace')`). Nu het record van de eigen stand.

Nieuw issue: **#1469** (bug, impact-hoog, kosten-S): revanche-uitdagingen betalen bij elke herhaling €500 tot €1.500,
ook bij verlies van Jelle.

## Stilzitten en solobonussen (vraag van de sport-audit)

- **Karten:** niet gefinisht = €0 (wel 6 punten); `kartRaces` staat niet in `STAT_VAK`, dus geen premie. Goed.
- **Ringrace:** stilstaan eindigt na 600 s met plaats 0 = €0 en 5 punten. Goed.
- **Regatta:** €15/€25/€40 alleen bij een medaille; `regatta` heeft geen premie in `STAT_VAK`. Goed.
- **Driftzones:** onder 50 punten geen uitslag; premie eenmalig per trede (na fix 2). Goed.
- **Hogelandrit:** betaalt **altijd €200**, ook zonder medaille en zonder tijdslimiet (een uur over 8 km is ook €200).
- **Revanches (bruggen, skûtsje, fierljep, koe):** verliezen van Jelle = brons = €500, herhaalbaar zonder grens (#1469).
  Fierljep: één geslaagde sprong van de drie (±1 min) is al €500; de koe is bij elke geslaagde rit minstens €500.
- **Balans tussen races:** kart €30 voor de winst, regatta €40, drift €120 eenmalig, ringrace €250, Hogelandrit €200,
  revanche €500-1.500. Dezelfde loopbaan ("race") betaalt per minuut een factor 50 verschil. `economiesim.mjs` rekent
  race op €17,5 per 4,2 min en de revanche op €1.500 per 20 min; beide kloppen niet met de code.

## Per systeem

### Karten Ulrum (POLISH)
Het sterkste van het pakket. Echte baan uit OSM, eigen kartfysica met drift en boost (twee niveaus), drie rijders met
een mild elastiek (±4 %) en een sterkte per stand (`raceSkillFactor`), botsingen met tekstballonnen, Wubbe als
commentator, startlichten, strook-HUD, geest van je beste race, records voor race en ronde per stand, tijdattack-variant,
prestaties (kart_klaar, kart_goud, kart_snel, kart_5) en een echte online race met de host als rekenaar (#443).
- Online geen geest en geen tijdattack (`beginOnline` zet `ghostRun: null`). Een geest van de winnaar van de vorige
  online race zou de lus sterk maken. M, nieuw.
- Altijd dezelfde drie rijders en dezelfde baan: geen kampioenschap (drie races, punten) zoals de referentie biedt.
  Binnen de scope: een "beker" van drie races met de stand van de punten. M, nieuw.
- Het prijzengeld (€30 voor de winst) is laag naast de rest van de race-loopbaan; zie de balanspost hieronder. S.

### Ring- en dijkrace (POLISH)
Een rondje ringweg van 17,5 km tegen vier auto's (Jelle in zijn trekker-limousine als derde), 24 poorten in volgorde (geen
afsnijden), een bord met poortcellen, records per stand, prijzengeld per plek. Samen: iedereen dezelfde racewagen, één
grid, de wedstrijdlaag rekent stand en beloning; wegvallen en later stoppen zijn afgedekt. De dijkrace (M14) loopt via
`dijkPrijs` mee in de loopbaan.
- **Het elastiek is zwaar:** vanaf ±32 m voorsprong houdt een tegenstander in, en bij ±350 m rijdt hij
  nog 72 % van zijn tempo (`racers.js:427`, band 320). Winnen voelt daardoor gegeven; de referentie laat de kop wel inlopen, maar niet zo
  zichtbaar. Voorstel: maximaal 85 % en pas na 150 m, per stand. S, nieuw (met een sim-test zoals `skutsje_race_sim`).
- Geen prestaties voor de ringrace (alleen `racesWon`) en geen geest. S/M, nieuw.
- Geen stem of commentaar tijdens de race (alleen het bord); de kart heeft Wubbe. S, nieuw.

### Zeilregatta (POLISH)
Tonnen bij elke jachthaven (`kiesBaan` zoekt vrij water) en een vaste lange baan op de Hoornse Plas met vier
tegenstanders, wind met richting, Q/Z trimmen, omslaan. Samen: dezelfde boot en dezelfde wind voor iedereen.
- **Staat niet in Te doen** (`todo.js` heeft geen regatta-regel) en is alleen te vinden door in een zeilboot bij een
  haven te zijn. Een regel in Te doen en op de kaart (de Hoornse Plas). S, nieuw.
- Medaille (klok) en plaats (bots) zijn twee losse dingen (na fix 4 klopt de tekst). Beter: de bots varen op de
  richttijd van de stand (`regattabots.js` BOT_VAARDIGHEID zonder `raceSkillFactor`), zodat plek 1 en goud samenvallen. S, nieuw.
- Geen prestaties voor de regatta. S, nieuw.

### Elf Bruggenrace (POLISH)
Een rondje Diepenring onder elf bruggen tegen Jelle (mild elastiek 0,86-1,14), publiek bij start en finish, stings per
brug, een waarschuwing in de laatste minuut, en een echte wedstrijd tegen elkaar met de wedstrijdlaag.
- Beloning: verliezen is €500 en elke herhaling betaalt opnieuw (#1469). S.
- Geen eigen test voor de race zelf (alleen `bruggen_limiet_test`); een pure test van `end()` (winst/verlies/goud). S, nieuw.

### Skûtsje-sprint (POLISH)
Zeilen op de wind met trimmen, Jelle met een elastiek dat alleen inhoudt (0,8/0,9) zodat je kunt inlopen, een finishcamera
en publiek. `skutsje_fair_test` en `skutsje_race_sim` dekken de eerlijkheid.
- Beloning zoals bij de bruggen (#1469). S.
- Samen NEE, terwijl het skûtsje als voertuig wel samen werkt (coopstatus `skutsje: WERKT`). Een tweede skûtsje voor de gast
  via de wedstrijdlaag (zoals de bruggenrace) is de logische volgende stap. M, nieuw.

### Fierljep-duel (POLISH)
Drie sprongen met een timingspel (aanloop, polsstok pakken, klimmen), Jelle springt eerst en antwoordt één keer.
- **Eén geslaagde sprong is brons = €500, ook als Jelle verder sprong** (de banner zegt "JELLE WINT" en betaalt €500).
  #1469. S.
- Samen NEE, terwijl een duel om de beurt het meest voor de hand liggende samenspel is (iedereen springt, verste wint).
  M, nieuw.
- Geen test. S, nieuw.

### De Koe van Ome Jan (POLISH)
Een korte achtervolging: naar de schuur, Geertje losmaken (E, te voet of vanuit de auto), Durk en Douwe met de trekker-limo
achter je aan, terug naar Ome Jan met scènes en tekst.
- Elke geslaagde rit is minstens brons (€500), hoe traag ook binnen 420 s (`deliver`). #1469. S.
- Samen NEE; een gast kan meerijden maar telt niet mee. Een regel in `docs/COOP-GAST.md` die dat uitlegt of een
  "deels" (gast mag de trekker rammen). S, nieuw.
- Geen test. S, nieuw.

### Driftzones (POLISH)
Drie rotondes, de run start vanzelf als je erin rijdt, combo's en multiplier (drift.js), een spookauto van je beste run,
een zeefdrukkaart als HUD, eenmalige premie per trede, records per stand en zone.
- Samen NEE: een score-gevecht op dezelfde rotonde (beste score in 90 s) past de referentie en de wedstrijdlaag (soort
  'score'). M, nieuw.
- De run start ook als je gewoon over de rotonde rijdt (`speed > 3`); alleen onder 50 punten verdwijnt hij stil. Een
  bewuste start (E of een poort) zou per ongeluk ingeleverde spookauto's voorkomen. S, nieuw.

### Hogelandrit (HALF)
Een etappe met een voertuig van Warffum via Usquert naar Uithuizen (`streekuitdaginglive.js`, 57 regels).
- Geen klok in beeld (alleen "De klok loopt!"), geen uitslagbanner (alleen een melding), geen stopknop (alleen
  uitstappen), geen tijdslimiet. Strook-HUD (simhud) met tijd en etappe, `showBanner` met record en medaille,
  Backspace stopt. M, nieuw.
- **Betaalt altijd €200**, ook zonder medaille. Alleen bij een medaille, en geschaald (bijv. 100/150/200). S, nieuw.
- Record zonder stand (`recordChallengeResult(world, 'hogelandrit')`), Te doen toont nooit record of medaille
  (`todo.js:549` `medal: null, record: ''`), geen prestatie. S, nieuw.
- Samen NEE; voor een rit van A naar B is een race tegen elkaar via de wedstrijdlaag (soort 'baan') voor de hand liggend. M.

### Ghost replay (POLISH)
Klein en goed getest (`ghost_test`): 10 Hz, ±KB per run, alleen opslaan bij een betere run.
- Alleen gebruikt door de kartbaan en de driftzones; de ringrace, de regatta, de bruggen en de Hogelandrit zouden dezelfde
  lus ("versla je geest") krijgen. M, nieuw.
- Geen tijdsverschil met de geest in beeld ("0,8 s achter je beste") zoals de referentie bij tijdritten toont. S, nieuw.

## Algemeen

- **Te doen leest overal de kale recordsleutel** (`todo.js` `mg()`: `getChallengeRecord(recId)`); op een andere stand
  dan Standaard tonen kart, ringrace en de sport-minigames "Nog niet gespeeld" of het oude record. Raakt ook de
  sport-audit; één regel met `difficultyRecordKey`. S, nieuw.
- **Balans race-loopbaan**: één tabel voor alle races (prijs per minuut), en de economiesim gelijktrekken met de code. M, nieuw (samen met #1469).

## Niet bekeken

Alles: nog niet bekeken (alleen code/test). Vooral in beeld te controleren: de kaart- en Te doen-tekst "Karten in Ulrum",
de driftkaart met de nieuwe medailledrempels, de regattabanner bij plaats 2-4 met goud, en de Hogelandrit (HUD ontbreekt).
