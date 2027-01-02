# Draaiboek nieuwe opening (31-12)

Vraag van de eigenaar (31-12): "Het mag wel wat meer filmisch. Het voelt nog een beetje kaal. Ik zoek de openingsscène van GTA 4 of San Andreas. Met shots en beweging en muziek en dialoog en ervaring en beleving. Nu voelt het droog, kil, kaal en AI-erig."

Dit is alleen ontwerp. Er is geen spelcode, data of stem veranderd. Van die games nemen we alleen de bouw en het tempo over: iemand komt thuis, iemand die ertoe doet wacht, de eerste rit is van jou en ondertussen wordt er gepraat, de stad leeft en er is een belofte die niet klopt. Geen scène, regel of beeld is overgenomen.

## 0. Kort

- **Advies:** insteek A, "Thuiskomen": hetzelfde verhaal als nu (vlucht, Eelde, taxi, Paddepoel), maar als één verhaal met een draad, een Tessa die er vanaf de eerste minuut is (aan de telefoon), een stad met mensen erin en spelen tussen de shots.
- **Lengte:** ongeveer 4 minuten film, plus de spelmomenten (dozen, lift, eerste rit). Samen 5 tot 6 minuten tot de Vismarkt, waarvan ruim de helft zelf spelen of rondkijken.
- **Eerst bouwen, ook zonder nieuw verhaal:** mensen en verkeer in de films, muziek op het beeld, een aangekleed Eelde en echte gebaren. Dat haalt het meeste "kale" weg.

## 1. Wat er nu gebeurt

Vier films, samen 3:06 (uit `godot/data-src/cutscenes/cutscenes.act0.json`), met twee keer een personagemaker ertussen.

| Film | Duur | Inhoud | Shots | Gesproken regels |
|---|---|---|---|---|
| opening-1 | 0:20 | In het vliegtuig; na 16 s de maker voor Tammo | 4 | 4 |
| opening-2 | 0:25 | Vliegtuig boven het Wad, het Ommeland, de toren, landen | 4 | 4 |
| opening-3 | 1:05 | Taxirit, rondkijken en radio | 8 | 10 |
| opening-4 | 1:17 | Aankomst bij de flat, gesprek met Tessa; na 15 s de maker voor Tessa | 20 | 15 |

Alle shots zijn op 31-12 gerenderd (1280x720, met de gebakken wereld uit een andere worktree). Beelden in [beeld-31-12/opening-nu/](beeld-31-12/opening-nu/):

![Vlucht en taxi](beeld-31-12/opening-nu/00-overzicht-vlucht-en-taxi.jpg)
![Aankomst](beeld-31-12/opening-nu/00-overzicht-aankomst.jpg)

Alleen stilstaande beelden zijn bekeken. Beweging, geluid, muziek en stemmen zijn **niet gezien of gehoord**; wat daarover hieronder staat komt uit de code en de data.

## 2. Waarom het droog, kil, kaal en AI-erig voelt

### Kaal
1. **Er is niemand.** In de hele taxirit rijdt geen auto en loopt of fietst geen mens ([04](beeld-31-12/opening-nu/04-taxi-rit.jpg), [05](beeld-31-12/opening-nu/05-taxi-paddepoel.jpg)). Bij de flat staan Tammo, Tessa en een taxi; verder niets. Vermoedelijke oorzaak (niet nagemeten): drukte en verkeer leven rond de speler, niet rond de filmcamera; bovendien houdt `Main.World.cs` passanten bewust uit beeld.
2. **Eelde is een wit vlak** met een vliegtuig erop: geen baan, terminal, gras of mensen ([03](beeld-31-12/opening-nu/03-eelde-wit.jpg)). Dit is precies het moment "welkom thuis". Het kan aan de gebruikte wereldbak liggen; dat moet eerst worden nagekeken.
3. **Geen voorwerpen die iets vertellen.** Niemand heeft iets in zijn handen. Tessa zegt dat ze met dozen heeft gesjouwd, maar de dozen liggen er als decor en niemand raakt ze aan. Geen koffer, geen telefoon, geen souvenir.
4. **De aankomst speelt op een leeg grasveld** tussen een blinde muur en een weg. De toren waar ze gaan wonen komt nauwelijks in beeld.

