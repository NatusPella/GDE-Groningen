# Interieurs: kerken, belangrijke gebouwen en gangen (28-11)

Epic #1150, pakket 2 (#1162). Wens van de eigenaar (28-11): "Ook alle kerken en belangrijke gebouwen, zoals het Forum, enz." betreedbaar maken, plus (aanvulling dezelfde dag) gangen in grote gebouwen. Metingen met `node scripts/interieur_landmarks_audit.mjs` op de echte kaart van de hoofdmap (stad: `index.json`, provincie: `index-provincie.json`, elk pand één keer). Ontwerp: [INTERIEURS-21-11.md](INTERIEURS-21-11.md), stand eerder: [INTERIEURS-STAND-22-11.md](INTERIEURS-STAND-22-11.md).

## Wat de kaartdata zegt

De stad is geen apart gebouwenbestand: `stad.json` heeft 30 panden met een landmark-vlag (Martinikerk, Der Aa-kerk, Forum, Hoofdstation, Academiegebouw, Groninger Museum, Euroborg, Goudkantoor, Martinitoren, Winkelcentrum Paddepoel), de rest van de stad en de provincie staat in de tegels. Een pand met `b.landmark` of `b.rooms` heeft een eigen handgemaakt plan (`interieurplan.js`, `museumplan.js`) of geen interieur; `planInterior` weigerde die met `landmark`.

Wat bestaat in de data en wat niet (namen zoals de kaart ze heeft; niets verzonnen):

| Gewenst | In de data | Stand |
| --- | --- | --- |
| Forum, Martinikerk, Der Aa-kerk, Hoofdstation, Goudkantoor, Korenbeurs, Stadsschouwburg, Sint-Jozefkathedraal, Remonstrantse Kerk | ja | had al een eigen plan met kamers (`interieurplan.js`); nu per gebouw een feitenbordje erbij (Forum, Martinikerk, Hoofdstation) |
| Groninger Museum | ja (landmark) | niet aangeraakt: een andere agent werkt aan de museumdelen |
| Academiegebouw | ja (landmark) | nu een aula (`publiek/aula`) |
| Provinciehuis (2 panden), Stadhuis, Gerechtsgebouw, Raadhuis, Gemeentehuis | ja | `publiek/raadhuis`: balies en een raadzaal |
| Synagoge (stad), Synagoge Winsum, Hicret Moskee, kapellen, kloosters | ja | gebedshuis of kapel |
| Fraeylemaborg, Menkemaborg, Borg Verhildersum, Piloersemaborg, Allersmaborg, Coendersborg (2), Ennemaborg, Burcht Wedde | ja | `publiek/borg`: hal, balie, vitrines, eetzaal |
| Borg Ewsum | ja, 112 m2 | blijft dicht: hal te klein |
| Vestingmuseum (Bourtange), Museum Stoomgemaal Winschoten, Noord-Nederlands Trein & Tram Museum, Klooster Ter Apel | ja | `publiek/museum` met een eigen infobordje |
| Vestingmolen Bourtange, Korenmolen Hunsingo, Krimstermolen e.a. (25 molens, windmolens met en zonder naam) | ja | `garage/molen`: maalstenen, zakken graan, molenaar (18 van 25; 7 hebben een hal onder 3 x 3 m) |
| Euroborg | ja, vier landmark-delen | blijft dicht: een stadion heeft geen recept (vraagt een eigen ontwerp) |
| Noordelijk Scheepvaartmuseum, Universiteitsmuseum, Prefectenhof, Pieterburen zeehondencrèche, bibliotheek (los) | **niet met die naam in de data** | niets gedaan; het museum zonder naam bij `-333, 469` is al een museum op type |
| Woldring Locatie (genoemd door de eigenaar) | ja: gid 1106, OSM-type `apartments`, 3.466 m2, 24 hoeken, 16 m hoog, bij Paddepoel | de kaart zegt niet of het onderwijs, zorg of wonen is; de gevelbouwer tekent er geen voordeur (`nodoor`), dus nog dicht. Niets verzonnen |

## Kerken

Voor en na op dezelfde kaart (310 gebouwen die een gebedshuis zijn op type of op naam, waarvan 4 met een eigen plan):

| | Voor | Na |
| --- | --- | --- |
| Betreedbaar | 148 (47,7%) | 307 (99,0%) |
| Dicht | 162 | 3 (een rouwkapel van 18 m2 en een synagoge van 5 punten, te klein) |

Wat er mis was, gemeten per kerk (`scripts/interieur_landmarks_audit.mjs`):

