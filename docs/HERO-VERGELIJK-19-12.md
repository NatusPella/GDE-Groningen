# Herogebouwen en kerken vergeleken met straatbeelden (19-12)

Aanleiding (eigenaar, 19-12): "Vergelijk alle herogebouwen maar eens met streetviewdata. De kerken lijken ook nog niet goed." Google Street View is niet toegestaan; als straatbeeld is Mapillary gebruikt (CC BY-SA 4.0, bijdragers van Mapillary), aangevuld met vrije foto's van Wikimedia Commons (CC0, CC BY, CC BY-SA; alleen tijdens de ontwikkeling opgehaald, constitution 4). Er staan geen beelden in git, docs of galerij; gezichten en kentekens zijn door Mapillary vervaagd en komen nergens in de beschrijvingen. Image-id's staan in het logboek buiten git (`data/cache/gebouwvergelijk/<gebouw>/mapillary/meta.json`).

Rapport voor de eigenaar zonder foto's, met feedbackknoppen: [hero-vergelijk.html](hero-vergelijk.html). Kerken: [KERKEN-VERGELIJK.md](KERKEN-VERGELIJK.md). De herbruikbare pijplijn voor alle custom gebouwen: [GEBOUW-BEELDVERGELIJK-19-12.md](GEBOUW-BEELDVERGELIJK-19-12.md). Tests: `node scripts/hero_vergelijk_test.mjs`.

Prinsenhof, Provinciehuis en Academiegebouw worden door een andere agent herbouwd naar hun samengestelde BAG-contour; ze zijn alleen met de pijplijnscore meegenomen ("in uitvoering").

## Per gebouw

