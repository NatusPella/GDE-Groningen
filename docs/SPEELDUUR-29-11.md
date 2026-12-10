# Speelduur: zitten we al op 40 tot 80 uur? (29-11, #1392 en #1391)

Vraag van de eigenaar: "zitten we al op 40 tot 80 uur gameplay?" Dit document antwoordt met een rekenmodel op de echte data, niet met een gok. **Het is een model, geen speelmeting:** niemand heeft het hele spel gespeeld en de spelbot-doorloop is niet gedaan (zie "Wat niet is gemeten").

## Antwoord in vier regels

1. **Hoofdverhaal uitspelen (104 live stappen, tot en met het slot): typisch 16 uur** (snel 5,7 uur, traag 35 uur). Met de nazomer 16,9 uur. De bijbel (`bijbel-28-11/01-verhaal-en-personages.md` par. 4.1) mikt op 40 uur voor de hoofdlijn: 16 hoofdstukken van 2,5 uur. We zitten op **ongeveer 40 procent** daarvan; het tekort is ca. 24 uur. Geen enkel hoofdstuk haalt de 2,5 uur (het langste, H13, haalt 2,1).
2. **Wat een gewone speler er zelf bij pakt** (zes loopbanen tot rang 4, een deel van de bijbanen, voetbal, boerderij, een deel van de verkenning): ruim 34 uur erbij, dus **typisch 51 uur (28 tot 93)**. Dat valt binnen 40 tot 80 uur, maar alleen als de speler die inhoud kiest; de inhoud is opgebouwd uit ramingen (zie onzekerheden) en het verhaal zelf draagt er maar een derde van.
3. **100 procent** (alles tot het hoogste niveau: alle 19 loopbanen rang 6, alle 52 bijbanen niveau 5, alle verzamelingen): typisch ca. 210 uur (135 tot 340). Dat is grind en geen speelduur: de bijbaanniveaus (70 uur) en loopbaanrang 6 (44 uur) zijn samen meer dan de helft. Zonder die twee: ca. 95 uur.
4. **Het geld loopt vast aan het eind en is nul in het midden:** het verhaal betaalt samen 24.400 euro, waarvan 59 procent in H13 tot en met H16; H6, H7, H8 en H10 betalen niets. Wie alleen het verhaal speelt, koopt zijn eerste auto na 2,4 uur en zijn eerste perceel na 11,7 uur (zie geldcurve). Geen onoverkomelijke grind, geen eindeloos geld bij een gemengde speler; wie alleen bijbanen doet, heeft na 113 uur 71.000 euro over en komt niet aan een sink.

## Stand na de loopbaandiensten H6, H7, H8 en H10 (29-11, gatenlijst punt 1)

De vier dunste hoofdstukken hebben samen **twintig speelbare diensten** gekregen (`game/js/storyarc_loopbanen.js`, scènes in `docs/verhaal/nieuw/09-script-u40-loopbanen.md`): per stap naar de plek, een opdrachtscène, dan de rondes van een bestaande bijbaan, treinritten, wedstrijden of trainingen van de voetbalcarrière (doeltype `dienst`, `story.js`), en een afrekening met rangmoment. Geen nieuwe engine: de bijbaan betaalt en geeft loopbaanpunten zoals altijd. Het model rekent per ronde de duur van de bijbaan uit `scripts/loopbaan_balans_test.mjs` plus 30 procent voor terugkeren en afrekenen (`DIENST_EENHEID` in `scripts/lib/playtime_model.mjs`; boerderij 13 minuten, zeeschip en binnenvaart 9, een carrièrewedstrijd 13, een training 3,3, een treinrit 5).

| Stap | Hoofdstuk | Doel | Scène | Reizen | Actie | Min | Typisch | Max |
|---|---|---|---|---|---|---|---|---|
| h6x-training | 6 | 3 x training | 0,7 | 0 | 10 | 5 | 11,7 | 21,3 |
| h6x-oefenduel | 6 | 1 x wedstrijd | 0,7 | 0 | 13 | 7,5 | 14,7 | 23,3 |
| h6x-folders | 6 | 3 rondes krantenwijk | 0,8 | 9 | 11 | 9 | 21,8 | 40,6 |
| h6x-kantine | 6 | 3 rondes fietssoep | 0,6 | 0 | 11 | 5,5 | 12,6 | 23,2 |
| h6x-bekerduel | 6 | 2 x wedstrijd | 0,7 | 0 | 26 | 14,5 | 27,7 | 43,3 |
| h7x-spoor | 7 | 2 x trein | 0,7 | 0 | 10 | 4,5 | 11,7 | 21,3 |
| h7x-schoolrit | 7 | 3 rondes schoolrit | 0,7 | 0,1 | 13 | 6,5 | 14,8 | 26,1 |
| h7x-nachttaxi | 7 | 3 rondes taxinacht | 0,6 | 0 | 13 | 6,5 | 14,6 | 25,7 |
| h7x-lijn | 7 | 3 rondes lijn | 0,7 | 9 | 15 | 11,5 | 25,7 | 45,5 |
| h7x-dienstrooster | 7 | 4 rondes lijn | 0,7 | 0 | 20 | 10,5 | 21,7 | 36,6 |
| h8x-rondvaart | 8 | 3 rondes rondvaart | 0,8 | 9 | 15 | 11,5 | 25,8 | 45,6 |
| h8x-tour | 8 | 3 rondes rondvaarttour | 0,7 | 0 | 24 | 12,5 | 25,7 | 42,3 |
| h8x-veer | 8 | 3 rondes veerdienst | 0,7 | 9 | 18 | 13 | 28,7 | 50,5 |
| h8x-wad | 8 | 2 rondes zeeschipwad | 0,7 | 0 | 18 | 10,5 | 19,7 | 31,3 |
| h8x-binnenvaart | 8 | 3 rondes binnenvaart | 0,7 | 1 | 27 | 16 | 29,7 | 51,2 |
| h10x-bieten | 10 | 3 rondes bietenoogst | 0,7 | 9 | 13,5 | 11,5 | 24,2 | 44,5 |
| h10x-balen | 10 | 3 rondes balenrit | 0,6 | 0 | 13 | 6,5 | 14,6 | 25,7 |
| h10x-boerderij | 10 | 3 rondes boerderij | 0,7 | 0 | 39 | 18,5 | 40,7 | 63,3 |
| h10x-stand | 10 | 3 rondes snackoverlast | 0,7 | 9 | 16,5 | 11,5 | 27,2 | 47,4 |
| h10x-feest | 10 | 3 rondes studentenfeest | 0,6 | 0 | 18 | 9,5 | 19,6 | 33,2 |
| **Som (20 stappen)** | | | | | | **202,0** | **432,9** | **741,9** |

Het hoofdverhaal tot en met het slot gaat daarmee van **16,0 naar 23,2 uur typisch** (minimum 5,7 naar 9,1, maximum 35 naar 47,3): +7,2 uur typisch voor een doel van +6,7 (+3,4 uur minimum, +12,4 uur maximum voor de twintig stappen). Met nazomer 24,1 uur; verhaal plus wat een gewone speler meepakt 58,4 uur (31,9 tot 105,5); alles halen 215,7 uur. Per hoofdstuk (typisch, minuten): H6 30 naar 119, H7 57 naar 147, H8 47 naar 176, H10 60 naar 187. Het tekort tegen de bijbel (40 uur) is daarmee van 24 naar ca. 17 uur: gatenlijst punt 2 tot en met 5 staan nog open.

**Waar de onzekerheid zit:** de duur per ronde is een raming uit de balanstest (een mens die vlot speelt is sneller, een speler die faalt of zoekt trager); reizen tussen de stappen (9 minuten voor een lange rit, zoals elders in het model) zit in H6, H7 en H8 een paar keer in; de stappen zijn **niet gespeeld**, alleen gemodelleerd, getest en in de regie gecontroleerd.

**Geld:** de diensten betalen geen verhaalgeld maar het gewone bijbaanloon en de loonfactor van het vak (loopbaan.js); de verhaalgeldkromme (24.400 euro) verandert niet. H6, H7, H8 en H10 betalen nu dus 20 stappen lang het vrije inkomen van een bijbaan (de bedragen per vak staan in `loopbaan_balans_test.mjs`) en niets uit het verhaal; dat sluit aan op de bedoeling van gatenlijst punt 7 (minstens betaald werk in deze hoofdstukken) zonder de curve te verhogen.

## Methode

Per stap in `STEPS` (storyarc.js, 104 live stappen) en `STORY_STEPS` (storysteps.js, 107 stappen in het plan; drie, `h5-notaris`, `h5-ypie` en `h6-invaller`, zijn nog niet live en krijgen een ruwe raming) is de tijd de som van:

