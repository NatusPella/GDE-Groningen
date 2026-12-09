# Kwaliteitsronde 0.70: vrije tijd (#1460)

Auditor: agent `au-vrije-tijd` (branch `au-vrije-tijd-09-12`), 09-12.
Bekeken als game designer: is het een volwaardige activiteit met een eigen moment, is er een reden om terug te komen,
werkt het samen, en betaalt het eerlijk (geen solobonus die misleidt, geen geld voor stilzitten)?

**Bewijs:** code en tests. Alle drie de Electron-slots waren bezet tijdens de audit; **geen enkel systeem is in het
echte spel bekeken** (overal: "nog niet bekeken (alleen code/test)"). Groen gedraaid (gewone `node`): vis, visboekmodel,
visboekui_lijst, hengeltuig, hengelhud, hengelpose, hengelhouding, coophengelboot, kermis_camera, kermis_solid, kermishud,
reuzenrad, reuzenrad_invoer, reuzenradhud, bakeround, pannenkoekenschip, multiplayermatch_pannenkoek, pigeon_sync,
pigeonguide, pigeonmodel, uitjepaneel, uitjescene, evenementen, evenementenlive, evenement_todo, fotomodus, vliegschool,
agendaregels, ommelandpaspoort, startkaart, medailles, loopbaan_balans, difficulty_activiteiten, activiteitencatalogus,
coopstatus, coopgaten, stopconventie, attractiedoelen. Overgeslagen zonder provinciecache: `carillon_test`,
`minigames_test`, `minigames3_test`, `vliegschool_stand_test`. Carbid heeft geen test.

Cijfers 1-5: doel, lus, feedback, beloning, samenhang, samen spelen.

| Systeem | Doel | Lus | Feedback | Beloning | Samenhang | Samen | Oordeel |
|---|---|---|---|---|---|---|---|
| Hengelen en visboek | 4 | 4 | 4 | 3 (na fix) | 4 | 4 | POLISH |
| Carbidschieten | 3 | 4 | 4 | 2 | 2 | 1 | POLISH (balans HALF) |
| Kermis-botsauto's | 4 | 4 | 4 | 3 | 5 | 1 | POLISH |
| Reuzenrad Hoogvlieger | 3 | 4 | 3 | 3 | 3 | 1 | POLISH |
| Beiaard | 4 | 4 | 4 (na fix) | 2 | 3 | 3 | POLISH |
| Pannenkoeken bakken | 4 | 4 | 4 | 3 (na fix) | 4 | 5 | POLISH |
| Duivenmodus | 4 | 4 | 4 | 3 | 3 | 2 | POLISH |
| Dorpsuitjes | 5 | 3 | 3 | 3 (na fix; was 1) | 4 | 1 | HALF |
| Evenementen | 2 | 2 | 3 | 1 | 3 | 3 | HALF |
| Fotomodus | 2 | 4 | 4 | 1 | 2 | 4 | POLISH (als gereedschap; als activiteit HALF) |
| Vliegschool | 4 | 4 | 4 (na fix) | 3 | 3 | 1 | POLISH |

Telling: AF 0, POLISH 9, HALF 2, KAPOT 0. Vóór de fixes was de dorpsquiz feitelijk een geldmachine (zie hieronder).

## Gefixt in deze branch

1. **Lege hengelwedstrijd betaalde** (`hengelen.js`, uitslag van de wedstrijd). `recordStat('hengelSessions')` geeft via
   `loopbaan.js` STAT_VAK €10 premie en 24 xp per ronde, ook met nul vangst: E en 90 s niets doen was €380-490 per uur,
   meer dan actief vissen (±€196/u in `economiesim.mjs`). Nu alleen bij minstens één vangst.
2. **Pannenkoekdienst zonder gast betaalde** (`pannenkoek.js`, solo en online). Een ronde zonder input eindigt met 0
   punten en gaf toch de premie (€20 maal loonfactor, 30 xp horeca): ±€600 per uur stilzitten. Nu alleen als je minstens
   één gast bediende.
3. **Dorpsquiz: dubbel lopen en onbeperkt geld** (`dorpsuitjes.js` `quiz`). In de pauze van 2,6 s tussen twee vragen
   startte E een tweede quiz die tegelijk liep en dubbel betaalde; en de quiz (8 vragen, €10 per goed plus €25 bij 3 goed,
   ±25 s per ronde) was onbeperkt herhaalbaar: €6.000-10.000 per uur. Nu loopt er één quiz tegelijk en betaalt hij alleen
   de eerste keer per dorp; daarna staat er "voor de eer".
