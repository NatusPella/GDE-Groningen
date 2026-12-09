# Scorekaart 0.70: hoofdverhaal en missies M06 tot en met M30

Kwaliteitsronde 0.70 (issue #1460), fase 1: meten en bewijzen. Systeem: het hoofdverhaal en de missies M06 tot en met M30 (plus Deel 4: Nazomer), beoordeeld op softlock-vrijheid, doelen en HUD, haalbaarheid, missievariatie, pacing, beloning, falen en herstarten. Branch `kw-verhaal-09-12`, gemaakt van `origin/main` (5caaeda3f, v0.69.0). Datum 09-12.

## Hoe gemeten

- **Echt spel (Electron):** eigen stage van deze worktree (`desktop/build.mjs` met de wereld van `ux-d-01-12`, 01-12), één slot, wegwerpprofiel, `--in-process-gpu`. De spelbot speelde alle 25 missies los via een sprong, in twee runs: `scripts/bot/run.mjs --mode=missions --only=M06,...,M21 --speed=2 --per-step=420` en, na het vastlopen in de treincabine na M19 (zie onder), opnieuw `--only=M20,...,M30 --per-step=360` (uitvoer `.scr/bot/alles` en `.scr/bot/rest`, niet in git). Samen ruim drie uur wandtijd. De machine draaide op 100% CPU met minder dan 1 GB vrij geheugen (tien andere sessies tegelijk): beelden zijn daardoor soms van een wereld die nog laadt.
- **Statisch, op de echte missiedefinities:** een dump van alle defs met `initMissions` op de echte stadskaart (`.scr/defsdump.mjs`) en de stappenlijst uit `storyarc_nieuw.js`. Daaruit komen de tellingen per stage-soort, checkpoints, vertakkingen en de pacing.
- **Tests en audits (alle groen):** `softlock_net_test` 5158/5158, `softlock_coop_test` 19/19, `story_chain_test` 851/851, `missie_haalbaarheid_test` 33/33, `missie_haalbaarheid_audit` (9 missies met een klok, 0 afwijkingen), `storyflow_nieuw_test`, `akte1_doelen_test` 289/289, `akte2_doelen_test` 250/250, `akte3_test` 122/122, `coopmissie_test` 31/31, `coopmissie_motor_test` 19/19, `coopmeedoen_test` 10/10, `coopmissie_audit` (29 van 30 missies volledig samen, 1 bewust solo), `heli_missie_test` 99/99, `pigeonguide_test`.

## Cijfers

| Punt | Cijfer | Kern van het bewijs |
|---|---|---|
| (a) Beeld | 2 | Missiestart op een wereld die nog laadt (M13: vier containers ploppen op een grasveld, M14: kale groene vlakte bij Bierum), doel-HUD half achter de filmbalk (M12), meldingen van missies eerder blijven staan met "en 211 meer" tot "en 613 meer" (M24, M26), het keuzepaneel van de jury ligt over het doelpaneel (M26), losse wielen zonder carrosserie en twee figuren in elkaar bij de start van M10, camera in het dak van het busje (M08). Zie de beelden. |
| (b) Geluid | geen cijfer | Nog niet bekeken: de bot draait met `--stil`. Niet gehoord, dus niet beoordeeld. |
| (c) Flow, softlock-vrij | 3 | Het vangnet is sterk in de pure tests en in de regels (overslaan na één mislukte poging, Opnieuw na falen, checkpoints, gedwongen afronding). De bot haalde 14 van de 25 missies binnen de tijd, 11 daarvan zonder enige cheat (zie de tabel); geen enkele missie bleef hangen zonder uitweg. Maar: M19 eindigt met de speler opgesloten in de treincabine (de rest van die run ging verloren), en het vangnet grijpt ook in bij een speler die gewoon stilstaat (teleport na 4 minuten, zonder vraag). Missies zonder checkpoint met een klok (M13, M17) beginnen na falen weer vooraan. |
| (d) Samen spelen | 3 | `coopmissie_audit`: 29 van 30 missies volledig samen, geld per speler. Open volgens `docs/COOP-GAST.md`: start een gast een opdracht, dan verspringt de verhaalketen van de host naar die van de gast; meedoen geeft geld maar geen eigen verhaalvoortgang (vrienden spelen elke missie twee keer); de hostwissel neemt de tussenstand niet mee. Niet met twee echte instanties bekeken. |
| (e) Prestaties en laden | 2 | Na elke sprong of verplaatsing stond de bot op een wereld zonder gebouwen of met ploppende missieprops (M06-begin, M13, M14). Deels een artefact van de sprong en van de overvolle machine, maar het is hetzelfde pad als snelreizen en de terugkeer na Opgepakt (#1354, #1016, #1444). Geen fps gemeten (machine niet stil). |
| (f) Diepte en plezier tegen de referentie | 2 | 67% van alle stages in M06-M30 is lopen, rijden, wachten in een cirkel of een film (goto 49, hold 21, scene 29, board 10 van 162). Vier echte keuzes, zeven vertakte stages, één missie met twee aanpakken (M06). De heist-tikspellen van M06 zijn vervangen door "Houd E, het kan niet misgaan". M13 is na 20 s en 25 m klaar, M25 (€600) na 4 s spelen plus scènes, M24 na 24 s, M29 na 25 s. De referentie (open-wereld-misdaadspellen met regie en meerdere oplossingen per missie) haalt dit niet. |

## Top-10 problemen (op spelerimpact)

1. **Missies zijn vooral lopen naar een cirkel en wachten.** Wat: van de 162 stages in M06-M30 zijn er 109 (67%) passief (goto, hold, scene, board). M20 Het beleg: 16 stages, waarvan 13 goto of hold ("Naar de wallen", "Houd de wal", zes keer). M22 89%, M11 91%, M27, M28, M29 en M30 100%. Waar: `missions_akte4.js` (M20), `missions_akte5.js`, `missions_akte6.js`. Bewijs: telling uit de defs (`.scr/defsana.mjs`, tabel hieronder). Grootte L. Bestaand: #955, #963 (wachten in een cirkel).
2. **M13 Het containerlabyrint is geen labyrint.** Wat: de heist (beloning €900, klok 8:00) was zonder cheat af in 19,5 s spelen en 25 m lopen: een goto van 12 m, stilstaan in de kraankooi, een goto van 16 m, stilstaan. Het "labyrint" zijn vier containers op een grasveld, die pas in beeld ploppen nadat de missie begon. Waar: `missions_nieuw.js` (M13), `containerplan.js` (de verschuiving van het plan, #1035). Bewijs: `beeld/verhaal/m13-containerlabyrint.jpg`, `beeld/verhaal/m13-start-zonder-containers.jpg`, events (`step end M13 actief 19.5 dist 25 restMin 460`). Grootte M. Nieuw.
3. **Pacing: de missies klonteren.** Wat: tussen M10 en M12 staan 59 verplichte stappen (27 reis, 17 dienst, 10 bijbaan), vóór M07 42 en vóór M09 33; daarna komen M11, M13, M15, M21, M24, M28 en M29 zonder één stap ertussen, en akte 4 en 5 hebben gemiddeld 2 stappen tussen twee missies. Een speler zit uren in loopbaanklussen zonder hoofdverhaal en daarna volgen de grote missies elkaar op zonder adem. Waar: `storyarc_nieuw.js` STEPS. Bewijs: `.scr/steps2.mjs` (tabel hieronder). Grootte L. Bestaand: #1359, #1357, #1360.
4. **Het vangnet teleporteert een speler die alleen stilstaat.** Wat: buiten een missie is 240 s stilstand (niet verder dan 12 m) genoeg voor `bring`: de speler (en zijn auto) wordt bij het doel van de stap gezet, ook 30 km verder, zonder vraag; na nog 120 s komt overslaan. Pauze, menu, winkel en film tellen niet, maar AFK zonder pauze, kletsen met een vriend in Samen spelen, de omgeving bekijken of de fotomodus (die verliest zijn pauze na één frame, #1299 punt 7) wel. Waar: `game/js/story.js` `softlockTick`, `game/js/softlock.js` `decideAssist`. Bewijs: de code; niet live gezien. Grootte S (eerst vragen, of alleen een knop aanbieden). Bestaand: #1450 (comment).
5. **Meldingen lopen door missies heen en stapelen op.** Wat: de toast van een eerdere missie blijft komen in een latere (M11-hint over het skûtsje in M12, de kraankooi van M13 in M14 met het label POLITIE, "Blijf op de wal staan" uit M20 nog bij de start van M24, "Het eerste kanon van karton is leeg" uit M20 tijdens de jurykeuze van de finale M26), de teller loopt op tot "en 613 meer", en de tekst wordt afgekapt. Deels een artefact van de sprong (die veel vrijspelingen tegelijk afvuurt), maar een overslag of een terugkeer na Opgepakt geeft hetzelfde. Waar: `game/js/notifyqueue.js` (`moreLabel`, MAX_WAITING). Bewijs: `beeld/verhaal/m24-oude-melding-en-613-meer.jpg`, `beeld/verhaal/m26-jurykeuze-met-oude-melding.jpg`, `beeld/verhaal/m14-kale-vlakte-oude-melding.jpg`, `beeld/verhaal/m11-en-211-meer.jpg`. Grootte S tot M. Nieuw.
6. **HUD-doel onder de filmbalk.** Wat: bij de start van M12 staat het doel "Praat met Dijkstra in Lauwersoog" half achter de bovenste zwarte balk. In de finale (M26) ligt het keuzepaneel van de jury over het doelpaneel en de oude melding. Waar: HUD-lagen (letterbox en keuzepaneel tegen het doelpaneel). Bewijs: `beeld/verhaal/m12-doel-achter-filmbalk.jpg`, `beeld/verhaal/m26-jurykeuze-met-oude-melding.jpg`. Grootte S. Verwant aan #1442.
7. **Weinig keuze en geen tweede oplossing.** Wat: in 25 missies 4 keuzes (M18, M21, M23, M26) en 7 stages die op een eerdere keuze reageren (M18, M22). Alleen M06 kent twee aanpakken (sluipen of vermomd). Geen missie laat je kiezen tussen rijden, sluipen of afleiden voor hetzelfde doel. Waar: alle missiedefs. Bewijs: telling `tak=` in de tabel. Grootte L (binnen de scope: per sleutelmissie één alternatieve route met bestaande stage-soorten). Nieuw als opdracht; past onder #955.
8. **M06 De kraak heeft geen spanning meer in de handelingen.** Wat: stroomkast, slot en vitrine zijn "Houd E ingedrukt", met de ondertitel "Rustig, het kan niet misgaan"; alleen de bewakers blijven over. De beste heist van het spel voelt daardoor als drie keer wachten. Waar: `game/js/akte1_plan.js` (`kortPrompt`, `KORT_STANDAARD`). Bewijs: code en `beeld/verhaal/m06-binnen-museum.jpg`. Grootte M. Nieuw.
9. **Missiestart op een wereld die nog niet geladen is.** Wat: na een sprong of verplaatsing begint de missie terwijl de tegels nog binnenkomen: M06-begin een lege vlakte met een zwevend gebouw, M13 een grasveld zonder containers, M14 een kale groene vlakte bij de dijk. Waar: laadpoort en tegels. Bewijs: `beeld/verhaal/m14-kale-vlakte-oude-melding.jpg`. Grootte L. Bestaand: #1354, #1016, #1444, #1052.
10. **Samen spelen: voortgang niet eerlijk verdeeld.** Wat: meedoen in de missie van een vriend geeft wel het volle geld maar geen stap in je eigen verhaal; wie samen het verhaal wil spelen speelt alles twee keer. Start een gast zijn eigen missie, dan springt de verhaalketen van de host mee. De hostwissel verliest de tussenstand. Waar: `coopmissie.js`, `docs/COOP-GAST.md` ("Nog niet gedaan"). Bewijs: de doc en `coopmissie_audit`. Grootte M. Bestaand (in COOP-GAST.md "apart open"), geen eigen issue gevonden.

Kleiner, wel gezien:

- Het doel van M12 is één zin met twee taken en 107 tekens ("Vlieg Dijkstra's lunch naar het UMCG, haal dan de aktetas..."), tegen de regel "één taak per zin" (`verhaal.md` regel 4). 22 van de 143 labels zijn langer dan 48 tekens.
- M10-start: vier losse wielen zonder carrosserie naast de weg en Durk en Douwe die in elkaar staan (`beeld/verhaal/m10-losse-wielen.jpg`).
- M11: de bot dreef naast de rubberboot in het water ("Stap in de rubberboot van Klaas", stap 1/11) en verdronk; daarna zegt de kaart "opgelapt in het ziekenhuis" en de melding "Huisartsenpraktijk Zoutkamp". Waarschijnlijk vooral de bot, maar instappen vanuit het water moet een mens nog proberen.
- M08: de camera zit in het dak van het oranje busje (half beeld oranje).
- M19 Stoom: de rit eindigt (`stagerit.js`, `updateRit` geeft 'done' zonder `st.exit`) terwijl de speler nog in de cabine van de museumtrein zit. De bot bleef daarna 650 s op dezelfde plek staan met de prompt "Uitstappen / hendel, deuren, dienst rijden": de sprong naar M20 en M21 en de teleport van de bot verplaatsten hem niet, het doel van M20 lag 23 km verder. Een mens drukt E en het vangnet (`releaseAll` stopt `quitTrainDrive`) haalt hem er na een kwartier uit, dus geen harde softlock, maar een missie die eindigt met de speler opgesloten in een trein voelt kapot (`beeld/verhaal/m19-treincabine-na-de-rit.jpg`). Grootte S. Nieuw.
- Een mislukte missie (Sikkom.) ligt als banner over het laadscherm van de volgende plek, met de ondertitel afgekapt (`beeld/verhaal/laadscherm-met-faalbanner.jpg`).
- Korte missies zonder cheat: M25 Het bod viel tegen (12 m lopen, twee bakrondes, een scène; 4 s actief), M24 De vlag (24 s), M29 Terug (25 s), M27 Inpakken (39 s). Dat zijn eerder verhaalbeats met een knop dan missies.
- M30 Het proefbeleg: de bot werd opgepakt (€60, "opnieuw te starten"); waarschijnlijk zijn rijgedrag, niet de missie.
- Een loopbaantekst zei "skiën" (Buiten); dat klonk als winter. Gefixt (zie onder).

## Per missie (spelbot, snelheid 2)

<!--BOT-->
| Missie | Uitkomst | Actief (s) | Afstand (m) | Mislukt | Cheats van de bot | Wat het spel meldde bij falen |
|---|---|---|---|---|---|---|
| M06 | tijd op | 408 | 284 | 0 | teleport@fuse, objective@fuse | - |
| M07 | tijd op | 207 | 4659 | 1 | geen | Al het vet van Grunn mislukt: de tankwagen is ontsnapt, richting Friesland |
| M08 | tijd op | 242 | 1874 | 1 | geen | Fatbikes tellen niet als fiets mislukt: tijd op. Oma Trijntje heeft de krentjebrij alleen  |
| M09 | tijd op | 406 | 3361 | 0 | geen | - |
| M10 | klaar | 315 | 4886 | 0 | geen | - |
| M11 | tijd op | 277 | 1161 | 2 | geen | DOOD; Geleend van de Friezen mislukt: het skûtsje is weg, met zeil en al |
| M12 | klaar | 109 | 313 | 0 | teleport@heli, objective@heli | - |
| M13 | klaar | 20 | 25 | 0 | geen | - |
| M14 | tijd op | 363 | 2687 | 0 | geen | - |
| M15 | klaar | 390 | 15905 | 0 | geen | - |
| M16 | klaar | 189 | 766 | 3 | win@m | Nog eentje dan mislukt: tijd op. De tenten sluiten, Durk en Douwe zingen door zonder julli |
| M17 | tijd op | 217 | 1258 | 1 | geen | Open, dicht mislukt: de bruggen draaiden te laat open. Het mosterdschip was eerder |
| M18 | klaar | 95 | 315 | 0 | geen | - |
| M19 | klaar | 156 | 105 | 0 | teleport@rit, objective@rit | - |
| M20 | tijd op | 260 | 611 | 0 | teleport@goto | - |
| M21 | klaar | 59 | 489 | 0 | geen | - |
| M22 | tijd op | 410 | 396 | 0 | geen | - |
| M23 | tijd op | 407 | 384 | 0 | geen | - |
| M24 | klaar | 24 | 236 | 0 | geen | - |
| M25 | klaar | 4 | 37 | 0 | geen | - |
| M26 | klaar | 141 | 635 | 0 | geen | - |
| M27 | klaar | 39 | 166 | 0 | geen | - |
| M28 | klaar | 83 | 541 | 0 | geen | - |
| M29 | klaar | 25 | 51 | 0 | geen | - |
| M30 | tijd op | 159 | 4485 | 1 | geen | OPGEPAKT |
<!--/BOT-->

Elke missie kreeg 420 s (M20-M30: 360 s) speltijd. Lezen: "tijd op" betekent dat de bot de missie niet binnen 420 s speltijd afmaakte; dat is meestal de bot (achtervolgen, races, stunts, de heli en de korte handelingen kan hij slecht). "klaar" zonder cheat is het sterkste bewijs dat het pad haalbaar en softlock-vrij is.

## Variatie per missie (uit de defs)

| Stap | Missie | Stages | Passief | Keuze-takken | Checkpoints | Klok | Soorten |
|---|---|---|---|---|---|---|---|
| M06 | museumkraak | 15 | 40% | 0 | 2 | - | plan, goto x5, fuse, lock, pickpocket, laser, crack, scene, getaway, escape, shot |
| M07 | vetgekaapt | 4 | 75% | 0 | 3 | - | board x2, chase, goto |
| M08 | fatbike | race | - | 0 | 0 | 160 s | route met poorten |
| M09 | eieren | 4 | 100% | 0 | 1 | - | board, goto x3 |
| M10 | wierde | 5 | 80% | 0 | 1 | - | board, goto x3, vault |
| M11 | skutsje | 11 | 91% | 0 | 8 | - | goto x3, boatchase, scene x4, hold x3 |
| M12 | traumaduif | 1 | 0% | 0 | 0 | - | heli |
| M13 | containers | 5 | 100% | 0 | 0 | 480 s | goto x3, hold x2 |
| M14 | dijk | 2 | 50% | 0 | 1 | - | board, chase |
| M15 | graan | 3 | 0% | 0 | 0 | - | plane, airgates, landplane |
| M16 | kroegentocht | race | - | 0 | 0 | 100 s | route |
| M17 | bruggen | 5 | 100% | 0 | 1 | 1000 s | board, goto x4 (met tijd per brug) |
| M18 | wiebelwerk | 9 | 67% | 2 | 5 | - | goto x3, choice, scene x2, timing x2, hold |
| M19 | stoom | 2 | 50% | 0 | 0 | - | goto, rit |
| M20 | beleg | 16 | 94% | 0 | 8 | - | goto x7, hold x6, timing, scene x2 |
| M21 | fjord | 7 | 71% | 0 | 2 | - | goto x2, timing, choice, scene x3 |
| M22 | luik | 9 | 89% | 1 | 4 | - | goto x4, hold, scene x2, board, timing |
| M23 | colonne | 7 | 43% | 0 | 3 | - | choice, scene x2, board, convoy x3 |
| M24 | vlag | 2 | 50% | 0 | 0 | - | pigeon, scene |
| M25 | bod | 2 | 50% | 0 | 1 | - | bake, scene |
| M26 | ontzet | 11 | 73% | 0 | 8 | - | bake, hold, board, scene x6, chase, choice |
| M27 | inpakken | 5 | 100% | 0 | 4 | - | hold x3, scene, goto |
| M28 | wisselwoning | 2 | 100% | 0 | 1 | - | board, goto |
| M29 | terug | 3 | 100% | 0 | 2 | - | hold, scene, goto |
| M30 | proefbeleg | 13 | 100% | 0 | 6 | - | goto x7, scene x3, hold x3 |

Passief = goto, hold, scene en board. Een goto kan een rit met een tijdslimiet zijn (M17) of een vlucht met de limo achter je (M10); dat is meer dan lopen, maar het blijft "ga naar de marker".

## Pacing: stappen tussen de missies

| Missie | Stappen ervoor | Waarvan |
|---|---|---|
| M01 | 3 | opening, reis x2 |
| M02 | 14 | reis x6, bijbaan x3, herkenningspunten x2, thuis x3 |
| M09 | 33 | reis x16, bijbaan x8, herkenningspunten x6, eierbal x2, padel |
| M10 | 24 | reis x15, bijbaan x4, dienst x2, herkenningspunten x2, thuis |
| M12 | 59 | reis x27, dienst x17, bijbaan x10, herkenningspunten x3, winkel x2 |
| M07 | 42 | reis x22, dienst x13, bijbaan x6, thuis |
| M04 | 17 | reis x7, bijbaan x7, dienst x2, thuis |
| M06 | 11 | reis x6, bijbaan x4, herkenningspunten |
| M23 | 15 | reis x6, bijbaan x8, thuis |
| M11, M13, M15, M08, M21, M24, M28, M29 | 0 | direct na de vorige missie |
| M14, M17, M18, M22, M25, M30 | 1 | |

283 stappen in totaal, 30 missies. Het verhaal speelt de missies ook niet in nummervolgorde (M12 en M15 voor M07; M04 en M06 na M08); dat ziet de speler niet, maar wie in issues over "M06" praat bedoelt een missie die pas na ongeveer 160 stappen komt.

## Wat goed is

- Falen en herstarten zijn ruim: overslaan na één mislukte poging (halve beloning, uitleg wat je mist), Opnieuw met Enter of uit het Overzicht, checkpoints na elke rustige stage, de doodskaart zegt "Verlies: geen, je geld en voortgang blijven van jou". Dat is milder dan de referentie en past bij een komedie.
- De haalbaarheidsaudit houdt elke klok en medaille boven het foutloze minimum, ook op Uitdagend.
- Wie samen speelt telt mee in elke stage (`doelStand` kijkt naar de groep), 29 van 30 missies.
- De bot vloog M15 zonder cheat (opstijgen, poorten, landen) en reed M10 af; de eindkaarten en de faalkaart zijn verzorgd.
- De HUD van M12 (heli) was gewoon zichtbaar: snelheid, ballon, score, hoogte, route over 32 km (#1033 "UI onzichtbaar" niet teruggezien; het vliegen zelf kon de bot niet).

## Gefixt in deze branch

- `scripts/bot/bot.page.js`: de spelbot hield E alleen vast bij de prompt "Houd E ingedrukt"; zodra de korte handeling liep werd de prompt "De stroomkast: 42%" en ging hij tikken, waardoor M06 in elke botrun vastliep op de stroomkast. Nu houdt hij ook dan vast. (Alleen tooling; geen spelwijziging.)
- `game/js/loopbaan.js` en `docs/LOOPBAAN.md`: "skiën" werd "waterskiën" in de beschrijving en de eerste klus van de loopbaan Buiten (constitutie 3: altijd zomer).

## Nog niet bekeken

- Geluid van alle missies (de bot draait stil).
- Elke missie door een mens; de bot speelt zonder gevoel en kan geen achtervolging, race, stunt, heli of korte handeling goed. Of een missie leuk is staat hier op basis van structuur en tijd, niet op basis van gevoel.
- Samen spelen met twee echte instanties in een verhaalmissie (alleen de audits en pure tests).
- De doorlopende reis tussen de missies (de sprong zet de bot op de startplek; de pacing hierboven komt uit de stappenlijst, niet uit speeltijd).
- Fps en laadtijd (de machine was niet stil).
- De gedwongen afronding van M00 en F6 in echte tijd, en de 174 stappen die alleen door het model gedekt zijn (#1450).
- M24 (de duif, #1025) en de cutscenes van M26: de bot slaat elke scène over; alleen de beelden bij start en keuze zijn bekeken.
- M20 en M21 in de eerste run (verloren door de treincabine); in de tweede run wel gespeeld.

## Voorgestelde polish-volgorde

1. Missiestart pas als de tegels rond de startplek en de missieprops klaar zijn (probleem 9; raakt ook snelreizen en Opgepakt). Zonder dit is elke andere polish op de eerste seconden van een missie onzichtbaar.
2. Meldingen per missie opruimen bij missiewissel, de juiste categorie, geen "en N meer" voor de speler (probleem 5) en het doel boven de filmbalk (probleem 6). Klein en direct zichtbaar.
3. Het vangnet laten vragen in plaats van teleporteren bij gewone stilstand (probleem 4); in Samen spelen nooit zonder vraag.
4. M13 echt een labyrint maken met de bestaande stage-soorten (chase te voet, hold met bewaker, timing), of de klok en beloning in lijn brengen met 20 s spel (probleem 2).
5. De zwaarste passieve missies (M20, M22, M30, M27-M29) per missie één stage laten vervangen door een bestaande actieve soort (timing, chase, convoy, choice) en de holds aankleden (#963) (probleem 1).
6. Per akte één sleutelmissie met een tweede aanpak, zoals M06 die al heeft (probleem 7), en de M06-handelingen weer een klein beetje risico geven (probleem 8).
7. Pacing: de verplichte klussen tussen M10 en M12 en vóór M07 deels optioneel maken of over akte 4 en 5 spreiden (probleem 3, hoort bij #1359).
8. Samen spelen: meedoen telt ook voor je eigen verhaalstap als het dezelfde missie is (probleem 10).
