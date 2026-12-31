# Verhaalbijbel: Een zomer in Grunn (40 tot 80 uur)

Stand 19-12-2026 (#1357, #1368, #1387). Dit is de ene ingang tot het verhaal: de structuur voor 40 tot 80 uur en de stand per deel.
De canonieke spec is [.specs-fire/standards/verhaal.md](../.specs-fire/standards/verhaal.md) (het *hoe*: keten van script naar spel,
regels, tests). Het detail van de bijbel van 28-11 staat in [docs/verhaal/bijbel-28-11/](verhaal/bijbel-28-11/) (01 verhaal en
personages, 02 loopbanen, 03 wereld en bouwplan, 00 feedbacklessen). De besluiten van de eigenaar staan in
[CANON-BESLUITEN-13-12.md](CANON-BESLUITEN-13-12.md). Wijkt dit document af van de code, dan is dit document de fout: de getallen
hieronder komen uit `storyarc_nieuw.js` (STEPS), `storysteps.js` (hoofdstukken), `chaptermilestones.js` en
`scripts/lib/playtime_table.json` (typische speelduur per stap).

## De kern

- **Premisse.** Tammo en Tessa (24, net afgestudeerd, al vrienden sinds de Kiezelweek vijf jaar geleden) weten niet wat ze willen en zijn
  bang elkaar kwijt te raken. Ze zoeken een plekje in de wereld, niet een frietwagen. De snackwagen Tam & Tes is een twist laat in het
  verhaal (rond H15); het einde is een open wereld waarin alles doorloopt.
- **Bogen.** De vriendschap wordt op de proef gesteld zonder ruzie; Tessa wordt de slimme leider; Tammo vindt zijn eigen plek. Jelle
  Terpstra (Us Mem Snacks) is de bureaucratische tegenstander die het voor zijn oma Mem doet; hij blijft een eikel tot het slot en wordt
  daarna een eerlijke concurrent. Beppe (Tammo's oma) is de warme plek; zij overlijdt na de eierbalwedstrijd en vóór M18 (ADR 0128), zonder getoond leed. Oma Trijntje (Tessa's
  oma) bewaart het recept van 1953.
- **Toon.** Komisch met hart, droog Gronings understatement ("Kon minder"), bureaucratische absurditeit, situatiekomedie tussen de twee;
  de missies mogen serieuzer. Vooral ontspannen; nooit echt falen in het verhaal. Geen keuzes behalve de tafel in M29 (besluit 10-12).
- **Constitutie.** Alleen Nederlands (Gronings en Fries met zorg, met ondertitel), "Grunn" en nooit "de Grunn", geen echte merken of
  personen, altijd zomer, satire zonder leed, "bijbaan" en nooit "klus".

## De structuur

Geen aktes als speelstructuur: één doorlopend verhaal in **16 hoofdstukken en de nazomer**, elk met een mijlpaal. De vijf delen in de
code (`PARTS`: kop, romp, staart, zuid, ontzet) zijn een grove indeling voor de ontgrendeling en de kaart. De verdeling 25/40/35 van de
eigenaar (kennismaking, loopbanen, snackwagen en slot) is een richtlijn voor gewicht.

| Deel | Hoofdstukken | Typische uren | Aandeel | Richtlijn |
|---|---|---|---|---|
| Kennismaking | 1 tot 4 | 14,7 | 25 % | 25 % |
| Loopbanen | 5 tot 10 | 25,0 | 42 % | 40 % |
| Snackwagen en slot | 11 tot 16 en de nazomer | 20,2 | 34 % | 35 % |
| **Hoofdlijn** | 290 stappen | **59,9** | | 40 tot 80 |

De hoofdlijn is de typische tijd van alle verhaalstappen samen. Zeventien klus- en verkenstappen zonder verhaal zijn een vrije keuze
(kwaliteitsronde 0.70); wie alleen het verhaal speelt, zit dichter bij 40 uur, wie de loopbanen eindeloos doorspeelt (voetbal, boerderij,
vervoer, water) ver boven de 80.

### Per hoofdstuk

| H | Titel | Deel | Stappen | Missies | Uren | Mijlpaal (stap) | Stand |
|---|---|---|---|---|---|---|---|
| 1 | Verhuisdag | kennismaking | 11 | 1 | 1,8 | De rode auto rijdt (M01) | gebouwd, ingesproken op 1 regel na |
| 2 | De straat | kennismaking | 14 | 2 | 1,9 | Het werkbewijs (M03) | gebouwd, ingesproken |
| 3 | De stad is een derde hoofdpersoon | kennismaking | 38 | 1 | 7,9 | De kaart van de Stad (N8) | gebouwd; boven het mijlpaalritme (uitzondering, zie onder) |
| 4 | Het eerste Noorden | kennismaking | 19 | 1 | 3,1 | De provincie is open (N5) | gebouwd, ingesproken |
| 5 | Het erf | loopbaan boer | 18 | 1 | 5,0 | De hoeve is van jullie (A1) | gebouwd, ingesproken |
| 6 | Het veld | loopbaan voetbal | 16 | 0 | 2,9 | De eerste wedstrijd (V3) | gebouwd, ingesproken |
| 7 | De dienst | loopbaan vervoer | 21 | 0 | 4,1 | Het eigen dienstrooster | gebouwd, ingesproken |
| 8 | Het water | loopbaan water | 15 | 0 | 3,3 | Het vaarbewijs (Z3) | gebouwd, ingesproken |
| 9 | De lucht | eigen verhaalstuk | 28 | 2 | 6,0 | De heli bij de reddingspost | gebouwd, ingesproken |
| 10 | De stad reageert | loopbanen verweven | 17 | 0 | 3,7 | De Euroborg-avond | gebouwd, ingesproken |
| 11 | Het recept | snackwagen en slot | 17 | 2 | 3,9 | Oma's recept compleet | gebouwd, ingesproken |
| 12 | De bal | snackwagen en slot | 16 | 2 | 3,2 | De vitrine is leeg (M06) | gebouwd, ingesproken |
| 13 | De provincie rond | snackwagen en slot | 11 | 4 | 2,7 | Jelles koopboek (M11) | gebouwd, ingesproken |
| 14 | Zuidwaarts | snackwagen en slot | 12 | 5 | 2,6 | De bal terug in Bourtange (M20) | gebouwd, ingesproken |
| 15 | De wagen | snackwagen en slot | 16 | 1 | 3,9 | Het luik zit erin (F2) | gebouwd, ingesproken |
| 16 | Het Ontzet | snackwagen en slot | 15 | 4 | 3,1 | De stille avond aan de kade (F5) | gebouwd; 16 nieuwe regels (het feest) wachten op een opname |
| nazomer | Nazomer | nazomer | 6 | 4 | 0,8 | (Deel 4, M27 tot M30) | gebouwd, ingesproken |

"Ingesproken" betekent: elke gesproken regel in `script.json` heeft een opname of is bewust stil (appjes); de stand per regel geeft
`node scripts/voice_coverage.mjs`. Wat nog geen opname heeft, toont het spel als ondertitel met leestijd.

### Ritme

Een mijlpaal per 2 tot 3 uur, hoogstens 6 (`MAX_GAP_HOURS`). H3 is de bekende uitzondering (7,9 uur, `GAP_EXCEPTIONS`): de 25
kennismakingsstappen in de Stad dragen samen één mijlpaal. De oplossing is een tussenmijlpaal of een splitsing van H3; dat raakt de
hoofdstukkaart en de recap, dus het staat open op het bord. Tussen de missies liggen overgangsscènes (`BRIDGES`), nooit twee achter
elkaar.

## Het eerste uur (#1368)

De bijbel vraagt in het eerste uur: een begrijpelijk beginpunt, een terloopse hint naar Jelle en de snackwagen, een eerste kleine
overwinning, een eerste bijbaan en een eerste verkenning buiten de stad. Sinds 19-12 (besluit 27) staan soep bij Beppe en de polder rond
haar huis direct na M01.

| Minuut (typisch) | Stap | Wat de speler krijgt |
|---|---|---|
| 0 | M00 | De opening: trailer, de keuken ("Een snackwagen die nauwelijks rijdt. Dat is een concept."), verhuisdag |
| 9 | h1x-flat | De kale flat; de laatste dozen naar binnen (handeling, #1597) |
| 11 | h1-vismarkt | De reclame van Us Mem Snacks op de radio en het bord "Vrije standplaats": de eerste hint naar Jelle |
| 17 | M01 | De eerste overwinning: nul krassen met Berends bakkie; JelleWâld typt in de chat |
| 30 | N3 | Soep bij Beppe aan de westrand van de stad |
| 41 | h1x-verken | De eerste verkenning buiten de stad: vier plekken in de polder en het Westerkwartier rond Beppe |
| 52 | h1x-bakkie, h1x-bakkierit | De eerste bijbaan: twee verhuisrondes met het busje |

`scripts/eerste_uur_flow_test.mjs` meet deze vier eisen op de typische speelduur en faalt als een ervan na 60 minuten begint.

## Loopbanen

Elke loopbaan begint met een gebeurtenis met personages, nooit een kale menu-ingang (eigenaar, 28-11):

| Loopbaan | Aanleiding | Hoofdstuk |
|---|---|---|
| Boer | Oom Hindrik gaat naar een verzorgingshuis; hoeve Zeldenrust wordt een schenking (N5, N5.2) | 4 en 5 |
| Voetbal en sport | Een invalbeurt bij dorpsclub De Hoekers; daarna langs de velden van de provincie omhoog tot de Euroborg | 6 en 10 |
| Vervoer (taxi, bus, trein) | Chauffeur Dries valt uit; zij nemen zijn dienst over (D2). De kortste boog | 7 |
| Water (rondvaart, binnenvaart) | Schipper Wiebe valt uit (Z1); de Drie Zusters (Z2) | 8 |
| Lucht | Een eigen verhaalstuk: de wind, de Dollard, de heli bij de reddingspost | 9 |
| Snackwagen en horeca | Het slotstuk, waarin alles samenkomt: het recept, de wagen, de standplaats | 11 tot 16 |

Elke bijbaan opent op de stap waar het verhaal hem inleidt (`unlockrule.js`, `unlockgate.js`); een speler kan daarna zo lang doorspelen
als hij wil.

## Het slot (#1387)

Het slot in de snackwagen heeft drie delen, daarna de epiloog en de aftiteling.

1. **De actie.** De colonne van Tinus' schuur naar de Stad (M23, met Edzo, Tinus of Geesje naast de wagen), de vlag op de Martinitoren
   (M24), het bod en het familiediner (M25), en op de dag van het Ontzet de blokkade in de Oude Boteringestraat (M26.4): de snackwagen
   dwars voor de limo, Berts duiven voor de voorruit, de bondgenoten sluiten de straten (M26.14 tot M26.16), Jelle in het water.
2. **Het feest met de bureaucratische ontknoping.** Mem haalt de Gouden Eierbal terug (M26.5), de jury proeft en stemt (M26.6, M26.10
   tot M26.12, afhankelijk van de bak). Jelle maakt bezwaar met zijn eigen Verordening Eerste Aanvraag; Hoofdagent Wolthuis, de enige die
   alle stukken las, leest voor dat de oudste aanvraag uit 1953 komt, van Trijntje en Gerda samen, en dat zijn eigen Verzoek tot herziening
   onbehandeld op zijn eigen bureau ligt (M26.13). Oma Trijntje erkent Mem hardop, de standplaats is van beiden, De Gerda komt op de kaart
   (M26.18). Dan het feest op de Grote Markt: wie hielp komt terug (M26.19 Edzo en Geesje, M26.20 Tinus en Bert; de rest noemt Rikus in
   E3). Het publiek roept om een kus; Tessa lacht het weg ("Straks.").
3. **De stille scène.** Het recept op papier bij Oma Trijntje (F3), Jelle achteraan de rij met de vergunning die hij zelf stempelde (F4),
   en de avond aan de kade (F5): Beppe's pan op de plank, het horloge, de handschoen, vijf woorden, een korte kus, "Kon minder." "Kon veel
   minder." en daarna geen woorden meer. De laatste regels zijn canon (besluit 25, reviewerpanel 19-12).

Daarna de speelbare epiloog (h16-vrijdag, h16-bankje), de finalekaart en de aftiteling (emotioneel en grappig, met de statistieken van de
speler en een scène na de aftiteling). De wereld en de loopbanen lopen door.

## Samen spelen

- Elke speler heeft zijn eigen verhaalstand, voortgang en beloning (#429); de host is alleen het netwerk.
- Elke speler ziet de opening zelf en kan hem voor zichzelf overslaan; een groep die samen speelt, volgt een eigen verhaal (parallelle
  verhalen, #1708).
- Scènes met een beschrijving (`playScript`) spelen bij een gast lokaal na; emotionele scènes (Beppe, F5) zijn lokaal. Een gast krijgt
  geen verhaalgesprek van een ander. Het stadsfeest van het slot is lokaal per speler met dezelfde beats.
- Reisstappen en hun handelingen zijn per speler, in het eigen spel, zonder bericht over het net.

## Bewaking

`storydata_test`, `story_similarity_test`, `text_audit`, `voice_coverage --quiet`, `chaptermilestones_test`, `story_pace_test`,
`eerste_uur_flow_test`, `storymigratie_*_test` (oude saves), `akte5_slot_test`, `h11h16_tekst_test`, `reishandeling_test`,
`cutscene_lint` (regiebaseline mag alleen dalen) en `cutscene_sfx_test`. De Electron-verhaaltest en de koude-lezertoets met een mens
draait de coördinator.

## Open

- Beeld en gehoor: het feest, de nieuwe regie van F5 en de handelingen van de reisstappen zijn niet in het spel bekeken.
- Opnames: de zestien nieuwe regels van het feest (zie [verhaal/TTS-NIEUW-19-12-slot.md](verhaal/TTS-NIEUW-19-12-slot.md)).
- H3 boven het mijlpaalritme (tussenmijlpaal of splitsing).
- De koude-lezertoets per mijlpaal met een mens.
