# Audit 0.70: verhaal-kern (structuur, pacing, keuzes, recap, overslaan)

Kwaliteitsronde 0.70 (#1460). Branch `au-verhaal-kern-09-12` vanaf `origin/main` 5caaeda3f (v0.69.0), 09-12. Bekeken als game designer: werkt het hoofdverhaal als spel en houdt het de rode draad vast? De missietypes zelf (heist, achtervolging, zijmissies) doet een parallelle audit; de scorekaarten `kw-verhaal-09-12` (verhaal.md) en `kw-eerste-uur-09-12` (eerste-uur.md) zijn het uitgangspunt en worden hier niet herhaald.

**Hoe gemeten:** alleen code en tests; **niets in het echte spel bekeken** (slots 1 en 2 bezet en de opdracht vroeg om code en tests). Tests, allemaal groen: `story_chain` 851/851, `mission_chain` 96/96, `softlock_net` 5158/5158, `storyskip` 43/43, `storyrecap` 28/28, `recapcard` 53/53, `story_pace` 5/5, `terugkeer` 434/434, `qte` 40/40, `stagetiming` 38, `dayroutine` 475, `dailyrhythm` 1450, `career_choice` en `career_chains` 9/9. `storyflow_nieuw` sloeg over (geen provinciecache). Speelduur uit het eigen model (`scripts/lib/playtime_live.mjs`, typische minuten), met en zonder de loopbaanketens (77 ketenstappen worden in de hoofdlijn overgeslagen tot de speler "Dieper" kiest, `career_chains.js`). Scripts: `.scr/pace2.mjs`, `.scr/parts.mjs`, `.scr/partseq.mjs`, `.scr/chains.mjs`, `.scr/long.mjs`.

## Cijfers

| Systeem | Doel | Lus | Feedback | Beloning | Samenhang | Samen | Oordeel |
|---|---|---|---|---|---|---|---|
| Hoofdverhaal als systeem (missions.js, storyarc*.js, story.js) | 4 | 3 | 3 | 3 | 3 | 3 | HALF |
| Pacing en mijlpalen (story_pace.js) | 3 | 2 | 1 | 2 | 2 | 3 | HALF |
| Verhaalkeuzes (missie-`choice`, timing; choicepanel.js) | 3 | 4 | 4 | 2 | 2 | 4 | POLISH |
| Loopbaankeuzes (career_choice*.js) | 3 | 3 | 3 | 3 | 3 | 4 | POLISH |
| QTE en timing (qte.js, stagetiming.js) | 4 | 4 | 4 | 3 | 4 | 4 | AF |
| Recap: Waar waren we? en Eerder in GDE (recapcard*, PARTS.recap) | 4 | 3 | 3 | - | 2 | 4 | HALF |
| storyrecap.js (wie is wie, dagboek, ankerzin) | 4 | 1 | 1 | - | 1 | 4 | HALF (niet aangesloten) |
| Stap overslaan (storyskip.js, story.js) | 4 | 3 | 3 | 4 | 4 | 4 | POLISH |
| Terugkeerscène (terugkeer*.js) | 4 | 4 | 4 | - | 4 | 4 | AF (één canonvraag) |
| Gewone dagen en flashbacks (dayroutine.js, cityday.js) | 3 | 3 | 2 | 2 | 3 | 3 | POLISH |
| Dagritme van de stad (dailyrhythm.js, verhaaldeel) | 4 | 4 | 3 | - | 3 | 4 | AF |

Telling: AF 3, POLISH 4, HALF 4, KAPOT 0.

## Kernbevindingen

### 1. Pacing: het verhaal is achterin volgepropt
Hoofdlijn (zonder ketens) 34,3 uur typisch, met alle ketens 58,8 uur. Missies op de klok van de hoofdlijn:

| Uur | Wat |
|---|---|
| 0 tot 4 | M01, M02, M03, M05 (4 missies) |
| 4 tot 17,6 | alleen M09 (7,1 u) en M10 (10,7 u); tussen M10 en M12 **43 verplichte stappen, 6,9 uur** (27 reis, 6 dienst, 5 bijbaan, 3 herkenningspunten, 2 winkel) |
| 17,6 tot 25 | M12, M15, M07, M08, M04; M15 naar M07 4,1 uur (21 reisstappen) |
| 25 tot 34,3 | **20 van de 30 missies**, vaak zonder één stap ertussen (M11, M13, M18, M21, M24, M25, M28, M29) |

**Stand na G12 (11-12, besluit coördinator A2 optie a, #1460):** zestien reis- en dienststappen in de twee gaten zijn een kan-stap (`storyarc_nieuw.js` `ELECTIVE_STEP_IDS`; het verhaal gaat zonder ze door, ze staan als "Kan" in Verhaal > Opdrachten en Te doen). Verplicht, zonder ketens, typisch (`scripts/story_elective_test.mjs`, `playtime_table.json`): M10 naar M12 van 35 stappen en 4,8 uur naar 27 stappen en 3,5 uur; M15 naar M07 van 26 stappen en 3,9 uur naar 18 stappen en 2,6 uur. Hoofdlijn (`playtime_report`) 29,6 naar 27,1 uur, kan-stappen 2,4 uur, alles samen ongewijzigd 58 uur (binnen 40-80).

Met ketens wordt het gat M10 naar M12 12,8 uur (59 stappen). Per deel (hoofdlijn): Moi, Grunn 24%, Het Noorden is groot 39%, Aan de Eems 17%, Zuidwaarts 6% (5 missies in 2 uur), Ontzet 12%, Nazomer 2%. De 25/40/35 van de eigenaar klopt dus op gewicht, maar de missies zitten bijna allemaal in de laatste 35%. Voor de referentie (een hoofdlijn met een missie per 30 tot 60 minuten, met de bijzaken als vrije keuze op de kaart) is het middenstuk een lange reeks verplichte reis- en klusstappen.

### 2. Recap "Eerder in GDE" spoilert (nieuw: #1472)
De radiorecap van een deel speelt bij de eerste stap van dat deel (`story.js` 426-428), maar de delen lopen sinds de hoofdstuklijn door elkaar (kop, romp, staart, romp, staart, romp, kop, ...). De recap van "romp" bij T1 (ongeveer 7 uur) vertelt de lege vitrine van M06 (ongeveer 25 uur); die van "staart" bij M12 noemt de bal in de koffer (M06) en de appjes van Mem (h11-mem). De recap van "zuid" zegt "een kus" terwijl M16 sinds 29-11 een bijna-kus is. De eindkaarten van de delen ("Dat was akte 1") spelen alleen nog aan het eind van het gebouwde verhaal, en de recapkaart toont bij h12-hoving tot en met M06 (rond 24 uur) nog de regel van deel 1 ("Eerst geld verdienen en werk vinden").

### 3. "Sla deze stap over" en "Waar blijf je?" tellen speeltijd, niet vastzitten
`story.js` 1654-1658: na 300 s in een stap komt de eerste herinnering en staat de overslagknop 60 s in beeld (`skipEarned`: 300 s in de stap). Dat telt ook de tijd mee waarin de speler gewoon bezig is: een voetbalwedstrijd van ongeveer 324 s gaf de knop over het eindverslag (scorekaart voetbal, punt 9). Volgens het model duurt 117 van de 176 activiteitsstappen in de hoofdlijn typisch langer dan 5 minuten, dus de knop en de herinnering komen in de meeste stappen ook bij wie gewoon onderweg is.

### 4. Gebouwd maar niet aangesloten
- `storyrecap.js` (wie is wie, dagboek, ankerzin bij te vroege aankomst; #1363, #1393): pure functies met test, niemand importeert ze (`buildonly_test.mjs` zegt het zelf). De koppelnotitie staat in `docs/STORYRECAP.md`.
- `story_pace.js` (#1391, elke 2 tot 3 uur een mijlpaal met beloning): alleen data voor model en test. In het spel is er geen mijlpaalmoment en de beloningen ("De brommer staat in de winkel voor je klaar") staan los daarvan al in de winkel. De belofte "elke 2 tot 3 uur iets bijzonders" bestaat alleen op papier.
- `career_choice_data.js` is volgens het eigen commentaar een "VOORBEELDSET": 14 `volgendeStappen` verwijzen naar stappen die niet bestaan (`h4-taxi-dienst`, `h6-seizoen`, `h15-snackwagen`, ...), en de keuzekaart belooft daarmee verzonnen tijden ("ca. 0,8 uur"). Het echte mechanisme (`career_chains_data.js`) werkt wel.

### 5. Keuzes doen er weinig toe, en dat is (nog) een besluit
Vier keuzes (M18 intake, M21 auto of bal, M23 bondgenoot, M26 jury), allemaal met een antwoordregel, soms geld (`tagAdjust`) en een scène die erop reageert. Alleen de bondgenoot van M23 komt terug in M26 (`remember`). De bal in M21 is "fout" (`ok: false`, min €150). De eigenaar besloot op 28-11 "geen keuzes of vertakkingen" en de spec zegt "een keuze verandert nooit het verloop of het einde". Zie de vragen hieronder.

### 6. Gewone dagen en flashbacks zijn meldingen
`cityday.js` zet elke regel van een dagdeel of flashback als losse melding (`addMessage`, soort `tip`, 3,2 s per regel). Een flashback ("Herinnering: Het bierviltje") is dus vijf of zes toasts na elkaar, ook tijdens het rijden (alleen `playerBusy` houdt hem tegen, rijden niet). Dat telt mee in de stapel meldingen uit de scorekaart verhaal (punt 5), en het staat ver af van "alles ingesproken".

## Taken per systeem

**Hoofdverhaal als systeem (HALF)**
1. Pacing (zie vraag 1): een deel van de reis- en klusstappen tussen M05 en M12 optioneel maken of over de late missies verdelen. `storyarc_nieuw.js` STEPS, `storysteps.js`. L. Bestaand: #1359, #1357, #1360.
2. Na een mislukte missie of een overslag komen vrijspelingen die nooit verlopen (`unlock`, `achievement`: `expires: false` in `notifyqueue.js`): na een sprong ontstaat "en 613 meer". Een overslag of migratie zou zijn vrijspelingen moeten samenvatten tot één melding. `story.js` markDone, `notifyqueue.js`. M. Scorekaart verhaal punt 5 (nieuw issue nog niet gemaakt).
3. De spec noemt "Beppe overlijdt na M06" (`verhaal.md` regel 206), de code zegt `death: 'h16-oudwoude'` (`beppe_boog_rules.js`), de canon het afscheid na het slot. Spec rechtzetten. S.

**Pacing en mijlpalen (HALF)**
4. De mijlpalen van `story_pace.js` aansluiten: een korte mijlpaalkaart bij de stap (de bestaande eindkaart `bigmoment.js`) en de beloning pas dan vrijgeven of tonen. `story.js` markDone, `story_pace.js`. M. #1391.

**Verhaalkeuzes (POLISH)**
5. De gemaakte keuzes ook na de missie laten doorklinken (zonder vertakking): `remember` op M18 (argwaan) en M21 (auto of bal) en een regel in een latere scène of op de recapkaart. `missions_akte4.js`. S tot M. Eerst vraag 3.

**Loopbaankeuzes (POLISH)**
6. `career_choice_data.js`: de voorbeeldset vervangen door de echte ketens (`chainSteps` uit `career_chains_data.js`), de duur afleiden uit het speelduurmodel, en een test die elke `stap` en `volgendeStappen` tegen `STEPS` legt. S. #1393.

**Recap (HALF)**
7. Deelrecaps in de volgorde van de hoofdstuklijn: per regel een `na`-stap of nieuwe teksten, met een test op de verwijzingen. `storyarc_nieuw.js` PARTS, `story.js` 426. M. **#1472 (nieuw)**.
8. `storyrecap.js` aansluiten volgens `docs/STORYRECAP.md`: "Wie is wie" op de kaart, het dagboek in het Overzicht, de ankerzin bij te vroege aankomst. M. #1363, #1393.
9. De eindkaarten van de delen: weghalen of vervangen door een hoofdstukkaart (zie vraag 4). S.

**Stap overslaan (POLISH)**
10. Patch klaar (zie onder): tijd in een activiteit telt niet als vastzitten en de knop staat niet over een lopende activiteit. S.
11. De herinnering en de knop op echt vastzitten zetten (geen voortgang naar het doel, zoals het vangnet in `softlock.js` al meet) in plaats van op 300 s in de stap. `story.js` 1654, `storyremind.js`. S tot M. Verwant: #1450.

**Gewone dagen en flashbacks (POLISH)**
12. Een flashback als korte scène (`playScript`, zoals de terugkeerscène) of als één kaart, niet als zes toasts; niet tijdens het rijden. `cityday.js`. M. Nieuw.

**Terugkeerscène (AF)**
13. Commentaar in `terugkeer.js` regel 14 en `terugkeerscenes.js` regel 9 noemt "de kus bij M16": wordt bijna-kus. S.

## Vragen voor de eigenaar (niet vastgelegd)

1. **Tempo van het middenstuk.** Tussen uur 4 en uur 17 van de hoofdlijn zitten twee missies; daarna 20 missies in de laatste 9 uur. (a) Zo laten: de kennismaking is bedoeld rustig. (b) Een deel van de reis- en klusstappen optioneel maken (op de kaart en in Te doen, niet verplicht). (c) Enkele latere missies naar voren halen (bijvoorbeeld M13, M14 of M17 in het middenstuk). (d) Korte misdaadbeats (geen nieuwe missies) in het middenstuk.
2. **Eerste misdaad.** M02 (pinautomaat) komt op ongeveer 2,8 uur. (a) Zo laten. (b) De klusjes tussen M01 en M02 na M02 zetten. (c) De klusjes optioneel maken.
3. **Keuzes.** Besluit 28-11: geen keuzes of vertakkingen. (a) Zo laten. (b) Gemaakte keuzes laten terugkomen in latere scènes, zonder vertakking (taak 5). (c) Per grote missie een keuze in de aanpak (sluipen of afleiden), met dezelfde uitkomst.
4. **Akte-indeling.** De delen lopen door elkaar en hun eindkaarten spelen niet meer. (a) Delen en kaarten weghalen (besluit "geen aktes als structuur"). (b) De recaps en kaarten aan de hoofdstuklijn hangen. (c) Hoofdstukkaarten per mijlpaal van `story_pace.js`.
5. **Terugkeerscène fase 3** begint bij M23 (na de knuffel), met regels als "Overal waar jij staat", terwijl ze pas na de vijf woorden (M26.7) een stel zijn. (a) Zo laten. (b) Fase 3 laten beginnen na M26.

## Samen spelen

Het verhaal is per speler (#429): overslaan, recap, terugkeerscène, gewone dagen en keuzeprofiel zijn lokaal; een keuze in een missie is een groepsstem (`coopscene.js`, `coopworld.js`); wie meedoet springt met een spoilerwaarschuwing mee (`coopverhaal.js`). Niet met twee echte instanties bekeken. Een gast speelt geen gewone dagen of flashbacks (`cityday.js` slaat de gast over): terecht voor de dressing, maar daardoor krijgt hij die verhaallaag nooit, ook niet in zijn eigen verhaal als gast.

## Gefixt (als patch, niet gecommit)

De bewerkingshaak van deze sessie blokkeerde schrijven in de worktree `au-verhaal-kern`; de fixes staan als patch klaar en zijn getest in een tijdelijke worktree (`story_chain` 851/851, `softlock_net` 5158/5158, `storyskip` 43/43, `mission_chain` 96/96, `node --check`):
- `story-skip-busy.patch`: `game/js/story.js`: tijd in een bijbaan, wedstrijd of minigame telt niet voor de herinnering en de overslag, en de knop staat niet in beeld zolang zo'n activiteit loopt.
- `recap-bijna-kus.patch`: `game/js/storyarc_nieuw.js`: "Een dijk, bijna een kus" in de recap van Zuidwaarts (tekst zonder opname).

## Nog niet bekeken

Alles in het echte spel: de recaps en de kaarten, de overslagknop na de patch, de keuzekaarten, de terugkeerscène, de flashbacks als meldingen. Geluid. Samen spelen met twee instanties.