### Droog
5. **Uitleg in plaats van gesprek.** "Vierentwintig, net afgestudeerd en samen nul banen." Tammo weet dat; dit is voor de speler. "Voor een werkbewijs van het stadsloket betaal je honderdvijftig euro leges" is een handleiding.
6. **Monologen.** De gezagvoerder praat vier keer achter elkaar, Evert heeft 7 van de 10 regels en Tammo zegt in 65 seconden taxi twee woorden.
7. **Niemand onderbreekt iemand.** Elke regel start na de vorige, met vaste pauzes (0,35 s; in de taxi steeds 2,4 s stilte). Grappen zijn losse oneliners zonder antwoord.
8. **Geen doel, geen spanning.** Er staat niets op het spel tot de laatste twintig seconden.

### Kil
9. **Tessa bestaat drie minuten niet.** De vriendschap van vijf jaar begint met een zwaai en eindigt met "Kom. Werk." ([08](beeld-31-12/opening-nu/08-einde.jpg)). Geen aanraking, geen herinnering, niets van de Kiezelweek.
10. **Alleen praten, niets doen.** De twee staan een meter of twee uit elkaar, armen langs het lijf. Knikken, wijzen, lachen en schouderophalen worden allemaal dezelfde praatbeweging (`CutsceneView.cs`). De mond gaat op een vaste golf open en dicht (`CharacterRenderer.cs`), niet op de stem.
11. **De muziek volgt het beeld niet.** Het titelnummer start bij Nieuw spel en loopt door; de films zetten het harder of zachter. Er is geen inzet op de titel, geen stilte voor een grap, geen warm moment. Met de makers erbij kan het nummer (2:54) al op zijn voordat Tessa er is, en dan neemt de radio het over.

### AI-erig
12. **Menu's midden in de film.** Na 16 seconden een personagemaker, en nog een keer als Tessa net "Daar ben je" zegt.
13. **Naamkaartjes die de persoonlijkheid voorlezen** ("Zegt wat ze denkt. Meestal twee keer."), precies over haar hoofd ([06](beeld-31-12/opening-nu/06-tessa-naamkaart.jpg)). Show het, zeg het niet.
14. **Om en om geknipt.** De aankomst is 20 shots uit drie standpunten: Tessa, Tammo, totaal, herhaal ([07](beeld-31-12/opening-nu/07-gesprek-stoep.jpg)). Alle camera's staan stil op ooghoogte.
15. **Vier keer dezelfde taxicabine**: twee achterhoofden en een dashboard, met weinig verschil tussen de stukken. Eén keer is er een kraanshot op de toren; dat werkt wel.
16. **Losse stukken.** Kaartje, vliegtuig, taxi, stoep: niets uit het ene stuk komt in het andere terug.

## 3. Insteek

### A. "Thuiskomen" (advies)
Tammo komt terug van twee weken zon, zonder koffer en met één cadeautje dat hij niet durft te geven. Tessa belt onderweg en draait om iets heen. Hij pakt een taxi met een chauffeur die alles weet, ziet de stad, en bij de flat blijkt het: de bank heeft nee gezegd en de huur is over een week. Ze sjouwen, ze staan samen in de lift, ze kijken uit het raam, en dan rijd jij de Escapade naar de Vismarkt.

- Houdt de besluiten van 29-12 en 30-12: vlucht, Eelde, taxi, Tessa zie je pas bij de flat, maker voor Tessa daar.
- Drie draden die terugkomen: **de schelp met wiebeloogjes** (verliefdheid), **de koffer** ("morgen, of donderdag") en **de man in het blauwe colbert** (tegenstander).
- Hergebruikt de meeste bestaande opnames en de al ingesproken scène `h1x-flat`.