4. **Beiaard toonde nooit "Volgende trede"** (`carillon.js`): de drempels (0,5/0,75/0,92) werden vergeleken met een
   nauwkeurigheid maal honderd. Beide nu in procenten; `medailles_test` aangepast. Titel `STADSBEIERAARD` → `STADSBEIAARDIER`.
5. **Pannenkoek-startkaart noemde een verkeerde toets** (`startkaart.js`): "{SPACE} draaien", maar draaien gaat met
   dezelfde pantoets en serveren met Q/W/E/R (stond er niet). Nu "[1] [2] [3] beslag en draaien · [Q] [W] [E] [R] serveren".
6. **Fotomodus toonde letterlijk `{H}`** (`fotomodusui.js`): de notitie gaat via `textContent`, dus geen keycap-opmaak.
7. **Vliegschool wees links en rechts verkeerd om** (`vliegschool.js` `tekenVlucht`): +hoek is rechtsom (zoals
   `hudgps.js` en `pigeonguidelogic.js`; D rolt naar +hoek en de piloot drukt D bij `fout > 0`). De hulpregel noemt nu ook
   Ctrl (neus neer / omlaag), die de lessen zelf vragen. Nog niet in beeld geverifieerd.
8. **Reuzenrad** klunkte ook bij een stop zonder rit (`reuzenrad.js` `end`).
9. **Carbid en botsauto's: record onzichtbaar buiten Standaard** (`carbid.js`, `kermis.js`, `todo.js`): prompt, kaart,
   Ubbo en Te doen lazen `'carbid'`/`'botsauto'` zonder moeilijkheidssleutel; de uitslag schrijft met. Nu dezelfde sleutel.
   De carbid-rij "Volgende trede" gebruikt nu geschaalde drempels (zoals de medaille en kermis). Padel en de andere
   `mg`-rijen in `todo.js` hebben hetzelfde patroon (buiten dit pakket, niet aangeraakt).
10. **Te doen toonde een afgelopen evenement** (`todo.js` `evenementItem`): pakte altijd `lijst[0]`, ook om 18:00 na een
    markt van 8-16. Nu het eerste evenement dat loopt of nog begint (nachtvensters via `isActive`).

Nieuw issue: **#1471** Ommelandpaspoort: het onderdeel Evenement kan voor de meeste dorpen nooit klaar.

## Per systeem

### Hengelen en visboek (POLISH)
Sterk: 7 watertypen, 29 soorten, visboek in het pauzemenu, tuig (4 hengels, 2 lijnen, 6 soorten aas), prestaties per
watertype en voor 10/20/alle soorten, verhaalstap N6 met Klaas, eigen loopbaanvak. Samen: gast hengelt lokaal, de
Meerstad-wedstrijd is online, hengelen vanaf de boot van de host is getest. Wat mist t.o.v. de referentie: een drilfase.
- Startkaart zegt "vangstgeld per vis" en verzwijgt de premie van de wedstrijd. `startkaart.js` (hengelen). S, nieuw.
- Geen eigen Te doen-rij `mg:hengelen` met record en visboekstand; hengelen verdwijnt uit Te doen na de eerste klus.
  `todo.js` (bij de mg-rijen). M, nieuw.
- Aas wordt afgerekend bij een mislukte worp en kost meer dan gewone vis oplevert; de kaart zegt het niet.
  `hengelen.js` (worp), `hengeltuig.js:17`. S, nieuw.
- In de wedstrijd hebben vissen een vast gewicht: daar valt nooit een visboekrecord. `hengelrules.js`. S, nieuw.
- Diepte: spanning op de lijn of een drilfase voor zeldzame en legendarische vis. `hengelrules.js`. L, nieuw.

### Carbidschieten (POLISH, balans HALF)
Mooie lus: intro met Roelf en Hilje, richten, water, aansteken, landingsring, wind, vijf schoten. Kaarticoon en Te doen.
- Balans: goud betaalt €90 voor een ronde van ±60 s, €4.500-6.000 per uur voor een geoefende speler, ver boven bijbanen
  (±€1.900/u) en padel; carbid staat niet in `economiesim.mjs`. Herijken (of alleen de eerste goud per dag vol).
  `carbid.js:50`, `scripts/lib/economiesim.mjs`. M, nieuw.
- Samen: coopstatus zegt NEE, maar `loopbaanVerdien` deelt standaard (`deel: true`), dus elke gast krijgt het volle
  prijzengeld via `coopDeel` zonder mee te doen. Ook bij de botsauto's. `carbid.js` (uitslag), `kermis.js` (uitslag).
  S, nieuw (ontwerpkeuze: `deel: false` of echt samen).
