# Speelduur geijkt: wat de speler daadwerkelijk krijgt (29-11, ijking van #1392)

Aanleiding: de eigenaar zegt dat de schatting niet klopt met wat hij ervaart ("Je schat de speelduur echt veel te kort in", "de verhaallijn moet veel dieper uitgewerkt worden") terwijl het model 23,7 uur hoofdlijn en 46,4 uur alles samen gaf. Dit document herijkt het model met expliciete, onderbouwde correctiefactoren, maakt het conservatiever en zegt eerlijk wat er wel en niet te meten is. Het vervangt [SPEELDUUR-29-11.md](SPEELDUUR-29-11.md) niet (daar staan de methode, de stapttabel en het geld); het voegt de ijking toe. Het plan om de gaten te vullen staat in [VERHAAL-DIEPTE-PLAN-29-11.md](VERHAAL-DIEPTE-PLAN-29-11.md).

**Het blijft een model, geen speelmeting.** Er is in de repo geen enkele gemeten menselijke speeltijd van het hele spel, ook niet in de tester-transcripten of in #116 (daar staan geen duren, wel releaseverslagen). Het enige meetpunt met een mens-achtige speler is de proefspeler van 20-11 (13 gehaalde missies, zonder reis ernaartoe). Alles hieronder is dus afgeleid uit code, ontwerpgrenzen en die ene meting, en elke factor zegt zelf hoe zeker hij is.

## Antwoord in zes regels