### B. "Tessa haalt je op"
Tessa staat op Eelde, met Tammo's eigen Escapade en een nieuwe deuk. Jij rijdt vanaf minuut één; het gesprek over de bank speelt in de auto. Dichter bij het gevoel van een eerste rit en warmer, maar het draait het besluit "Tessa leer je pas bij de flat kennen" terug, er is geen taxi meer, en de eerste rit vanaf Eelde is lang (streaming en haperingen).

**Advies: A.** Tessa is er via de telefoon toch vanaf het begin, en de eigen rit komt aan het eind, over een korte route die al een verhaalstap is (`h1-vismarkt`).

## 4. Draaiboek (insteek A)

Vrijdag 14 augustus, aankomst aan het eind van de middag: laag, warm licht dat tijdens de rit goud wordt.

**Legenda.** Stem: **[n]** nieuwe opname, **[b]** bestaande opname, **[app]** stil berichtje. Techniek: **KAN** = kan de engine nu, **S** / **M** / **L** = klein, middel of groot bouwwerk (zie hoofdstuk 6). Een streepje aan het eind van een regel (—) betekent: de volgende valt erin.

### Akte 1: in de lucht (0:00 tot 0:55)

**1. De schelp** · 10 s
- Beeld: close op Tammo's hand. Een schelp met twee wiebeloogjes en "Groeten van het strand" erop.
- Camera: langzaam terug en omhoog naar zijn slapende, verbrande gezicht; scherpte verschuift van schelp naar gezicht.
- Geluid: eerst zwart, alleen motoren en een rammelend karretje. `vlucht_loop` komt heel zacht op.
- Techniek: hand met voorwerp KAN, schelp als nieuw modelletje S, scherptediepte in films M (bestaat in de fotostand).

**2. Mevrouw naast hem** · 22 s
- Beeld: de cabine, breder. Een oudere vrouw met een breitas naast Tammo, een kind dat over de stoelleuning hangt, een slapende man, een gangpadkarretje.
- Camera: twee vaste standpunten en één over de stoelleuning vanuit het kind.
- Actie: het kind prikt in Tammo's wang. Hij schrikt, de schelp verdwijnt onder zijn hand.
  - KIND [n]: Meneer. U snurkte.
  - TAMMO [n]: Ik snurk niet. Ik rust hardop.
  - MEVROUW [n]: Voor wie is die schelp?
  - TAMMO [n]: Welke schelp.
  - MEVROUW [n]: Die waar u al boven Parijs tegen zat te oefenen.
  - TAMMO [n]: Voor een huisgenoot.
  - MEVROUW [n]: Ja, ja. Een huisgenoot.
- Geluid: ding van de gordellampjes.
- Techniek: zittende figuranten KAN, breitas en karretje S, kind dat over de stoel hangt (houding) M.

**3. Gezagvoerder** · 8 s
- Beeld: uit het raampje. Wolken wijken, het Wad glimt.
- Camera: vanaf Tammo's schouder door het raam naar buiten.
  - GEZAGVOERDER [b]: Goedemiddag, dit is uw gezagvoerder. Over een kwartier landen we op Eelde. In Grunn is het twintig graden. Daar heet dat een hittegolf.
- Techniek: KAN.
- Hierna de maker voor Tammo, als spiegelbeeld in het raampje: "Wie is die bruine vent in het raampje?" [b] ... "O. Dat ben ik." [b]. Het menu ligt over het raam, de cabine blijft zichtbaar en de motoren blijven hoorbaar. Techniek: maker als laag over de film M.

**4. Titel** · 15 s
- Beeld: buiten. Het vliegtuig, ver onder ons het Wad, de dijk, dan vaarten en akkers, een trekker met een stofpluim, zeilbootjes; de Martinitoren komt boven de Stad uit.
- Camera: één doorlopende beweging: naast het toestel, zakken, de vleugel schuift weg en onthult de toren.
- Muziek: `moi_grunn_thema` zet precies bij de onthulling vol in; de titel valt op de eerste tel.
  - GEZAGVOERDER [b]: Daar staat de Martinitoren. Nu weet u dat u er bijna bent.