- Verhaalstap `s-carbid` staat uit; carbid hangt nergens meer aan. `storyarc_nieuw.js:149`. M, nieuw.
- Vak klopt niet: `loopbaan.js:346` zaait `carbidGames` in `kermis`, de uitslag betaalt in `buiten`. S, nieuw.
- Geen test op de pure regels (`peakFor`, `gasAt`, `medalOf`). Nieuw `scripts/carbid_test.mjs`. M, nieuw.

### Kermis-botsauto's (POLISH)
Hangt goed aan de rest: verhaalstap A2 met Durk en Douwe, kermisloopbaan, Te doen, publiek dat op je medaille reageert,
dubbel prijzengeld op kermisavond.
- De onthulling speelt bij elke rit (geen "al getoond"; carbid heeft `introPlayed`). `kermis.js` (onthulling). S, nieuw.
- Startkaart zet "€3 per ritje" onder beloning (dat is de prijs) en noemt het dubbele prijzengeld niet. `startkaart.js`
  (kermis). S, nieuw.
- Gasten krijgen het prijzengeld zonder mee te rijden (zie carbid). S, nieuw.

### Reuzenrad Hoogvlieger (POLISH)
Een attractie, geen spel: €2, twee rondes, rondkijken, uitstappen onderaan, eigen Te doen-rij ("x van 5 ritjes"),
draait vanaf 19:00. Betaalt niets uit, dus geen misbruik.
- Startkaart: "beloning: €2 per ritje" is de prijs; "medailles 1/3/5 ritjes" bestaan niet (alleen prestaties voor 1 en 5).
  `startkaart.js` (hoogvlieger). S, nieuw.
- Samen: een gast kan niet mee in de gondel (NEE). Voor "met vrienden" is samen in één gondel juist het punt.
  `reuzenrad.js`, `coopstatus.js`. M, nieuw.

### Beiaard (POLISH)
Kaartmarker, startkaart, tipkaart, eerlijk "gratis / je record en je prestaties". Ritme op acht klokken met
nauwkeurigheid en reeks. Samen lokaal per speler.
- Een ronde zonder één aanslag telt als `carillonTunes` en `carillon_klaar`, en telt mee voor gebieden veroveren
  (`gebieden.js:68`). Pas tellen bij een medaille of minimale nauwkeurigheid. `carillon.js` (uitslag). S, nieuw.
- Dun voor herhalen: drie deuntjes, geen ontgrendeling, het wachtkameroordeel kijkt alleen naar het eerste record
  (`carillon.js:130`). Meer deuntjes of een avondconcert. `carillonrules.js`. M, nieuw.

### Pannenkoeken bakken (POLISH)
Drie pannen, gasten met geduld, toppings, twee minuten; echte online wedstrijd met dezelfde zaadwaarde. Goed.
- Banner toont `reward: 0` en de startkaart "je record en je prestaties", terwijl er een premie van €20 komt (als losse
  melding). Premie op banner en startkaart. `pannenkoek.js` (banner), `startkaart.js` (pannenkoek). S, nieuw.
- Online betaalt de premie bovenop het prijzengeld; nagaan of dat zo bedoeld is. `pannenkoek.js` `eindeOnline`. S, nieuw.

### Duivenmodus (POLISH)
Rijk aan gevoel: vliegen, landen, meerijden, poepen, zwerm, meeuw, krantenkoppen, zes voerplekken, Te doen, negen
prestaties, thuishok. Geen geld, dus geen misbruik.
- Samen: `duifInvoer` neemt as, Spatie en Shift altijd van de gast zodra er een is, ook als die elders rondloopt; de
  opener kan dan zijn eigen duif niet sturen. Register zegt `duif: NEE`, de code en `COOP-GAST.md` zeggen "gast bestuurt
  mee". Gastinvoer alleen als die iets indrukt, en één waarheid in register en docs. `pigeonmode.js:68-80`,
  `coopstatus.js:99`. M, nieuw.
- Rijmodus-hint mist "E pikken". `pigeonmode.js` (toetshints). S, nieuw.
- Veel regels in het Gronings ("Mien jas"); toetsen aan het eigenaarsbesluit van 29-11 (geen Gronings). S, eigenaar.
- Geen overzicht van poeprecords buiten één landingsmelding. S, nieuw.

### Dorpsuitjes (HALF)
Sterke collectiedrang: acht dorpen, eierballen, wegwijzer, kaartje na de treinreis, Te doen, prestaties. Maar bijna elke
special is een scène van 7-14 s waarin je niets doet, en na één keer is er geen reden om terug te komen; alleen tennis is
echt spel.
- Herhaalbare specials met een eigen record (molen, toren, boot) in plaats van alleen scènes. `dorpsuitjes.js`
  (specials). L, nieuw.