1. **Oud:** hoofdlijn 23,7 uur, loopbaanverdieping 22,7 uur, alles samen 46,4 uur typisch (min 18,6, max 92).
2. **Nieuw (geijkt, conservatief):** hoofdlijn **22,4 uur**, verdieping 22,6 uur, alles samen **45,0 uur** typisch (min 16,9, max 112,4). Het typische getal daalt licht (-1,4 uur): drie gemeten of ontworpen correcties wegen elkaar bijna weg (reisbeats korter, omrijfactor en leestempo langer). De ongemeten aannames (zoeken, leren, menu's, overhead) zitten alleen in de bovengrens, die daardoor van 92 naar 112 uur gaat.
3. **Streven:** alles samen 40 uur typisch is GROEN (+5,0). De nieuwe streefwaarde, de **hoofdlijn alleen minstens 30 uur typisch, is ROOD**: 22,4 uur is 7,6 uur te kort (geel begint bij 24).
4. **De waarheid achter de uren:** van de 45 uur is maar 3,3 uur scene (ingesproken en gelezen tekst) en 6,9 uur missie. Per soort stap: bijbaanrondes en loopbaandiensten 23,2 uur, gaan-naar-stappen met een scene 10,1 uur, verkennen en padel 2,9 uur; als bestanddeel is 13,6 uur van de 45 reistijd en 24,6 uur actie. Een speler die het verhaal volgt, ziet dus veel kaart en veel klusrondes, en weinig verhaal per uur. Dat past bij "de verhaallijn moet dieper": het gat zit in verhaal en speelbare verhaaluitdaging, niet in tijd op de klok.
5. **Vier hoofdstukken hebben geen enkele hoofdlijnmissie:** H6, H7, H8 en H10 (alleen scenes, korte diensten en gaan-naar-stappen). H15 heeft er één, en 0,5 uur 'gaan naar'-stappen.
6. **Wat niet is gemeten:** de snelheid en keuzes van echte spelers, de verdeling in reisbeats, het mislukken van mensen, menu- en zijtijd, het lezen van ondertitels. Zie "Wat niet gemeten kon worden".

## Waarom het model te optimistisch of te pessimistisch kan zijn

De opdracht vroeg om te zoeken naar overschatting en onderschatting. Het resultaat is niet eenrichting. Per soort stap, met de bron:

| Soort | Bevinding | Richting | Bron |
|---|---|---|---|
| Reis, korte en middellange ritten | de omrijfactor 1,3 is aan de lage kant: de enige echte route-tegenover-vogelvluchtmeting in de repo is 1,8 (M26, HUD 170 m voor 95 m); de grote uitschieters (M20, M30) waren fouten die zijn hersteld | langer | PROEFSPELER-DOORLOOP-20-11 |
| Reis, snelheid | de typische 11 m/s in de stad is al de helft van het ontwerptempo (22 m/s, `reistijd.js` CRUISE): verkeer en stoplichten zitten er dus al in; een extra verkeersfactor zou dubbel tellen | gelijk | `game/js/reistijd.js` |
| Reis, sprongen boven 6,5 km | het spel dwingt daar een reisbeat af (meerijden hoogstens 120 s, zelf rijden hoogstens 480 s, overslaan 20 s); het oude model rekende 7 minuten trein plus 2 minuten laatste stuk | korter | `reistijd.js` CAP, `reiskeuze.js`, `reisbeats.js` |
| Reis, zoeken en verkeerd rijden | de proefspeler zat soms 280 s vast voor een doel, en 15 minuten bij thuisstappen; voor een mens is er geen meting | langer, alleen max | PLAYTESTPLAN, PROEFSPELER-DOORLOOP |
| Cutscenes | ingesproken regels hebben hun echte stemduur uit de manifesten (zeker); regels zonder opname werden met 17 tekens per seconde gelezen, ondertitelnormen liggen op 12 tot 17 | langer (klein) | `missie_haalbaarheid.mjs` readingSeconds, manifesten |
| Cutscenes overslaan | het typische getal rekent 100 procent van de scene (niet overslaan); wie met SPATIE overslaat zit op 15 procent (het minimum) | bewust conservatief | model |
| Missies zelf | de proefspeler (13 gehaalde missies) was in de mediaan 0,8 maal het model; het model is dus niet te krap, maar mensen mislukken wel meer dan de bot bij stunts en races | gelijk | tabel hieronder |
| Mislukken en opnieuw | x1,3 blijft; de bot mislukte een derde van de missies twee of drie keer, vaak door bot-artefacten (vastzitten, E vasthouden), dus voor mensen onbekend | gelijk | BALANS-TEMPO, PROEFSPELER-DOORLOOP |
| Wachten (winkel open, donker, slapen) | geen enkele verhaalstap heeft een tijdpoort (geen veld `hour`, `night` of dergelijks in `storyarc.js`); alleen thuis- en winkelstappen wachten soms | klein, +30 s | `storyarc.js` |
| Overhead per stap, leren van de besturing, menu's, tanken, kleding, radio, rondkijken | waarschijnlijk, maar nergens gemeten | langer, alleen max | geen meting |

De eigenaar ervaart het spel korter dan het model. Dat is goed te verklaren zonder dat het model fout hoeft te zijn: wie het spel kent slaat scenes over (het minimum rekent 15 procent), gebruikt overal snelreizen en pakt de kortste weg, en mislukt zelden. Het snelle scenario van het model is 7,2 uur hoofdlijn en 16,9 uur alles samen; de eigenaar zit daar waarschijnlijk dichter bij dan bij het typische getal. Een nieuwe speler zit bij het typische getal of daarboven. Of 'typisch' goed gekozen is, kan alleen een speelmeting laten zien.

## De correctiefactoren

De factoren staan als code in `scripts/lib/playtime_calibration.mjs` (`CAL_NEW`; `CAL_OLD` is het model van voor de ijking en blijft bestaan voor de vergelijking). **Conservatieve regel:** een correctie met zekerheid middel of hoger telt volledig mee in het typische getal; een correctie met zekerheid laag (aanname zonder meting) zit alleen in de bovengrens (max). Zo claimt het model geen uren die niemand gemeten heeft. De test bewaakt die regel.

## Tabellen (gegenereerd door `node scripts/playtime_ijking.mjs`)

### Voor en na (uren)

| Spoor | Oud min | Oud typ | Oud max | Nieuw min | Nieuw typ | Nieuw max | Streef | Stand |
|---|---|---|---|---|---|---|---|---|
| Hoofdlijn (zonder ketens, zonder nazomer) | 8,8 | 23,7 | 49,8 | 7,2 | 22,4 | 60,2 | 30 typisch | ROOD |
| Loopbaanverdieping (optioneel) | 9,8 | 22,7 | 42,2 | 9,6 | 22,6 | 52,2 |  |  |
| Alles samen | 18,6 | 46,4 | 92 | 16,9 | 45 | 112,4 | 40 typisch | GROEN |

### Per hoofdstuk (uren, typisch)

Streef per hoofdstuk: hoofdlijn 1,9 uur (30 uur gedeeld door 16), bijbel 2,5 uur voor alles samen.

| Hoofdstuk | Hoofdlijn oud | Hoofdlijn nieuw | Gat tot streef | Alles oud | Alles nieuw | Gat tot bijbel (2,5) | Stappen | Missies |
|---|---|---|---|---|---|---|---|---|
| 1. Verhuisdag | 0,8 | 0,8 | 1,1 | 0,8 | 0,8 | 1,7 | 6 | 1 |
| 2. De straat | 0,6 | 0,6 | 1,3 | 0,6 | 0,6 | 1,9 | 7 | 2 |
| 3. De stad is een derde hoofdpersoon | 2,9 | 3 | 0 | 7,6 | 7,7 | 0 | 36 | 1 |
| 4. Het eerste Noorden | 1,1 | 1,1 | 0,8 | 2,3 | 2,3 | 0,2 | 13 | 1 |
| 5. Het erf | 1,6 | 1,5 | 0,4 | 3,5 | 3,4 | 0 | 13 | 1 |
| 6. Het veld | 1,1 | 1,1 | 0,8 | 2,1 | 2,1 | 0,4 | 11 | 0 |
| 7. De dienst | 1,3 | 1,1 | 0,8 | 2,6 | 2,4 | 0,1 | 12 | 0 |
| 8. Het water | 1,2 | 1 | 0,8 | 2,9 | 2,7 | 0 | 10 | 0 |
| 9. De lucht | 2,8 | 2,3 | 0 | 4,4 | 3,9 | 0 | 20 | 2 |
| 10. De stad reageert | 1,5 | 1,3 | 0,6 | 3,1 | 2,9 | 0 | 13 | 0 |
| 11. Het recept | 1 | 1,1 | 0,8 | 3 | 3 | 0 | 14 | 2 |
| 12. De bal | 0,8 | 0,9 | 1 | 2,3 | 2,4 | 0,1 | 10 | 2 |
| 13. De provincie rond | 2,1 | 2 | 0 | 2,8 | 2,7 | 0 | 11 | 4 |
| 14. Zuidwaarts | 2,3 | 2 | 0 | 2,9 | 2,6 | 0 | 12 | 5 |
| 15. De wagen | 0,9 | 0,8 | 1 | 3 | 3 | 0 | 12 | 1 |
| 16. Het Ontzet | 1,8 | 1,8 | 0,1 | 2,4 | 2,4 | 0,1 | 11 | 4 |
| **Totaal** | 23,7 | 22,4 | 9,4 | 46,4 | 45 | 4,6 | | |

### Waar gaan de uren heen (hoofdlijn en ketens, typisch, nieuw model)

| Soort stap | Stappen | Scenes (uur) | Reizen (uur) | Actie (uur) | Overhead en rest (uur) | Totaal (uur) |
|---|---|---|---|---|---|---|
| Bijbaanronde | 45 | 0 | 3,8 | 11,7 | 0,8 | 16,2 |
| Gaan naar een plek (scene) | 94 | 1,2 | 6,3 | 1,1 | 1,5 | 10,1 |
| Loopbaandienst | 20 | 0,3 | 0,7 | 5,7 | 0,3 | 7 |
| Missie | 26 | 1,5 | 1,6 | 3,3 | 0,4 | 6,9 |
| Verkennen, eierballen, padel, kermis | 10 | 0 | 0,4 | 2,3 | 0,2 | 2,9 |
| Thuis en winkel | 9 | 0,1 | 0,4 | 0,3 | 0,2 | 1 |
| Treinreis | 4 | 0,1 | 0,5 | 0 | 0,1 | 0,6 |
| Opening, afscheid, slot | 3 | 0,1 | 0 | 0,2 | 0,1 | 0,3 |
| **Totaal** | 211 | 3,3 | 13,6 | 24,6 | 3,5 | 45 |

### Het model tegen de proefspeler (speelduur van een missie zonder reis ernaartoe)

| Missie | Proefspeler (s) | Model actie typisch (s) | Verhouding |
|---|---|---|---|
| M01 | 151 | 312 | 0,5 |
| M02 | 532 | 132 | 4 |
| M03 | 30 | 60 | 0,5 |
| M04 | 56 | 78 | 0,7 |
| M07 | 702 | 348 | 2 |
| M08 | 180 | 312 | 0,6 |
| M10 | 400 | 918 | 0,4 |
| M13 | 187 | 204 | 0,9 |
| M15 | 443 | 234 | 1,9 |
| M21 | 151 | 198 | 0,8 |
| M24 | 199 | 78 | 2,6 |
| M25 | 47 | 198 | 0,2 |
| M27 | 135 | 48 | 2,8 |

Mediaan van de verhouding: 0,8 (13 missies; de proefspeler haalde er 13 van de 29). Onder 1: het model is ruimer dan de proefspeler.

### Correcties

| Soort | Correctie | Oud (min / typ / max) | Nieuw (min / typ / max) | Richting | Zekerheid | Bron |
|---|---|---|---|---|---|---|
| reis | Omrijfactor van een been (route : vogelvlucht) | 1,3 / 1,3 / 1,3 | 1,3 / 1,45 / 1,8 | langer | middel | PROEFSPELER-DOORLOOP-20-11: HUD-route 170 m voor 95 m vogelvlucht (M26, 1,8x); M30 bolwerk 3x en M20 13x waren fouten die gerepareerd zijn; stedelijke wegnetten halen gemiddeld 1,3 tot 1,5 (omleidingen, enkelrichting, bruggen en kanalen) |
| reis | Zoeken, verkeerd rijden, kaart kijken, stilstaan | x1 / x1 / x1 | x1 / x1 / x1,5 (alleen max) | langer (alleen max) | laag | PLAYTESTPLAN observatielijst 2 en 4; PROEFSPELER-DOORLOOP: bot 280 s vast 25 m voor het doel (M18), 15 minuten bij N2 en W1; de typische snelheid van 11 m/s is al de helft van het ontwerptempo van 22 m/s (reistijd.js CRUISE) en bevat dus verkeer en stoplichten |
| reis | Sprong van meer dan 6,5 km: reisbeat in plaats van de hele weg zelf rijden | 3,5 / 9 / 15 min (trein of taxi plus laatste stuk) | 1,3 / ca. 5,5 / 10 min | korter | middel (ontwerp), laag (verdeling) | game/js/reistijd.js CAP (meerijden hoogstens 120 s, zelf rijden 480 s, overslaan 20 s) en reiskeuze.js; de keuzeverdeling 35 procent meerijden, 45 zelf, 20 overslaan is een aanname |
| cutscene | Leestempo van regels zonder opname (textOnly of nog niet ingesproken) | 17 tekens/s | 15 tekens/s (x1,15) | langer | middel | ondertitelnormen liggen op 12 tot 17 tekens per seconde; readingSeconds in missie_haalbaarheid.mjs is de snelle kant |
| overhead | Per stap: telefoon, doel lezen, menu, laden, opslaan | 20 / 60 / 150 s | 20 / 60 / 180 s (alleen max) | langer (alleen max) | laag | EERSTE-30-MINUTEN-20-11 (onboardingkaarten, doel lezen) en het laden na een sprong; aanname |
| missie | Leren van de besturing en een nieuw mechaniek (eerste keer stunt, race, kraak, boot) | 0 s | 0 / 0 / 120 s per missie (alleen max) | langer (alleen max) | laag | PLAYTESTPLAN scenario A en observatielijst 6; PROEFSPELER-DOORLOOP: reparaties aan toets en prompt (E vasthouden, fiets pakken); aanname |
| alles | Menu's, winkelen, tanken, kleding, radio, rondkijken (niet verplichte, wel waarschijnlijke zijactiviteit) | x1 | x1 / x1 / x1,25 op reis en actie (alleen max) | langer (alleen max) | laag | geen meting; de bot en de proefspeler doen dit niet; aanname |
| wachten | Wachten (winkel dicht, donker, slapen) bij thuis- en winkelstappen | 0 s | 0 / 30 / 120 s | langer | middel (dat het klein is) | geen enkele stap in storyarc.js heeft een tijdpoort (geen veld hour of night); alleen thuis- en winkelstappen wachten soms; klein |
| missie | Mislukken en opnieuw (ongewijzigd) | x1 / x1,3 / x2,2 | x1 / x1,3 / x2,2 | gelijk | laag | BALANS-TEMPO (bot mislukte een derde van de missies twee of drie keer), PROEFSPELER-DOORLOOP (de bot mislukte een deel van de missies, vaak door bot-artefacten); niet gewijzigd bij gebrek aan mensdata |
| missie | Speeltijd van een missie zelf (zonder reizen en scenes) | zie tabel | ongewijzigd | gelijk | middel | vergelijking met de proefspeler in docs/SPEELDUUR-IJKING-29-11.md (mens-modus, snelheid 1); geen reden om te verhogen of te verlagen |

## Wat de speler daadwerkelijk krijgt

- **Hoofdverhaal en ketens samen: typisch 45 uur** (snel 16,9, traag 112). Dat haalt het doel van 40 uur, maar alleen als de speler ook de loopbaanketens (22,6 uur) meespeelt; de hoofdlijn alleen is **22,4 uur**, ruim onder de 30 uur die de eigenaar nu als streefwaarde stelt.
- **Het hele verhaal (H1 tot en met H16, hoofdlijn en ketens) heeft 26 missies, 355 scenes (ca. 2.970 regels, zonder banter) en 94 gaan-naar-stappen.** Alle 26 missies zitten in de hoofdlijn; een gaan-naar-stap is een rit plus een scene van enkele minuten.
- **Vier loopbaanhoofdstukken (H6 voetbal, H7 vervoer, H8 water, H10 verweven) hebben geen enkele hoofdlijnmissie.** De uitdaging zit er in de ketens (optioneel) en in korte diensten; wie de ketens overslaat, speelt daar alleen scenes.
- **De bijbel mikt op 2,5 uur per hoofdstuk (40 uur hoofdlijn).** De hoofdlijn alleen haalt daarvan 22,4 van de 40 uur (56 procent).
- **De uren groeien vooral door bijbaanrondes.** Dat is bewust (de speler kiest zijn diepte), maar het zijn herhaalde rondes van ca. 5,5 minuten; ze tellen als speeltijd, niet als verhaal.

## Geld, mijlpalen en andere rapporten

Dit document verandert de stappen en de saves niet; alleen de meting. De geldcurve (`playtime_money.mjs`) rekent met de typische speeltijd per stap en schuift dus mee. De mijlpalen zijn bewaakt door `story_pace_test.mjs`: het grootste gat is nu 2,9 uur (grens 3,5; was 3,4), dus de mijlpaalpositie blijft geldig.

## Wat niet gemeten kon worden

- **Geen menselijke playtest van het hele spel.** Geen tester-transcript, geen #116-comment en geen document in de repo bevat een gemeten speelduur. De tester-feedback gaat over fouten, niet over tijd.
- **Geen nieuwe spelbot-doorloop:** die vraagt een stage met de wereld en de schijfruimte was beperkt; de brief verbood nieuwe stages. Het meetpunt is dus de oude proefspeler-doorloop van 20-11 (13 gehaalde missies, zonder reis ernaartoe, op oudere definities).
- **Echte routelengtes:** de enige gemeten route-tegenover-vogelvlucht is de 1,8 van M26; een meting op de wegengraaf van de wereld per stap (route in plaats van factor) is niet gedaan (wereld nodig). Aanbeveling: `scripts/playtime_extract.mjs` uitbreiden met de graafafstand.
- **De keuzeverdeling bij een reisbeat** (35 procent meerijden, 45 zelf rijden, 20 overslaan) is een aanname; een lage waarde voor "zelf" maakt het model korter, een hoge langer (zelf rijden = 8 minuten, meerijden = 2).
- **Lezen van regels zonder opname** (15 tekens per seconde) en **mislukken door mensen** (x1,3) zijn aannames.
- **Menu's, winkelen, tanken, kleding, slapen en rondkijken** zitten alleen in de bovengrens.
- **Nazomer** valt buiten de 40 en 30 uur (zoals eerder).

## Herhalen

```
node scripts/playtime_report.mjs         totaal 40 uur (rood onder 40, exitcode 1) en hoofdlijn 30 uur (rood, geel, groen; geen exitcode)
node scripts/playtime_ijking.mjs         de tabellen van dit document
node scripts/playtime_build.mjs --write  werkt scripts/lib/playtime_table.json bij
node scripts/playtime_table_test.mjs     bewaakt de methode (bron per correctie, conservatieve regel, reisbeat, streefwaarden)
```

## Samen spelen

Geen speelregel verandert. De speelduur is per speler (eigen voortgang, zie #429); een gast die meedoet speelt dezelfde stappen in zijn eigen tempo. Het model telt de duur per speler.

## Bestanden

`scripts/lib/playtime_calibration.mjs` (de factoren), `scripts/lib/playtime_targets.mjs` (streefwaarden en rood/geel/groen), `scripts/lib/playtime_model.mjs` (past ze toe), `scripts/playtime_ijking.mjs` (dit rapport), `scripts/playtime_report.mjs`, `scripts/playtime_table_test.mjs`. Plan voor de gaten: [VERHAAL-DIEPTE-PLAN-29-11.md](VERHAAL-DIEPTE-PLAN-29-11.md).