- Titelkaart zonder ondertitelgrap: alleen "GDE Groningen: Zomer vol misdaad".
- Techniek: baan in een vloeiende kromme (nu rechte stukken) M, muziek op een tijdstip in de film starten S, boten en trekker S.

### Akte 2: Eelde (0:55 tot 1:30)

**5. Landen** · 7 s
- Beeld: laag bij de baan. Gras, windzak, hazen die wegspringen, het toestel zet neer met een rookwolkje; achter het hek zwaaien mensen.
- Camera: vast, laag, pant mee.
- Telefoon zoemt, bericht in beeld:
  - TESSA [app]: Geland? Bel me. Niet eerder. Het is belangrijk.
  - TESSA [app]: Niet belangrijk belangrijk. Gewoon belangrijk.
- Techniek: Eelde aankleden (baan, terminal, hek, windzak, mensen) L; berichtje in film S.

**6. De band** · 12 s
- Beeld: bagageband. Iedereen pakt zijn koffer. Er draait nog één ding rond: een roze strandvlinder van iemand anders.
- Camera: meelopen met de band; blijft bij Tammo staan die hem drie rondjes volgt.
  - OMROEP [b]: Welkom op Eelde. Namens Tureluur Air: uw koffer komt morgen. Of donderdag.
  - TAMMO [n]: Donderdag. Mooi. Dan draag ik dit hemd tot donderdag.
- Techniek: aankomsthal als klein decor M, lopende band S.

**7. Gestolen taxi** · 16 s
- Beeld: stoep voor de terminal in laag licht. Eén gele taxi. Tammo steekt zijn hand op; een man in een blauw colbert, met een strakke glimlach en een doos koeken onder zijn arm, stapt erin.
- Camera: meerijden met Tammo, dan snel opzij als het portier dichtslaat; de taxi rijdt weg door het beeld.
  - TAMMO [n]: Hé. Die is van mij, ik stond—
  - MAN IN HET BLAUW [n]: Sorry, jonge. Wie eerst zit, die rijdt. Zegt Mem altijd.
  - TAMMO [n]: Wie is Mem?
  - (portier dicht)
  - TAMMO [n]: Fijn. Gezellig. Welkom thuis, Tammo.
- Geen naamkaart. Techniek: instappen en wegrijden KAN, colbert en koekdoos S.

**8. Gele Gans** · 8 s
- Beeld: een tweede taxi remt scherp en stopt op Tammo's teen. Evert leunt over de stoel, zonnebril, broodje in de hand.
  - EVERT [b]: Moi! Evert, van taxi Gele Gans. Waar gaat de reis heen?
  - TAMMO [b]: Paddepoel. Nieuwe flat.
  - EVERT [n]: Nieuwe flat en geen koffer. Ruzie, of Tureluur Air?
  - TAMMO [n]: Tureluur.
  - EVERT [n]: Stap in, dan huil je zittend.

### Akte 3: de rit (1:30 tot 2:55), speelmoment

De speler zit naast Evert, kijkt rond en bedient de radio (bestaat). Nieuw: er rijdt verkeer mee, er fietsen studenten, een boer op een trekker houdt de boel op, kinderen springen van een brug. De camera wisselt tussen de eigen blik en korte buitenshots. Figuranten en verkeer rond de filmcamera: M.

**9. De weg de stad in** · 25 s
- Beeld: eigen blik; buitenshot laag langs het voorwiel; weids shot over het water met zeilboten (een van de twee weidse shots).
- Muziek: de autoradio; het thema is klaar.
  - EVERT [b]: Mooi. Kijk gerust rond, dat zit bij de prijs in. En de radio mag je zelf doen.
  - EVERT [b]: Zie je dat water? Daar leert half Grunn zeilen. De andere helft leert er zwemmen.
  - TAMMO [n]: En welke helft bent u?
  - EVERT [n]: De helft met een taxi.