| Gebouw | Beelden bekeken (aantal, kanten) | Afwijkingen (hoog / midden / laag) | Hersteld | Onzeker of niet te beoordelen |
| --- | --- | --- | --- | --- |
| Martinitoren | Mapillary 7, Commons 3; zuid, west, noord, oost; straatniveau op 27 tot 83 m | 2 / 1 / 1 | ja: baksteen tot 27 m, daarboven natuursteen; op 56 m; de precieze hoogte is vermoed (plus of min 5 m); koper in kleur; omloop 62 m, lantaarn 72 tot 82 m, spits tot 95 m | De open kroon boven de bol (gouden kroonwerk) (open, zeker) |
| Martinikerk | Mapillary 4, Commons 3; noord, west, zuid; plein en straat | 1 / 2 / 1 | ja: weg; nokhoogte nu 29 m (geschat uit de verhouding met de Martinitoren ernaast, vermoed); puntgevel per travee (6,5 m hoog) | Brede vensters met tracering; het model heeft smalle spleten (open, zeker); Steil leien dak met kleine dakkapellen en schoorstenen (open, vermoed) |
| Goudkantoor | Mapillary 4, Commons 3; voorgevel van dichtbij; zij- en achterkant niet bruikbaar | 1 / 1 / 2 | ja: twee verdiepingen, drie traveeen, natuurstenen omlijsting; omlijsting, deur, trap en kartouche als blok; beeldhouwwerk niet; Rode luiken naast de vensters | Lantaarn op het dak en dakkapellen (open, vermoed) |
| Stadhuis (Grote Markt) | Mapillary 3, Commons 3; voor (markt) | 3 / 1 / 1 | ja: baksteen, lichte pilasters en kroonlijst; vier zuilen, timpaan met klok; weg; twee schoorstenen en een weervaan; Twee verdiepingen vensters; het model had er drie | Rustica van het souterrain, dakkapellen op het leien dak (open, vermoed) |
| Hoofdstation | Mapillary 4, Commons 0; alleen van ver en schuin; geen bruikbare gevel | 0 / 1 / 0 | nee | Niet te beoordelen: de straatbeelden tonen het gebouw te klein en half verborgen, de categorie op Commons gaf geen foto's (niet te beoordelen, vermoed) |
| Euroborg (vier tribunes) | Mapillary 13, Commons 3; entree en gevel van dichtbij | 0 / 1 / 2 | ja: kleur bronsbeige; de lamellen als textuur niet | Plaats en vorm van de tribunes tegen de BAG-omtrek (niet te beoordelen, vermoed) |
| Groninger Museum | Mapillary 7, Commons 3; west (water), oost | 1 / 3 / 0 | ja: zilver, straal 14 m, lager; toren geel; bonte panelen alleen in de westhal; Het lage oostgebouw is donkere baksteen | Vorm van de dakwiggen en het staalpaviljoen (open, vermoed) |
| Forum Groningen | Mapillary 5, Commons 3; zuid (steeg), noord; een Commons-foto was een interieur en is niet gebruikt | 1 / 1 / 0 | ja: kalksteen 0xd2c5ac met twee tinten | Onregelmatige blauwe vierkante vensters in het vlak; het model heeft rijen (open, vermoed) |
| Der Aa-kerk | Mapillary 4, Commons 3; oost (koor), west (toren) | 1 / 1 / 1 | ja: twee open achthoekige trappen in oker onder een donkere koepel; lager dan echt omdat de totale hoogte 58 m blijft; Het koor is een zeszijdige apsis met steil kegeldak en dakkapellen; het model had een doos | Hoogte van de toren boven het schip (65 m genoemd, model 58 m) (open, vermoed) |
| Sint-Jozefkathedraal (Peperbus) | Mapillary 3, Commons 3; west en zuidwest | 1 / 2 / 0 | ja: vierkante schacht met lancetten, klokkenkamer en een dunne spits; tekst "neoromaans" werd neogotisch | Baksteen met lichtere banden (polychroom) (open, zeker); De toren staat aan een hoek van de westgevel, niet in het midden (open, vermoed) |
| Korenbeurs | Mapillary 4, Commons 3; voor en zij (plein) | 1 / 1 / 0 | ja: baksteen, vier zuilen, rechthoekige vensters, geen balustrade, sokkel voor een beeld; vier zuilen (waren zes) | - |
| Stadsschouwburg | Mapillary 2, Commons 3; voor | 2 / 0 / 1 | ja: Crème natuursteen met roze baksteenvlakken; het model was een beige blok; paviljoen 2,2 m naar voren, 3,8 m boven de kroonlijst, geveltop en twee pinakels | Beeldhouwwerk, hoektorentjes en het glazen dak links (open, zeker) |
| Pakhuis Overijssel | Mapillary 3, Commons 0; kruising op 30 m; het pakhuis is niet zichtbaar | 0 / 1 / 0 | nee | Niet te beoordelen: het pakhuis staat in geen van de beelden (niet te beoordelen, vermoed) |
| Pakhuis Friesland | Mapillary 3, Commons 0; zoals Pakhuis Overijssel | 0 / 1 / 0 | nee | Niet te beoordelen: het pakhuis staat in geen van de beelden (niet te beoordelen, vermoed) |
| Prinsenhof (in uitvoering: andere agent) | Mapillary 4, Commons 3; alleen de pijplijnscore; niet handmatig bekeken | 0 / 1 / 0 | nee | Wordt herbouwd naar de samengestelde BAG-contour door een andere agent; hier alleen de score van de goedkope pijplijn (in uitvoering, vermoed) |
| Provinciehuis (in uitvoering: andere agent) | Mapillary 4, Commons 3; alleen de pijplijnscore | 0 / 1 / 0 | nee | Zoals Prinsenhof (in uitvoering, vermoed) |
| Academiegebouw (in uitvoering: andere agent) | Mapillary 4, Commons 3; alleen de pijplijnscore | 0 / 1 / 0 | nee | Zoals Prinsenhof (in uitvoering, vermoed) |

## Afwijkingen in detail

### Martinitoren

- [hoog, zeker] Schacht boven de onderbouw is natuursteen (grijsbruin zandsteen); het model had overal baksteen: **hersteld** (baksteen tot 27 m, daarboven natuursteen)
- [hoog, zeker] De klokken zitten hoog (ca. 56 tot 67 m, onder de omloop); het model had ze op 41 m: **hersteld** (op 56 m; de precieze hoogte is vermoed (plus of min 5 m))
- [midden, zeker] Lantaarn en spits zijn groen koper met een gouden bekroning; het model had lood en steen en een piramidespits van 15 m: **hersteld** (koper in kleur; omloop 62 m, lantaarn 72 tot 82 m, spits tot 95 m)
- [laag, zeker] De open kroon boven de bol (gouden kroonwerk): **open**
- [laag, zeker] Vierkante schacht in drie delen en de verhouding hoogte tot breedte (ca. 5): **geen afwijking**