- **102 kerken waren "te klein"** terwijl er geen kleine kerk bij zat: de deur werd gemaakt op de kortste gevel van 4 m of meer, en dat is bij een kerk vaak een portaal of een dwarsschip van 4 m, met een hal van 4 m erachter. De deur zit nu op de **kortste gevel met een hal van minstens 6 x 8 m** (`synthEntranceBest`, kopgevel zoals een echte kerk), waarbij een gevel met een veel kleinere hal wordt overgeslagen. 100 van de 141 dichte kerken hadden zo'n gevel.
- **31 kerken hadden "geen voordeur"**: 19 omdat OSM ze `yes` noemt (zie onder) en ongeveer tien omdat de ring bochtig is getekend (80 tot 185 punten van elk 1 m, geen enkele rand van 3,5 m). Die krijgen een deur op een koorde van de rechtgetrokken ring (Douglas-Peucker, 0,4 m, `simplifyRing`).
- **Ruim twintig kerken stonden als schuur of magazijn** omdat OSM ze `yes` noemt (een kerk zonder type werd een woning of bijgebouw). Een gebouw met kerk, kapel, synagoge of moskee in de naam is nu een gebedshuis (`prayerByName`), behalve een woning, winkel of flat (verbouwd), een voormalige, een kerktoren, een vereniging.
- **Een kerkje van 5 m breed** is van binnen een kapel (3,4 x 4,5 m) in plaats van een dichte deur (`kerk:kapel` in `SUB_HALL_MIN`).
- Een brede kerk (11 m en meer) heeft pilaren langs de zijmuren en een lezenaar; elke kerk, kapel en gebedshuis heeft een infobordje.

## De nieuwe soorten en wat erin staat

| Variant | Gebouwen | Indeling |
| --- | --- | --- |
| `publiek/aula` | Academiegebouw | twee blokken banken met middenpad, katheder met twee vlaggen, portretten, pilaren; een bode en studenten |
| `publiek/raadhuis` | Stadhuis, Provinciehuis, Gerechtsgebouw, Raadhuis, Gemeentehuis | hal met twee balies en banken; achter een wand met deuropening de raadzaal (voorzittertafel, tafels met stoelen, vlaggen, publieke bank) |
| `publiek/borg` | acht borgen en de burcht | hal met kaartjesbalie, loper, vitrines, portretten; achter een wand de eetzaal (lange tafel, stoelen, kast, kandelaars); een zaalwacht en bezoekers |
| `publiek/museum` | vier musea uit het register | de bestaande museumindeling met een eigen infobordje |
| `garage/molen` | windmolens en molens op naam | maalstenen in het midden, zakken graan langs de muren, ton, werkbank, een molenaar (nieuwe rol met schema en kleding) |

**Het infobordje** (`interiorlandmarks.js`, gebruik-spot `infobord`, "Infobordje lezen"): een bord aan de wand en een plek ervoor; E leest een waar, controleerbaar feit voor (het register heeft per plek een tekst; elke kerk, kapel en molen kiest uit een paar algemene feiten, op het pandzaad). De teksten zeggen niets over personen en niets grappigs over geloof; een synagoge en een moskee hebben een eigen respectvolle tekst. Een nieuwe plek zonder tekst krijgt geen bord.

Feiten in het register (`PLACES`) zijn algemeen gehouden en niet bij een bron nagezocht buiten de kaartdata en algemene kennis: oprichting van de universiteit (1614), brand van 1906, het oude raadhuis dat in april 1945 verloor, Bourtange als vesting uit 1593, de borgen als versterkte huizen met een gracht. Een controle door de coördinator of de eigenaar is verstandig voor die jaartallen.

## Gangen in grote gebouwen (wens van de eigenaar, 28-11)

Een school (ook een universiteitsgebouw), een ziekenhuis en een kantoor met een grote hal is geen ene grote ruimte meer: achter de hal een gang van 2 m naar de achterwand, met elke 3,4 tot 6,5 m een deur van 0,95 m naar een kamer links en rechts (`corridorWing` in `interiorlayout.js`):

| Gebouw | Gang vanaf | Kamers |
| --- | --- | --- |
| school, universiteit | hal 11 x 14 m | klaslokalen (bord op de buitenmuur, banken, een leraar en leerlingen) en docentenkamers |
| ziekenhuis | hal 11 x 14 m | afdelingen (bedden, kastje, wasbak) en behandelkamers (bureau, bed, een arts) |
| kantoor | hal 14 x 16 m | kantoorkamers (bureau, stoel, kast, plant, een medewerker) en vergaderkamers |

Een trap (bij een tweede verdieping) staat in een eigen trappenhuis aan het eind van de gang: de kamers aan die kant stoppen ervoor. De vloer van een kamer is bereikbaar vanaf de deur (`at` bij de kamer, `roomPoint`). Een kleinere hal houdt zijn oude indeling. **Het verhaalkantoor van Wiebelwerk (gid 20095387) blijft een open kantoortuin** (`openPlan`), omdat de scènes van M18 de vrije vloer nodig hebben. Het Stadhuis, waar M03 speelt (Het Loket), is nu een raadhuis; `realsets.js` kent die variant bij de sets Loket, kantoor en serverkamer.