**10. Tessa belt** · 30 s
- Actie: de telefoon trilt, op het scherm "Tessa". **Speler drukt zelf op opnemen.** Na een paar keer overgaan neemt Tammo vanzelf op.
  - TESSA [n, telefoon]: Waar ben je? Niet zeggen: in een taxi.
  - TAMMO [n]: In een taxi.
  - TESSA [n, telefoon]: Wat kost dat, Tammo.
  - EVERT [n]: Niks bijzonders, mevrouw!
  - TESSA [n, telefoon]: Wie is dat?
  - TAMMO [n]: Dat is Evert. Hoe ging het bij de—
  - TESSA [n, telefoon]: Heb je het leuk gehad? Was het warm? Je klinkt bruin.
  - TAMMO [n]: Tes. De bank.
  - TESSA [n, telefoon]: Ik heb een matras de trap op geduwd. Alleen. Dus eerst dát even.
  - TAMMO [n]: Er is een lift.
  - TESSA [n, telefoon]: Er is nú een lift. Ik hang op. Er valt iets.
  - EVERT [n]: Die bank heeft nee gezegd.
  - TAMMO [n]: Dat weet u niet.
  - EVERT [n]: Jongen. Ik rij twintig jaar. Niemand begint over een matras als het ja was.
- Twee stemmen door elkaar (Evert door het gesprek heen): S.
- Techniek: telefoonknop in de film S, telefoonklank KAN.

**11. De toren** · 12 s
- Beeld: kraan omhoog van de auto naar de Martinitoren (het shot dat nu al werkt), klokken slaan.
  - EVERT [b]: Daar, de Martinitoren. Wij noemen hem d'Olle Grieze. We kijken elke dag even of hij er nog staat.
  - TAMMO [n]: (zacht) Hé, ouwe.
- Muziek: het motief van het thema, zacht, onder de radio.

**12. Rikus en het colbert** · 18 s
- Beeld: rood licht bij een brug; een boot schuift voorbij. Naast hen op de stoep: de man in het blauw, die zijn taxi betaalt en een bord met een ballon "Us Mem Snacks" aanwijst. Hij zwaait vriendelijk.
  - RIKUS [b]: Het is vrijdag 14 augustus. Een luisteraar meldt een Fries in een blauw colbert die Grunn aan het opkopen is. Ik zeg niks.
  - TAMMO [n]: Dat is hem. Dat is mijn taxi.
  - EVERT [n]: Dan zou ik hem onthouden.
- **Speler** kan toeteren; de man steekt zijn koeken omhoog. Techniek: brug open in film S (brug en boot bestaan), toeter in film S.

**13. Paddepoel** · 8 s
- Beeld: eigen blik; de flat komt omhoog tussen de bomen.
  - EVERT [b]: Paddepoel. Elf hoog en je ziet de zee, zegt de makelaar. De makelaar liegt.
  - EVERT [n]: En die schelp: gewoon geven. Niet zo'n hele toestand van maken.
  - TAMMO [n]: Kijk naar de weg.

### Akte 4: thuis (2:55 tot 4:00)

**14. De matras** · 10 s
- Beeld: voor de flat. Tessa sleept een matras die dubbelklapt en over haar heen valt. Om haar heen: dozen, een schemerlamp zonder kap, een buurman op een balkon met koffie, een kind op een step, een duif op de bovenste doos.
- Camera: vanuit de taxi door het raam, scherp op de matras.
  - TESSA [n]: (onder de matras) Als je lacht ga je terug naar het strand.
- Techniek: matras als bewegend voorwerp M, balkon en figuranten S.

**15. Daar ben je** · 14 s
- Beeld: Tammo tilt de matras op. Haar gezicht komt tevoorschijn; hier de **maker voor Tessa** (beeld stil, zelfde kader), daarna loopt hetzelfde beeld door.
- Actie: ze kijkt, stompt hem op zijn arm, omhelst hem dan net te lang. Hij houdt de schelp achter zijn rug. Ze laat los.
  - TESSA [b]: Daar ben je. Bruin als een krentenbol.
  - TAMMO [n]: Jij hebt een veer in je haar.
  - TESSA [n]: Dat is van je vrienden. (wijst naar de duif)
