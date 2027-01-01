# Verhaalbijbel: Een zomer in Grunn (40 tot 80 uur)

Stand 19-12-2026 (#1357, #1368, #1387). Dit is de ene ingang tot het verhaal: de structuur voor 40 tot 80 uur en de stand per deel.
De toets voor nieuwe missies en akten staat onder [Regels voor een goed game-verhaal](#regels-voor-een-goed-game-verhaal).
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

## Regels voor een goed game-verhaal

> Naslag naast de spec; bij verschil wint [`.specs-fire/standards/verhaal.md`](../.specs-fire/standards/verhaal.md). Dit gaat
> alleen over wat een **game** anders maakt dan een film. Het filmvak (scène, dialoog, humor, beeld, montage) staat in
> `docs/FILMBIJBEL.md` (PR 2057, nog niet op main): wel of geen cutscene §2, verhaal en een lang verhaal §3, humor §6,
> dialoog en barks §7, pacing en van spel naar film §9, kaarten §12.

**Lezen.** **Hard** betekent: een overtreding gaat terug. Dat staat alleen bij een besluit van de eigenaar of bij een
gelezen bron; al het andere is **richtlijn**. Een nummer verwijst naar de bronnen onderaan deze sectie. Getallen zonder
bron zijn een voorstel voor dit spel. De voorbeelden zijn geteld in `godot/data-src/story/` (stand 01-01-2027); spreektijd
is opgeteld uit de regellengtes, niet in het spel gemeten.

### De regels

**G1. Spelen gaat voor kijken (hard: overslaan en doel; richtlijn: lengte).** Wat de speler kan doen, is geen film. Elke
film is over te slaan en daarna staat het doel in beeld [5][11][14]. Richtwaarde: hoogstens 60 seconden aaneen zonder
besturing of keuze.
**Alleen de opening en de afsluiting mogen langer (besluit eigenaar, 01-01-2027).** De opening moet een goed beeld geven
van het hele spel en sfeer, personages en wereld neerzetten. De afsluiting is het slot van het hoofdverhaal en ook het slot van de nazomer: die krijgen de
tijd voor een mooi, emotioneel einde. Voor beide geldt geen maximum; overslaan en het doel daarna blijven verplicht.
Lang is geen vrijbrief: elke minuut laat iets nieuws zien of voelen.
*Toets:* tel de spreektijd tussen twee handelingen. *Goed:* M04 en M05 geven na ongeveer een halve minuut het stuur.
*Werk:* M06 ongeveer 104 seconden vóór de eerste handeling.

**G2. Wat je moet weten komt in een rustig moment (hard).** Informatie die nodig is om verder te kunnen, valt niet alleen
in een gesproken regel tijdens rijden, vechten of sluipen: ze staat ook in het doel of komt in een stil moment. Kletsen
mag tijdens het spelen [1][5].
*Toets:* geluid uit, ondertitels uit: weet je nog wat je moet doen?

**G3. Onderweg is de plek voor de relatie (richtlijn).** Praten onder het rijden, varen en lopen bindt missie en vrije
wereld aaneen [2]. Een onderbroken gesprek gaat later verder of zegt de kern opnieuw [5].
*Toets:* heeft een rit van meer dan een minuut eigen tekst bij dit moment? Botsen en uitstappen: wat gebeurt er met de
regel? *Werk:* ongeveer 28 % van de spreektijd in de hoofdmissies klinkt tijdens het spelen; M15 (128 s film, 15 s
onderweg) en M18 (168 s tegen 14 s) praten vooral in films.

**G4. Leren door te doen, één ding tegelijk (richtlijn).** Een missie voert hoogstens één nieuwe handeling in: eerst veilig
proberen, dan oefenen, dan een draai, dan laten zien dat je het kunt [3][4]. Uitleg is kort, blokkeert niet en komt vooral
bij wie het fout doet [3].
*Toets:* noem de nieuwe handeling in drie woorden; lukt de eerste poging zonder tekst? *Goed:* de eigen tip verschijnt pas
na twee keer mislukken (`StepTips`).

**G5. Elke missie heeft een eigen vorm (richtlijn).** Afwisseling van handelingen houdt tempo; hetzelfde recept slijt
[1][6]. Niet twee keer achtereen hetzelfde patroon en hoogstens drie stappen "rij erheen en praat" na elkaar.
*Toets:* schrijf per stap alleen de werkwoorden op en leg de rij naast de vorige. *Werk:* 33 van de 39 bijverhalen zijn
"scène, ga erheen, keuze, timingspel".

**G6. Mislukken kost weinig (hard).** Het verhaal kent nooit echt falen (canon). Wie mislukt, hervat dicht bij het punt,
zonder opnieuw een lang gesprek of een lange rit, en mag na herhaald falen overslaan [8][9][11].
*Toets:* faal expres in de laatste fase; meet de seconden tot je weer bezig bent. *Goed:* controlepunten, overslaan na
mislukken en het vangnet bij vastlopen (`StallWatch`) bestaan al.

**G7. De speler mag het anders doen (richtlijn).** Een missie faalt alleen om iets wat de speler begrijpt en wat vooraf
bekend was, niet omdat hij een andere weg nam dan de schrijver [8][10]. Waar het verhaal een vaste uitkomst nodig heeft,
blijft de weg erheen vrij.
*Toets:* probeer de domme en de slimme route.

**G8. Geen verhaalkeuzes, wel keuzes in het spel (hard, besluit 10-12).** Keuzerondes (loket, jury, plan) zijn spel en
veranderen het verhaal niet; alleen de tafel in M29 is van de speler. Bronnen die gevolgen van keuzes prijzen [1][14]
gelden hier dus niet.

**G9. Wie je bestuurt, klopt met wat je speelt (richtlijn).** Het verhaal mag niet het tegendeel beweren van wat de missie
laat doen, anders haken wil van de speler en wil van het personage los [7][18]. Haast geldt voor de scène, niet voor het
hele verhaal (`FILMBIJBEL` §3.6). Vrije chaos buiten de missies wordt in het verhaal niet als karakter van Tammo of Tessa
opgevoerd.
*Toets:* zou deze persoon dit doen, en zegt iemand waarom? *Bewaken:* M13 (papieren verwisselen in de Eemshaven) vraagt
een zichtbare reden van twee mensen die een plek zoeken.

**G10. "Wat doe ik nu?" is altijd te beantwoorden (hard: doel in beeld; richtlijn: recap).** Elke speelbare fase heeft een
doel in beeld. Wie terugkomt, krijgt in één blik: waarom, wat het laatst gebeurde, wat nu, zonder oplossingen te verklappen
[5][17].
*Toets:* laad een save na een week: kun je zonder menu's verder? *Goed:* de kaart "Waar waren we?" (`RecapCard`, hoogstens
48 woorden). *Werk:* tien doelregels (`lead`) zijn langer dan 30 woorden.

**G11. Een lang verhaal telt per zitting (richtlijn).** Reken erop dat veel spelers het einde niet halen [16]: elke zitting
van 1 tot 3 uur begint en eindigt iets, en het beste materiaal zit niet alleen achteraan. Het mijlpaalritme hierboven is
de maat. *Werk:* H3 (7,9 uur, één mijlpaal).

**G12. Bijverhalen zijn kleine verhalen (richtlijn).** Elk bijverhaal heeft een eigen mens met een eigen wil en stem, en
iets kleins dat blijft hangen [1][12]. Wissel de toon af tegen de hoofdlijn: licht na zwaar, stil na druk.
*Toets:* kun je de persoon beschrijven zonder het voorwerp dat kwijt is? Twee missies met dezelfde titel bestaan niet.
*Werk:* `schansbeleg` heet net als M20 "Het beleg van Bourtange".

**G13. Humor overleeft herhaling (richtlijn).** Alles wat vaker klinkt (opnieuw proberen, vaste plek, roepje) heeft
meerdere regels en een wachttijd; de beste grap staat op een pad dat je één keer loopt. Reageren op wat de speler deed
houdt het fris [13]. Geen actuele verwijzingen [12].
*Toets:* speel de fase drie keer: wat ergert? *Goed:* de schuddende zak met wachttijd (`BarkBag`).

**G14. Het einde speel je, en de wereld weet het daarna (richtlijn).** Laat de speler de ontknoping zelf doen, geef ruimte
om het te laten zakken en laat de open wereld erna merken wat er gebeurde: mensen, plekken, regels [14][15][16].
*Goed:* de stille avond (F5), de speelbare epiloog en de nazomer. *Werk:* M26 eindigt met ongeveer vier minuten film na de
laatste jurykeuze.

**G15. Samen spelen: iedereen is gelijk (hard, AGENTS.md en ADR 0069).** Elke regel hierboven geldt per speler. Niemand
slaat voor een ander over; voortgang en beloning zijn van ieder zelf. In een groep is de aandacht verdeeld: kortere films,
het nodige ook in het doel, en voor ieder iets te doen [6].
*Toets:* speel met twee; wie kijkt er alleen toe?

### Checklist per missie

- [ ] Eerste handeling binnen 60 seconden, behalve in opening en afsluiting (G1); overslaan werkt en het doel staat daarna in beeld.
- [ ] Geen noodzakelijke informatie alleen in drukte (G2); ritten hebben eigen tekst (G3).
- [ ] Hoogstens één nieuwe handeling, eerst veilig (G4); ander patroon dan de vorige missie (G5).
- [ ] Opnieuw proberen binnen seconden (G6); een andere route breekt niets (G7).
- [ ] Wat je doet past bij wie je bent, met een reden (G9).
- [ ] Herhaalde regels variëren (G13); Samen spelen is ingevuld (G15).

### Checklist per hoofdstuk of akte

- [ ] Een mijlpaal per 2 tot 3 uur en elke zitting iets af (G11).
- [ ] Geen rij van meer dan drie "ga erheen en praat" (G5).
- [ ] Na zwaar iets lichts, ook in de bijverhalen (G12).
- [ ] Het grote doel kan wachten terwijl de speler rondrijdt (G9).
- [ ] Terugkomen na een pauze werkt op elk punt (G10).
- [ ] Het slot van de akte wordt gespeeld, niet alleen bekeken (G14).

### Zwakste plekken nu

Gemeten aan de data, niet in beeld bekeken; er is geen verhaaldata aangepast.

1. **M26, de finale (G14):** na de jurykeuzes ongeveer vier minuten film aaneen (`M26.10` tot en met de outro).
   Hoort dit bij de afsluiting, dan mag de lengte (G1); de 76 seconden vóór de eerste ronde vallen er niet onder.
2. **Bijverhalen (G5, G12):** 33 van de 39 hebben hetzelfde patroon en alle 39 een klok van 300 seconden, ook de rustige.
3. **Lange rijen van lopen, rijden en praten (G5):** H7 van `N11` tot en met `d7x-wassink` (14 stappen), H9 van
   `dlx-brevet` tot en met `h9g-donker` (13), H3 rond `h3-fiets` tot en met `h3x-pakketten` (9).
4. **Weinig eigen tekst onderweg (G3):** 185 van de 241 reisfasen hebben geen eigen regel of cue (algemene autopraat kan
   er wel klinken); sterk bij M15, M18, M27 en M29.
5. **Lang wachten op besturing (G1):** `N5` (ongeveer 126 s) en M06 (104 s); ook E (145 s), tenzij dat bij de opening of de
   afsluiting hoort. De opening (M00) telt niet mee.
6. **Dubbele titel (G12):** M20 en `schansbeleg`.
7. **H3 (G11):** al bekend, zie "Ritme".

### Bronnen bij deze sectie

Gelezen op 01-01-2027 als opgehaalde pagina, via een automatische samenvatting; niet woord voor woord nagelezen.
Sterkte: **A** maker zelf (lezing of interview), **B** verslaggeving met uitspraken van makers, **C** blog, opinie of wiki.

1. A. [Tien lessen in questontwerp, Witcher 3 en Cyberpunk 2077 (GDC)](https://www.gamedeveloper.com/marketing/10-key-takeaways-from-the-quest-design-of-cyberpunk-2077-and-the-witcher-3)
2. B, studiopraat vooraf. [Rockstar over missies en dialoog in GTA 6](https://techradar.com/gaming/rockstar-says-gta-6s-mission-design-allowed-opportunities-we-have-never-had-before-to-inject-dialogue-into-the-open-world-experience-to-bind-it-together-with-the-story-being-told-this-is-the-most-seamless-experience-we-have-achieved-in-a-game)
3. A. [Tien tutorialtips van de maker van Plants vs. Zombies (GDC 2012)](https://gamedeveloper.com/design/gdc-2012-10-tutorial-tips-from-i-plants-vs-zombies-i-creator-george-fan)
4. B. [Hayashida over leveltempo in vier stappen](https://www.nintendolife.com/news/2012/04/super_mario_3d_land_director_shares_level_design_inspirations)
5. C. [Toegankelijk vertellen: gemiste regels en recaps](https://gamedeveloper.com/design/improving-narrative-accessibility)
6. A. [Josef Fares over co-op en afwisseling](https://www.avclub.com/josef-fares-it-takes-two-interview)
7. C. [Battey: lineair verhaal in GTA V](https://gamedeveloper.com/design/linear-narrative-in-an-open-world)
8. C. [Shamus Young: opnieuw proberen in GTA IV tegenover Saints Row 2](https://www.shamusyoung.com/twentysidedtale/?p=2622)
9. C. [Trip Skip in de GTA-reeks, onder meer San Andreas](https://gta.wiki/w/Trip_Skip)
10. B, zwak. [Rob Nelson over meer vrijheid in missies](https://exputer.com/news/games/gta-6-mission-design-freedom-rob-nelson/)
11. C. [Taylor: laat de speler overslaan](https://gamedeveloper.com/design/option-d-skip-everything)
12. A. [Komedie schrijven bij West of Loathing (GDC 2018)](https://gamedeveloper.com/design/writing-comedic-games-the-i-west-of-loathing-i-way)
13. A. [Kasavin over herhaling en reageren in Hades](https://geekdad.com/2019/10/narrative-and-early-access-supergiants-greg-kasavin-discusses-hades-development/)
14. A en B. [Makers over eindes (Game Informer)](https://gameinformer.com/b/features/archive/2014/04/09/the-art-of-endings-tales-of-ending-a-game.aspx)
15. C. [Walker: veel climaxen, weinig afronding](https://www.vice.com/en/article/why-video-games-have-so-many-endings-and-so-few-conclusions)
16. C, oude tweedehandscijfers. [De meeste spelers halen het einde niet](https://gamedeveloper.com/design/most-players-won-t-finish-your-game---and-that-s-not-a-bad-thing-)
17. C, zwak. [Questlog na een pauze](https://consolepulse.com/the-pulse/quest-logs-after-a-break)
18. C. [Ludonarratieve dissonantie (Wikipedia, over Hocking 2007)](https://en.wikipedia.org/wiki/Ludonarrative_dissonance)

**Niet kunnen lezen.** Mark Browns en een Medium-kritiek op de missies van Red Dead Redemption 2, het GamesBeat-interview
met Dan Houser en het Unreal-interview over It Takes Two weigerden de opvraging; de GamesRadar-stukken en PC Gamer over
bijmissies van CD Projekt en Like a Dragon kwamen afgekapt binnen; de GDC-sheets van Valve over dialoog waren te groot;
Hockings oorspronkelijke blog is niet opgehaald. Over Red Dead Redemption 2 steunt hier dus **geen** regel op een gelezen
bron. Horii's regel om de toon van bijverhalen tegen de hoofdlijn te zetten is alleen als zoekresultaat gezien en staat
daarom als richtlijn zonder nummer in G12.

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