Op de echte kaart (ca. 1.860 grote publieke panden gemeten): 316 scholen en universiteitsgebouwen betreedbaar, waarvan **213 met een gang**; 28 ziekenhuizen, 13 met een gang; 106 kantoren, 25 met een gang (de rest heeft een hal onder 14 x 16 m).

Wat voor grotere gangenstelsels nog moet (niet gedaan, vraagt grote herbouw):

- **Meer dan één hal.** De binnenwereld is één rechthoekige hal van hoogstens 26 x 18 m achter de voordeur; een gebouw van 100 m (de Woldring Locatie, het Feringa-gebouw) wordt dus maar voor de eerste 26 m betreden. Een gangenstelsel door het hele gebouw vraagt meerdere hallen of een route door de vleugels.
- **Meer dan één verdieping met gangen.** Boven is er een eenvoudige indeling (`generateUpper`); gangen met lokalen op de eerste verdieping ontbreken.
- **Het Forum, de gemeentehuizen en de Hoofdstationhal** hebben handgemaakte plannen (`interieurplan.js`, geen gang, geen trap omhoog): het dakterras van het Forum met uitzicht en een trap erheen is niet gebouwd (de handgemaakte plannen kennen één verdieping).
- **Het museum** (Groninger Museum) niet aangeraakt, zie boven.
- **Een tweede deur of een achterdeur**, nooduitgangen en liften.

## Samen spelen

Iedereen lokaal, zoals de rest van de epic. Of een pand betreedbaar is en welke soort het wordt volgt uit het pand zelf (type, naam, voetafdruk): op host en gast gelijk, ook voor de deur op de beste gevel, de gang en het infobordje (de test `interieur_landmarks_test.mjs` bouwt twee keer hetzelfde plan). De binnenwereld is van wie het spel opende; een gast die erheen loopt bouwt dezelfde kamer lokaal en kan mee naar binnen (bestaande regels, [COOP-GAST.md](COOP-GAST.md)). Wat je aan een balie koopt blijft van de speler zelf (#429); op het infobordje valt niets te winnen en niets te verliezen, er is dus geen voortgang om te delen. Een speler die wegvalt of later aansluit verliest niets.

## Prestatie

Lui bouwen bij 20 m en vrijgeven bij 32 m, hooguit twee tegelijk, blijft zoals het was (`interior_budget_test.mjs`, `interior_stress_test.mjs`). De nieuwe indelingen zitten onder het budget van 12.000 driehoeken (kantoor met gang 8.400 op een hal van 25 x 18 m, school met gang 4.100, de rest onder 2.200); `interieur_matrix_test.mjs` bouwt elke variant op drie maten.

## Tests

- `scripts/interieur_landmarks_test.mjs` (147 controles): naamregels, kerken op naam, de molen, de deur op de beste gevel (rechtsom en linksom), een ring met randjes van 0,9 m, de kapel in een klein kerkje, de landmark-poort (Academiegebouw ja, Groninger Museum en Euroborg nee, Forum met eigen plan blijft eigen plan), het register, het infobordje, determinisme.
- `scripts/interieur_gang_test.mjs` (1.577 controles): school, ziekenhuis en kantoor met gang, met en zonder trap: geldig, niets uitgedund, elke kamer een deur, de gang vrij, de trap bereikbaar, een kleine hal zonder gang, het verhaalkantoor open.
- Bestaand en aangepast: `interieur_matrix_test` (nieuwe varianten niets te koop), `interieur_dekking_test` (windmolen niet meer "bewust dicht"), `interior_fixtures.mjs` (varianten).
- `node scripts/interieur_landmarks_audit.mjs [--world=<map>]`: de meting op de echte kaart (kerken, benoemde plekken, molens, grote publieke panden met gang); zonder wereld SKIP.

## Niet in beeld gezien

Wel gezien: een headless Chrome-mock (geen Electron, geen echte wereld) met synthetische panden onder de echte namen: een dorpskerk, een kerkje, een kerk op naam, de synagoge, het Academiegebouw, het Stadhuis, de Menkemaborg, een molen, een school, een ziekenhuis en een kantoor met gang, op 1920 x 1080 (lokaal in `.scr/kerken-landmarks-28-11/index.html`, niet in git). **Niet gezien:** de buitenkant van een kerk of het Forum in het echte spel, de deursnede in een echte kerkgevel, het infobordje en de E-prompt in het spel, de molenaar en de bode in beweging, het geluid, het lopen door een gang, en de handgemaakte plannen. De portalsnede in de gevel van een landmark (Academiegebouw) is nog nooit gezien.
