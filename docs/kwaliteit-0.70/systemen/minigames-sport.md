# Kwaliteitsronde 0.70: sport-minigames (#1460)

Auditor: agent `au-minigames-sport` (branch `au-minigames-sport-09-12`), 09-12.
Bekeken als game designer: is de besturing goed, is er een reden om terug te komen (records, medailles,
beloning, samen) en is het een volwaardige activiteit of een balkje?

**Bewijs:** code en tests. Alle drie de Electron-slots waren tijdens de audit bezet; **geen enkel systeem is in
het echte spel bekeken** (overal: "nog niet bekeken (alleen code/test)"). Groen gedraaid: discgolfhud, golfhud,
golfbeurt, golfetiquette, golfphysics, pitchhud, pitchputt_run, skatehud, skatefiets, padelhud, padelrules,
padelbeweging, coopwedstrijd_padel, zwemhud, klimhud, zwemklim, wandelhud, wandeling_activiteit, wrakduiken,
activityfilter, startkaart, verfijn_minigames, minigamekit. `minigames_test`, `minigames2_test` en
`minigames3_test` vragen de provinciedata (zie het eindbericht voor de uitslag met `GDE_PROVINCE_SRC`).

Cijfers 1-5: doel, lus, feedback, beloning, samenhang, samen spelen.

| Systeem | Doel | Lus | Feedback | Beloning | Samenhang | Samen | Oordeel |
|---|---|---|---|---|---|---|---|
| Discgolf Stadspark | 5 | 4 | 5 | 3 | 4 | 4 | POLISH |
| Pitch & putt | 5 | 5 | 5 | 3 | 4 | 5 | AF |
| Skatepark (skateboard) | 4 | 4 | 4 | 3 | 3 | 4 | POLISH |
| Fietsronde in het skatepark | 2 | 2 | 1 | 1 | 1 | 1 | HALF |
| Padel | 4 | 4 | 4 | 4 | 5 | 4 | POLISH |
| Zwembad Het Natte Papier | 3 | 4 | 4 | 2 | 2 | 1 | POLISH |
| Klimtoren Zernike | 4 | 4 | 4 | 3 | 3 | 4 | POLISH |
| Waterskiën Grunopark | 4 | 3 | 3 | 2 | 2 | 1 | POLISH (na fix) |
| Wrakduiken | 2 | 1 | 2 | 2 | 3 | 1 | HALF |
| Wandeling Winsum | 3 | 3 (na fix) | 4 | 2 | 2 | 2 | POLISH |

Telling: AF 1, POLISH 7, HALF 2, KAPOT 0 (vóór de fixes waren waterskiën en de wandeling feitelijk KAPOT:
omgekeerde besturing en een wandeling die na 400 m bevroor).

## Gefixt in deze branch

1. **Waterskiën: A en D stonden andersom** (`game/js/waterski.js:188`). A gaf `steer +1` en dat schuift de skiër
   naar +v; in `frame()` ligt +v rechts van de vaarrichting (de y van de kaart loopt naar het zuiden; zelfde conventie
   als discgolf `D = yaw+` en skatepark `D = a+`). Zo stond het sinds de bouw (4bc85c588). Ook het misleidende commentaar
   in `minigamekit.js` (`v to its left`) rechtgezet. Nog niet in beeld geverifieerd.
2. **Discgolf: de Spatie die de ronde kiest kostte een slag** (`discgolf.js` updateGame). `consume` wist alleen
   `wasPressed`; de nog ingedrukte Spatie begon in de fase `aim` meteen te laden en het loslaten gooide een worp van
   12-20%. Nu wacht de worp tot de Spatie los is.
3. **Wandeling Winsum bevroor na 400 m** (`activityfilter.js`, `wandeling.js`). De filter van #654 tikt alleen
   activiteiten die `active()` zijn of een spot binnen 400 m hebben; de wandeling is bewust niet `active` en de
   dijkpost ligt 1,2 km van de startpaal (route 2,7 km). Na ±400 m tikte hij niet meer: geen stempel, geen HUD.
   Nieuwe haak `bezig()`; test in `scripts/wandeling_activiteit_test.mjs`.