### Martinikerk

- [hoog, zeker] Er is geen vieringtorentje (flèche) op de kerk; het model had er een in koper (en daarmee 40 m): **hersteld** (weg; nokhoogte nu 29 m (geschat uit de verhouding met de Martinitoren ernaast, vermoed))
- [midden, zeker] Elke travee van de zijgevel eindigt in een puntgevel met een steenrand; het model had een doorlopend dak: **hersteld** (puntgevel per travee (6,5 m hoog))
- [midden, zeker] Brede vensters met tracering; het model heeft smalle spleten: **open**
- [laag, vermoed] Steil leien dak met kleine dakkapellen en schoorstenen: **open**

### Goudkantoor

- [hoog, zeker] Twee verdiepingen brede, geroede vensters in drie traveeen (venster, portaal, venster); het model had drie verdiepingen smalle vensters: **hersteld** (twee verdiepingen, drie traveeen, natuurstenen omlijsting)
- [midden, zeker] Portaal met natuurstenen omlijsting, trap en wapenkartouche: **hersteld** (omlijsting, deur, trap en kartouche als blok; beeldhouwwerk niet)
- [laag, zeker] Rode luiken naast de vensters: **hersteld**
- [laag, vermoed] Lantaarn op het dak en dakkapellen: **open**

### Stadhuis (Grote Markt)

- [hoog, zeker] Baksteen met lichte pilasters; het model was wit stucwerk: **hersteld** (baksteen, lichte pilasters en kroonlijst)
- [hoog, zeker] Portiek met vier zuilen; het model had er zes: **hersteld** (vier zuilen, timpaan met klok)
- [hoog, zeker] Er is geen koepel; het model had een koperen koepel: **hersteld** (weg; twee schoorstenen en een weervaan)
- [midden, zeker] Twee verdiepingen vensters; het model had er drie: **hersteld**
- [laag, vermoed] Rustica van het souterrain, dakkapellen op het leien dak: **open**

### Hoofdstation

- [midden, vermoed] Niet te beoordelen: de straatbeelden tonen het gebouw te klein en half verborgen, de categorie op Commons gaf geen foto's: **niet te beoordelen**

### Euroborg (vier tribunes)

- [midden, zeker] De gevel is bekleed met verticale bronskleurige lamellen voor donker glas; het model had antraciet: **hersteld** (kleur bronsbeige; de lamellen als textuur niet)
- [laag, zeker] Lichtreclame met tekst op de gevel is een merk en blijft weg: **bewust niet**
- [laag, vermoed] Plaats en vorm van de tribunes tegen de BAG-omtrek: **niet te beoordelen**

### Groninger Museum

- [hoog, zeker] De centrale trommel is zilverkleurig staal; het model had een gele trommel van 7 m straal: **hersteld** (zilver, straal 14 m, lager)
- [midden, zeker] Alleen de toren is geel; het model had overal een mix van gekleurde panelen: **hersteld** (toren geel; bonte panelen alleen in de westhal)
- [midden, vermoed] Het lage oostgebouw is donkere baksteen: **hersteld**
- [midden, vermoed] Vorm van de dakwiggen en het staalpaviljoen: **open**

### Forum Groningen

- [hoog, zeker] De gevel is lichte kalksteen (crème); het model was bruin (gevelkleur uit een steekproef met ramen en schaduw): **hersteld** (kalksteen 0xd2c5ac met twee tinten)
- [midden, vermoed] Onregelmatige blauwe vierkante vensters in het vlak; het model heeft rijen: **open**
- [laag, zeker] De omtrek (Jaccard 0,985 tegen de BAG) en de hoogte: **geen afwijking**

### Der Aa-kerk

