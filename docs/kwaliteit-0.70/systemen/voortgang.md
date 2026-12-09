# Kwaliteitsronde 0.70: voortgang (audit #1460)

Pakket: kleding en kast, kapper, Spullen, prestaties, de voortgangsmeter, gebieden veroveren en de intocht,
kaartontdekking, streken en uitkijkpunten, het herkenningsalbum, geheimpjes, het Ommeland-paspoort en de eierballen,
Eigen Maaksel. Gekeken als ontwerper en speler: geeft dit samen een gevoel van voortgang over 40 tot 80 uur, en zijn
de beloningen het waard? Referentie (intern): verzamelen, ontdekken en voortgang in de grote open-wereldspellen van
dit moment.

Bewijs: code (`game/js`), de 31 tests van het pakket (allemaal groen; `geheimen_deur_test` slaat over zonder
provinciecache) en de Electron-run die onderaan staat.

## Oordeel per systeem

Cijfers 1 (slecht) tot 5 (af). Samen = Samen spelen.

| Systeem | Doel | Lus | Feedback | Beloning | Samenhang | Samen | Eindoordeel |
|---|---|---|---|---|---|---|---|
| Kleding en kast | 3 | 4 | 4 | 2 | 2 | 4 | POLISH |
| Kapper | 3 | 4 | 4 | 3 | 3 | 4 | AF |
| Spullen (inventaris) | 4 | 4 | 4 | n.v.t. | 4 | 4 | AF (1 tekstfout gefixt) |
| Prestaties | 4 | 4 | 5 | 2 | 4 | 3 | POLISH |
| Voortgangsmeter | 4 | 4 | 4 | n.v.t. | 3 | 2 | POLISH |
| Gebieden veroveren en intocht | 4 | 3 | 4 | 3 | 3 | 3 | HALF |
| Kaartontdekking (#990) | 4 | 4 | 4 | 2 | 4 | 1 | POLISH (gast: bug #1464) |
| Streken en uitkijkpunten | 4 | 4 | 2 | 2 | 4 | 4 | POLISH |
| Herkenningsalbum | 2 | 4 | 2 | 1 | 3 | 1 | HALF |
| Geheimpjes | 3 | 4 | 4 | 2 | 3 | 2 | POLISH |
| Ommeland-paspoort en eierballen | 4 | 4 | 4 | 3 | 4 | 2 | POLISH |
| Eigen Maaksel (onderdelen) | 3 | 4 | 3 | 1 | 2 | 1 | HALF |

Telling: AF 2, POLISH 7, HALF 3, KAPOT 0. (`mapfog.js` is dode code sinds #899: alleen nog een test leest hem.)

## De hoofdvraag: voortgang over 40 tot 80 uur

**Breedte is er.** Naast het verhaal en de loopbanen liggen er twaalf lagen voortgang: 253 prestaties (23 verborgen,
30 met medaille), vijf verover-lagen (provincie, 10 gemeenten, 202 woonplaatsen, 123 wijken, 644 buurten) met titels,
een vlag, een safehouse en een intocht, een kaart die per buurt opengaat, 8 streken met een uitkijkpunt en een stempel,
een album van 574 kerken, molens en borgen, 8 dorpen in het paspoort, 30 plus 8 eierballen, 8 geheimpjes, 24
streekvondsten en 8 streekgeheimen, 12 wereldeinden, 5 onderdelen voor de Knutselwagen en een kast van 89 soorten
kleding in 613 kleuren. Eén percentage ("42% klaar") vat het samen en liegt niet (100% pas als alles af is). Dat is
genoeg stof voor 40 tot 80 uur: de speelduurraming (`scripts/lib/playtime_extra.mjs`) telt alleen album, eierballen
en buurten al op ca. 14 uur bij "alles halen".

**Wat het gevoel van voortgang breekt:**

1. **De beloningen lopen niet mee met de economie.** Een speler verdient vrij spelend ca. €1.330 per uur bruto
   (`playtime_money.mjs sideRatePerHour`), met het verhaal ca. €2.000. Daartegenover: een geheimpje €25 tot €100, een
   eierbal €50, een buurt veroveren €80, een wijk €150, een woonplaats €400, een streekstempel 10% kortere reistijd in
   het reismenu, een herkenningspunt niets, het hele album niets, alle vijf onderdelen een overgespoten Hunze Mug (de
   goedkoopste auto). Na het eerste uur is geen enkele verzamelbeloning nog voelbaar in geld. De referentie lost dat
   op met **dingen** in plaats van geld: een uniek voertuig, een outfit, een vaardigheid, een plek. Hier bestaan die
   dingen al (89 kledingstukken, voertuigen, safehouses, radiozenders, cheats), maar ze hangen bijna nergens aan een
   verzameling: kleding is allemaal gewoon te koop (één van elk kost samen €3.325), en de enige ontgrendelingen zijn vijf
   cheats (die prestaties dan juist stilzetten), één geheime zender (UFO) en de safehouses.
2. **Veroveren reikt niet tot het Ommeland.** Een gebied is pas te veroveren met twee taken, en taken zijn alleen
   missies, bijbanen, minigames, padelbanen en de 32 streekvondsten (`gebiedenbronnen.js`). Het album (574), de
   eierballen, de uitkijkpunten, de dorpsuitjes, de wereldeinden, de onderdelen, de loopbaanplekken en de percelen tellen
   niet mee. Zie de catalogus hieronder: de laag die het meest "mijn provincie" zou moeten voelen, stopt grotendeels bij
   de stadsrand.
3. **Voortgang is half per apparaat, half per save.** Prestaties, kaart, gebieden, album en streken zijn levenslang per
   apparaat; het verhaal, de eierballen en de geheimpjes zijn per save. Het Overzicht zegt "x% van het spel" en mengt
   die twee: een nieuwe save op een apparaat met veel uren begint niet bij 0%. Het laadscherm zegt terecht "% verhaal".
   Dat kan een keuze zijn, maar de tekst moet hem dragen.
4. **Een gast verkent niets** (nieuw issue #1464): de tracker draait voor een gast niet, dus zijn kaart blijft grijs,
   zijn album en buurten tellen niet en "Kaart verkend" (20% van de meter) blijft op nul. Juist verkennen is wat je
   "met vrienden" doet.

**Zijn de beloningen het waard?** De safehouses en de intocht wel: die geven een plek, een film en een vlag. De rest
voelt na het eerste uur als een teller zonder prijs. Alles wat nodig is bestaat al; het werk is **koppelen**, niet
bouwen (zie de taken).

## Catalogus van Veroverd in de echte wereld

CATALOGUS

## Taken per systeem

Grootte: S (uren), M (dag), L (meer dagen). "Nieuw" = nog geen issue.

### Kleding en kast (POLISH)
- **Kleding als beloning.** Hang een handvol bestaande stukken aan voortgang in plaats van aan de winkel: het gouden
  kroontje (`clothingdata.js:144`) bij Provinciebaas, een sjaal of pet per gemeentetitel, iets bij het volle paspoort
  en bij 30 eierballen. Technisch: een `unlock`-veld per stuk (uit de winkelvoorraad) en `givePiece` in
  `gebiedenlive.betaal` en de prestatiehaak. M, nieuw.
- Er is geen begeerlijk stuk: het duurste kost €220, één van elk samen €3.325 (2,5 uur vrij spelen). Een paar zeldzame
  stukken in de dagvoorraad met een echte prijs geeft geld na uur 20 weer een doel. S, nieuw.

### Prestaties (POLISH)
- Op de Duizendpoot (€2.000) en vijf cheats na geven de 253 prestaties niets dan de kaart. Kies per categorie een
  mijlpaal met een ding (kleding, een lak, een zender, safehouse-inrichting) en toon de beloning in het detail. M, nieuw.
- De vijf cheat-ontgrendelingen (`cheatlist.js:26-49`) zetten bij gebruik prestaties en Veroverd stil: een beloning die
  je straft. Zeg het op de kaart of kies een andere beloning. S, nieuw.
- Terminologie: `kaart_alle` en de kaartmelding zeggen "buurten" voor de 644 CBS-buurten, terwijl `ui-taal.md` (#716)
  "buurt" reserveert voor de 66 stadspunten; `gebied_buurt` heet "Deelgebied-held" terwijl de titel "Buurtheld van ..."
  is. Eén woord kiezen en vastleggen. S, nieuw.

### Voortgangsmeter (POLISH)
- "x% van het spel" mengt per-save (verhaal) met per-apparaat (prestaties, kaart, gebieden). Tekst eerlijk maken of
  verhaal en de rest als twee balken tonen (`todoui.js voortgangBlokHtml`). S, nieuw.
- Verzamelingen (album, eierballen, paspoort, streken) tellen alleen indirect mee via prestaties. Een onderdeel
  "Verzameld" in `PROGRESS_PARTS` (`progress.js:13`) maakt de meter de plek waar alles samenkomt. S, nieuw.
- Voor een gast staat "Kaart verkend" altijd op 0 (#1464).

### Gebieden veroveren en intocht (HALF)
- **Meer taken in het Ommeland.** Laat `gebiedenbronnen.verzamelTaken` ook eierballen, dorpsuitjes, uitkijkpunten,
  wereldeinden, onderdelen en een selectie herkenningspunten tellen, met eigen soort, sleutel en zaai voor oude
  spelers. Dan wordt bijna elke woonplaats veroverbaar en krijgt het album een doel. Balans: hoogstens twee albumpunten
  per gebied, zodat één kerk geen dorp oplevert. L, nieuw (raakt het ontwerp van #414).
- De geldbeloning van buurt en wijk (€80 en €150) is na uur 1 onzichtbaar. Schalen met het aantal taken of een ding
  geven (zie kleding). S, nieuw.
- Het safehouse heeft geen binnenkant en medespelers kunnen niet op bezoek (`docs/GEBIEDEN.md`, bekende grenzen). Voor
  "met vrienden" is een gedeelde deur het minste. M, nieuw.
- De speelduurraming kent Veroverd niet als post (`playtime_extra.mjs`). S, nieuw.

### Kaartontdekking (POLISH)
- Gast: #1464 (bug, S).
- Een nieuwe woonplaats of gemeente krijgt één melding met de teller; een mijlpaal "gemeente helemaal gezien"
  ontbreekt, terwijl de data er is (`gebieden.nieuwGebied`). S, nieuw.

### Streken en uitkijkpunten (POLISH)
- E bij een uitkijkpunt geeft alleen een melding (`explorationlive.tryViewpointInteract`): geen camera, geen panorama.
  Het moment waar de referentie omheen gebouwd is, ontbreekt. Een korte pan met `camerapath.js` (zoals de intocht) over
  de streek, met de iconen die op de kaart verschijnen. M, nieuw.
- De stempelbeloning (10% kortere reistijd, `reiskaart.js:25`) merkt niemand. Iets zichtbaars: een gratis reis naar
  de streek, safehouse-korting of een kledingstuk van de streek. S, nieuw.

### Herkenningsalbum (HALF)
- 574 punten, elk een melding "Herkenningspunt: X (molen). 12 van 98 molens gezien." en verder niets: geen prestatie,
  geen mijlpaal, geen geld, geen plek in Veroverd (`achievementtracker.js:374`, `herkenningsalbum.js`). Alleen
  verhaalstappen gebruiken het (`story.js:383`). Mijlpalen per soort (10, de helft, alle) als prestatie met een
  beloning. S, nieuw.
- Albumpunten in Veroverd laten tellen (zie boven).
- Het album is passief (binnen 70 m langsrijden). Een optionele fotohandeling met de bestaande fotomodus geeft het een
  handeling. M, nieuw.
- Gast: telt niet (#1464).

### Geheimpjes (POLISH)
- Beloning €25 tot €100 (`geheimen.js:47`). De UFO opent een geheime zender; zo'n ding per geheimpje (zender,
  kledingstuk, cheat) maakt het zoeken waard. S, nieuw.
- Samen spelen: host-only (`coopstatus.js` DEELS_KEUZE geheimen); de volgende stap staat al in het register. M.

### Ommeland-paspoort en eierballen (POLISH)
- Zes van de acht dorpen hangen aan de streek Hunsingo (`ommelandpaspoort.js DORP_STREEK`, ook Haren), dus "vondst" is
  in zes dorpen hetzelfde vakje: de Hunsingo-vondsten geven zes vinkjes tegelijk. Per dorp één eigen vondst is
  eerlijker. M, nieuw.
- Een gast kan geen eierbal oprapen (de tracker draait niet; zie #1464, de keuze voor eierballen per save apart maken).

### Eigen Maaksel (HALF)
- De beloning voor vijf onderdelen van Bourtange tot Zoutkamp is een Hunze Mug in een andere kleur
  (`onderdelen.js ONDERDEEL_AUTO.basis: 'mug'`; de comment in `onderdelenlive.js` zegt nog "wervelwind"). Geef de
  Knutselwagen iets van zijn onderdelen (molenwiek als spoiler, sierhek als grille, kanon als uitlaat; de
  tuning-overlay kan dat) en een eigen rijgevoel. M, nieuw.
- De auto staat niet bij de eigen voertuigen: hij wordt na laden naast de speler gezet (`updateOnderdelen`) en is na
  een wrak weg tot de volgende lading. Via de gewone eigen voertuigen laten lopen. S, nieuw.
- Samen spelen: N ("Alleen in je eigen spel"); voor een gast is de jacht onzichtbaar. Lokaal per speler kan, zoals het
  album. M, nieuw.

## Gefixt in deze branch

- Spullen: de spaarkaart noemde een winkel die niet bestaat ("Krant & Kauwgom"); de winkel en de prestatie heten
  Rook & Geluk (`spullen.js`, `spullen_test.mjs`).
- Nieuw issue #1464 (bug): een gast verkent niets.

## Wat in het spel is gezien

RUN

Nog niet bekeken (alleen code/test): kleding en kast, kapper, geheimpjes, paspoort, eierballen, Eigen Maaksel, het
uitkijkpunt in de wereld, en alles in Samen spelen (geen multiplayer-run gedaan; #1464 is uit de code afgeleid).
