# Filmbijbel: goede cutscenes en een goed verhaal

> **Naslag, geen spec.** Bij verschil wint [AGENTS.md](../AGENTS.md), dan de spec
> [`.specs-fire/standards/verhaal.md`](../.specs-fire/standards/verhaal.md), dan dit document. Het verhaal zelf staat in
> [VERHAALBIJBEL.md](VERHAALBIJBEL.md); de oudere regieregels met cameragetallen in
> [CUTSCENE-REGIE-21-11.md](CUTSCENE-REGIE-21-11.md). Dit document gaat over het vak: waarom iets werkt en hoe je het
> met AI maakt.

**Herkomst.** Een nummer als [3] verwijst naar een bron onderaan; die bronnen zijn gelezen als samenvatting van een
zoekresultaat, niet als hele pagina, en veel zijn blogs. Wat geen nummer heeft, is algemene vakkennis of een
voorstel voor dit spel en is niet online nagetrokken. De getallen over onze eigen films zijn op 01-01-2027 geteld in
`godot/data-src/cutscenes/`.

## Inhoud

1. [De tien geboden](#1-de-tien-geboden)
2. [Wel of geen cutscene](#2-wel-of-geen-cutscene)
3. [Verhaal](#3-verhaal)
4. [Personages](#4-personages)
5. [Romantiek en spanning](#5-romantiek-en-spanning)
6. [Humor](#6-humor)
7. [Dialoog](#7-dialoog)
8. [Beeld](#8-beeld)
9. [Pacing en montage](#9-pacing-en-montage)
10. [Geluid, muziek en licht](#10-geluid-muziek-en-licht)
11. [Schrijven en regisseren met AI](#11-schrijven-en-regisseren-met-ai)
12. [Kaarten en checklists](#12-kaarten-en-checklists)
13. [Wat nu opvalt in ons spel](#13-wat-nu-opvalt-in-ons-spel)

---

## 1. De tien geboden

1. **Elke scène verandert iets.** Na afloop weet, wil of voelt iemand iets anders dan ervoor. Zo niet: schrappen.
2. **Iemand wil iets en iets zit in de weg.** Ook in een scène van vier regels.
3. **Daarom en maar, nooit "en toen".** Elke beat volgt uit de vorige of botst ermee [1].
4. **Laat de speler zelf optellen.** Geef twee en twee, niet vier [2].
5. **Wat je kunt spelen, speel je.** Een film is voor wat gameplay niet kan.
6. **Laat in, vroeg uit.** Begin zo dicht mogelijk bij het conflict, stop zodra de draai is geweest.
7. **Emotie gaat voor continuïteit.** Bij het monteren telt het gevoel het zwaarst [3].
8. **Specifiek wint van mooi.** "De kraam naast de patatgeur van vrijdag" is beter dan "een bijzondere plek".
9. **Stilte is een regel.** Een blik van twee seconden mag het antwoord zijn.
10. **Niets is af zonder dat iemand het in beeld heeft gezien.** Lezen is niet kijken.

---

## 2. Wel of geen cutscene

Kies de lichtste vorm die het werk doet.

| Trede | Vorm | Gebruik voor |
|---|---|---|
| 1 | Wereld vertelt zelf (bord, brief, foto, kraam die verhuisd is) | achtergrond, terugkerende draden |
| 2 | Appje, radio, telefoon | doel, nieuws, plagen |
| 3 | Praten onder het rijden of lopen | relatie, grappen, uitleg die niet dringt |
| 4 | Gesprek ter plekke met filmende camera | een beslissing, een nieuw persoon |
| 5 | Geregisseerde film | keerpunten: eerste keer, verlies, onthulling, hoogtepunt, slot |

Regels:

- **Overslaan kan altijd**, met vasthouden zodat je niet per ongeluk overslaat (`SkipHold`, 0,7 s, doet dit al).
- **Wie overslaat mag niets missen.** Het doel staat daarna in beeld of Tessa noemt het onderweg.
- **Ondertiteling altijd**, ook omdat een speler dan zelf het tempo leest [4].
- **Houd een harde bovengrens aan**, bijvoorbeeld twee minuten [4]. Onze films blijven daar ruim onder (langste 106 s in
  de filmdata).
- **Geen twee films achter elkaar** zonder dat de speler iets deed. De overgangsscènes volgen die regel al.
- **De film begint waar de speler stond** en eindigt met de speler in een logische houding, plek en kijkrichting.
- **Geen film die de speler iets laat doen wat hij zelf wilde doen.** Het mooie moment (de vlag, de sprong, de eerste
  rit) geef je aan de speler.

### De openingen van GTA IV en San Andreas

Uit wiki-beschrijvingen [5][6], niet zelf per shot uitgeschreven; shotduren ontbreken dus.

- **GTA IV:** schip, skyline, kade, neef komt aanscheuren, en dan rijd jij. De les: één persoon, één verwachting (de
  rijke neef), en de eerste speelminuten breken die verwachting al half.
- **San Andreas:** koffer, slecht nieuws, taxi, agenten, uit de auto gegooid, en dan fiets jij. De les: de film eindigt
  met een probleem dat jij meteen moet oplossen.

Voor ons: laat de opening eindigen op een **vraag of een probleem met een werkwoord**, niet op een mooi plaatje.

---

## 3. Verhaal

### 3.1 De motor

Een verhaal is: **iemand wil iets, om een reden, en betaalt steeds meer om het te krijgen.** Bij ons zijn er twee
lagen: de buitenwens (de prijs, de standplaats, de wagen) en de binnenwens (een plek vinden, elkaar niet kwijtraken). De
buitenwens geeft de missies, de binnenwens geeft de reden om te blijven spelen. De sterkste scènes raken beide tegelijk:
ze winnen iets en verliezen er bijna elkaar om, of andersom.

### 3.2 Oorzaak en gevolg

Schrijf de boog als keten en lees hem hardop: "Tessa's bank zegt nee, **dus** er blijft een wedstrijd over, **maar**
Jelle koopt de jury, **dus** ..." Staat er ergens "en toen", dan zit daar een zijmissie die zich voordoet als verhaal
[1].

### 3.3 Poging, mislukking, prijs

Een held die in één keer slaagt is saai [7]. Elke grotere lijn heeft minstens twee pogingen die mislukken of meer kosten
dan gedacht. Omdat je in ons verhaal nooit echt faalt, zit de prijs in iets anders: gezichtsverlies, een belofte, geld,
een ruzie die niet uitgesproken wordt.

Na een klap volgt een rustige beat: voelen, nadenken, kiezen [8]. In een open wereld is dat vaak de rit naar huis.

### 3.4 Planten en oogsten

- Alles wat later telt, is eerder al gezien, het liefst als grap of rommel in de marge.
- Oogst verandert de betekenis: de soeppan van Beppe is eerst een pan, aan het slot staat hij boven het luik.
- Drie keer is een goed ritme: planten, herinneren, omdraaien.
- Houd een lijst bij van open draden. Een draad zonder oogst gaat eruit of krijgt er een.

### 3.5 Wie weet wat

Spanning komt uit informatie. Een bom die onverwacht ontploft geeft een schrik van seconden; een bom waarvan het publiek
weet en de personages niet, geeft minutenlang spanning [9]. Bij ons zijn de bommen zacht en komisch:

- De speler weet dat Jelle de bal al heeft, Tammo en Tessa plannen nog de kraak.
- Iedereen ziet dat die twee verliefd zijn, behalve die twee.
- De speler leest de brief van het loket vóór Tessa hem opent.

Kies per scène bewust: verrassen, laten vrezen of laten meegenieten.

### 3.6 Een lang verhaal in een open wereld

- De speler kan dagen wegblijven. Elke verhaalstap begint met één zin die zegt waar we waren.
- Per zitting (1 tot 3 uur) iets dat begint en iets dat eindigt.
- De grote lijn moet kunnen wachten. "Nu, anders is het te laat" is ongeloofwaardig als je daarna gaat vissen.
  Koppel haast aan de scène, niet aan het hele verhaal.
- Bijverhalen spiegelen het hoofdthema: ook een bijfiguur zoekt een plek of is bang iemand kwijt te raken.

---

## 4. Personages

Per persoon vijf zinnen, niet meer:

1. **Wil** (nu, concreet).
2. **Nodig heeft** (wat hij zelf niet ziet).
3. **Bang voor.**
4. **Doet onder druk** (het gedrag waaraan je hem herkent).
5. **Zegt nooit** (het taboe; staat al in [STIJLGIDS.md](verhaal/STIJLGIDS.md) §2 en is uitstekend).

Verder:

- **Karakter is gedrag bij een keuze met een prijs**, niet een eigenschap die iemand over zichzelf vertelt.
- **Bekwaamheid maakt sympathiek.** Geef iedereen iets waar hij verrassend goed in is (Tammo en de duiven).
- **De tegenstander heeft gelijk vanuit zijn eigen stoel.** Jelle doet het voor Mem; laat dat vóór het slot een keer
  voelen, zonder hem onschuldig te maken.
- **Toets op stem:** dek de namen af. Weet je niet wie wat zegt, dan zijn het dezelfde personen.
- **Een duo werkt op verschil in tempo en aanpak.** Tessa plant, Tammo doet iets letterlijks; draai dat af en toe om,
  dat is meteen karaktergroei.

---

## 5. Romantiek en spanning

### 5.1 Waarom een langzame vlam werkt

De spanning zit in het uitstel: twee mensen die blijven hangen in aantrekking en ontkenning [10]. Twee fouten: te vroeg
geven, of eindeloos niets laten gebeuren terwijl ook de rest stilstaat [11]. Dus: **het plot loopt door, en de romantiek
lift mee.**

### 5.2 De ladder

Elke stap gaat één trede verder en kan niet ongedaan worden gemaakt. Niet twee treden per scène.

| Trede | Beeld (voorbeeld voor Tammo en Tessa) |
|---|---|
| Vertrouwdheid | zij pakt zijn koffie zonder vragen |
| Opmerken | hij kijkt net te lang als zij rekent |
| Anderen zien het | Beppe, Mem of Femke zegt iets, zij lachen het weg |
| Per ongeluk dichtbij | samen in een te kleine ruimte, niemand schuift weg |
| Zorg | hij onthoudt iets kleins; zij regelt iets voor hem zonder het te zeggen |
| Jaloezie of gemis | de gedachte dat de ander weggaat |
| Bijna | een zin die bijna uitkomt, onderbroken |
| Gekozen nabijheid | hand vasthouden, nu met opzet |
| Uitgesproken | één droge zin, geen toespraak |
| Samen | gewoon doorgaan, als stel |

### 5.3 Vakregels

- **Wat hen tegenhoudt zit vanbinnen:** de angst de vriendschap te verliezen. Geen misverstand dat één eerlijke zin
  oplost, en geen ruzie (canon).
- **Liefde is aandacht.** Laat zien wat iemand over de ander weet.
- **Subtekst.** Ze praten over de frituurolie en bedoelen "blijf je?".
- **Bijna-momenten zijn schaars.** Twee of drie in het hele verhaal; elke volgende komt dichterbij dan de vorige. Een
  derde onderbreking door dezelfde oorzaak is een tic.
- **Het ruimtelijke verhaal telt mee:** de afstand tussen die twee in beeld mag over het spel heen kleiner worden. Op de
  bank in hoofdstuk 1 zit er een kussen tussen, aan het slot niet.
- **De uitbetaling krijgt tijd:** stilte, dichtbij, muziek laat of niet, geen grap erdoorheen. De grap mag erna.

### 5.4 Andere spanning

Achtervolging, kraak, wedstrijd: toon eerst **het doel, de hindernis en de klok**, en laat de speler het plan kennen.
Dan kan elke afwijking van het plan pijn doen. Escaleer in stappen en geef tussendoor één adempauze, vaak een grap.

---

## 6. Humor

- **Drie:** twee zetten een patroon, de derde breekt het [12].
- **Aangever en reageerder.** Eén doet iets absurds, de ander blijft ernstig. De reactie is vaak grappiger dan de daad.
- **Ernst is de brandstof.** Jelle die een verordening voorleest meent elk woord.
- **Het grappigste woord achteraan**, en daarna stoppen.
- **Uitleggen doodt.** Geen "snap je".
- **Beeld verslaat tekst:** het kleine in het grote frame, de deur die niet dicht wil, de duif die meeloopt.
- **Herhaling met draai:** de tweede keer gaat een stap verder of wisselt van spreker.
- **Timing is montage:** houd het gezicht na de grap even vast, of knip juist hard naar het gevolg [13].
- **Niet in elke regel.** Vier grappen achter elkaar heffen elkaar op, en een emotioneel moment krijgt er geen doorheen.

---

## 7. Dialoog

De maten uit [SCHRIJFREGELS-21-11.md](verhaal/SCHRIJFREGELS-21-11.md) gelden: beurt 2 tot 12 woorden, hoogstens 3
beurten van één spreker, hoogstens 14 regels per scène.

- **Praten is iets willen bij een ander.** Elke regel duwt, ontwijkt, plaagt, vraagt of troost.
- **Niemand vertelt wat de ander al weet.**
- **Antwoord niet altijd op de vraag.** Mensen ontwijken, horen iets anders, beginnen over soep.
- **Uitleg mag als iemand hem nodig heeft en een ander hem tegenhoudt.**
- **Schrijf voor het oor.** Lees hardop. Struikel je, dan struikelt de stem ook.
- **Eigen ritme per persoon:** lengte, vraag of stelling, wel of geen bijzin.
- **Onderbreken en stilte** zijn gereedschap (`{cut}`, `{ov}`, `{pause}`).
- **Losse roepjes (barks) slijten door herhaling**, vooral de nadrukkelijk grappige [14]. Schrijf er veel, kies de
  beste, geef ze een wachttijd, en houd de karaktervolle voor zeldzame momenten.
- **Reageren op wat de speler deed** maakt een wereld levend. De vraag van de schrijver van Hades is bruikbaar: waar
  zouden deze mensen het over hebben en wat zouden ze opmerken? [15]

---

## 8. Beeld

### 8.1 Elk shot beantwoordt een vraag

Waar zijn we (wijd), wie doet wat (medium), wat voelt die persoon (dichtbij), waar kijkt die naar (insert of
oogrichting). Kun je de vraag niet noemen, dan hoeft het shot er niet in.

### 8.2 Grammatica

- **Wijd, dan dichterbij.** Breek het alleen bewust: een close-up vóór de plek bekend is, geeft een raadsel.
- **180 graden:** blijf aan één kant van de lijn tussen de sprekers, dan houdt iedereen zijn kant van het beeld [16].
- **30 graden:** knip je naar hetzelfde onderwerp, draai dan genoeg of verander duidelijk van grootte, anders schokt het
  [16].
- **Oogrichting:** kijkt iemand buiten beeld, toon dan wat die ziet [16].
- **Knip op beweging:** midden in een gebaar valt de knip niet op [16].
- **Oogspoor:** zet het belangrijke in het volgende shot waar het oog al is [3].
- **Beeldrichting onderweg:** wie van links naar rechts naar huis rijdt, blijft dat doen tot je de draai toont.

### 8.3 Compositie en camera

- Ooghoogte is neutraal. Van onder is macht, van boven is klein.
- Kijkruimte vóór het gezicht.
- **Lagen:** iets voor, de spelers in het midden, de stad achter. Dat maakt low-poly diep.
- **De camera beweegt alleen met een reden:** volgen, onthullen, naderen bij een besef, wegtrekken bij alleen zijn.
- **Vertel met plaatsing:** wie staat hoger, wie staat apart, wat staat ertussen.
- **Kies per verhaal een beeldregel en houd hem vol**, bijvoorbeeld: Jelle altijd centraal en symmetrisch, Tammo en
  Tessa samen in één kader zodra het goed gaat, elk in een eigen kader als ze twijfelen. Breek hem op het keerpunt.
- **Groningen is een personage:** in elke film minstens één beeld waaraan je de plek herkent, klein en onnadrukkelijk.

### 8.4 Camerabewegingen

Een beweging heeft een **begin, een reden en een eindbeeld**. Stilstaan is de standaard.

| Beweging | Wat de camera doet | Vertelt | Gebruik | Niet |
|---|---|---|---|---|
| Statisch | niets | rust, ongemak, droge humor | gesprek, understatement | als er buiten beeld iets gebeurt dat je moet zien |
| Pan | draait horizontaal op zijn plek | verband tussen twee dingen, overzicht | van Jelle naar wat hij bekijkt; langs de kade | snel zonder doel |
| Tilt | draait verticaal op zijn plek | hoogte, macht, ontdekking | omhoog langs de Martinitoren; omlaag van gezicht naar brief | op en neer in één shot |
| Zwiep (whip pan) | heel snelle pan | plotseling, komisch | grap, overgang tussen twee plekken | in rustige of droevige scènes |
| Dolly in (push) | rijdt naar het onderwerp | besef, beslissing, spanning | langzaam naar een gezicht op de draai | in elk gesprek; dan betekent het niets meer |
| Dolly uit (pull) | rijdt weg | alleen zijn, afscheid, onthulling van de omgeving | einde van een hoofdstuk | midden in een regel die ertoe doet |
| Tracking | beweegt mee met wie loopt of rijdt | samen onderweg, vaart | praten en lopen, de snackwagen op de dijk | sneller of trager dan de spelers |
| Crane | gaat omhoog of omlaag | van mens naar wereld of omgekeerd | opening van een plek, slotbeeld | als terloops shot in een keuken |
| Orbit | draait om het onderwerp heen | moment dat de tijd stilstaat, triomf | hoogstens een paar keer in het spel | tijdens gewone dialoog |
| Zoom | lens verandert, camera staat stil | documentair, betrapt, komisch | snelle zoom als grap | als vervanger van een dolly |
| Scherpte verleggen | scherpte van voor naar achter | "kijk nu daar" | iemand verschijnt achter een ander | als beide tegelijk leesbaar moeten zijn |
| Uit de hand | licht schokkend | paniek, direct erbij | achtervolging, chaos | bij romantiek of uitleg |

Regels:

- **Versnel en vertraag zacht.** Een beweging die abrupt start of stopt voelt als een machine.
- **Laat het eindbeeld even staan** voor je knipt.
- **Knip van beweging naar beweging in dezelfde richting**, of laat de eerste tot stilstand komen.
- **Eén beweging per shot.** Pan en dolly en zoom tegelijk is zoeken.
- De grenzen voor snelheid staan in [CUTSCENE-REGIE-21-11.md](CUTSCENE-REGIE-21-11.md) (R-07).

---

## 9. Pacing en montage

Pacing is niet "veel knippen". Het is **wisselen tussen druk en adem**, op vier niveaus: de knip, de scène, de reeks en
het hele spel.

### 9.1 De knip

Rangorde van wat een goede knip dient: gevoel, verhaal, ritme, oogspoor, beeldvlak, ruimte. Murch weegt gevoel op 51%,
verhaal op 23% en ritme op 10% [3]; lees dat als rangorde, niet als meting.

Knip wanneer:

- de aandacht vanzelf verschuift (iemand anders wordt belangrijk);
- er iets nieuws te zien is;
- een gedachte af is, niet per se wanneer een zin af is.

Knip niet omdat de vorige knip drie seconden geleden was.

### 9.2 Beeld en geluid uit elkaar

Knippen precies op elke regelwissel voelt als pingpong. Wissel af:

- **J-knip:** de volgende spreker is al te horen terwijl we nog naar de luisteraar kijken.
- **L-knip:** de regel loopt door terwijl we de reactie al zien. Dit is meestal het sterkste shot van een gesprek.
- **Stiltebeeld:** geen spraak, één gezicht of één ding.

`Coverage.cs` verschuift al knips en toont de luisteraar in een pauze (1,3 s).

### 9.3 Overgangen

Standaard is de **harde knip**. Al het andere zegt iets, en verliest die betekenis als je het vaak gebruikt.

| Overgang | Zegt | Gebruik | Valkuil |
|---|---|---|---|
| Harde knip | "en nu dit" | binnen een scène, bijna altijd | knippen tussen twee bijna gelijke beelden schokt |
| Knip op beweging | doorlopend | deur, opstaan, omdraaien | beweging die niet aansluit |
| J- en L-knip (§9.2) | de scènes horen bij elkaar | gesprekken, en naar een nieuwe plek: eerst de meeuwen horen, dan de haven zien | te lang geluid zonder beeld verwart |
| Match cut (vorm of beweging) | verband | ronde eierbal naar ondergaande zon; hand op het stuur, jaren vijftig naar nu | te opzichtig; hooguit een paar keer in het spel |
| Smash cut | grap of schok | "Dit plan is waterdicht." Knip: ze staan in de gracht | verliest kracht na twee keer per uur |
| Overvloeier | tijd verstrijkt, herinnering | verhuisdag, een rit van uren, Beppe herinneren | als pleister op een knip die niet werkt |
| Uit- en infaden naar zwart | hoofdstuk voorbij, adem | verlies, slapen, einde van een akte | elke film eindigen op zwart maakt er laadschermen van |
| Verbergende beweging (bus of boom schuift voorbij) | vloeiend verder | plek of tijd wisselen zonder knip | zwaar om te timen |
| Reeks korte beelden (montage) | veel werk, veel tijd | de wagen opknappen, een loopbaan leren | elk beeld moet een stap verder zijn |
| Naamkaart of tijdkaart | oriëntatie | nieuw persoon, nieuwe dag | nooit tegelijk met de belangrijkste regel |

**Van spelen naar film en terug** is de overgang die spelers het vaakst zien, en dus de belangrijkste:

- begin op de plek, kijkrichting en tijd van de speler; het eerste shot is herkenbaar dezelfde wereld;
- is er een sprong (andere plek, andere tijd), maak die zichtbaar met een overvloeier of zwart, niet met een
  onverklaarde knip;
- niets verschijnt of verdwijnt in beeld op het moment van de wissel (auto, verkeer, mensen);
- geluid loopt door of vloeit over; een harde stilte voelt als een fout;
- eindig met een camera die naar de spelcamera toe beweegt, zodat de besturing niet "springt";
- wie overslaat, krijgt dezelfde nette overgang als wie heeft gekeken.

### 9.4 Shotlengte

De lengte volgt uit wat de kijker moet doen. Lengtes van regels sturen in dialoog de shotlengte sterk [17]; gemiddelden
uit speelfilms zijn daarom geen doel op zich.

| Wat de kijker doet | Richtlijn (voorstel) |
|---|---|
| Een ding herkennen (insert) | 1 tot 2 s |
| Een reactie lezen | 1,5 tot 3 s |
| Een regel volgen | regel plus een halve seconde |
| Een plek opnemen | 3 tot 5 s |
| Voelen (verlies, liefde, uitzicht) | 5 tot 12 s, met reden om te blijven kijken |

Belangrijker dan het gemiddelde is de **spreiding**. Reeksen met gelijke lengtes werken als een metronoom. Een goede
scène heeft een vorm: rustig openen, korter naarmate de druk stijgt, en dan één lang shot waarin het landt. Eén lang
shot valt alleen op als de shots eromheen kort zijn, en andersom.

### 9.5 Sfeer en adem

Sfeer is geen opvulling als het shot iets vertelt: tijd van de dag, wat dit voor plek is, hoe iemand zich voelt.

Goede plekken voor een sfeershot:

- **vóór een scène:** één beeld met beweging (vlag, water, fietser) en het geluid van de plek;
- **na een klap:** wegkijken naar iets alledaags, zodat het gevoel ruimte krijgt;
- **tussen twee tijden of plekken:** drie korte details zeggen "uren later" zonder tekst;
- **vóór het hoogtepunt:** even stilte, zodat de stijging hoorbaar is.

Regels: elk sfeershot toont iets nieuws, het geluid loopt door, er is altijd iets dat beweegt, en nooit twee keer
hetzelfde soort beeld achter elkaar. Meer sfeer betekent meestal langer kijken, niet vaker knippen.

### 9.6 De scène

- **Begin laat, stop vroeg.** Begroetingen en afscheid eruit, tenzij die juist het punt zijn.
- **Vorm in beats:** opening, wens, weerstand, draai, uitloop. De draai krijgt de meeste ruimte.
- **Eén informatiepiek tegelijk.** Niet tegelijk een naamkaart, een plan en een grap.
- **Tempo van spraak:** snel en overlappend bij plagen en paniek, traag met gaten bij iets dat telt.

### 9.7 De reeks en het spel

- Wissel actie, gesprek en vrije tijd. Na een groot moment volgt niets groots.
- Zet een rustig stuk vóór de climax, geen tweede climax.
- Hoe vaker een film terugkomt (bijbaan, rang), hoe korter. De eerste keer vol, daarna een paar seconden of niets.
- Meet verveling aan de knop: waar slaan testspelers over?

### 9.8 Pacingtoets

1. Kijk **zonder geluid**: snap je wie iets wil en wie wint?
2. Luister **zonder beeld**: hoor je het ritme en de draai?
3. Kijk **op dubbele snelheid**: zie je een metronoom of een vorm?
4. Noteer waar je **wilde overslaan**. Daar knippen of schrappen.
5. Staat er na de belangrijkste zin **minstens een seconde niets**?

---

## 10. Geluid, muziek en licht

- **Geluid maakt de plek geloofwaardig:** je hoort waar je bent (meeuw, fietsbel, carillon, water tegen de kade).
- **Muziek zegt niet wat het beeld al zegt.** Start laat, stop vroeg; stilte na muziek is het luidste moment.
- **Een thema per draad** (de twee, Jelle, Beppe) en laat het terugkomen in een andere bezetting.
- **Licht vertelt tijd en gevoel:** ochtend fris, zomeravond laag en warm. Altijd zomer is geen altijd middag.
- **Regels moeten boven de muziek uit**; de muziek duikt onder spraak.

---

## 11. Schrijven en regisseren met AI

### 11.1 Waar het misgaat

Onderzoek en praktijk noemen steeds hetzelfde: clichébeelden, voorspelbare plots en personages die hun gevoel
uitleggen [18]. Verhalen van verschillende modellen lijken op elkaar en de variatie en emotionele uitschieters worden
vlakker [19]. En een model is een zwakke jury van creatief werk [18]: "kijk je eigen tekst na" is niet genoeg.

Onze eigen meetlat daarvoor staat in [AI-TELLS-23-11.md](AI-TELLS-23-11.md) (`scripts/ai_tells_scan.mjs`).

### 11.2 De werkwijze

Eerst plannen, dan schrijven, dan herzien [20]. Uitgewerkte wendingen in de opzet gaven in onderzoek meer spanning en
betrokkenheid dan alleen een kale opzet [21].

| Stap | Wie | Uitkomst |
|---|---|---|
| 1. Canon kiezen | mens of agent | alleen de actuele feiten voor deze scène (oude documenten vervuilen) |
| 2. Scènekaart (§12.1) | AI stelt voor, mens kiest | wens, weerstand, draai, planten/oogsten |
| 3. Drie verschillende opzetten | AI | niet drie varianten van dezelfde grap |
| 4. Tekst | AI | per persoon de stemkaart erbij |
| 5. Snoeien | AI met snoeiopdracht | 20 tot 30% korter |
| 6. Shotlijst | AI | per shot: grootte, doel, reden van de knip, duur |
| 7. Beoordelen | drie losse beoordelaars, elk een eigen bril | koude lezer, acteur/stem, regisseur |
| 8. In beeld | contactvel of video | daar vallen de echte fouten op |
| 9. Besluit | mens | canon en smaak zijn van de eigenaar |

### 11.3 Wat je de AI meegeeft

- **Beperkingen** in plaats van bijvoeglijke naamwoorden: "Tammo zegt hoogstens acht woorden en noemt geen gevoel".
- **Voorbeelden van goed en fout** uit ons eigen script.
- **Wat de speler op dit moment weet** en wat niet.
- **Eén concreet ding** uit de plek dat in de scène moet gebeuren.
- **Een verbod op het eerste idee:** vraag tien invallen, schrap de drie voor de hand liggende.

### 11.4 Bruikbare opdrachten

- "Lees als iemand die niets van dit verhaal weet. Wat wil wie? Wat verandert er? Waar haak je af?"
- "Wijs elke regel aan die zegt wat het beeld of de toon al zegt. Schrap die."
- "Dek de namen af en zeg wie wat zegt. Markeer wat je niet kunt toewijzen."
- "Herschrijf de scène zonder dat iemand zijn gevoel benoemt."
- "Welke zin zou in duizend andere games kunnen staan? Maak die onvervangbaar voor Grunn."

Geef de beoordelaar nooit mee wat jij zelf al vindt; dan krijg je het terug.

---

## 12. Kaarten en checklists

### 12.1 Scènekaart

```
Scène:            (id, plek, tijd)
Vorm:             trede 1 tot 5 (§2), waarom
De speler weet:   ...
Wie wil wat:      ...
Wat zit in de weg:...
Draai:            van ... naar ...
Daarom/maar:      volgt uit ..., leidt tot ...
Planten/oogsten:  ...
Romantiektrede:   ... (of geen)
Beeld dat blijft: één zin
Na de film:       waar staat de speler, wat gaat die doen
Samen spelen:     wie ziet het, wie krijgt voortgang
```

### 12.2 Shotlijst

```
# | t | grootte | wie/wat | beweging | waarom nu geknipt | geluid
```

### 12.3 Scorekaart (1 tot 5, onder de 3 gaat terug)

| Vraag | Score |
|---|---|
| Verandert er iets? | |
| Snapt een nieuwkomer het? | |
| Klinkt iedereen als zichzelf? | |
| Zit er een verrassing of een eigen detail in? | |
| Vertelt het beeld mee zonder geluid? | |
| Heeft het ritme een vorm? | |
| Wil je het een tweede keer zien? | |

---

## 13. Wat nu opvalt in ons spel

Geteld in de filmdata: 302 films, 3202 shots. Let op: dit is vóór `Coverage.cs`, dat bij het afspelen shots toevoegt,
het aantal over-de-schouder beperkt en knips verschuift. Wat de speler ziet is dus niet precies dit, en is hier niet in
beeld beoordeeld.

| Waarneming | Cijfer | Wat het kan betekenen |
|---|---|---|
| Korte shots | gemiddeld 3,2 s, mediaan 2,9 s, 90% onder 5,5 s | weinig adem; de regiegids noemt 4 tot 7 s |
| Weinig lange shots | 0,25% boven 8 s | weinig momenten die mogen landen |
| Over-de-schouder overheerst | 58% van de shots | gesprekken lijken op elkaar |
| Bijna elke film begint hetzelfde | 299 van 302 met een dolly | de opening wordt een gewoonte |
| Bijna geen inserts | 13 | voorwerpen die het verhaal dragen zien we weinig |

Voorstel voor een proef, in drie scènes (een gesprek, een achtervolging, een emotioneel moment): een shotlijst volgens
§9, naast de huidige versie bekijken, en pas daarna regels voor alle films maken.

Twee onderhoudspunten die bij AI-werk uitmaken, omdat een agent oude feiten overneemt:

- [SCHRIJFREGELS-21-11.md](verhaal/SCHRIJFREGELS-21-11.md) noemt Oma Trijntje Tammo's oma; de
  [verhaalbijbel](VERHAALBIJBEL.md) zegt Tessa's oma.
- De verhaalspec en de regiegids verwijzen naar `game/js/`-bestanden die niet meer in main staan.

---

## Bronnen

1. [But/therefore, Parker en Stone](https://funnyhow.substack.com/p/but-therefore-writing-advice-from)
2. [Billy Wilders schrijftips](https://www.sheilaomalley.com/?p=104178)
3. [Walter Murch, Rule of Six](https://nofilmschool.com/2016/11/6-rules-good-cutting-according-oscar-winning-editor-walter-murch)
4. [Better game design through cutscenes](https://www.gamedeveloper.com/design/better-game-design-through-cutscenes)
5. [GTA IV, The Cousins Bellic](https://gta.wiki/w/The_Cousins_Bellic)
6. [GTA San Andreas, In the Beginning](https://gta.wiki/w/In_the_Beginning)
7. [Pixars 22 verhaalregels](https://nofilmschool.com/2012/06/22-rules-storytelling-pixar)
8. [Scene and sequel](https://www.goodreads.com/author_blog_posts/22749796-scene-and-sequel)
9. [Hitchcocks bom onder de tafel](https://www.davidbordwell.net/blog/2013/11/29/hitchcock-lessing-and-the-bomb-under-the-table/trackback/)
10. [5 keys to a slow burn romance](https://writersdigest.com/write-better-fiction/5-keys-to-writing-a-slow-burn-romance)
11. [Romantische spanning vasthouden](https://writersdigest.com/write-better-fiction/12-tips-for-creating-and-maintaining-romantic-tension-in-fiction)
12. [De regel van drie](https://writersdigest.com/there-are-no-rules/comedy-writing-secrets-triples)
13. [Comedy monteren](https://www.descript.com/blog/article/learn-how-to-edit-a-comedy-clip-and-make-your-jokes-land)
14. [Barks die niet slijten](https://gamedesignerx.com/blog/barks-that-don-t-wear-out-budgets-cooldowns-and-priority-for-reactive-dialogue)
15. [De dialoog van Hades, GDC](https://www.gdcvault.com/play/1026975/Breathing-Life-into-Greek-Myth)
16. [Continuïteitsmontage](https://www.studiobinder.com/blog/what-is-continuity-editing-in-film/)
17. [Cinemetrics over shotlengte en dialoog](https://cinemetrics.uchicago.edu/articles)
18. [Art or Artifice? LLM's en creativiteit](https://arxiv.org/html/2309.14556v3)
19. [Narrative Flattening (preprint 2026)](https://arxiv.org/html/2605.27878v2)
20. [Goede fictie met AI](https://slop.sus.cat/fiction/ai-fiction-writing/webapp/index.html)
21. [Opzet met keerpunten, spanning en betrokkenheid](https://arxiv.org/html/2407.13248v1)

### Verder lezen en kijken

Niet voor dit document gelezen, wel gangbare namen in het vak: Walter Murch, *In the Blink of an Eye*; Blain Brown,
*Cinematography*; Thompson en Bowen, *Grammar of the Shot*; Robert McKee, *Story*; Karen Pearlman, *Cutting Rhythms*;
John Vorhaus, *The Comic Toolbox*; de GDC-lezing over de filmische dialogen van *The Witcher 3*.