| Deel | Bron | Minimum | Typisch | Maximum |
|---|---|---|---|---|
| Scenes en gesprekken | `game/storydata/script.json` (veld `step`, banter telt niet mee); stemduur uit de manifesten in `game/audio/voicelines`, anders leestijd; dezelfde regels als `scripts/lib/missie_haalbaarheid.mjs` | 15 procent (SPATIE slaat over, minstens 8 s) | 100 procent | 115 procent |
| Reizen naar de stap | afstand tussen de plek van de vorige en deze stap in de echte kaart (RD New, `rdnew.js`) keer 1,3 (route); een been van een missie komt uit de missiedefinities en de kaart (`scripts/playtime_extract.mjs`) | rijden met sprint 22 m/s, of snelreizen (3,5 min) vanaf 3 km | 11 m/s in de stad, 15 m/s vanaf 3 km, deels snelreizen vanaf 6 km, verder dan 12 km 9 min | lopen of dwalen (3,4 m/s), met een grens |
| Eigen speeltijd | per soort stap: wachttijden (`hold`), bakken, boarden, kraken, achtervolgen (met de klok van de stap), bijbaanronde 5,5 min, winkel 3 min, kermisrit 4 min | | | |
| Mislukken en opnieuw | de spelbot (BALANS-TEMPO.md) mislukte een derde van de missies twee of drie keer | x1,0 | x1,3 | x2,2 |
| Overhead | telefoon, doel lezen, menu | 20 s | 60 s | 150 s |

Een missie met een tijdslimiet krijgt minstens een derde van die klok (typisch) en hoogstens de klok (maximum): de bot gebruikte vaak 20 tot 40 procent van de limiet (BALANS-TEMPO punt 3). Treinreizen (T1 tot T5): 2,5 / 7 / 15 minuten (lopen naar het station, de rit is met SPATIE te skippen, `stationtravel.js`).

De losse inhoud (`scripts/lib/playtime_extra.mjs`) is aantal x minuten per stuk, met per post een aandeel dat een gewone speler meepakt. Tellers komen uit de code en de test bewaakt ze: 19 loopbanen (`loopbaan.js`), 52 bijbanen (`sidejobs.js`), 574 herkenningspunten, 66 buurten, 30 eierballen, 29 vissoorten, 253 prestaties. Loopbaan-uren volgen uit de punten per minuut van `scripts/loopbaan_balans_test.mjs` en de drempels 0, 50, 140, 300, 560, 950 punten (rang 1 tot 6).

De geldcurve (`scripts/lib/playtime_money.mjs`) loopt de stappen in volgorde af met de echte beloningen en kosten (`reward`, `cost`), de typische speeltijd per stap, een vrij inkomen van 1.334 euro per uur (de bronnen van `economiesim.mjs` zonder verhaalmissies) en 380 euro kosten per uur; de speler koopt een vaste verlanglijst zodra het geld er is (prijzen uit `shopdata.js` en `percelen.js`).

Alles is te herhalen: `node scripts/playtime_build.mjs` toont de tabellen, `--write` werkt `scripts/lib/playtime_table.json` bij. De test `node scripts/playtime_table_test.mjs` houdt de tabel tegen het stappenmodel: een nieuwe stap zonder duur, een rij zonder stap, een onmogelijke volgorde (minimum, typisch, maximum) of een scene die langer wordt dan de duur van haar stap maakt hem rood.

## Tabellen (gegenereerd door `node scripts/playtime_build.mjs`)

### Per hoofdstuk (minuten)

| Hoofdstuk | Stappen | Missies | Minimum | Typisch | Maximum | Typisch, eindstand (uur) |
|---|---|---|---|---|---|---|
| 1. Verhuisdag | 6 | 1 | 16,5 | 45,6 | 90,2 | 0,8 |
| 2. De straat | 7 | 2 | 10,5 | 34,3 | 71,1 | 1,3 |
| 3. De stad is een derde hoofdpersoon | 6 | 1 | 7,9 | 25,8 | 60,2 | 1,8 |
| 4. Het eerste Noorden | 8 | 1 | 21,9 | 63,8 | 138,8 | 2,8 |
| 5. Het erf | 4 | 1 | 20,9 | 56,3 | 124,9 | 3,8 |
| 6. Het veld | 4 | 0 | 11,3 | 30,3 | 60,1 | 4,3 |
| 7. De dienst | 6 | 0 | 21,1 | 57,4 | 111,9 | 5,2 |
| 8. Het water | 5 | 0 | 17,4 | 46,8 | 90,3 | 6 |
| 9. De lucht | 4 | 2 | 18,3 | 54,9 | 113,8 | 6,9 |
| 10. De stad reageert | 8 | 0 | 24,4 | 60,4 | 118,3 | 7,9 |
| 11. Het recept | 4 | 2 | 13,6 | 37,8 | 87,6 | 8,6 |
| 12. De bal | 4 | 2 | 15,1 | 45,1 | 115,5 | 9,3 |
| 13. De provincie rond | 9 | 4 | 44,5 | 126,6 | 298,1 | 11,4 |
| 14. Zuidwaarts | 8 | 5 | 42 | 115,2 | 228,9 | 13,3 |
| 15. De wagen | 6 | 1 | 20,4 | 51,6 | 106,6 | 14,2 |
| 16. Het Ontzet | 9 | 4 | 37,8 | 109 | 285,5 | 16 |
| Nazomer | 6 | 4 | 19,3 | 54,6 | 107,8 | 16,9 |
| **Totaal (104 live stappen)** | | | 362,9 (6 u) | 1015,5 (16,9 u) | 2209,6 (36,8 u) |

### Tegen het doel van de bijbel (uren)

| Hoofdstuk | Doel (bijbel) | Nu typisch | Tekort | Beloning (euro) | Euro per uur (alleen verhaal) |
|---|---|---|---|---|---|
| 1. Verhuisdag | 2,5 | 0,8 | 1,7 | 200 | 263 |
| 2. De straat | 2,5 | 0,6 | 1,9 | 400 | 700 |
| 3. De stad is een derde hoofdpersoon | 2,5 | 0,4 | 2,1 | 550 | 1279 |
| 4. Het eerste Noorden | 2,5 | 1,1 | 1,4 | 700 | 658 |
| 5. Het erf | 2,5 | 0,9 | 1,6 | 900 | 959 |
| 6. Het veld | 2,5 | 0,5 | 2 | 0 | 0 |
| 7. De dienst | 2,5 | 1 | 1,5 | 0 | 0 |
| 8. Het water | 2,5 | 0,8 | 1,7 | 0 | 0 |
| 9. De lucht | 2,5 | 0,9 | 1,6 | 2100 | 2295 |
| 10. De stad reageert | 2,5 | 1 | 1,5 | 0 | 0 |
| 11. Het recept | 2,5 | 0,6 | 1,9 | 1450 | 2302 |
| 12. De bal | 2,5 | 0,8 | 1,7 | 900 | 1197 |
| 13. De provincie rond | 2,5 | 2,1 | 0,4 | 3800 | 1801 |
| 14. Zuidwaarts | 2,5 | 1,9 | 0,6 | 4400 | 2292 |
| 15. De wagen | 2,5 | 0,9 | 1,6 | 500 | 581 |
| 16. Het Ontzet | 2,5 | 1,8 | 0,7 | 5700 | 3138 |
| **Totaal** | 40 | 16 | 24 | 24400 | |

Alle voertuigen met een prijs samen: 67315 euro; de twaalf vaste percelen samen: 65950 euro; daarnaast zijn er duizenden koopbare percelen en panden (BEZIT-21-11.md: mediaan perceel 11.850 euro).

### Per stap (minuten)