- [hoog, zeker] De torentop is een barokke opbouw in okergeel met balustrades en een donkere lantaarn; het model was beige met een groene piramide: **hersteld** (twee open achthoekige trappen in oker onder een donkere koepel; lager dan echt omdat de totale hoogte 58 m blijft)
- [midden, zeker] Het koor is een zeszijdige apsis met steil kegeldak en dakkapellen; het model had een doos: **hersteld**
- [laag, vermoed] Hoogte van de toren boven het schip (65 m genoemd, model 58 m): **open**

### Sint-Jozefkathedraal (Peperbus)

- [hoog, zeker] De toren is vierkant met een slanke donkere spits; het model had een ronde zestienhoekige toren: **hersteld** (vierkante schacht met lancetten, klokkenkamer en een dunne spits; tekst "neoromaans" werd neogotisch)
- [midden, zeker] Baksteen met lichtere banden (polychroom): **open**
- [midden, vermoed] De toren staat aan een hoek van de westgevel, niet in het midden: **open**

### Korenbeurs

- [hoog, zeker] Baksteen met lichte zuilen en rechthoekige vensters; het model was crèmekleurig met ronde vensters en een balustrade: **hersteld** (baksteen, vier zuilen, rechthoekige vensters, geen balustrade, sokkel voor een beeld)
- [midden, zeker] Portiek met vier zuilen en timpaan: **hersteld** (vier zuilen (waren zes))

### Stadsschouwburg

- [hoog, zeker] Crème natuursteen met roze baksteenvlakken; het model was een beige blok: **hersteld**
- [hoog, zeker] Naar voren stekend middenpaviljoen met hoge boogvensters, geveltop en pinakels; de vleugels zijn lager met balustrade: **hersteld** (paviljoen 2,2 m naar voren, 3,8 m boven de kroonlijst, geveltop en twee pinakels)
- [laag, zeker] Beeldhouwwerk, hoektorentjes en het glazen dak links: **open**

### Pakhuis Overijssel

- [midden, vermoed] Niet te beoordelen: het pakhuis staat in geen van de beelden: **niet te beoordelen**

### Pakhuis Friesland

- [midden, vermoed] Niet te beoordelen: het pakhuis staat in geen van de beelden: **niet te beoordelen**

### Prinsenhof (in uitvoering: andere agent)

- [midden, vermoed] Wordt herbouwd naar de samengestelde BAG-contour door een andere agent; hier alleen de score van de goedkope pijplijn: **in uitvoering**

### Provinciehuis (in uitvoering: andere agent)

- [midden, vermoed] Zoals Prinsenhof: **in uitvoering**

### Academiegebouw (in uitvoering: andere agent)

- [midden, vermoed] Zoals Prinsenhof: **in uitvoering**

## Plan tegen de BAG-omtrek (Jaccard van het modelplan met de omtrek, 1 m raster)

- Martinitoren: 0.95
- Martinikerk: 0.75
- Goudkantoor: 0.69
- Stadhuis (Grote Markt): 0.81
- Hoofdstation: 0.66
- Euroborg (vier tribunes): 0.84
- Groninger Museum: 0.63
- Forum Groningen: 0.98
- Der Aa-kerk: 0.79
- Sint-Jozefkathedraal (Peperbus): 0.65
- Korenbeurs: 0.79
- Stadsschouwburg: 0.74
- Pakhuis Overijssel: 1.00
- Pakhuis Friesland: 0.75
- Prinsenhof (in uitvoering: andere agent): 0.24
- Provinciehuis (in uitvoering: andere agent): 0.24
- Academiegebouw (in uitvoering: andere agent): 0.33

## Wat in Electron beoordeeld moet worden

Alles hierboven is vastgesteld aan beelden van straatniveau en foto's en getoetst met maten en kleuren in node (software-renderer, vlakke belichting, geen textuur); niets is in het spel zelf gezien. In Electron: de kleur van baksteen, natuursteen, koper en leien bij daglicht en bij avond; de Martinitoren van 300 tot 1.500 m (de lantaarn en spits); het Stadhuis en de Korenbeurs aan de Grote Markt naast de Martinikerk (puntgevels); het middenpaviljoen van de Stadsschouwburg; de Peperbus tegen de skyline; of de trommel van het Museum zilver genoeg leest; en de driehoeken en bouwtijden (geen frame boven 33,3 ms).
