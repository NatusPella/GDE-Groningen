# Kwaliteitsronde 0.70, G42: alle minigames met een eerlijk oordeel (#1460)

Opdracht van de eigenaar (11-12, punt 3): "Minigames: minder maar elk heel goed." Eerst een lijst met een eerlijk oordeel,
dan de zwakke oppoetsen; wat niet te redden is gaat achter een vlag uit (niet verwijderen).

Agent: G42-mini (branch `fase4-bijbanen-mini`, vanaf `fase4-bijbanen`), 11-12.

**Bron:** de drie systeemaudits van 09-12 (`systemen/minigames-race.md`, `minigames-sport.md`, `vrije-tijd.md`) en de code
van nu. Wat sinds 09-12 al gefixt is, is nagegaan in git log en in de code (o.a. #1469 revanches, #1475 premies en
startkaarten, #1479 regatta in Te doen, G4 carbid, G11 zwemmen en reuzenrad samen, G17 wrakduiken, duif en de koe-test).

**Bewijs:** alleen code en tests. **Geen enkele minigame is in deze ronde in het echte spel bekeken** (geen Electron in
deze opdracht): overal "nog niet bekeken (alleen code/test)". De rij "Bugs" noemt wat in de code nog open staat.

Oordeel: **GOED** (af en leuk, hooguit kleine wensen), **OPPOETSEN** (werkt, maar een duidelijk gat in spel, uitleg of
beloning), **VLAG UIT** (niet te redden binnen de ronde). Samen: W = werkt, D = deels, N = nee (register `coopstatus.js`).

## Telling

GOED 25 · OPPOETSEN 9 · VLAG UIT 0 (34 rijen). In deze ronde opgepoetst (van OPPOETSEN of HALF naar GOED): fietsronde,
Hogelandrit, penaltyserie, pitch & putt (premie), reuzenrad (startkaart).

Geen enkele minigame is achter een vlag gezet. De zwakste (wrakduiken, evenementen) zijn geen kapotte spellen maar dunne
verzamel- en sfeeronderdelen die eerlijk zo heten in Te doen ("Verzamelen", "Evenementen"); uitzetten haalt inhoud weg
zonder iets te repareren. Besluit eigenaar: "alles eerst fixen en afmaken".

## De lijst

| Minigame | Speelbaarheid | Uitleg (startkaart/HUD) | Besturing | Beloning | Bugs (open) | Samen | Oordeel |
|---|---|---|---|---|---|---|---|
| Karten Ulrum (`kartbaan.js`, `kartrace.js`) | Echte baan, drift en boost, drie rijders met mild elastiek, geest | Startkaart, strook, startlichten, Wubbe | W/S/A/D, Spatie handrem | €80/50/30/10 per plek (#1475), niet gefinisht €0 | Online geen geest | W (echte race) | GOED |
| Ringrace (`ringrace.js`, `racers.js`) | 24 poorten, vier auto's; elastiek nu vanaf 150 m en hooguit 0,85 (`racers.js:215` RING_BAND) | Startkaart, bord met poorten | Rijden | Per plek, stilstaan €0 | Geen geest, geen prestaties | W | GOED |
| Zeilregatta (`regatta.js`, `regattabots.js`) | Wind, trimmen, tonnen; bots volgen de stand (`regattabots.js:9`) | Startkaart noemt de richttijd; nu in Te doen (#1479) | Q/Z, sturen | €15/25/40 x3 (#1475) bij medaille | Geen prestaties | W | GOED |
| Elf Bruggenrace (`pg_bruggenrace.js`) | Diepenring onder elf bruggen tegen Jelle | Publiek, stings, laatste-minuut-waarschuwing | Varen | Eén keer per medailletrede, niets bij verlies (#1469) | – | W | GOED |
| Skûtsje-sprint (`pg_skutsje.js`) | Zeilen op de wind, eerlijk elastiek (`skutsje_fair_test`) | Finishcamera, publiek | Trimmen | Zoals bruggen (#1469) | – | N (eigen voertuig per speler nodig) | GOED |
| Fierljep-duel (`pg_fierljep.js`) | Drie sprongen met timing; test sinds G17 (`fierljep_duel_test`) | Banner | Timing | Zoals bruggen (#1469) | – | N | GOED |
| De Koe van Ome Jan (`pg_koe.js`) | Achtervolging met Durk en Douwe; test sinds G17 (`koe_test`) | Scènes en tekst | Rijden, E | Zoals bruggen (#1469) | – | N | GOED |
| Driftzones (`driftzone.js`, `drift.js`) | Combo's, spookauto, zeefdrukkaart | Startkaart met de echte drempels (09-12) | W, Spatie | Eenmalig per trede (09-12 gefixt) | Start ook als je er gewoon doorheen rijdt (niet nagegaan of dat nog zo is) | N | GOED |
| Hogelandrit (`streekuitdaging*.js`) | Etappe Warffum, Usquert, Uithuizen | **Was:** alleen "De klok loopt!". **Nu:** startkaart, strook met klok, etappe en tijd tot de volgende medaille, uitslagbanner | Rijden, **nu** Backspace stopt, limiet 15 min | Alleen bij medaille €100/150/200 (#1475) | Medailletijden (3:00/4:00/5:30) niet nagemeten op de echte weg; record niet per stand (tijden schalen niet) | N | GOED (opgepoetst) |
| Discgolf (`discgolf.js`) | Echt vliegmodel, wind, vier rondes | Startkaart en banner met premie (#1475) | A/D, Spatie laden | €20 premie per ronde, samen per plek | Online altijd negen banen | W | GOED |
| Pitch & putt (`pitchputt.js`) | Echte golfbanen, hellende greens, pass-and-play | **Nu** premie in de uitslag en op de startkaart (`pitchputt.js:569`) | A/D, Spatie | €15 premie per ronde (vraagt echt slaan), samen per plek | – | W | GOED (opgepoetst) |
| Penaltyserie (`penalty.js`) | Vijf penalty's op de keeper | Startkaart, banner | Richten, Spatie | **Was:** €10 ook voor vijf keer naast. **Nu:** premie vanaf brons, in de uitslag (`penalty.js:391`) | – | W | GOED (opgepoetst) |
| Voetbalwedstrijd (`voetbal*.js`) | Groot eigen systeem (competitie, commentaar) | Startkaart | Lopen, passen, schieten | Per uitslag | Buiten deze ronde niet beoordeeld (eigen audit) | W | GOED (niet herzien) |
| Skatepark (`skatepark.js`) | Combo-keten, grinds, flips | Startkaart, strook | W, Spatie, E, F | Premie vanaf brons, in de uitslag (#1475) | Geen trucdoelen per run | W | GOED |
| Fietsronde in het skatepark (`skatefiets.js`) | Wheelies, sprongetjes, stoppies | **Was:** een melding per 10 s, geen klok, geen startkaart. **Nu:** startkaart, strook met klok, punten, trucs en volgende medaille, banner met volgende trede | **Nu** Backspace stopt | Record per stand, loopbaanpunten, teller alleen bij punten; geen premie | Geen prestatie | Iedereen lokaal (niet in het register) | GOED (opgepoetst) |
| Padel (`padel.js`) | Dubbel met maat, padelregels | Tipkaart, strook | Lopen, Spatie | Prijzengeld, padelfit | Eén tegenstandersduo; record niet per stand (`padel.js:1095`, padel kent geen stand) | W | GOED |
| Zwembad (`zwembad.js`) | Ritmespel 100 m | Startkaart, strook | A/D, Spatie | Record en prestaties (gratis) | Eén afstand | W (lokaal, G11) | GOED |
| Klimtoren Zernike (`klimtoren.js`) | Tweehandsgrijpen; dagroute (`climbrules.js:39`) | Startkaart, strook | A/D | Per plek, premie per top | – | W | GOED |
| Waterskiën (`waterski.js`) | Boeien, golfsprongen; A/D rechtgezet (09-12) | Startkaart; HUD is nog het oude bord (`waterski.js:287` createBoard) | A/D, Spatie | Premie vanaf brons (#1475) | Geen strook; A/D nog niet in beeld bevestigd | N | OPPOETSEN |
| Wrakduiken (`wrakduikenlive.js`) | E geeft 2 s blauwe waas en een vondst; geen wrak, geen uitdaging | Te doen noemt het eerlijk "Verzamelen" | E | Album, eenmalig | Het commentaar belooft "je ziet het wrak" | W (lokaal, G17) | OPPOETSEN (verzamelen, geen spel) |
| Wandeling Winsum (`wandeling.js`) | Vijf stempelposten; bevriezen na 400 m gefixt (09-12) | Startkaart, strook | Lopen, Backspace | Record en prestaties | Posten niet gecontroleerd tegen de tegels; rennen geeft goud | D (host-only) | OPPOETSEN |
| Hengelen en visboek (`hengelen.js`) | 7 watertypen, 29 soorten, tuig | Startkaart met premie (#1475), strook | I, Spatie | Vangstgeld, premie alleen met vangst | Geen drilfase; aas bij mislukte worp | W | GOED |
| Carbidschieten (`carbid.js`) | Richten, water, aansteken, wind | Startkaart met de echte bedragen | A/D/W/S, Spatie, E | Eerste goud per dag vol, daarna €15 (#1469) | Verhaalstap uit | W (lokaal, G4) | GOED |
| Kermis-botsauto's (`kermis.js`) | Flankbotsen, publiek | Startkaart met prijs en premie (#1475); onthulling één keer per sessie | W/S, A/D | €5/12/25, dubbel op kermisavond | – | N | GOED |
| Reuzenrad Hoogvlieger (`reuzenrad.js`) | Attractie: meedraaien en rondkijken | **Was:** startkaart met medailles voor 1/3/5 ritjes die niet bestaan. **Nu:** geen medailles, wel de prestaties bij 1 en 5 | E, muis | Kost €2, betaalt niets | – | W (G11) | GOED (opgepoetst) |
| Beiaard (`carillon.js`) | Ritme op acht klokken | Startkaart, volgende trede (09-12) | Q/E, Spatie | Record; een ronde zonder aanslag telt niet meer (`5cbd8ebe4`) | Drie deuntjes | W (lokaal) | GOED |
| Pannenkoekenschip (`pannenkoek.js`) | Drie pannen, gasten met geduld | Startkaart met de echte toetsen en premie | 1/2/3, Q/W/E/R | Premie alleen met een bediende gast, in de banner | – | W | GOED |
| Duivenmodus (`pigeonmode.js`) | Vliegen, landen, poepen, zwerm | Toetshints | Muis, Spatie, Shift | Geen geld | Veel Groningse regels (besluit 29-11: geen Gronings), niet nagelopen | D (G17) | OPPOETSEN |
| Dorpsuitjes: quiz (`dorpsuitjes.js`) | Acht vragen per dorp | Paneel | Kiezen | Eerste keer per dorp, daarna voor de eer (09-12) | Na één keer geen reden om terug te komen | geen regel in het register | OPPOETSEN |
| Dorpsuitjes: tennis | Echt spel | Eigen paneel met inline stijl (#633) | – | – | Eigen paneel niet in de huisstijl | geen regel | OPPOETSEN |
| Dorpsuitjes: specials (molen, toren, boot) | Scènes van 7-14 s zonder input | – | – | Klein | Geen spel, eenmalig | geen regel | OPPOETSEN |
| Vliegschool De Windwijzer (`vliegschool.js`) | Twintig lessen; links/rechts en de heli-crash gefixt | Startkaart, strook | W/S, A/D, Spatie, Ctrl | Eenmalig per les; gezakt telt niet meer als klus (`vliegschool.js:468`) | Brevet ontgrendelt niets | N | GOED |
| Evenementen (`evenementenact.js`) | Sfeer, menigte; niets te doen (`evenementenact.js:48` interact false) | Startkaart eerlijk ("een streepje in je lijst") | Langskomen | Geen | Paspoort (#1471) | D | OPPOETSEN |
| Fotomodus (`fotomodus.js`) | Prima gereedschap: filters, weer, tijd | Geen opdracht | Muis, toetsen | Geen | Geen doel, geen controllerknop | lokaal | GOED als gereedschap; als activiteit OPPOETSEN |
| Geheimpjes, Kroketkoning, Boerenwerk | Geen minigames in de zin van deze lijst (verzamelen, bezit, akkerwerk) | Startkaart | – | – | Niet herzien | – | buiten de lijst |

Telling van de rijen hierboven (zonder "buiten de lijst"): GOED 25 (waarvan 5 in deze ronde opgepoetst en de voetbalwedstrijd
niet herzien), OPPOETSEN 9 (de drie dorpsuitjes elk apart; de fotomodus telt als OPPOETSEN als activiteit).

## Wat er in deze ronde veranderde

1. **Fietsronde** (`skatefiets.js`, nieuw `skatebikehud.js`): de gedeelde strook (simhud) met de tijd als meter,
   de punten groot, wheelie/sprongen/stoppies en de volgende medaille; een truc springt op; de startkaart (nieuwe tabel
   `STARTKAART_EXTRA` in `startkaart.js`, zodat de activiteitentabel één-op-één met `activities.js` blijft); Backspace
   stopt (stopconventie); de uitslag met titel per medaille, volgende trede en record; een ronde zonder één punt telt niet
   voor record en teller; `skatefietsRuns` in de loopbaan (vak buiten, zonder premie); de medaille-eisen schalen op de
   startkaart mee met de stand (`difficulty_medals.js`). Test: `scripts/skatefiets_test.mjs` (33 controles).
2. **Hogelandrit** (`streekuitdaging.js`, `streekuitdaginglive.js`): de klok staat in beeld met de etappe en de tijd die nog
   rest voor de volgende medaille; de startkaart opent de rit; een uitslagbanner met tijd, medaille, prijzengeld en de
   volgende trede; Backspace stopt; na 15 minuten stopt de rit vanzelf; het routepunt verdwijnt aan het eind; het
   prijzengeld wordt niet gedeeld met een gast die niet meerijdt; de helptekst noemt de stoptoets en de tijden. Test:
   `scripts/streekuitdaging_test.mjs` (8 controles).
3. **Eerlijke premies:** de penaltyserie betaalt de €10 pas vanaf brons en toont hem in de uitslag; pitch & putt toont zijn
   €15 in de uitslag (zoals discgolf); beide startkaarten zeggen het; het reuzenrad belooft geen medailles meer. Test:
   nieuw `scripts/premie_eerlijk_test.mjs`.

## Open (OPPOETSEN, voor een volgende ronde)

- **Waterskiën**: de strook (simhud) in plaats van het oude bord, zoals zwembad en klimtoren. M.
- **Wrakduiken**: een echte korte duik (zuurstof, naar het wrak zwemmen, zoeken) of het commentaar en de tekst eerlijk
  als verzamelen laten. L.
- **Wandeling**: posten nagaan met plek_probe; medaille op tempo herzien; een eigen wandeling per speler. S-M.
- **Duif**: de Groningse regels toetsen aan het besluit van 29-11. S.
- **Dorpsuitjes**: een regel in het Samen-register, herhaalbare specials met een record, tennis in `uitjepaneel`. M-L.
- **Evenementen**: een klein moment per evenement en het paspoort (#1471). M-L.
- **Fotomodus**: foto-opdrachten met een stempel, controllerknop. M.
- **Fietsronde**: een prestatie en een regel in het Samen-register (lokaal). S.
- **Hogelandrit**: de medailletijden op de echte weg nameten (spelbot of routeprobe); een race tegen elkaar. S/M.

## Samen spelen per geraakte minigame

- **Fietsronde:** iedereen lokaal in zijn eigen spel (`hoofdspeler` van dit apparaat), geen wereldstaat en geen gedeeld
  geld; wegvallen raakt niemand anders. Gedekt door `skatefiets_test` (pure regels); geen coöp-test. Geen regel in
  `coopstatus.js` (niet aangeraakt: gedeeld register).
- **Hogelandrit:** blijft NEE: alleen in het spel van wie het opende; een gast krijgt "alleen in je eigen spel". Het
  prijzengeld gaat niet meer naar een gast (`deel: false`). Wegvallen van een gast verandert niets. Test: `streekuitdaging_test`.
- **Penaltyserie:** solo betaalt de premie pas vanaf brons; online blijft de wedstrijdlaag (prijzengeld per plek, per
  speler via de host, #429) ongewijzigd. Test: `premie_eerlijk_test`, `penalty_test`.
- **Pitch & putt:** alleen de uitslagbanner solo; online en pass-and-play ongewijzigd. Test: `premie_eerlijk_test`, `pitchputt_run_test`.
- **Reuzenrad:** alleen de startkaarttekst; samen blijft zoals G11 (gast lokaal). Test: `premie_eerlijk_test`, `reuzenrad_test`.

## Nog niet bekeken

Alles in deze lijst: nog niet bekeken (alleen code/test). In beeld te controleren: de strook van de fietsronde (past hij
naast de fietshud?), de strook en de banner van de Hogelandrit, de stoptoets op de fiets (Backspace en Esc), en de
uitslagbanner van penalty en pitch & putt met het bedrag.