| Stap | Hoofdstuk | Soort | Scene | Reizen | Actie | Min | Typisch | Max | Afstand (m) | Opmerking |
|---|---|---|---|---|---|---|---|---|---|---|
| M00 | 1 | activiteit | 2,6 | 0 | 5 | 3,2 | 8,6 | 12,5 | 0 |  |
| h1-vismarkt | 1 | activiteit | 0,4 | 0 | 0,7 | 0,6 | 2,1 | 4,5 | 0 |  |
| M01 | 1 | missie | 5,9 | 0,6 | 5,2 | 3 | 12,7 | 28,7 | 320 | geen meetbare stappen: vaste raming |
| N1 | 1 | activiteit | 0,6 | 0,9 | 0,7 | 1,1 | 3,1 | 7,1 | 435 |  |
| N3 | 1 | activiteit | 0,6 | 8,1 | 0,7 | 4,1 | 10,4 | 20,3 | 5616 |  |
| W1 | 1 | activiteit | 1 | 5,2 | 1,5 | 4,5 | 8,7 | 17,1 | 3616 |  |
| N2 | 2 | activiteit | 0,8 | 0 | 1,5 | 1 | 3,3 | 6,4 | 0 |  |
| h2-scooters | 2 | activiteit | 0,9 | 0 | 0,7 | 0,6 | 2,6 | 5 | 0 |  |
| J1 | 2 | activiteit | 1,2 | 0 | 1,5 | 1 | 3,7 | 6,9 | 0 |  |
| h2-bon | 2 | activiteit | 0,6 | 4,7 | 0,7 | 3 | 7 | 14,1 | 2362 |  |
| M02 | 2 | missie | 2,8 | 0,6 | 2,2 | 1,6 | 6,5 | 16,2 | 299 |  |
| N4 | 2 | activiteit | 0,6 | 1,1 | 0,7 | 1,2 | 3,4 | 7,7 | 580 |  |
| M03 | 2 | missie | 4,2 | 1,6 | 1 | 2,1 | 7,8 | 14,8 | 811 |  |
| h3-omroeper | 3 | activiteit | 0,7 | 0,1 | 0,7 | 0,7 | 2,5 | 5,1 | 62 |  |
| h3-bert | 3 | activiteit | 0,6 | 1,5 | 0,7 | 1,4 | 3,8 | 8,4 | 739 |  |
| M05 | 3 | missie | 2,7 | 1,7 | 5,2 | 3,1 | 10,6 | 27,2 | 861 | geen meetbare stappen: vaste raming |
| N10 | 3 | activiteit | 0,6 | 0,6 | 0,7 | 0,9 | 2,8 | 6,3 | 290 |  |
| h3-kiezelweek | 3 | activiteit | 0,6 | 0,6 | 0,7 | 0,9 | 2,9 | 6,4 | 301 |  |
| N8 | 3 | activiteit | 0,9 | 0,6 | 0,7 | 0,9 | 3,2 | 6,8 | 307 |  |
| T1 | 4 | activiteit | 0,7 | 7 | 0,7 | 3,1 | 9,3 | 19,8 | 18976 | treinreis: station, wachten en rijden |
| M09 | 4 | missie | 2,8 | 0,9 | 10,2 | 5,1 | 14,9 | 40,7 | 470 |  |
| K1 | 4 | activiteit | 0,7 | 0 | 0,7 | 0,6 | 2,3 | 4,8 | 0 |  |
| h4-beheer | 4 | activiteit | 0,9 | 0,1 | 0,7 | 0,7 | 2,7 | 5,3 | 46 |  |
| T2 | 4 | activiteit | 0,8 | 7 | 0,7 | 3,1 | 9,4 | 19,9 | 18470 | treinreis: station, wachten en rijden |
| N6 | 4 | activiteit | 0,4 | 9 | 0,7 | 4,1 | 11 | 21,6 | 21665 |  |
| N5 | 4 | activiteit | 2,6 | 7,3 | 0,7 | 4,4 | 11,6 | 21,2 | 5068 |  |
| h4-aaltje | 4 | activiteit | 0,7 | 0,2 | 0,7 | 0,8 | 2,6 | 5,5 | 121 |  |
| h5-notaris (gepland) | 5 | activiteit | 1 | 3 | 2 | 2,8 | 7 | 13,3 |  | gepland, nog niet gebouwd: ruwe raming |
| h5-mand | 5 | activiteit | 0,8 | 9 | 1,5 | 4,5 | 12,3 | 23,6 | 18507 |  |
| J3 | 5 | activiteit | 0,7 | 9 | 0,7 | 4,1 | 11,4 | 22,1 | 21423 |  |
| h5-ypie (gepland) | 5 | activiteit | 1 | 3 | 2 | 2,8 | 7 | 13,3 |  | gepland, nog niet gebouwd: ruwe raming |
| M10 | 5 | missie | 2 | 9 | 14 | 9,5 | 26,1 | 66,7 | 24698 |  |
| A1 | 5 | activiteit | 0 | 0 | 5,5 | 2,8 | 6,5 | 12,5 | 0 |  |
| h6-invaller (gepland) | 6 | activiteit | 1 | 3 | 2 | 2,8 | 7 | 13,3 |  | gepland, nog niet gebouwd: ruwe raming |
| V1 | 6 | activiteit | 1,8 | 0 | 3 | 1,6 | 5,8 | 11,5 | 0 |  |
| h6-bord | 6 | activiteit | 1 | 5,3 | 0,7 | 4,1 | 7,9 | 15,6 | 3640 |  |
| V2 | 6 | activiteit | 0,9 | 9 | 0,7 | 4,1 | 11,5 | 22,2 | 37727 |  |
| V3 | 6 | activiteit | 1,1 | 0 | 3 | 1,5 | 5,1 | 10,8 | 0 |  |
| D1 | 7 | activiteit | 0,8 | 9 | 0,7 | 4,1 | 11,5 | 22,2 | 13988 |  |
| D2 | 7 | activiteit | 0,7 | 9 | 0,7 | 4,1 | 11,3 | 22 | 13988 |  |
| N7 | 7 | activiteit | 0,3 | 7,5 | 0,7 | 4,1 | 9,5 | 18,9 | 6689 |  |
| h7-wijziging | 7 | activiteit | 1 | 0 | 0,7 | 0,6 | 2,6 | 5,1 | 0 |  |
| N11 | 7 | activiteit | 0,6 | 9 | 0,7 | 4,1 | 11,3 | 21,9 | 27650 |  |
| D3 | 7 | activiteit | 0,5 | 9 | 0,7 | 4,1 | 11,2 | 21,8 | 13946 |  |
| Z1 | 8 | activiteit | 1,5 | 9 | 0,7 | 4,2 | 12,2 | 22,9 | 22687 |  |
| Z2 | 8 | activiteit | 1,3 | 4,4 | 0,7 | 3,7 | 7,3 | 14,3 | 3022 |  |
| Z3 | 8 | activiteit | 1,5 | 9 | 0,7 | 4,2 | 12,2 | 23 | 21097 |  |
| K2 | 8 | activiteit | 0,6 | 9 | 0,7 | 4,1 | 11,3 | 21,9 | 22645 |  |
| h8-rubberboot | 8 | activiteit | 1,2 | 1 | 0,7 | 1,2 | 3,8 | 8,2 | 517 |  |
| M12 | 9 | missie | 3,1 | 9,3 | 1,4 | 4,7 | 14,8 | 29,5 | 9684 |  |
| M15 | 9 | missie | 3,2 | 9 | 3,9 | 5,3 | 17,1 | 39,9 | 58615 |  |
| L1 | 9 | activiteit | 1 | 9 | 0,7 | 4,2 | 11,7 | 22,4 | 29302 |  |
| L2 | 9 | activiteit | 0,7 | 9 | 0,7 | 4,1 | 11,3 | 22 | 35999 |  |
| J4 | 10 | activiteit | 0,6 | 9 | 0,7 | 4,1 | 11,3 | 21,9 | 24691 |  |
| N9 | 10 | activiteit | 0,6 | 9 | 0,7 | 4,1 | 11,3 | 21,9 | 21078 |  |
| A2 | 10 | activiteit | 0 | 0 | 4 | 2,3 | 5 | 9,5 | 0 |  |
| h10-lamp | 10 | activiteit | 0,5 | 9 | 0,7 | 4,1 | 11,2 | 21,8 | 34491 |  |
| N12 | 10 | activiteit | 0,5 | 0 | 0,7 | 0,6 | 2,1 | 4,6 | 0 |  |
| J6 | 10 | activiteit | 0,6 | 0 | 1,5 | 1 | 3,1 | 6,2 | 0 |  |
| h10-euroborg | 10 | activiteit | 0,9 | 5,7 | 0,7 | 4,1 | 8,2 | 16,2 | 3935 |  |
| h10-bestelling | 10 | activiteit | 0,8 | 5,7 | 0,7 | 4,1 | 8,2 | 16,2 | 3935 |  |
| M07 | 11 | missie | 1,9 | 5,7 | 5,6 | 5,2 | 14,2 | 33,8 | 2879 |  |
| M08 | 11 | missie | 2,7 | 2,2 | 5,2 | 3,3 | 11,1 | 28,2 | 1117 | geen meetbare stappen: vaste raming |
| h11-mem | 11 | activiteit | 0,4 | 3,5 | 1,5 | 2,7 | 6,4 | 13,2 | 1786 |  |
| h11-inschrijving | 11 | activiteit | 0,9 | 3,6 | 0,7 | 2,4 | 6,1 | 12,4 | 1822 |  |
| h12-hoving | 12 | activiteit | 1,2 | 1,7 | 0,7 | 1,5 | 4,5 | 9,4 | 872 |  |
| M04 | 12 | missie | 2 | 1,3 | 1,3 | 1,6 | 5,7 | 13,8 | 685 |  |
| h12-henk | 12 | activiteit | 0,6 | 7,3 | 0,7 | 4,1 | 9,6 | 18,9 | 5075 |  |
| M06 | 12 | missie | 4,1 | 7,5 | 12,7 | 7,9 | 25,3 | 73,4 | 5169 |  |
| M11 | 13 | missie | 5,3 | 9 | 27,5 | 15,5 | 42,8 | 117,8 | 22661 |  |
| M13 | 13 | missie | 2,8 | 9 | 3,4 | 5,3 | 16,2 | 38,7 | 39030 |  |
| K3 | 13 | activiteit | 0,7 | 0 | 0,7 | 0,6 | 2,3 | 4,8 | 8 |  |
| M14 | 13 | missie | 2,3 | 8,6 | 3 | 5,1 | 14,9 | 32,2 | 5935 |  |
| J2 | 13 | activiteit | 0,9 | 8,2 | 0,7 | 4,1 | 10,8 | 20,9 | 7877 |  |
| W2 | 13 | activiteit | 1,3 | 6,1 | 0,7 | 4,2 | 9,1 | 17,5 | 4252 |  |
| h13-bankje | 13 | activiteit | 0,5 | 9 | 0,7 | 4,1 | 11,1 | 21,7 | 30059 |  |
| T3 | 13 | activiteit | 0,7 | 7 | 0,7 | 3,1 | 9,4 | 19,8 | 37696 | treinreis: station, wachten en rijden |
| M16 | 13 | missie | 3,7 | 0,1 | 5,2 | 2,5 | 10 | 24,7 | 71 | geen meetbare stappen: vaste raming |
| M17 | 14 | missie | 3 | 9 | 18,8 | 13,6 | 31,7 | 59,8 | 15783 |  |
| M18 | 14 | missie | 3,9 | 9 | 2,8 | 5,4 | 16,7 | 35,1 | 24441 |  |
| J5 | 14 | activiteit | 0,8 | 9 | 0,7 | 4,1 | 11,5 | 22,1 | 34424 |  |
| M19 | 14 | missie | 2,5 | 9 | 1,3 | 4,6 | 13,8 | 28,1 | 13609 |  |
| h14-perron | 14 | activiteit | 0,1 | 0 | 0,7 | 0,6 | 1,8 | 4,1 | 5 |  |
| T4 | 14 | activiteit | 1,8 | 7 | 0,7 | 3,3 | 10,5 | 21,1 | 23189 | treinreis: station, wachten en rijden |
| M20 | 14 | missie | 4,5 | 0,2 | 7,1 | 4,8 | 12,9 | 25,6 | 96 |  |
| M21 | 14 | missie | 3,2 | 9 | 3,1 | 5,6 | 16,3 | 33 | 58824 |  |
| F1 | 15 | activiteit | 0,8 | 0,8 | 0,7 | 1 | 3,3 | 7,4 | 423 |  |
| M22 | 15 | missie | 3,6 | 0,8 | 3,7 | 2,6 | 9,2 | 22,1 | 418 |  |
| h15-horloge | 15 | activiteit | 0,3 | 10,3 | 0,7 | 4,1 | 12,3 | 23,9 | 11287 |  |
| h15-jas | 15 | activiteit | 0,3 | 8,1 | 0,7 | 4,1 | 10,1 | 19,9 | 5616 |  |
| h15-brief | 15 | activiteit | 0,3 | 5,2 | 1,5 | 4,5 | 8,1 | 16,3 | 3616 |  |
| F2 | 15 | activiteit | 0,6 | 6,3 | 0,7 | 4,1 | 8,6 | 17 | 4345 |  |
| M23 | 16 | missie | 3,3 | 7,3 | 31,4 | 17,1 | 43 | 153,1 | 6316 |  |
| M24 | 16 | missie | 1,8 | 10,2 | 1,3 | 4,4 | 14,4 | 29,5 | 11161 |  |
| M25 | 16 | missie | 3,9 | 1 | 3,3 | 2,4 | 9,2 | 20,8 | 518 |  |
| M26 | 16 | missie | 9,5 | 1,1 | 6,7 | 4,7 | 18,2 | 36,2 | 542 |  |
| F3 | 16 | activiteit | 1 | 1,7 | 0,7 | 1,5 | 4,4 | 9,3 | 883 |  |
| F4 | 16 | activiteit | 0,7 | 1,5 | 0,7 | 1,4 | 3,9 | 8,6 | 776 |  |
| F5 | 16 | activiteit | 0,6 | 2 | 0,7 | 1,6 | 4,3 | 9,3 | 1015 |  |
| h16-oudwoude | 16 | activiteit | 1,2 | 0 | 1 | 0,9 | 3,2 | 5,9 | 0 |  |
| E | 16 | activiteit | 2,9 | 0 | 4,5 | 3,8 | 8,4 | 12,8 | 0 |  |
| M27 | nazomer | missie | 1,5 | 9 | 0,8 | 4,6 | 12,3 | 23 | 17167 |  |
| M28 | nazomer | missie | 1,3 | 0,1 | 1,7 | 1,1 | 4 | 10 | 36 |  |
| M29 | nazomer | missie | 1,3 | 0,2 | 0,5 | 0,9 | 2,9 | 5,4 | 76 |  |
| T5 | nazomer | activiteit | 0,8 | 7 | 0,7 | 3,1 | 9,4 | 19,9 | 46656 | treinreis: station, wachten en rijden |
| M30 | nazomer | missie | 4,3 | 0,7 | 7,6 | 5,3 | 13,7 | 26,4 | 369 |  |
| F6 | nazomer | activiteit | 1,7 | 9 | 0,7 | 4,3 | 12,3 | 23,1 | 47800 |  |