- Muziek: `missie_warm` komt op bij de omhelzing en stopt bij de stomp van de duif tegen de doos.
- Geen naamkaart over haar gezicht; alleen klein "Tessa" onderin, na de omhelzing.
- Techniek: omhelzing en stomp (twee figuren op elkaar afgestemd) M, armen achter de rug S, duif KAN.

**16. Dozen (speelmoment)** · speler, ongeveer 40 s
- De speler draagt de dozen naar de deur (bestaat als stap `h1x-flat`). Tessa loopt mee; bij elke doos één stukje.
- Doos 1:
  - TESSA [b]: "Uw plan is sympathiek." Dat betekent nee, met een strikje.
  - TAMMO [n]: Sympathiek is goed, toch? Mensen vinden mij sympathiek.
  - TESSA [n]: Mensen vinden jou bruin.
- Doos 2:
  - TESSA [b]: Een frietwagen is een auto met een luik, Tammo. En ik heb geen auto.
  - TAMMO [b]: Ik wel. De Escapade.
  - TESSA [n]: Jij hebt een Escapade. Een auto is wat anders.
  - TAMMO [n]: Hé. Ze hoort je.
- Doos 3 (mosterd):
  - TESSA [b]: Eerst geld. Voor een werkbewijs van het stadsloket betaal je honderdvijftig euro leges, contant. Zonder dat bewijs geen Noordelijke Snackprijs. Liefst deze week. (liefst inkorten tot "Honderdvijftig euro. Voor vrijdag." [n])
  - TAMMO [n]: Ik heb zesendertig cent en een schelp.
  - TESSA [n]: Een wat?
  - TAMMO [n]: Niks. Doos.
- Techniek: praten tijdens dragen KAN (banter), meelopende Tessa met doos M.

**17. De lift** · 14 s
- Beeld: kleine lift, de matras klem, hun gezichten dicht bij elkaar, de verdiepingsteller tikt van 1 naar 11. Buiten klinkt niets meer.
- Camera: stil, van voren; heel langzame duw naar binnen.
  - TESSA [b]: Alleen kan ik de huur niet betalen. Jij ook niet. Samen net.
  - (teller: 7, 8, 9)
  - TAMMO [b]: …Samen.
  - TESSA [b]: Als huisgenoten, Tammo. Teken nou maar.
- Muziek: geen. Alleen de lift. Ping op 11.
- Techniek: liftinterieur M, dit is het stille shot van de opening.

**18. Elf hoog** · 20 s
- Beeld: lege kamer, goud licht, stofjes. Door het raam de hele Stad, de toren, de akkers erachter (het tweede weidse shot). Tammo zet de mosterd op het aanrecht; Tessa hangt het kaartje van de Kiezelweek aan de koelkast.
- Camera: vanuit de deuropening langzaam langs hen naar het raam.
- De scène `h1x-flat` [b], al ingesproken: "Eén matras, drie dozen en een pot mosterd..." tot "We blijven."
- Slot van het beeld: Tessa vindt de schelp in zijn jaszak, kijkt ernaar, zegt niets en plakt hem naast het kaartje. Tammo kijkt uit het raam en doet alsof hij het niet ziet. Een oogje wiebelt.
- Muziek: `missie_warm`, dan het thema terug met de laatste tel.
- Kaart: "Welkom in Grunn."
- Techniek: interieur van de flat KAN, koelkast met twee hangende voorwerpen S.

### Akte 5: de eerste rit (speelmoment, ongeveer 1:30)

**19. Jij rijdt**
- Overgang zonder knip: de camera zakt van het raam naar de Escapade beneden en komt achter de speler uit in de gewone volgstand, motor uit, Tessa loopt naar het portier.
  - TESSA [n]: Jij rijdt. Ik heb vandaag al een matras verslagen.