- Samen: geen regel in `coopstatus.js` en geen gastpad; `rentBike` en `villageUse` gebruiken `w.player` in plaats van
  `hoofdspeler(w)`. `dorpsuitjes.js`, `coopstatus.js`. S, nieuw.
- Geld via `w.money +=` zonder rubriek (`noteMoney`); de boot betaalt vóór de scène start (weigert `playCinematic`, dan is
  de €6 weg). `dorpsuitjes.js` (quiz, boot, winkel). S, nieuw.
- Tennis heeft een eigen paneel met inline stijl in plaats van `uitjepaneel` (#633). M, bestaand.

### Evenementen (HALF)
Sfeer is goed (menigte, geluid, afgesloten straten, vuurwerk), maar er valt niets te doen: `interact` en `active` zijn
`false`, één melding bij het eerste bezoek, daarna niets. Geen beloning, geen stat, geen prestatie; de hint "blijf even
staan voor de sfeer" belooft niets.
- Een klein moment per evenement (een kraam, een foto-opdracht, een stempel) met een kleine beloning bij een minimale
  prestatie. `evenementenact.js`. M-L, nieuw.
- Paspoort onvoltooibaar en elk evenement maar één dag (6-38): **#1471**. M.
- "Gezien" staat in `localStorage`, niet in de save: een nieuw spel erft het, een tweede save deelt het. `evenementen.js`
  (`SEEN_KEY`). M, genoemd in #1471.
- `dateLabel` zegt "nu" op de eerste dag van een meerdaagse kermis, ook vóór de begintijd. `evenementen.js:109`. S, nieuw.

### Fotomodus (POLISH als gereedschap, HALF als activiteit)
Prima gereedschap: vrije camera met grens, zeven zomerfilters, weer, tijd, scherptediepte, raster, galerij van 24,
lokaal per speler. Maar geen doel, opdracht, prestatie of plek in Te doen, en geen controllerknop.
- Foto-opdrachten van 8-12 herkenbare plekken met een stempel, een prestatie en een kleine eenmalige beloning; een foto op
  een lopend evenement telt als bezocht. Nieuwe module naast `fotomodus.js`. M-L, nieuw.
- "Opgeslagen als ..." staat er al voordat `toBlob` klaar is; mislukt dat, dan staat er een galerijregel zonder bestand.
  `fotomodusui.js` (opslaan). S, nieuw.
- Controllerbediening en een knop in het pauzemenu. `fotomodusui.js`, `pausemenu.js:512`. M, nieuw.
- Regel in `coopstatus.js` (lokaal, werkt). S, nieuw.

### Vliegschool (POLISH)
Twintig lessen, balie, intro, oordeel, record, medailles, eenmalig €25/40/60 per les (max €2.500), prestaties. Backspace
stopt altijd; geen softlock gevonden. Geen misbruik (herhalen geeft alleen xp).
- Het brevet ontgrendelt niets (geen eigen toestel, geen korting; verhaalstap `dlx-brevet` niet nagegaan).
  `vliegschool.js`, `storyarc_depth_city_air.js`. M, nieuw.
- Een gezakte les telt als `n: 1` in de loopbaan en dus voor de eenmalige €2.000 van Duizendpoot. `vliegschool.js:467`.
  S, nieuw.
- De helikopter crasht nooit in de lesregels; "Hard neergekomen" is dode tekst. `vliegschool.js:568`,
  `vliegschoolrules.js:273`. S, nieuw.
- Samen: NEE (gast mag meerijden). Een instructeursrol voor de passagier of een les in het eigen spel. L, nieuw.

## De vijf belangrijkste taken

1. **Carbid-balans** (€4.500-6.000/u) en carbid en botsauto's in `economiesim.mjs`. M.
2. **Prijzengeld niet delen met gasten die niet meedoen** (carbid, botsauto's: `deel: true` bij status NEE). S, ontwerpkeuze.
3. **Evenementen een moment geven** en het paspoort voltooibaar maken (#1471). M-L.
4. **Startkaarten eerlijk maken**: premies noemen (hengelen, pannenkoek), prijs niet als beloning (botsauto's,
   reuzenrad), geen niet-bestaande medailles (reuzenrad). S.
5. **Dorpsuitjes herhaalbaar** met echte mini-spelletjes en een regel in `coopstatus.js`; samen in de gondel van het
   reuzenrad en een eerlijk duif-samenspel. L.

Nog niet bekeken: alle systemen in het echte spel (geen vrij Electron-slot), de inhoud van `pigeonguide.js` (alleen via
tests), de regels in `minigamelines3.js`, en of `takeShot` in de fotomodus een lege WebGL-buffer leest.