### Buiten het hoofdverhaal (uren)

| Post | Gewone speler (min / typ / max) | Alles halen (min / typ / max) | Bron |
|---|---|---|---|
| Eerste klus van alle 19 loopbanen (De Duizendpoot) | 1,5 / 2 / 3 | 1,5 / 2 / 3 | economiesim.mjs duizendpootInspanning(): 19 eerste klussen met 3 min reizen, ca. 2 uur |
| Loopbanen tot rang 4 (300 punten), alle 19 | 5,1 / 6,4 / 10,2 | 16,1 / 20,1 / 32,2 | XP_DREMPELS en punten per minuut uit loopbaan_balans_test.mjs; een gewone speler kiest zes vakken |
| Loopbanen van rang 4 tot rang 6 (950 punten), alle 19 | 2,8 / 3,4 / 5,5 | 34,9 / 43,6 / 69,8 | idem; de hoogste rang is voor wie een vak echt graag doet |
| Elke bijbaan één keer proberen (52) | 0,9 / 1,5 / 2,4 | 2,6 / 4,3 / 6,9 | sidejobs.js: een ronde 1,7 tot 3,5 min plus reizen naar de startplek |
| Bijbaanniveaus (45 rondes voor niveau 5, per baan) | 2,8 / 4,2 / 6,1 | 46,8 / 70,2 / 101,4 | sidejobprofiel.js LEVEL_AT = 0, 5, 12, 25, 45 rondes; een ronde ca. 1,8 min |
| Revanche-uitdagingen op goud (30 missies) | 1 / 2 / 3,5 | 5 / 10 / 17,5 | economiesim.mjs BRONNEN.postgame: 20 min per goud-uitdaging |
| Postgame-minigames (bruggenrace, fierljep, foodtruck, koe, skûtsje) | 0,8 / 1,3 / 2,3 | 1,3 / 2,1 / 3,8 | game/js/pg_*.js: vijf stuks, ramingen |
| Voetbalcarrière (drie seizoenen, zelf spelen) | 1,5 / 2,3 / 3,5 | 3 / 4,5 / 7 | voetbalcarriere.js: drie competities; raming: een seizoen ca. 1,5 uur actief spelen |
| Eigen boerderij: percelen, rangen en rondes | 1,6 / 2,8 / 4,8 | 4 / 7 / 12 | economiesim.mjs: een ronde ca. 10 min; boerrang.js vier rangen |
| Snackwagen en standplaatsen (16) | 1,5 / 2,5 / 4,5 | 3 / 5 / 9 | SPELERSGIDS.md: 16 standplaatsen met een vergunning van 40 speldagen |
| Alle 30 eierballen vinden | 0,5 / 0,9 / 1,5 | 1,5 / 3 / 5 | economiesim.mjs: 6 min per eierbal |
| Alle 66 buurten bezoeken (wijkintocht) | 0,6 / 1,2 / 1,9 | 1,7 / 3,3 / 5,5 | wijkintocht.js; 3 min per buurt incl. rijden |
| Herkenningsalbum (574 punten) | 0,5 / 1 / 1,8 | 3,8 / 8,6 / 15,3 | herkenningspunten.js; per punt rijden of lopen, kijken en vastleggen |
| Alle 29 vissoorten vangen | 0,6 / 1,2 / 2,2 | 1,9 / 3,9 / 7,3 | visdata.js; zeldzame soorten wachten op weer, water en tijd van de dag |
| Prestaties die niet bij de blokken hierboven horen | 0,8 / 1,6 / 3,2 | 2 / 4 / 8 | achievements.js: 254 prestaties, de meeste overlappen met de blokken hierboven; dit is de rest (wapens, politie, sociaal, stunts) |
| **Totaal** | **22,5 / 34,3 / 56,4** | **129,1 / 191,6 / 303,7** | |

