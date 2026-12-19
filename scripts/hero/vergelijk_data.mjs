// De uitkomst van de handmatige vergelijking van de herogebouwen met straatbeelden (Mapillary, CC BY-SA 4.0) en vrije foto's (Wikimedia Commons)
// op 19-12: per gebouw welke beelden bekeken zijn, welke afwijkingen het model had (ernst hoog/midden/laag, zekerheid zeker/vermoed) en wat hersteld is.
// Bron voor docs/hero-vergelijk.html en docs/HERO-VERGELIJK-19-12.md (scripts/hero/vergelijk_rapport.mjs). Geen foto's, geen personen, geen kentekens.
// schema: { model: { bays, floors }, beeld: { bays, floors } } = travee- en verdiepingsaantal waar het aan de beelden af te lezen was (anders weggelaten).
const A = (tekst, ernst, zeker, status, na = '') => ({ tekst, ernst, zeker, status, na });
export const HERO_VERGELIJK = [
  { slug: 'martinitoren', naam: 'Martinitoren', beelden: { mapillary: 7, commons: 3, kanten: 'zuid, west, noord, oost; straatniveau op 27 tot 83 m' }, afwijkingen: [
    A('Schacht boven de onderbouw is natuursteen (grijsbruin zandsteen); het model had overal baksteen', 'hoog', 'zeker', 'hersteld', 'baksteen tot 27 m, daarboven natuursteen'),
    A('De klokken zitten hoog (ca. 56 tot 67 m, onder de omloop); het model had ze op 41 m', 'hoog', 'zeker', 'hersteld', 'op 56 m; de precieze hoogte is vermoed (plus of min 5 m)'),
    A('Lantaarn en spits zijn groen koper met een gouden bekroning; het model had lood en steen en een piramidespits van 15 m', 'midden', 'zeker', 'hersteld', 'koper in kleur; omloop 62 m, lantaarn 72 tot 82 m, spits tot 95 m'),
    A('De open kroon boven de bol (gouden kroonwerk)', 'laag', 'zeker', 'open'),
    A('Vierkante schacht in drie delen en de verhouding hoogte tot breedte (ca. 5)', 'laag', 'zeker', 'geen afwijking'),
  ], schema: { model: { bays: 2, floors: 3 }, beeld: { bays: 2, floors: 3 } } },
  { slug: 'martinikerk', naam: 'Martinikerk', beelden: { mapillary: 4, commons: 3, kanten: 'noord, west, zuid; plein en straat' }, afwijkingen: [
    A('Er is geen vieringtorentje (flèche) op de kerk; het model had er een in koper (en daarmee 40 m)', 'hoog', 'zeker', 'hersteld', 'weg; nokhoogte nu 29 m (geschat uit de verhouding met de Martinitoren ernaast, vermoed)'),
    A('Elke travee van de zijgevel eindigt in een puntgevel met een steenrand; het model had een doorlopend dak', 'midden', 'zeker', 'hersteld', 'puntgevel per travee (6,5 m hoog)'),
    A('Brede vensters met tracering; het model heeft smalle spleten', 'midden', 'zeker', 'open'),
    A('Steil leien dak met kleine dakkapellen en schoorstenen', 'laag', 'vermoed', 'open'),
  ], schema: { model: { bays: 5, floors: 1 }, beeld: { bays: 5, floors: 1 } } },
  { slug: 'goudkantoor', naam: 'Goudkantoor', beelden: { mapillary: 4, commons: 3, kanten: 'voorgevel van dichtbij; zij- en achterkant niet bruikbaar' }, afwijkingen: [
    A('Twee verdiepingen brede, geroede vensters in drie traveeen (venster, portaal, venster); het model had drie verdiepingen smalle vensters', 'hoog', 'zeker', 'hersteld', 'twee verdiepingen, drie traveeen, natuurstenen omlijsting'),
    A('Portaal met natuurstenen omlijsting, trap en wapenkartouche', 'midden', 'zeker', 'hersteld', 'omlijsting, deur, trap en kartouche als blok; beeldhouwwerk niet'),
    A('Rode luiken naast de vensters', 'laag', 'zeker', 'hersteld'),
    A('Lantaarn op het dak en dakkapellen', 'laag', 'vermoed', 'open'),
  ], schema: { model: { bays: 3, floors: 2 }, beeld: { bays: 3, floors: 2 } } },
  { slug: 'stadhuis', naam: 'Stadhuis (Grote Markt)', beelden: { mapillary: 3, commons: 3, kanten: 'voor (markt)' }, afwijkingen: [
    A('Baksteen met lichte pilasters; het model was wit stucwerk', 'hoog', 'zeker', 'hersteld', 'baksteen, lichte pilasters en kroonlijst'),
    A('Portiek met vier zuilen; het model had er zes', 'hoog', 'zeker', 'hersteld', 'vier zuilen, timpaan met klok'),
    A('Er is geen koepel; het model had een koperen koepel', 'hoog', 'zeker', 'hersteld', 'weg; twee schoorstenen en een weervaan'),
    A('Twee verdiepingen vensters; het model had er drie', 'midden', 'zeker', 'hersteld'),
    A('Rustica van het souterrain, dakkapellen op het leien dak', 'laag', 'vermoed', 'open'),
  ], schema: { model: { bays: 12, floors: 2 }, beeld: { bays: 9, floors: 2 } } },
  { slug: 'hoofdstation', naam: 'Hoofdstation', beelden: { mapillary: 4, commons: 0, kanten: 'alleen van ver en schuin; geen bruikbare gevel' }, afwijkingen: [
    A('Niet te beoordelen: de straatbeelden tonen het gebouw te klein en half verborgen, de categorie op Commons gaf geen foto\'s', 'midden', 'vermoed', 'niet te beoordelen'),
  ] },
  { slug: 'euroborg', naam: 'Euroborg (vier tribunes)', beelden: { mapillary: 13, commons: 3, kanten: 'entree en gevel van dichtbij' }, afwijkingen: [
    A('De gevel is bekleed met verticale bronskleurige lamellen voor donker glas; het model had antraciet', 'midden', 'zeker', 'hersteld', 'kleur bronsbeige; de lamellen als textuur niet'),
    A('Lichtreclame met tekst op de gevel is een merk en blijft weg', 'laag', 'zeker', 'bewust niet'),
    A('Plaats en vorm van de tribunes tegen de BAG-omtrek', 'laag', 'vermoed', 'niet te beoordelen'),
  ] },
  { slug: 'museum', naam: 'Groninger Museum', beelden: { mapillary: 7, commons: 3, kanten: 'west (water), oost' }, afwijkingen: [
    A('De centrale trommel is zilverkleurig staal; het model had een gele trommel van 7 m straal', 'hoog', 'zeker', 'hersteld', 'zilver, straal 14 m, lager'),
    A('Alleen de toren is geel; het model had overal een mix van gekleurde panelen', 'midden', 'zeker', 'hersteld', 'toren geel; bonte panelen alleen in de westhal'),
    A('Het lage oostgebouw is donkere baksteen', 'midden', 'vermoed', 'hersteld'),
    A('Vorm van de dakwiggen en het staalpaviljoen', 'midden', 'vermoed', 'open'),
  ] },
  { slug: 'forum', naam: 'Forum Groningen', beelden: { mapillary: 5, commons: 3, kanten: 'zuid (steeg), noord; een Commons-foto was een interieur en is niet gebruikt' }, afwijkingen: [
    A('De gevel is lichte kalksteen (crème); het model was bruin (gevelkleur uit een steekproef met ramen en schaduw)', 'hoog', 'zeker', 'hersteld', 'kalksteen 0xd2c5ac met twee tinten'),
    A('Onregelmatige blauwe vierkante vensters in het vlak; het model heeft rijen', 'midden', 'vermoed', 'open'),
    A('De omtrek (Jaccard 0,985 tegen de BAG) en de hoogte', 'laag', 'zeker', 'geen afwijking'),
  ] },
  { slug: 'deraakerk', naam: 'Der Aa-kerk', beelden: { mapillary: 4, commons: 3, kanten: 'oost (koor), west (toren)' }, afwijkingen: [
    A('De torentop is een barokke opbouw in okergeel met balustrades en een donkere lantaarn; het model was beige met een groene piramide', 'hoog', 'zeker', 'hersteld', 'twee open achthoekige trappen in oker onder een donkere koepel; lager dan echt omdat de totale hoogte 58 m blijft'),
    A('Het koor is een zeszijdige apsis met steil kegeldak en dakkapellen; het model had een doos', 'midden', 'zeker', 'hersteld'),
    A('Hoogte van de toren boven het schip (65 m genoemd, model 58 m)', 'laag', 'vermoed', 'open'),
  ] },
  { slug: 'peperbus', naam: 'Sint-Jozefkathedraal (Peperbus)', beelden: { mapillary: 3, commons: 3, kanten: 'west en zuidwest' }, afwijkingen: [
    A('De toren is vierkant met een slanke donkere spits; het model had een ronde zestienhoekige toren', 'hoog', 'zeker', 'hersteld', 'vierkante schacht met lancetten, klokkenkamer en een dunne spits; tekst "neoromaans" werd neogotisch'),
    A('Baksteen met lichtere banden (polychroom)', 'midden', 'zeker', 'open'),
    A('De toren staat aan een hoek van de westgevel, niet in het midden', 'midden', 'vermoed', 'open'),
  ] },
  { slug: 'korenbeurs', naam: 'Korenbeurs', beelden: { mapillary: 4, commons: 3, kanten: 'voor en zij (plein)' }, afwijkingen: [
    A('Baksteen met lichte zuilen en rechthoekige vensters; het model was crèmekleurig met ronde vensters en een balustrade', 'hoog', 'zeker', 'hersteld', 'baksteen, vier zuilen, rechthoekige vensters, geen balustrade, sokkel voor een beeld'),
    A('Portiek met vier zuilen en timpaan', 'midden', 'zeker', 'hersteld', 'vier zuilen (waren zes)'),
  ] },
  { slug: 'stadsschouwburg', naam: 'Stadsschouwburg', beelden: { mapillary: 2, commons: 3, kanten: 'voor' }, afwijkingen: [
    A('Crème natuursteen met roze baksteenvlakken; het model was een beige blok', 'hoog', 'zeker', 'hersteld'),
    A('Naar voren stekend middenpaviljoen met hoge boogvensters, geveltop en pinakels; de vleugels zijn lager met balustrade', 'hoog', 'zeker', 'hersteld', 'paviljoen 2,2 m naar voren, 3,8 m boven de kroonlijst, geveltop en twee pinakels'),
    A('Beeldhouwwerk, hoektorentjes en het glazen dak links', 'laag', 'zeker', 'open'),
  ] },
  { slug: 'pakhuis_overijssel', naam: 'Pakhuis Overijssel', beelden: { mapillary: 3, commons: 0, kanten: 'kruising op 30 m; het pakhuis is niet zichtbaar' }, afwijkingen: [
    A('Niet te beoordelen: het pakhuis staat in geen van de beelden', 'midden', 'vermoed', 'niet te beoordelen'),
  ] },
  { slug: 'pakhuis_friesland', naam: 'Pakhuis Friesland', beelden: { mapillary: 3, commons: 0, kanten: 'zoals Pakhuis Overijssel' }, afwijkingen: [
    A('Niet te beoordelen: het pakhuis staat in geen van de beelden', 'midden', 'vermoed', 'niet te beoordelen'),
  ] },
  { slug: 'prinsenhof', naam: 'Prinsenhof (in uitvoering: andere agent)', beelden: { mapillary: 4, commons: 3, kanten: 'alleen de pijplijnscore; niet handmatig bekeken' }, afwijkingen: [A('Wordt herbouwd naar de samengestelde BAG-contour door een andere agent; hier alleen de score van de goedkope pijplijn', 'midden', 'vermoed', 'in uitvoering')] },
  { slug: 'provinciehuis', naam: 'Provinciehuis (in uitvoering: andere agent)', beelden: { mapillary: 4, commons: 3, kanten: 'alleen de pijplijnscore' }, afwijkingen: [A('Zoals Prinsenhof', 'midden', 'vermoed', 'in uitvoering')] },
  { slug: 'academiegebouw', naam: 'Academiegebouw (in uitvoering: andere agent)', beelden: { mapillary: 4, commons: 3, kanten: 'alleen de pijplijnscore' }, afwijkingen: [A('Zoals Prinsenhof', 'midden', 'vermoed', 'in uitvoering')] },
];