- Doel in beeld: "Rijd met Tessa naar de Vismarkt." (bestaande stap `h1-vismarkt`). Besturing wordt per handeling uitgelegd, kort: instappen, gas, sturen, radio.
- Onderweg praten ze; het gesprek pauzeert bij een botsing en gaat daarna verder.
  - TESSA [n]: Links. Nee, mijn links.
  - TAMMO [n]: We zitten naast elkaar. We hebben hetzelfde links.
  - TESSA [n]: Heb je me gemist?
  - TAMMO [n]: Er was zoveel strand, ik had weinig tijd.
  - TESSA [n]: Dat is een ja.
  - TAMMO [n]: Dat is een strand.
  - (bij botsing) TESSA [n]: Sympathiek geparkeerd.
  - (bij rood) TESSA [n]: Ik had je koffer niet gemist, hoor. Ik zeg het maar.
- Aankomst: het bord "Vrije standplaats" en de radiospot van Us Mem Snacks (bestaande scène `h1-vismarkt` [b]). Tammo ziet op de poster het blauwe colbert: "Jíj." [n]
- Techniek: meerijdende Tessa en gesprekken in de auto KAN, pauzeren en hervatten na botsing M (nakijken wat de banter al doet).

## 5. Overdracht, overslaan en Samen spelen

- **Overdracht:** geen zwart en geen laadscherm tussen 14 en 19. De wereld rond de flat en de route naar de Vismarkt laden tijdens de vlucht (langer laden mag, haperen niet).
- **Overslaan:** vasthouden zoals nu. Eén keer slaat over tot het volgende speelmoment of de volgende maker: rit, dozen, eerste rit. De rit zelf heeft "vooruit naar Paddepoel".
- **Toegankelijkheid:** alle telefoon- en filmregels ondertiteld; opnemen is nooit tijdgebonden; geen flitsen.
- **Samen spelen:** de opening is van iedere speler zelf, lokaal; makers, rit en dozen zijn eigen voortgang. Verkeer en figuranten in een film zijn alleen beeld en veranderen de gedeelde wereld niet. Wie later aansluit krijgt de maker en het doel, zoals nu. Wie samen begint ziet bij de eerste rit de ander in de eigen auto (voorstel, J/N). Test: films per speler plus een gast die halverwege aansluit.
- **Kinderen:** het kind in shot 2 is figurant; in films is er nooit geweld.

## 6. Bouwlijst

S is klein (één plek in code of data), M middel (nieuw systeemonderdeel met test), L groot (wereldinhoud of meerdere onderdelen).

| # | Wat | Nu | Werk | Shots | Effect |
|---|---|---|---|---|---|
| 1 | Verkeer, fietsers en voetgangers rond de filmcamera | ontbreekt | M | 5, 7, 9-14 | zeer groot |
| 2 | Eelde: baan, terminal, hek, windzak; eerst het witte vlak onderzoeken | ontbreekt of kapot | L | 5-8 | zeer groot |
| 3 | Muziek en stilte op de tijdlijn van de film | alleen harder of zachter | S | alle | groot |
| 4 | Echte gebaren: knik, wijs, schouderophalen, lachen, stomp, omhelzing | alles is één praatbeweging | M | 2, 8, 14-18 | groot |
| 5 | Gezicht: mond op het volume van de stem, wenkbrauwen en lach per regel | vaste golf, vier uitdrukkingen | M | close-ups | groot |
| 6 | Dialoog die overlapt en onderbreekt (twee stemmen tegelijk) | na elkaar | S | 10, 16 | groot |
| 7 | Voorwerpen in de hand en in beeld: schelp, koeken, broodje, telefoon, breitas, matras | dragen kan | S per stuk, matras M | 1-18 | groot |
| 8 | Vloeiende camerabanen (krommen, versnellen en afremmen) en licht uit de hand | recht, `shake` bestaat | M | 4, 9, 18 | middel |
| 9 | Scherptediepte per shot | alleen in fotostand | S | 1, 7, 17 | middel |
| 10 | Decors: aankomsthal en lift | ontbreekt | M | 6, 17 | middel |
| 11 | Speelmomenten in de film: opnemen, toeteren | rondkijken en radio | S | 10, 12 | groot |
| 12 | Maker als laag over het lopende beeld | menu over de film | M | 3, 15 | middel |
| 13 | Meepraten tijdens dozen en eerste rit | banter en `h1x-flat` bestaan | M | 16, 19 | groot |