### Totalen (uren)

| | Min | Typisch | Max |
|---|---|---|---|
| Het verhaal uitspelen (hoofdlijn tot en met het slot, zonder nazomer) | 5,7 | 16 | 35 |
| Hoofdlijn plus nazomer | 6 | 16,9 | 36,8 |
| Verhaal plus wat een gewone speler meepakt | 28,5 | 51,2 | 93,2 |
| 100 procent (alles halen) | 135,1 | 208,5 | 340,5 |

### Geldcurve (typische speler, beloningen en prijzen uit de code)

Vrij inkomen 1334 euro per uur bruto, kosten 380 euro per uur (economiesim.mjs).

**Alleen het verhaal (nauwelijks bijbanen)**: 18.8 uur, eindsaldo 3425, laagste saldo voor een aankoop 21, verdiend aan het verhaal 24400, vrij verdiend 2509.

| Aankoop | Prijs | Na (uur) | Bij stap |
|---|---|---|---|
| Brommer | 600 | 1.3 | M02 |
| Eerste auto (Hunze Mug) | 800 | 2.4 | M09 |
| Trekker (boerderij en landbouw) | 1500 | 7.3 | M15 |
| Taxi (vervoerloopbaan) | 1800 | 9.6 | M04 |
| Eerste perceel (goedkoopste van De Zonnehoek en omgeving) | 2400 | 11.7 | M14 |
| Snelle auto (Wervelwind) | 2400 | 14.1 | M19 |
| Rondvaartboot | 3500 | 16.8 | M24 |
| Midibus (dure bus) | 3800 | 17.3 | M26 |
| Middelgroot perceel (mediaan van de twaalf vaste) | 4800 | na het verhaal, nog ca. 1.4 uur | |
| Eigen helikopter (Wiekenwubbo) | 5500 | na het verhaal, nog ca. 2.2 uur | |
| Duurste vaste perceel | 11500 | na het verhaal, nog ca. 8.5 uur | |

**Gemengd (zoals economie_sim: 60 procent buiten de missies)**: 42.3 uur, eindsaldo 3944, laagste saldo voor een aankoop 813, verdiend aan het verhaal 24400, vrij verdiend 33873.

| Aankoop | Prijs | Na (uur) | Bij stap |
|---|---|---|---|
| Brommer | 600 | 0.4 | M00 |
| Eerste auto (Hunze Mug) | 800 | 1.9 | W1 |
| Trekker (boerderij en landbouw) | 1500 | 4 | M05 |
| Taxi (vervoerloopbaan) | 1800 | 6 | T2 |
| Eerste perceel (goedkoopste van De Zonnehoek en omgeving) | 2400 | 9.7 | V1 |
| Snelle auto (Wervelwind) | 2400 | 15.6 | M12 |
| Rondvaartboot | 3500 | 18.7 | h10-lamp |
| Midibus (dure bus) | 3800 | 23.1 | M06 |
| Middelgroot perceel (mediaan van de twaalf vaste) | 4800 | 26.2 | M14 |
| Eigen helikopter (Wiekenwubbo) | 5500 | 32.7 | M20 |
| Duurste vaste perceel | 11500 | 39.7 | h16-oudwoude |

**Veel bijbanen en boerderij**: 112.8 uur, eindsaldo 71236, laagste saldo voor een aankoop 2291, verdiend aan het verhaal 24400, vrij verdiend 127963.

| Aankoop | Prijs | Na (uur) | Bij stap |
|---|---|---|---|
| Brommer | 600 | 1 | M00 |
| Eerste auto (Hunze Mug) | 800 | 2.6 | M01 |
| Trekker (boerderij en landbouw) | 1500 | 2.9 | N1 |
| Taxi (vervoerloopbaan) | 1800 | 5.4 | N2 |
| Eerste perceel (goedkoopste van De Zonnehoek en omgeving) | 2400 | 8.9 | M03 |
| Snelle auto (Wervelwind) | 2400 | 10.8 | M05 |
| Rondvaartboot | 3500 | 14.4 | M09 |
| Midibus (dure bus) | 3800 | 20.2 | h5-mand |
| Middelgroot perceel (mediaan van de twaalf vaste) | 4800 | 25.1 | A1 |
| Eigen helikopter (Wiekenwubbo) | 5500 | 32 | D1 |
| Duurste vaste perceel | 11500 | 44.9 | L1 |



## Mijlpaalritme (doel: elke 2 tot 3 uur)

De typische eindstand per hoofdstuk staat in de eerste tabel. Het hele verhaal heeft nu 16 mijlpalen in 16 uur: gemiddeld **een per uur**, dus dichter dan de bedoelde 2 tot 3 uur; H1, H2 en H3 sluiten alle drie binnen de eerste twee uur af. Er is geen gat boven de 2,1 uur (H13). Het ritme zelf is dus niet het probleem; de hoofdstukken zijn te kort. Als de hoofdstukken naar 2,5 uur groeien (het doel), moet elk hoofdstuk precies een mijlpaal houden en een tussenmijlpaal (het eerste bedrijf, de eerste rang) kunnen missen, anders ontstaat een gat van 2,5 tot 3 uur zonder beloning of nieuwe wereld. De mijlpalen uit de bijbel staan niet als data in de code (`storysteps.js` kent ze niet), dus het ritme is niet automatisch te bewaken; zie de gatenlijst.

Reizen is **47 procent** van de typische verhaaltijd (7,9 van 16,9 uur), scenes 16 procent (2,7 uur), eigen speeltijd 27 procent (4,6 uur). Nieuwe uren die vooral uit rijden bestaan zijn opvulling; de gatenlijst vraagt daarom speeltijd in de plek zelf.

## Geld (#1391)

- **Kromme:** het verhaal betaalt 24.400 euro in 30 missies (gemiddeld 813), gemiddeld 1.500 euro per verhaaluur, maar scheef: H1 tot H5 betalen samen 2.750 euro in 3,8 uur, H6, H7, H8 en H10 niets (hun loon komt uit de loopbanen: bus, voetbal, boot), en H13 tot H16 betalen 14.400 euro in 6,7 uur (59 procent).
- **Eerste aankopen** (alleen verhaal): brommer 1,3 uur, eerste auto 2,4 uur, trekker 7,3 uur, taxi 9,6 uur, eerste perceel 11,7 uur, snelle auto 14,1 uur. Gemengd: brommer 0,4 uur, auto 1,9 uur, eerste perceel 9,7 uur, helikopter 32,7 uur. Dit sluit aan op `economie_sim_test` (eerste auto binnen een half uur is er alleen met bijbanen).
- **Grind of eindeloos geld?** Een gemengde speler (60 procent vrij spelen) heeft na 40 uur de hele verlanglijst gekocht (tot en met het duurste vaste perceel) en na 42 uur 3.900 euro over; een speler die alleen bijbanen en boerderij doet heeft na 113 uur 71.000 euro over. Alle voertuigen samen kosten 67.315 euro en de twaalf vaste percelen 65.950; daarboven zijn er duizenden koopbare percelen en panden (BEZIT-21-11.md), dus er is een sink, maar er zit geen doel in het hoofdverhaal. **Bij 40 uur hoofdverhaal moet het verhaal niet 24.400 euro blijven betalen**: bij 2,5x zoveel uren is 24.400 euro per uur te laag voor wat het verhaal te koop zet. De beloningen schalen mee met het nieuwe verhaal (zie gatenlijst, punt 7).
- **Geen onoverkomelijke prijs:** het enige verplichte bedrag is het werkbewijs (M03, 150 euro, `cost`); de speler die alleen het verhaal speelt heeft vlak voor dat bedrag 171 euro, dus 21 euro over na het betalen: krap, maar het lukt (het model doet de eerste aankopen pas na het werkbewijs). Het minimumpad (`computeMoneyTimeline`, alleen minimumbeloningen) blijft positief.