## Per minigame

### Discgolf (POLISH)
Sterk: echt vliegmodel (hyzer/anhyzer, fade, wind, bomen, kettingen die eruit rammelen), vier rondes (negen, de
achterkant, achttien, dichtbij), records per moeilijkheid, medailles, prestaties, caddie met tekst, strook-HUD met
streefkracht, Samen spelen als echte wedstrijd met dezelfde wind (#443). Herspeelbaar: de wind per baan is willekeurig.
- Solo betaalt alleen de premie van `recordStat('discgolfRounds')` (€20, ook bij een ronde zonder medaille), terwijl de
  banner `reward: 0` toont en de startkaart "prijzengeld per plek" belooft (dat is alleen online). Premie in de
  uitslagbanner zetten en de startkaarttekst splitsen (solo / samen). `discgolf.js:575`, `startkaart.js:51`. S, nieuw.
- Online is altijd negen banen; de keuze voor achterkant of dichtbij ontbreekt samen. `discgolf.js:316`. M, nieuw.

### Pitch & putt (AF)
Echte golfbanen uit de provincie (#174), hellende greens met pijlen, bunkers, Sir Cedric en Wolfie (etiquette),
pass-and-play voor 2-4 spelers op één scherm en een online wedstrijd. Het meest "af" van het pakket.
- Zelfde premie- en startkaarttekst als discgolf (€15 per ronde, `startkaart.js:56`). S, nieuw (samen met discgolf).

### Skatepark (POLISH)
Combo-systeem met oplopende keten, grinds, flips, 90 s run, een combo-variant met eigen record; online twee runs van 45 s.
- De premie (€10 via `skateRuns`) komt ook bij een run waarin je niets doet: ±€350 per uur stilstaan. Premie pas bij brons.
  `loopbaan.js:221` (STAT_VAK) of `skatepark.js:442`. S, nieuw.
- Geen trucslijst of doel per run (bijv. "doe een 50-50 op de rail") zoals een sportgame die biedt; nu alleen een totaalscore. M, nieuw.

### Fietsronde in het skatepark (HALF)
`skatefiets.js` (69 regels): op de fiets bij het park E, dan een minuut wheelies/sprongen/stoppies. Geen HUD (alleen
een melding per 10 s), geen aftelling in beeld, geen startkaart, geen premie, prestatie of stat, banner altijd
`kind: 'pass'`, stoppen kan alleen door af te stappen of weg te rijden. Niet in coopstatus.
- Strook-HUD (simhud) met tijd, punten en laatste truc; startkaart-item; Backspace stopt. M, nieuw.
- Prestatie en stat (`recordStat`) zodat het meetelt in Te doen en loopbaan. S, nieuw.
- Regel in `coopstatus.js` (lokaal per speler is logisch). S, nieuw.

### Padel (POLISH)
Volwaardig: dubbelspel met maat, padelregels (onderhandse service, glas, golden point), Durk en Douwe in het verhaal,
padelfit-buff, prijzengeld, loopbaanvak, eigen kaartje, online wedstrijd. Besturing: lopen met WASD, Spatie slaat als
de ring groen is, richten tijdens de slag.
- Altijd dezelfde tegenstanders (Hinderk en Grietje, één sterkte) en geen moeilijkheid: het record (`'padel'`) is niet
  per stand zoals de rest (`padel.js:1095`). Een tweede, sterker duo of een ladder geeft een reden om terug te komen. M, nieuw.
- Geen startkaart-item (padel is een minigame, geen activiteit): alleen een tipkaart. S, nieuw.

### Zwembad (POLISH)
Ritmespel (A/D om en om, Spatie duikt en keert), 100 m tegen de klok, records en prestaties, onthulling. Gratis, geen premie.
- Samen spelen staat op NEE terwijl vier banen een natuurlijke race zijn; `registreerWedstrijd` met `soort: 'tijd'` zoals
  de klimtoren. `zwembad.js`, `coopstatus.js:92`. M, nieuw.
- Inhoud dun: één afstand. Een 50 m sprint of estafette als tweede ronde. M, nieuw.

### Klimtoren (POLISH)
Goed bedacht tweehandsgrijpen, magnesium, vallen kost tijd, tikstand voor toegankelijkheid, online tijdwedstrijd.
- De wand is altijd dezelfde (`seed = 7`, `klimtoren.js:57`): na een paar keer is het een uit het hoofd geleerde route.
  Een tweede route of een dagroute. S/M, nieuw.

### Waterskiën (POLISH na fix)
Boeien, golfsprongen met draai en grab, drie valpartijen. Besturing was omgedraaid (gefixt, nog niet in beeld bekeken).
- HUD is nog het oude bord (`createBoard`), niet de strook (`simhud`) van #985 zoals zwembad, klimtoren en skatepark. M, nieuw.
- Niets doen achter de boot levert 120 punten en de premie van €10 per ±50 s (`skiRuns`, `loopbaan.js:224`). Premie pas bij brons. S, nieuw.
- Samen spelen NEE: een tweede boot of om de beurt met een gemeenschappelijk bord. L, nieuw.

### Wrakduiken (HALF)
Drie plekken (Lauwersmeer, Lauwersoog, Delfzijl), E drukken geeft een blauwe overlay van 2 s en een vondst in het album.
Er is geen wrak in de wereld te zien (het commentaar in `wrakduikenlive.js` zegt "je ziet het wrak", maar er is alleen
een kaarticoon en een tekst), geen besturing, geen uitdaging, eenmalig per plek. Dit is een verzamelobject, geen minigame.
- Of het eerlijk "verzamelen" noemen (Te doen doet dat al), of een korte duik: zuurstofbalk, onder water zwemmen naar
  het wrak, voorwerp zoeken. `wrakduikenlive.js`. L, nieuw.
- Een gast krijgt alleen "alleen in je eigen spel"; lokaal per speler duiken kan zonder wereldstaat. S/M, nieuw.

### Wandeling Winsum (POLISH na fix)
Vijf stempelposten op het Pieterpad, tempo bepaalt de medaille, de speler blijft vrij lopen.
- Volgens het eigen commentaar zijn de stempelcoördinaten "approximate and not yet checked against the tiles"
  (`wandeling.js:27`, `wandelrules.js:8`): posten kunnen in een sloot of erf liggen. Controleren met plek_probe. S, nieuw.
- Medaille op tempo: rennen is goud, wat botst met "wandelen is het punt". Overwegen. S, ontwerpkeuze eigenaar/panel.
- Samen DEELS host-only; een eigen wandeling per speler (zoals hengelen) ligt voor de hand. M, `coopstatus.js:131`.

## Vergeleken met de referentie (sport in een groot open-wereldspel)
Wat daar herspeelbaarheid geeft: tegenstanders met niveaus, een ladder of toernooi, inzet/weddenschap met een NPC,
uitdagingen per sessie, en dat je het samen met vrienden doet. Discgolf, pitch & putt en padel zitten daar dicht bij;
de rest heeft records en medailles maar mist een tweede laag (ladder, variant, dagdoel). Het grootste gat voor
"samen spelen met vrienden" zijn zwembad, waterskiën, wandeling en wrakduiken (NEE of host-only).

## Top 5 taken
1. Fietsronde: HUD, startkaart, stopknop, prestatie (HALF → POLISH). M.
2. Wrakduiken: echte duik of eerlijk als verzamelen presenteren. L.
3. Zwembad als tijdwedstrijd in Samen spelen. M.
4. Premie solo eerlijk tonen (banner, startkaart) en pas bij brons uitbetalen. S.
5. Padel: tweede tegenstandersduo/ladder en records per stand. M.