Volgorde: eerst 1, 3, 4, 6 en het onderzoek bij 2 (dat verbetert ook de huidige opening en de andere films), dan het verhaal en de stemmen, dan 2, 10 en de rest. Meten: fps en haperingen met drukte rond de filmcamera.

## 7. Stemmen, muziek en audiogrootte

**Nieuwe regels:** 56 gesproken regels uit hoofdstuk 4 met [n], plus 1 optionele ingekorte legesregel. Verdeling: Tammo 26, Tessa 17, Evert 8, mevrouw 3, kind 1, man in het blauw 1. Nieuwe stemmen: kind en mevrouw. De omroep in shot 6 is de bestaande opname van de gezagvoerder.

**Kosten (schatting, niets gegenereerd):** OpenRouter, `gemini-3.8-flash-lite-tts`, 25 audiotokens per seconde, $6 per miljoen (`scripts/gemini_tts.py`). 57 regels van gemiddeld 2,5 s is ongeveer 145 s: $0,02. Met drie pogingen per regel en de dure terugval ($9) blijft het onder **$0,15**. Reken met een plafond van $0,50 voor herschrijven en heropnemen; ruim binnen de $15 van 29-12.

**Muziek:** niets nieuws nodig.
- `theme/moi_grunn_thema.mp3`: onthulling (4) en slot (18).
- `scenario/vlucht_loop.mp3`: cabine (1-3).
- `scenario/missie_warm.mp3`: omhelzing en elf hoog (15, 18).
- Autoradio (9-13): bestaande nummers, bijvoorbeeld "Zomerse droom in de Stad" en "Langs het Grunneger Land". Op titel gekozen, **niet beluisterd**.
- Nieuwe geluiden (bagageband, liftping, matras): zelf maken of CC0 (Kenney, Freesound), samen onder 0,15 MB.

**Audiogrootte:** de stand is 619,7 van 620 MB (in de telling: MiB), er is dus 0,3 over. 57 regels op 48 kbit/s is ongeveer 0,9 MB. De twaalf oude openingsregels die vervallen leveren ongeveer 0,3 MB op; met nieuwe geluiden erbij komt er netto ongeveer 0,75 MB bij. **Dat past niet zonder ruimte te maken.** Voorstel: één radiovariant weghalen (bijvoorbeeld `Tegenwind_Tweede_Versie.mp3`, 2,9 MB). Dat is een keuze van de eigenaar. Het stemmenbudget (375) heeft ongeveer 1,5 over en past.

## 8. Keuzes die alleen de eigenaar kan maken

1. **Insteek:** A (advies) of B (Tessa haalt je op; draait het besluit van 29-12 terug).
2. **De man in het blauwe colbert in beeld.** Vroege, naamloze eerste ontmoeting met Jelle, met "Mem". Of alleen op de radio, zoals nu.
3. **De schelp.** Tessa ziet hem en zegt niets: is dat al te veel romantiek voor de eerste vijf minuten? (10-12 is besloten dat romantiekkeuzes eruit zijn; dit is geen keuze, wel een hint.)
4. **Omhelzing** bij het weerzien: ja, of alleen de stomp.
5. **Namen op kaartjes:** de karakterzinnen ("Zegt wat ze denkt...") schrappen. Advies: schrappen.
6. **Bestaande regels herschrijven:** de legeszin en "Vierentwintig, net afgestudeerd..." vervallen of worden ingekort.
7. **Eén radionummer weg** voor de audioruimte, of het budget van 620 verhogen.
8. **Eerste rit verplicht** naar de Vismarkt, of mag de speler hem overslaan en lopen.

## 9. Niet gecontroleerd

- Beweging, geluid, muziek en stemmen van de huidige opening (alleen stilstaande beelden gezien).
- Of het witte Eelde ook met een verse wereldbak optreedt.
- De oorzaak van de lege straten is uit de code afgeleid, niet gemeten.
- Haalbaarheid per bouwpunt is ingeschat uit de code, niet geprobeerd; S, M en L zijn verhoudingen, geen uren.
- De voorgestelde muziek is niet beluisterd.