## Update 29-11 (u40-slot-balans): live model, mijlpalen, geld en het slot

- **De tabel is live.** `scripts/lib/playtime_live.mjs` rekent elke stap uit `storyarc.js` STEPS direct uit het model; `scripts/lib/playtime_table.json` is alleen een momentopname (`playtime_build.mjs --write`). Een stap die een agent bijvoegt (voorvoegsels h6x, h7x, h8x, h10x, h1x tot h3x, h5y, h9y, h15y, h4y, h11y, h12y, h13y, h14y, h16y) telt dus zonder handwerk mee; een doelsoort die het model niet kent maakt `playtime_table_test` rood (`goalProblems`). Een bijbaanstap met `goal.rounds` telt rondes keer een bijbaanronde (5,5 minuten) plus een vaste reisraming naar de startplek (1,5 / 5 / 10 minuten).
- **Rapport:** `node scripts/playtime_report.mjs` toont de hoofdlijn H1 tot en met H16 (min / typisch / max), per voorvoegsel wat elke agent toevoegde, de nazomer apart, de afwijking van het 40-uurdoel en het grootste mijlpaalgat; exitcode 1 (rood) onder 40 uur typisch. `--json` geeft ruwe cijfers, `--no-fail` een tussenstand.
- **Mijlpalen als data:** `game/js/story_pace.js` (17 mijlpalen, doeluren 0,5 / 2,5 / 5 / ... / 40, elk met naam en beloning: rang, kaart, voertuig, perceel of vergunning). `scripts/story_pace_test.mjs` bewaakt geen gat boven 3,5 uur, zowel op de doeluren als op de uren die het model nu geeft, en dat elke beloning naar iets verwijst dat het spel kent. De toekenning zelf (een toast of schenking bij de stap) is nog niet in het spel gebouwd: de beloningen verwijzen naar wat al koopbaar of ontgrendelbaar is.
- **Geld gespreid (`game/js/story_pay.js`):** 39 activiteiten in H3 tot en met H12 betalen 50 tot 250 euro bij het afronden (samen 4.850 euro; H6, H7, H8 en H10 betalen 600, 800, 700 en 900; het verhaal betaalt nu 29.250 euro); de missies blijven staan zoals ze waren. Het deel van H13 tot en met H16 zakt van 59 naar 49 procent van het verhaalgeld, geen hoofdstuk betaalt meer dan 20 procent. De bijbaanstappen van het slot verdienen hun loon via de bijbaan zelf (in de simulatie 5,5 minuten per ronde tegen het vrije uurtarief). `scripts/story_money_test.mjs` loopt de bestaande geldsimulatie over de live stappen: nooit onder nul, werkbewijs (150 euro) haalbaar, eerste auto binnen 4 uur, eerste perceel binnen 40 uur, 200 tot 2.500 euro per verhaaluur.
- **Het slot (+1,8 uur):** zes bijbaanstappen met 2 of 3 rondes (typisch 17 tot 22,5 minuten, min 6,8 en max 32,5 tot 42,5): h13y-balen (balenrit, 2 rondes), h13y-kermis (kermisdraai, 3), h14y-brug (brugdienst, 2), h14y-melk (melkrit, 2), h16y-suiker (suikerbieten, 2), h16y-school (schoolrit, 2). Samen 107,5 minuten typisch. H13 gaat van 2,1 naar 2,8 uur, H14 van 2,3 naar 2,9, H16 van 1,8 naar 2,4. De hoofdlijn staat daarmee op 21,1 uur typisch: nog altijd rood tegen 40 uur; de andere agents voegen hun uren toe.

## Wat niet is gemeten

- **Geen spelbot-doorloop (opdracht deel 2):** niet gedaan. Een Electron-run vraagt een stage met de wereld; `desktop/build.mjs` kopieert de prebuilt wereld (het vrije schijfruimte daalde tijdens de proef van 24 naar 10 GB; later kwam het onder de 2 GB, door andere sessies of de wereldlading), dus de stage is meteen weer verwijderd. Een junction naar de wereld is een vervolgstap (memory `eigen-js-stagen-met-prebuilt-wereld`; `scripts/bot/run.mjs --mode=missions --only=... --skip-stages`), met een slot (`~/gde-locks`). Wat er wel is: de oude botmeting (BALANS-TEMPO.md, nominale route 2,1 km voor M07, 2,6 km M09, 5,4 km M10 bij 14 m/s) valt in dezelfde orde als de beenlengtes van dit model (M09 3,7 km na de tussenstop van #663, M10 4,4 km), maar de definities zijn sindsdien veranderd en de bot speelt zonder gevoel.
- **Geen menselijke playtest.** Alles is model.
- De dump van de missiegegevens (`scripts/lib/playtime_missions.json`) komt van de echte kaart, maar de eindplek van elke missie ontbreekt (de extractor schrijft die nu wel mee, de dump is nog van de vorige versie): de reis naar de volgende stap start dus bij het begin van de missie.

## Onzekerheden

| Onderdeel | Zekerheid | Waarom |
|---|---|---|
| Scenetijd (2,7 uur) | hoog | stemduur uit de manifesten; regels zonder opname (textOnly of nog niet ingesproken) tellen als leestijd |
| Reizen (7,9 uur) | middel | afstanden zijn echt; snelheden zijn aannames; veel spelers rijden anders (snelreizen, kortere routes) dan de 1,3 route-factor. Dit is de grootste post en de grootste fout: plus of min 30 procent |
| Eigen speeltijd missies | laag tot middel | per soort stap een vaste raming; klokken van missies zijn echt, maar spelers gebruiken zelden de hele klok; M01, M05, M08 en M16 hebben geen stappen in de definitie en krijgen een vaste raming |
| Mislukken (x1,3) | laag | de bot mislukte vaak, een mens misschien niet; BALANS-TEMPO zegt zelf dat het gedrag van de bot is |
| Losse inhoud | laag | aantallen kloppen met de code, minuten per stuk zijn ramingen uit `loopbaan_balans_test` en `economiesim.mjs` (zelf ook speeltest-ramingen); het aandeel dat een gewone speler meepakt (6 van de 19 loopbanen, 35 procent van de bijbanen, enz.) is een aanname, geen gedrag |
| Geld | middel | beloningen en prijzen zijn exact; het vrije inkomen komt uit de economiesim en is zo onzeker als die |

## Gatenlijst: wat ontbreekt voor 40 uur hoofdlijn

Kosten: S dagen, M een week, L meerdere weken (zoals bouwplan 5.2). Uren zijn typische uren erbij, volgens dit model (23 tot 25 uur in totaal). Een missie is gemiddeld 15,6 minuten en een activiteit 7,4 minuten: 24 uur erbij is zonder verlengen van bestaande stappen ongeveer 90 missies of 190 activiteiten. Daarom: eerst bestaande stappen verdiepen (meer speeltijd in de plek, een tweede en derde fase in een missie), daarna nieuwe stappen.

| Prio | Gat | Uren erbij | Kosten | Waarom nu |
|---|---|---|---|---|
| 1 | **Loopbaanhoofdstukken H6 voetbal, H7 vervoer, H8 water, H10 verweven**: 0,5 tot 1,0 uur, betalen geen verhaalgeld, geen missie | +6,7 | L | de bijbel geeft ze 40 procent van het gewicht (16 uur) en de eigenaar wil ze eindeloos; nu zijn het de dunste. Elk een missie met rangstap, een kleine introductie en een betaling |
| 2 | **Kennismaking H1 tot H3**: samen 1,8 uur voor een doel van 7,5 | +5,7 | M tot L | het eerste uur beslist of de speler blijft; gewone dagen, dagstructuur, flashbacks en de stad als derde hoofdpersoon staan in de bijbel; veel scenes, dus TTS |
| 3 | **H5 erf, H9 lucht, H15 wagen**: 0,9 uur elk | +4,8 | M elk | H5: `h5-notaris`, `h5-ypie` zijn gepland (samen 0,3 uur); H9 en H15 hebben maar 4 en 6 stappen |
| 4 | **H11 recept, H12 bal, H4 Noorden**: 0,6 tot 1,1 uur | +5,0 | M | H11 en H12 zijn de aanloop naar het slot; de spanning heeft meer tijd nodig dan 40 minuten |
| 5 | **H13, H14 en H16 aanvullen** (tekort 0,4 tot 0,7) | +1,7 | S tot M | al het dichtst bij 2,5 uur; hier past de langste missies al |
| 6 | **Mijlpalen als data** (een veld `milestone` per hoofdstuk in `storysteps.js`, een test die het gat tussen twee mijlpalen op 2 tot 3 uur bewaakt) | 0 | S | zonder dit is het ritme niet te bewaken terwijl de uren groeien |
| 7 | **Geld meegroeien**: verhaalbeloningen per uur herijken (nu 1.500 euro per verhaaluur, 59 procent in H13 tot H16), minstens een betaalde missie of stap in H6, H7, H8 en H10, `economie_sim_test` mee | 0 | S tot M | anders blijft het geld bij 40 uur dun in het midden of onbetaalbaar groot |
| 8 | **Minder rijden in nieuwe uren**: 47 procent reizen is veel; nieuwe stappen spelen in een plek (binnen, kleine wijk, minigame) | 0 | beleid | uren erbij zonder opvulling |
| 9 | **Metingen**: een spelbot-doorloop (vaste volgorde, junction naar de wereld, slot) en een menselijke playtest van H1 tot H4 om reissnelheden en de mislukfactor te ijken | 0 | M | dit rapport is model; twee echte uren maken het veel zekerder |

Totaal 1 tot 5: **+24 uur** en daarmee 40 uur hoofdlijn; een gewone speler zit dan op ca. 75 uur (verhaal 40 plus 34 uur eigen keuze), binnen 40 tot 80. Zonder punt 1 tot 5 is 40 uur alleen haalbaar via de losse inhoud.

## Update u40 (29-11): H5, H9 en H15 speelbaar (gat 3 uit de gatenlijst)

Zeventien nieuwe stappen in `game/js/storyarc_u40_h5h9h15.js`, elk een aantal rondes (`goal.n`, 2 tot 4) van een bijbaan van de streek. Geen scènes en geen nieuwe personen: de speeltijd zit in het werk zelf (de eigen speeltijd per ronde is 2,5 / 5,5 / 10 minuten, plus 20 seconden tussen rondes; reizen naar de startplek is geschat op 1 / 3 / 7 minuten omdat een bijbaanstap geen vaste plek heeft in de kaartdump; overhead 20 / 60 / 150 seconden).

| Hoofdstuk | Stappen | Min | Typisch | Max | Typisch (uur) |
|---|---|---|---|---|---|
| H5 het erf (boerderij, balenrit, bietenoogst, marktkraam) | 5 | 49,0 | 118,0 | 222,5 | 2,0 |
| H9 de kust (veer, zeeschip Lauwersoog en Eemshaven, strandpost, binnenvaart, rondvaart) | 6 | 48,3 | 118,5 | 225,0 | 2,0 |
| H15 de wagen (studentenfeest, marktkraam, loket, rechtbank, bezorger, nachttaxi) | 6 | 53,3 | 129,5 | 245,0 | 2,2 |
| **Samen** | 17 | 150,6 | 366,0 | 692,5 | **6,1** |

Het hoofdverhaal staat daarmee (na het samenvoegen met de andere u40-agents, `goal.rounds` en de reistijd van main) op 27,1 uur typisch (28,1 met de nazomer) (met alle werk van de andere agents van vandaag; de tabel is opnieuw gegenereerd en bevat ook de stad-, Hogeland-, Wadden-, voetbal- en vervoerstappen die al in main stonden). H5 staat nu op 3,5 uur typisch, H9 op 4,4 en H15 op 3,0 (doel 2,5 per hoofdstuk).

Eerlijk over de onzekerheid: de rondes zijn herhaling van bestaande bijbaanwerk (zelfde bijbaan meerdere keren in één stap, met een eigen verhaaltje in het leadbericht) en geen nieuwe mechanica; een speler die snel is, zit op het minimum (2,5 uur voor alle zeventien), en de rondetijd van de boten (veer, zeeschip) is geschat op dezelfde 5,5 minuten als de bietenoogst. Geld: de stappen betalen niets uit het verhaal; het loon van de rondes (ca. 1,8 tot 2,0 uur typisch per hoofdstuk aan bijbaantijd) komt uit de bijbanen en valt binnen het vrije inkomen van de economiesim (1.334 euro per uur); de gemengde curve eindigt na 62 uur met 12.400 euro over, de verlanglijst is dan helemaal gekocht (geen grindmuur, geen eindeloos geld). De test `scripts/storymigratie_u40_test.mjs` bewaakt saves, volgorde en poort per vak.

## Samen spelen

Dit rapport voegt niets spelerzichtbaars toe. De modelkeuzes volgen het bestaande beleid: voortgang en beloning per speler (#429), de wereld is van wie het spel opende, loopbanen zijn altijd open voor gasten; de duurtabel telt een speler die alles zelf speelt.

## Bestanden

- `scripts/lib/playtime_model.mjs`, `playtime_extra.mjs`, `playtime_money.mjs`: de pure modellen.
- `scripts/lib/playtime_missions.json`: de missiegegevens uit de echte kaart (`scripts/playtime_extract.mjs`, vraagt `data/cache/province`).
- `scripts/lib/playtime_table.json`: de duurtabel per stap (`node scripts/playtime_build.mjs --write`).
- `scripts/playtime_table_test.mjs`: de test (nieuwe stap zonder duur is rood).

## Aanvulling 29-11 (40-uurbrief): H4, H11 en H12 met speelbare stappen

Gebouwd door de agent van H4, H11 en H12 (branch u40-h4h11h12-29-11): 21 nieuwe stappen met de voorvoegsels h4y-, h11y- en h12y- (bron: `game/js/storyarc_u40_h4h11h12.js`, scènes in `docs/verhaal/nieuw/09-script-u40-h4h11h12.md`). Acht zijn korte reisscènes (2 tot 3 minuten), dertien zijn **bijbaanblokken**: de stap is klaar na een aantal voltooide rondes van een bestaande bijbaan (`goal.rounds`, `story.js` GOALS.sideJob). Het model telt per ronde de bestaande ronde-tijd van een bijbaan (150 / 330 / 600 s, `GOAL_ACTION.sideJob`, 3,5 tot 5,5 minuten uit `loopbaan_balans_test.mjs`) keer het aantal rondes, plus de weg naar de startplek van de baan (60 / 240 / 540 s; de stap heeft geen vaste plek, de dichtstbijzijnde baan van die soort telt). De mislukfactor 1,3 zit er niet in: een bijbaanronde kent geen herstart van de stap.

| Hoofdstuk | Voor (typisch, min) | Na (typisch, min) | Erbij (typisch, uur) |
|---|---|---|---|
| H4 Het eerste Noorden | 63,8 | 138,7 | 1,3 |
| H11 Het recept | 37,8 | 181,6 | 2,4 |
| H12 De bal | 45,1 | 140,7 | 1,6 |
| **Samen** | 146,7 | 461,0 | **5,2** |

Het hele verhaal volgens het model na het samenvoegen met de andere 40-uurbranches: typisch 32,4 uur hoofdlijn (minimum 12,3, maximum 66,5). De rijen per stap staan in `scripts/lib/playtime_table.json` (draai `node scripts/playtime_build.mjs` voor de tabellen); de tabellen hierboven zijn van de eerste meting en niet opnieuw geplakt.

Onzekerheden van dit blok: de rondetijden zijn ramingen uit het loopbaanmodel, niet uit een speeltest; een speler die een bijbaan al vaak deed is sneller, een speler die de baan nog moet vinden trager (de maximumkolom). De bijbaanrondes betalen hun gewone loon (circa 25 tot 100 euro per ronde, 33 rondes samen): dat valt binnen het vrije inkomen van het model en geeft geen nieuwe geldbron buiten de bijbanen; de stappen zelf geven geen beloning.
## Kennismaking: speelbare dagen erbij (40-uurbrief, stappen h3x-, 29-11)

Na h3-plantsoen en voor N8 staan 25 nieuwe stappen (bron `game/js/u40_kennismaking_data.js`, tests `scripts/regie_u40_test.mjs`, `scripts/storymigratie_eerste_uur_test.mjs`): acht kennismakingsscènes van bekende figuren, elk gevolgd door een bijbaanstap met meerdere rondes (`goal.rounds`), twee potjes padel (`goal.n`), twee verstopte eierballen en vijf verkenningsopdrachten (`goal.type landmarks`: nieuwe herkenningspunten binnen een straal). Het model telt per ronde 3,5 min (bezorgbanen) of 1,8 min (keuzewerk), per padelpotje 6 min en per herkenningspunt 110 s, met reistijd naar de startplek (zie `scripts/lib/playtime_model.mjs`). Het volledige model staat na deze ronde op 25,9 uur typisch voor het hoofdverhaal (de 16,9 uur hierboven is de stand van de eerste meting; daartussen kwamen ook de Hogeland-, Wadden- en stadsstappen van andere agents); deze ronde zelf telt **5,8 uur typisch (2,8 minimum, 11,7 maximum)**.

| Stap | Soort | Min | Typisch | Max | Opmerking |
|---|---|---|---|---|---|
| h3x-pakketten | activiteit | 2 | 4.8 | 10.4 | scène en korte reis |
| h3x-bezorgdag | activiteit | 11.7 | 21.7 | 44.2 | 5 rondes van 210 s (typisch), de baan staat op de kaart |
| h3x-padel | activiteit | 9 | 15.5 | 28.5 | 2 potjes padel van ca. 6 minuten |
| h3x-soep | activiteit | 1.4 | 3.7 | 8.3 | scène en korte reis |
| h3x-soepronde | activiteit | 11.7 | 21.7 | 44.2 | 5 rondes van 210 s (typisch), de baan staat op de kaart |
| h3x-verkencentrum | activiteit | 11 | 25.5 | 48.5 | 12 nieuwe herkenningspunten binnen 1.9 km (ca. 110 s per punt, lopen of fietsen) |
| h3x-dobbe | activiteit | 1.1 | 3.1 | 7.3 | scène en korte reis |
| h3x-viskist | activiteit | 11.7 | 21.7 | 44.2 | 5 rondes van 210 s (typisch), de baan staat op de kaart |
| h3x-eierbal | activiteit | 3 | 10.5 | 23.5 | een verstopte eierbal zoeken (de kaart toont de dichtstbijzijnde) |
| h3x-krant | activiteit | 1.8 | 4.3 | 9.5 | scène en korte reis |
| h3x-krantenwijk | activiteit | 9.7 | 18.2 | 37.2 | 4 rondes van 210 s (typisch), de baan staat op de kaart |
| h3x-verkennoord | activiteit | 7.7 | 18.2 | 35.2 | 8 nieuwe herkenningspunten binnen 1.5 km (ca. 110 s per punt, lopen of fietsen) |
| h3x-verhuizing | activiteit | 1.5 | 3.9 | 8.7 | scène en korte reis |
| h3x-verhuisbus | activiteit | 9.7 | 18.2 | 37.2 | 4 rondes van 210 s (typisch), de baan staat op de kaart |
| h3x-verkenoost | activiteit | 7.7 | 18.2 | 35.2 | 8 nieuwe herkenningspunten binnen 1.7 km (ca. 110 s per punt, lopen of fietsen) |
| h3x-balie | activiteit | 1.7 | 4.3 | 9.4 | scène en korte reis |
| h3x-studiebalie | activiteit | 8.7 | 15.2 | 31.2 | 6 rondes van 110 s (typisch), de baan staat op de kaart |
| h3x-eierbal2 | activiteit | 3 | 10.5 | 23.5 | een verstopte eierbal zoeken (de kaart toont de dichtstbijzijnde) |
| h3x-kamerkoning | activiteit | 2.3 | 5.4 | 11.5 | scène en korte reis |
| h3x-kamerdienst | activiteit | 8.7 | 15.2 | 31.2 | 6 rondes van 110 s (typisch), de baan staat op de kaart |
| h3x-verkenzuid | activiteit | 7.7 | 18.2 | 35.2 | 8 nieuwe herkenningspunten binnen 1.8 km (ca. 110 s per punt, lopen of fietsen) |
| h3x-label | activiteit | 1.5 | 3.7 | 8.5 | scène en korte reis |
| h3x-labelwerk | activiteit | 8.7 | 15.2 | 31.2 | 6 rondes van 110 s (typisch), de baan staat op de kaart |
| h3x-verkenwest | activiteit | 11 | 25.5 | 48.5 | 12 nieuwe herkenningspunten binnen 2.9 km (ca. 110 s per punt, lopen of fietsen) |
| h3x-verkenpad | activiteit | 11 | 25.5 | 48.5 | 12 nieuwe herkenningspunten binnen 3.1 km (ca. 110 s per punt, lopen of fietsen) |
| **Som (25 stappen)** | | 165.0 (2.8 u) | 347.9 (5.8 u) | 700.8 (11.7 u) | |

## Hoofdlijn, loopbaanverdieping en totaal (29-11, #1393)

De speler gaat via het verhaal de loopbanen in en kiest zelf wanneer hij verder gaat of dieper de loopbaan in (docs/LOOPBAAN-KEUZE.md). Daarom splitst het model de
u40-inhoud in twee sporen. De koppeltabel staat in `game/js/career_chains_data.js` (per stap: loopbaan of rubriek, rol `hoofdlijn` of `keten`, volgorde in de keten, streefrang en
reden); de stappen zelf zijn niet gewijzigd. `node scripts/playtime_report.mjs` toont de drie getallen; de grens blijft: **alles samen minstens 40 uur typisch**.

| Spoor | Stappen | Min (uur) | Typisch (uur) | Max (uur) |
|---|---|---|---|---|
| Hoofdlijn (het verhaal uitspelen zonder 'dieper' te kiezen) | 141 | 8,8 | 23,7 | 49,8 |
| Loopbaanverdieping (alle ketens samen, optioneel) | 70 | 9,8 | 22,7 | 42,2 |
| **Alles samen** | 211 | 18,6 | **46,4** | 92 |

Per loopbaan of rubriek (de hoofdlijnkolom is het u40-deel dat de kennismaking draagt; de rest van de hoofdlijn is het basisverhaal van 19,2 uur):

| Id | Naam | Hoofdlijn: stappen | Hoofdlijn: typ | Keten: stappen | Keten min | Keten typ | Keten max |
|---|---|---|---|---|---|---|---|
| boer | Boer | 0 | 0 | 10 | 1,3 | 3 | 5,7 |
| voetbal | Voetbal | 2 | 0,4 | 3 | 0,5 | 1 | 1,8 |
| horeca | Snackwagen en horeca | 2 | 0,6 | 3 | 0,5 | 1,1 | 2 |
| vervoer | Taxi, bus en trein | 3 | 0,8 | 13 | 1,8 | 4,2 | 7,8 |
| water | Water | 2 | 0,8 | 9 | 1,5 | 3,3 | 6 |
| lucht | Lucht | 0 | 0 | 0 | 0 | 0 | 0 |
| overig | Overige bijbanen | 2 | 0,1 | 14 | 1,6 | 3,7 | 7,2 |
| bedrijven (rubriek) | Bedrijven | 5 | 0,9 | 12 | 1,8 | 4,3 | 8 |
| bezig (rubriek) | Bezig | 3 | 0,9 | 6 | 0,8 | 1,9 | 3,8 |

Keuzes: een stap blijft hoofdlijn als hij een loopbaan introduceert of het verhaal draagt (Sjabbe en de bezorgdag, de soepfiets, Hilbrand bij het oefenduel, Jochem op het perron,
Noor en Wiebe, Hettie, de stand bij de Euroborg, de scènes van het recept en van het museum); de diensten en rondes erna zijn keten. Een speler die niets verdiept, speelt 23,7 uur
typisch (hoofdstuk H1 tot en met H16, elk met zijn eigen missies en scènes); wie alle ketens kiest, 46,4 uur. De luchtketen is leeg: de heli- en vliegmissies staan in de hoofdlijn.
Mijlpalen (`story_pace.js`): zeven mijlpalen liggen op een ketenstap en hebben `keten: '<loopbaan>'` (ze vallen alleen voor wie die loopbaan verdiept); de mijlpaal Het recept
ligt nu op de laatste hoofdlijnstap van het recept. Het grootste gat is 3,4 uur voor de hoofdlijn én voor alles samen (grens 3,5), bewaakt door `scripts/story_pace_test.mjs`.
Gedrag: `career_chains.js` (vlag per speler in het keuzeprofiel, veld `ketens`) en `storyarc.js setChainMode`: een ketenstap wordt overgeslagen tot de speler 'dieper' kiest en wordt
nooit 'moot' door een latere missie; wat al gespeeld is blijft gedaan, en wie al een stap van een keten speelde loopt die keten gewoon af. Test: `scripts/career_chains_test.mjs`.
