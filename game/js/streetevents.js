// Straatgebeurtenissen (#1316, epic Levende stad): kleine, korte scènes die af en toe ergens in de stad opduiken en weer
// verdwijnen als je wegrijdt. Een straatmuzikant met een open gitaarkoffer, een kraampje op de stoep, een ijscokar met
// een rijtje wachtenden, twee mensen die ruziën over een parkeerplek, een loslopende hond met een baasje erachteraan, een
// fietser met een lekke band en toeristen die de weg kwijt zijn. Satire mag, geweld niet: niemand raakt iemand aan.
//
// Pure regels, Node-safe, zonder wereld, klok of DOM: welke scène waar en wanneer, hoe zeldzaam, hoe lang, wie erbij
// staat en wat ze zeggen. streeteventlive.js zet de scène in de wereld (gewone voetgangers uit pedestrians.js, een hond
// uit wildlife.js), streetevents3d.js tekent de props uit het propregister. Toeval komt van de aanroeper (roll 0..1);
// scripts/streetevents_test.mjs rekent de zeldzaamheid na (een uur vrij spelen geeft er gemiddeld drie tot vijf).
//
// Samen spelen: van de wereld van wie het spel opende. De host kiest en speelt de scène; een gast ziet de figuren via de
// gewone snapshot (plek, richting, tekstballon), de hond in de dierenlijst en de props als tijdelijke rekwisieten
// (coopextra.js registreerRekwisieten). Geen beloning en geen voortgang. Zie docs/COOP-GAST.md, "Levende stad".

export const EVENT = {
  checkEvery: 20,      // s tussen twee kansen op een nieuwe scène
  minGap: 150,         // s na het einde van een scène voordat er een nieuwe kan komen
  chance: 0.06,        // kans per check als alles klopt (gemiddeld bijna 5 min wachten na de minimale pauze)
  firstAfter: 90,      // s na het laden: eerst rustig rondkijken
  spawnMin: 35,        // m van de speler
  spawnMax: 75,
  despawnDist: 110,    // m: verder weg en de scène is voorbij ("verdwijnt als je wegrijdt")
  maxPlayerSpeed: 22,  // m/s: wie over de ring scheurt krijgt geen scène naast de weg
};

// Per soort: uren [van, tot), duur [min, max] s, gewicht, plek ('stoep' | 'plein' | 'park' | 'auto' | 'fietsenrek' | 'bezienswaardigheid'),
// droog (niet bij regen), centrum (alleen in de stad), props (uit het propregister) en de spelers van de scène.
export const EVENT_KINDS = {
  muzikant: {
    nl: 'Straatmuzikant', uren: [10, 22.5], duur: [120, 220], gewicht: 3, plek: 'plein', droog: true, centrum: true,
    props: [{ id: 'gitaarkoffer', dx: 0.9, dy: 0, da: Math.PI / 2 }],
    rollen: [{ rol: 'muzikant', dx: 0, dy: 0, da: 0, pose: 'muziek' }, { rol: 'luisteraar', dx: 3.2, dy: -1.2, da: Math.PI - 0.3, pose: null, kans: 0.7 }, { rol: 'luisteraar', dx: 3.4, dy: 1.0, da: Math.PI + 0.3, pose: 'phone', kans: 0.5 }],
  },
  kraampje: {
    nl: 'Kraampje op de stoep', uren: [10, 18], duur: [150, 260], gewicht: 2, plek: 'stoep', droog: true, centrum: false,
    props: [{ id: 'kraampje', dx: 0, dy: 0, da: 0 }],
    rollen: [{ rol: 'verkoper', dx: -0.75, dy: 0, da: 0, pose: 'vendor' }, { rol: 'klant', dx: 1.3, dy: 0.3, da: Math.PI, pose: null, kans: 0.6 }],
  },
  ijscokar: {
    nl: 'IJscokar', uren: [12, 21], duur: [160, 280], gewicht: 2.5, plek: 'park', droog: true, centrum: false,
    props: [{ id: 'ijscokar', dx: 0, dy: 0, da: 0 }],
    rollen: [{ rol: 'verkoper', dx: -1.05, dy: 0.2, da: 0, pose: 'vendor' }, { rol: 'klant', dx: 1.4, dy: 0, da: Math.PI, pose: null }, { rol: 'klant', dx: 2.3, dy: 0.15, da: Math.PI, pose: 'phone', kans: 0.8 }, { rol: 'klant', dx: 3.2, dy: -0.1, da: Math.PI, pose: null, kans: 0.5 }],
  },
  parkeerruzie: {
    nl: 'Ruzie over een parkeerplek', uren: [8, 20], duur: [60, 110], gewicht: 1.5, plek: 'auto', droog: false, centrum: false,
    props: [],
    rollen: [{ rol: 'bestuurder', dx: 0, dy: -0.9, da: Math.PI / 2, pose: 'angry' }, { rol: 'buurman', dx: 0, dy: -2.3, da: -Math.PI / 2, pose: 'angry' }],
  },
  hond: {
    nl: 'Loslopende hond', uren: [7, 21.5], duur: [45, 80], gewicht: 1.5, plek: 'park', droog: false, centrum: false,
    props: [],
    rollen: [{ rol: 'baasje', dx: 0, dy: 0, da: 0, pose: null }],
    hond: true,
  },
  lekkeband: {
    nl: 'Fietser met een lekke band', uren: [7, 20.5], duur: [60, 120], gewicht: 1.5, plek: 'fietsenrek', droog: false, centrum: false,
    props: [],
    rollen: [{ rol: 'fietser', dx: 0, dy: 0, da: 0, pose: 'crouch' }],
  },
  toeristen: {
    nl: 'Toeristen die de weg kwijt zijn', uren: [9.5, 19], duur: [70, 130], gewicht: 1.5, plek: 'bezienswaardigheid', droog: false, centrum: true,
    props: [],
    rollen: [{ rol: 'toerist', dx: 0, dy: 0, da: 0, pose: 'phone' }, { rol: 'toerist', dx: 0.9, dy: 0.5, da: -2.4, pose: 'talk' }, { rol: 'toerist', dx: 0.7, dy: -0.6, da: 2.6, pose: null, kans: 0.6 }],
  },
  // voetballers op een veldje (#1316): vier paaltjes als doel en vijf spelers die om een bal denken; alleen bestaande rekwisieten en houdingen
  veldvoetbal: {
    nl: 'Voetballers op een veldje', uren: [10, 21], duur: [120, 220], gewicht: 2, plek: 'park', droog: true, centrum: false,
    props: [{ id: 'paaltje', dx: -2.4, dy: -1.2, da: 0 }, { id: 'paaltje', dx: -2.4, dy: 1.2, da: 0 }, { id: 'paaltje', dx: 2.4, dy: -1.2, da: 0 }, { id: 'paaltje', dx: 2.4, dy: 1.2, da: 0 }],
    rollen: [{ rol: 'spits', dx: -1.2, dy: 0.4, da: 0.3, pose: null }, { rol: 'verdediger', dx: 1.0, dy: -0.3, da: Math.PI + 0.3, pose: 'angry' }, { rol: 'keeper', dx: 3.5, dy: 0, da: Math.PI, pose: null }, { rol: 'spelverdeler', dx: -0.2, dy: -1.8, da: 0.5, pose: 'talk' }, { rol: 'wisselspeler', dx: 0.6, dy: 3.2, da: -1.6, pose: 'phone', kans: 0.7 }],
  },
  // acht erbij (#1316, kwaliteitsronde): alleen bestaande houdingen en rekwisieten, zodat gasten ze zonder nieuw bericht zien
  afspraak: {
    nl: 'Te laat voor een afspraak', uren: [8.5, 22], duur: [60, 120], gewicht: 1.5, plek: 'plein', droog: false, centrum: false,
    props: [],
    rollen: [{ rol: 'wachtende', dx: 0, dy: 0, da: 0, pose: 'horloge' }, { rol: 'bellende', dx: 3.1, dy: 0.8, da: Math.PI + 0.4, pose: 'call', kans: 0.7 }],
  },
  selfie: {
    nl: 'Groepje dat een foto maakt', uren: [10, 21], duur: [60, 110], gewicht: 1.5, plek: 'bezienswaardigheid', droog: false, centrum: true,
    props: [],
    rollen: [{ rol: 'fotograaf', dx: 0, dy: 0, da: 0, pose: 'phone' }, { rol: 'vriend', dx: 1.0, dy: 0.7, da: -2.5, pose: 'talk' }, { rol: 'vriend', dx: 1.1, dy: -0.6, da: 2.6, pose: null, kans: 0.7 }],
  },
  portemonnee: {
    nl: 'Sleutels of portemonnee kwijt', uren: [8, 21], duur: [60, 110], gewicht: 1.2, plek: 'stoep', droog: false, centrum: false,
    props: [],
    rollen: [{ rol: 'zoeker', dx: 0, dy: 0, da: 0, pose: 'krabben' }, { rol: 'helper', dx: 1.6, dy: 0.5, da: Math.PI - 0.5, pose: 'talk', kans: 0.8 }],
  },
  buren: {
    nl: 'Buren die een praatje maken', uren: [9, 20.5], duur: [90, 160], gewicht: 2, plek: 'stoep', droog: true, centrum: false,
    props: [],
    rollen: [{ rol: 'buurvrouw', dx: 0, dy: 0, da: 0, pose: 'talk' }, { rol: 'buurman', dx: 1.2, dy: 0.2, da: Math.PI + 0.2, pose: 'talk' }, { rol: 'buurman', dx: 2.4, dy: -0.8, da: Math.PI - 0.5, pose: null, kans: 0.4 }],
  },
  rommelmarkt: {
    nl: 'Rommelmarktje op de stoep', uren: [10, 17], duur: [180, 300], gewicht: 1.5, plek: 'stoep', droog: true, centrum: false,
    props: [{ id: 'kraampje', dx: 0, dy: -1.2, da: 0 }, { id: 'kraampje', dx: 0, dy: 1.2, da: 0 }],
    rollen: [{ rol: 'verkoper', dx: -0.75, dy: -1.2, da: 0, pose: 'vendor' }, { rol: 'verkoper', dx: -0.75, dy: 1.2, da: 0, pose: 'vendor', kans: 0.6 }, { rol: 'snuffelaar', dx: 1.4, dy: -0.9, da: Math.PI, pose: null, kans: 0.8 }, { rol: 'snuffelaar', dx: 1.5, dy: 1.5, da: Math.PI, pose: 'phone', kans: 0.4 }],
  },
  duo: {
    nl: 'Muzikanten als duo', uren: [11, 22], duur: [150, 260], gewicht: 1, plek: 'plein', droog: true, centrum: true,
    props: [{ id: 'gitaarkoffer', dx: 1.0, dy: 0.1, da: Math.PI / 2 }],
    rollen: [{ rol: 'muzikant', dx: 0, dy: 0, da: 0, pose: 'muziek' }, { rol: 'zanger', dx: 0.2, dy: 1.2, da: -0.2, pose: 'talk' }, { rol: 'luisteraar', dx: 3.4, dy: 0.2, da: Math.PI, pose: null, kans: 0.7 }],
  },
  bezorger: {
    nl: 'Bezorger die het adres zoekt', uren: [9, 18.5], duur: [60, 110], gewicht: 1.3, plek: 'stoep', droog: false, centrum: false,
    props: [],
    rollen: [{ rol: 'bezorger', dx: 0, dy: 0, da: 0, pose: 'call' }, { rol: 'voorbijganger', dx: 2.2, dy: 0.7, da: Math.PI - 0.5, pose: 'talk', kans: 0.6 }],
  },
  wachtrij: {
    nl: 'Rij voor de bakker', uren: [8, 12.5], duur: [90, 160], gewicht: 1.2, plek: 'stoep', droog: false, centrum: false,
    props: [],
    rollen: [{ rol: 'klant', dx: 0, dy: 0, da: 0, pose: null }, { rol: 'klant', dx: 0.9, dy: 0, da: 0, pose: 'phone' }, { rol: 'klant', dx: 1.8, dy: 0.05, da: 0, pose: 'talk', kans: 0.8 }, { rol: 'klant', dx: 2.7, dy: 0, da: 0, pose: 'talk', kans: 0.6 }],
  },
  // --- per gebied (#1381 Waddenkust en Lauwersmeer, #1382 Hogeland en Veenkoloniën, #1383 de stad, #1384 Westerkwartier) ---
  // Alleen in hun eigen gebied (gebied: 'kust' | 'hogeland' | 'veen' | 'west' | 'stad', zie gebiedOf), zonder eigennamen: de
  // bijfiguren met een naam komen uit de verhaalstappen, waar hun naam wordt ingeleid. Alleen bestaande houdingen en rekwisieten.
  wadgids: {
    nl: 'Wadgids met een groepje', gebied: 'kust', uren: [9, 16], duur: [90, 150], gewicht: 3, plek: 'plein', droog: true, centrum: false,
    props: [],
    rollen: [{ rol: 'gids', dx: 0, dy: 0, da: 0, pose: 'talk' }, { rol: 'wandelaar', dx: 2.6, dy: -0.9, da: Math.PI - 0.2, pose: null }, { rol: 'wandelaar', dx: 2.8, dy: 0.5, da: Math.PI + 0.1, pose: 'phone', kans: 0.7 }, { rol: 'wandelaar', dx: 3.6, dy: -0.2, da: Math.PI, pose: null, kans: 0.5 }],
  },
  zeehondenkijkers: {
    nl: 'Zeehondenkijkers', gebied: 'kust', uren: [10, 19], duur: [80, 140], gewicht: 3, plek: 'park', droog: false, centrum: false,
    props: [],
    rollen: [{ rol: 'kijker', dx: 0, dy: 0, da: 0, pose: 'phone' }, { rol: 'kijker', dx: 1.0, dy: 0.8, da: 0.1, pose: 'talk' }, { rol: 'kijker', dx: 1.2, dy: -0.8, da: -0.1, pose: null, kans: 0.6 }],
  },
  veerwachters: {
    nl: 'Wachten op de veerboot', gebied: 'kust', uren: [8, 19], duur: [90, 160], gewicht: 2.5, plek: 'stoep', droog: false, centrum: false,
    props: [],
    rollen: [{ rol: 'wachtende', dx: 0, dy: 0, da: 0, pose: 'horloge' }, { rol: 'wachtende', dx: 1.3, dy: 0.3, da: 0.1, pose: 'talk' }, { rol: 'wachtende', dx: 2.2, dy: -0.2, da: 0, pose: null, kans: 0.6 }],
  },
  hekpraatje: {
    nl: 'Praatje over het weer bij het hek', gebied: 'hogeland', uren: [7.5, 19], duur: [90, 170], gewicht: 3, plek: 'stoep', droog: false, centrum: false,
    props: [],
    rollen: [{ rol: 'boer', dx: 0, dy: 0, da: 0, pose: 'talk' }, { rol: 'loonwerker', dx: 1.2, dy: 0.1, da: Math.PI, pose: 'talk' }],
  },
  oogstkraam: {
    nl: 'Kraam met oogst van het land', gebied: 'hogeland', uren: [10, 17.5], duur: [150, 260], gewicht: 2.5, plek: 'stoep', droog: true, centrum: false,
    props: [{ id: 'kraampje', dx: 0, dy: 0, da: 0 }],
    rollen: [{ rol: 'verkoper', dx: -0.75, dy: 0, da: 0, pose: 'vendor' }, { rol: 'klant', dx: 1.3, dy: 0.3, da: Math.PI, pose: null, kans: 0.7 }],
  },
  dijkpicknick: {
    nl: 'Picknick op de dijk', gebied: 'hogeland', uren: [11, 20], duur: [120, 200], gewicht: 2, plek: 'park', droog: true, centrum: false,
    props: [],
    rollen: [{ rol: 'picknicker', dx: 0, dy: 0, da: 0, pose: 'talk' }, { rol: 'picknicker', dx: 1.1, dy: 0.6, da: -2.6, pose: null }, { rol: 'picknicker', dx: 1.0, dy: -0.7, da: 2.6, pose: 'phone', kans: 0.5 }],
  },
  aardappelkraam: {
    nl: 'Aardappelkraam', gebied: 'veen', uren: [9, 17], duur: [150, 260], gewicht: 3, plek: 'stoep', droog: true, centrum: false,
    props: [{ id: 'kraampje', dx: 0, dy: 0, da: 0 }],
    rollen: [{ rol: 'verkoper', dx: -0.75, dy: 0, da: 0, pose: 'vendor' }, { rol: 'klant', dx: 1.3, dy: -0.2, da: Math.PI, pose: 'talk', kans: 0.7 }],
  },
  schuitwachters: {
    nl: 'Kijkers langs het kanaal', gebied: 'veen', uren: [9, 20], duur: [80, 140], gewicht: 2.5, plek: 'stoep', droog: false, centrum: false,
    props: [],
    rollen: [{ rol: 'kijker', dx: 0, dy: 0, da: 0, pose: 'phone' }, { rol: 'kijker', dx: 1.2, dy: 0.2, da: 0.1, pose: 'talk' }, { rol: 'kijker', dx: 2.3, dy: -0.3, da: 0, pose: null, kans: 0.6 }],
  },
  brugwachters: {
    nl: 'Brugwachter met wachtende fietsers', gebied: 'veen', uren: [8, 20], duur: [80, 140], gewicht: 2.5, plek: 'stoep', droog: false, centrum: false,
    props: [],
    rollen: [{ rol: 'brugwachter', dx: 0, dy: 0, da: 0, pose: 'talk' }, { rol: 'fietser', dx: 1.4, dy: 0.4, da: Math.PI, pose: 'horloge' }, { rol: 'fietser', dx: 2.1, dy: -0.4, da: Math.PI, pose: null, kans: 0.7 }],
  },
  dorpsdichter: {
    nl: 'Dorpsdichter met luisteraars', gebied: 'west', uren: [10, 20], duur: [100, 170], gewicht: 3, plek: 'plein', droog: true, centrum: false,
    props: [],
    rollen: [{ rol: 'dichter', dx: 0, dy: 0, da: 0, pose: 'talk' }, { rol: 'luisteraar', dx: 3.0, dy: -0.8, da: Math.PI - 0.2, pose: null }, { rol: 'luisteraar', dx: 3.2, dy: 0.8, da: Math.PI + 0.2, pose: null, kans: 0.7 }],
  },
  heemkundige: {
    nl: 'Heemkundige bij een oud pand', gebied: 'west', uren: [10, 18], duur: [90, 150], gewicht: 2.5, plek: 'bezienswaardigheid', droog: false, centrum: false,
    props: [],
    rollen: [{ rol: 'heemkundige', dx: 0, dy: 0, da: 0, pose: 'talk' }, { rol: 'luisteraar', dx: 2.2, dy: -0.6, da: Math.PI - 0.2, pose: null }, { rol: 'luisteraar', dx: 2.4, dy: 0.7, da: Math.PI + 0.3, pose: 'phone', kans: 0.6 }],
  },
  pannenkoekenkraam: {
    nl: 'Pannenkoekenkraam', gebied: 'west', uren: [11, 19], duur: [150, 260], gewicht: 2.5, plek: 'stoep', droog: true, centrum: false,
    props: [{ id: 'kraampje', dx: 0, dy: 0, da: 0 }],
    rollen: [{ rol: 'verkoper', dx: -0.75, dy: 0, da: 0, pose: 'vendor' }, { rol: 'klant', dx: 1.3, dy: 0.3, da: Math.PI, pose: null, kans: 0.7 }],
  },
  rotondepraatje: {
    nl: 'Gewijde discussie over een rotonde', gebied: 'west', uren: [8, 21], duur: [70, 130], gewicht: 2, plek: 'stoep', droog: false, centrum: false,
    props: [],
    rollen: [{ rol: 'dorpeling', dx: 0, dy: 0, da: 0, pose: 'angry' }, { rol: 'dorpeling', dx: 1.3, dy: 0.1, da: Math.PI, pose: 'talk' }],
  },
  fietsenmaker: {
    nl: 'Fietsenmaker met een filosofie', gebied: 'stad', uren: [9, 18], duur: [90, 160], gewicht: 3, plek: 'fietsenrek', droog: false, centrum: true,
    props: [],
    rollen: [{ rol: 'fietsenmaker', dx: 0, dy: 0, da: 0, pose: 'crouch' }, { rol: 'klant', dx: 1.3, dy: 0.8, da: Math.PI + 0.4, pose: 'talk', kans: 0.8 }],
  },
  borrelcommissie: {
    nl: 'Borrelcommissie met een plan', gebied: 'stad', uren: [13, 22], duur: [90, 170], gewicht: 2.5, plek: 'plein', droog: true, centrum: true,
    props: [],
    rollen: [{ rol: 'voorzitter', dx: 0, dy: 0, da: 0, pose: 'talk' }, { rol: 'lid', dx: 1.2, dy: 0.7, da: -2.6, pose: null }, { rol: 'lid', dx: 1.1, dy: -0.8, da: 2.7, pose: 'phone' }],
  },
  marktkoopman: {
    nl: 'Marktkoopman die alles weet', gebied: 'stad', uren: [9, 17], duur: [150, 260], gewicht: 3, plek: 'stoep', droog: true, centrum: true,
    props: [{ id: 'kraampje', dx: 0, dy: 0, da: 0 }],
    rollen: [{ rol: 'koopman', dx: -0.75, dy: 0, da: 0, pose: 'vendor' }, { rol: 'klant', dx: 1.3, dy: 0.3, da: Math.PI, pose: 'talk', kans: 0.7 }],
  },

  // --- weer en weekdag (#1316, 44 soorten): bij regen (regen: true) schuilen mensen, in het weekend (weekend: true) is het drukker op straat ---
  schuilen: {
    nl: 'Schuilen voor een bui', regen: true, uren: [8, 22], duur: [60, 120], gewicht: 3, plek: 'stoep', droog: false, centrum: false,
    props: [],
    rollen: [{ rol: 'schuiler', dx: 0, dy: 0, da: 0, pose: 'phone' }, { rol: 'schuiler', dx: 1.0, dy: 0.2, da: Math.PI - 0.3, pose: 'horloge' }, { rol: 'schuiler', dx: 1.9, dy: -0.1, da: Math.PI, pose: 'talk', kans: 0.6 }],
  },
  regenfietsers: {
    nl: 'Fietsers in regenpak bij het stoplicht', regen: true, uren: [7, 21], duur: [50, 90], gewicht: 2, plek: 'stoep', droog: false, centrum: false,
    props: [],
    rollen: [{ rol: 'fietser', dx: 0, dy: 0, da: 0, pose: 'horloge' }, { rol: 'fietser', dx: 1.1, dy: 0.1, da: 0.1, pose: 'angry', kans: 0.8 }],
  },
  plasmeters: {
    nl: 'Wie meet hoe diep die plas is', regen: true, uren: [9, 20], duur: [50, 100], gewicht: 1.5, plek: 'stoep', droog: false, centrum: false,
    props: [],
    rollen: [{ rol: 'meter', dx: 0, dy: 0, da: 0, pose: 'crouch' }, { rol: 'kijker', dx: 1.6, dy: 0.3, da: Math.PI + 0.3, pose: 'talk', kans: 0.8 }],
  },
  krantenlezer: {
    nl: 'Man met een krant en een mening', uren: [7, 11.5], duur: [90, 160], gewicht: 2, plek: 'stoep', droog: true, centrum: false,
    props: [],
    rollen: [{ rol: 'lezer', dx: 0, dy: 0, da: 0, pose: 'krabben' }, { rol: 'buurman', dx: 1.5, dy: 0.2, da: Math.PI - 0.2, pose: 'talk', kans: 0.6 }],
  },
  bakfietsouders: {
    nl: 'Studenten met bakfietsen bij de faculteit', uren: [8, 9.5], duur: [60, 100], gewicht: 2.5, plek: 'stoep', droog: false, centrum: false,
    props: [],
    rollen: [{ rol: 'ouder', dx: 0, dy: 0, da: 0, pose: 'talk' }, { rol: 'ouder', dx: 1.1, dy: 0.3, da: Math.PI - 0.3, pose: 'horloge' }, { rol: 'ouder', dx: 2.1, dy: -0.2, da: Math.PI, pose: 'phone', kans: 0.7 }],
  },
  verhuizers: {
    nl: 'Verhuizers met een bank die niet past', weekend: true, uren: [9, 17], duur: [100, 180], gewicht: 2, plek: 'stoep', droog: true, centrum: false,
    props: [],
    rollen: [{ rol: 'verhuizer', dx: 0, dy: 0, da: 0, pose: 'angry' }, { rol: 'verhuizer', dx: 1.8, dy: 0.2, da: Math.PI, pose: 'talk' }, { rol: 'buurvrouw', dx: 3.2, dy: -1.2, da: Math.PI - 0.4, pose: 'phone', kans: 0.6 }],
  },
  straatquiz: {
    nl: 'Straatquiz met een microfoon', weekend: true, uren: [12, 19], duur: [110, 190], gewicht: 1.5, plek: 'plein', droog: true, centrum: true,
    props: [],
    rollen: [{ rol: 'quizmaster', dx: 0, dy: 0, da: 0, pose: 'talk' }, { rol: 'deelnemer', dx: 2.5, dy: -0.8, da: Math.PI - 0.2, pose: null }, { rol: 'deelnemer', dx: 2.7, dy: 0.8, da: Math.PI + 0.2, pose: 'horloge', kans: 0.8 }],
  },
  fotoshoot: {
    nl: 'Fotoshoot met te veel hulp', uren: [10, 19], duur: [80, 140], gewicht: 1.5, plek: 'bezienswaardigheid', droog: true, centrum: true,
    props: [],
    rollen: [{ rol: 'fotograaf', dx: 0, dy: 0, da: 0, pose: 'phone' }, { rol: 'model', dx: 3.0, dy: 0, da: Math.PI, pose: null }, { rol: 'assistent', dx: 1.0, dy: 1.4, da: -1.2, pose: 'talk', kans: 0.8 }],
  },
  bruiloftsfoto: {
    nl: 'Bruiloftsfoto bij de toren', weekend: true, uren: [11, 17], duur: [100, 170], gewicht: 1.2, plek: 'bezienswaardigheid', droog: true, centrum: true,
    props: [],
    rollen: [{ rol: 'fotograaf', dx: 0, dy: 0, da: 0, pose: 'phone' }, { rol: 'bruid', dx: 3.4, dy: -0.4, da: Math.PI, pose: null }, { rol: 'bruidegom', dx: 3.4, dy: 0.6, da: Math.PI, pose: null }, { rol: 'gast', dx: 1.5, dy: 2.0, da: -1.6, pose: 'talk', kans: 0.7 }],
  },
  fietsruzie: {
    nl: 'Wie heeft mijn fiets verplaatst', uren: [8, 22], duur: [50, 100], gewicht: 1.3, plek: 'fietsenrek', droog: false, centrum: true,
    props: [],
    rollen: [{ rol: 'eigenaar', dx: 0, dy: 0, da: 0, pose: 'angry' }, { rol: 'passant', dx: 1.6, dy: 0.4, da: Math.PI - 0.5, pose: 'talk', kans: 0.8 }],
  },
  eendenvoerders: {
    nl: 'Eendenvoerders bij de vijver', uren: [10, 19], duur: [90, 160], gewicht: 2, plek: 'park', droog: true, centrum: false,
    props: [],
    rollen: [{ rol: 'voerder', dx: 0, dy: 0, da: 0, pose: 'crouch' }, { rol: 'voerder', dx: 1.5, dy: 0.5, da: 0.2, pose: 'talk', kans: 0.8 }],
  },
  schaakspelers: {
    nl: 'Schaakspelers op een bankje', uren: [10, 20], duur: [140, 240], gewicht: 1.8, plek: 'park', droog: true, centrum: false,
    props: [],
    rollen: [{ rol: 'speler', dx: 0, dy: 0, da: 0, pose: 'krabben' }, { rol: 'speler', dx: 0, dy: 1.0, da: -Math.PI / 2, pose: 'talk' }, { rol: 'kijker', dx: 1.4, dy: 0.5, da: Math.PI - 1.2, pose: null, kans: 0.7 }],
  },
  yogagroepje: {
    nl: 'Yoga in het park', uren: [6.5, 10], duur: [100, 170], gewicht: 1.5, plek: 'park', droog: true, centrum: false,
    props: [],
    rollen: [{ rol: 'docent', dx: 0, dy: 0, da: 0, pose: 'talk' }, { rol: 'deelnemer', dx: 2.0, dy: -1.0, da: Math.PI, pose: 'crouch' }, { rol: 'deelnemer', dx: 2.2, dy: 0.9, da: Math.PI, pose: 'crouch', kans: 0.8 }],
  },
  autowasser: {
    nl: 'Buurman die zijn auto wast', weekend: true, uren: [9, 17], duur: [90, 150], gewicht: 1.5, plek: 'auto', droog: true, centrum: false,
    props: [],
    rollen: [{ rol: 'wasser', dx: 0, dy: -0.9, da: Math.PI / 2, pose: 'crouch' }, { rol: 'buurvrouw', dx: 0, dy: -2.8, da: -Math.PI / 2, pose: 'talk', kans: 0.7 }],
  },
  busstop: {
    nl: 'Wachten op een bus die laat is', uren: [6, 23], duur: [60, 120], gewicht: 2.5, plek: 'stoep', droog: false, centrum: false,
    props: [],
    rollen: [{ rol: 'wachtende', dx: 0, dy: 0, da: 0, pose: 'horloge' }, { rol: 'wachtende', dx: 1.0, dy: 0.1, da: 0, pose: 'phone' }, { rol: 'wachtende', dx: 2.0, dy: -0.1, da: 0, pose: 'talk', kans: 0.6 }],
  },
  avondwandelaars: {
    nl: 'Avondwandelaars met een hond', uren: [19.5, 23.5], duur: [60, 110], gewicht: 2, plek: 'park', droog: true, centrum: false,
    props: [],
    rollen: [{ rol: 'wandelaar', dx: 0, dy: 0, da: 0, pose: 'talk' }, { rol: 'wandelaar', dx: 1.1, dy: 0.1, da: 0.1, pose: null }],
  },
  fietstoeristen: {
    nl: 'Fietstoeristen met een kaart op zijn kop', uren: [10, 18], duur: [70, 120], gewicht: 1.8, plek: 'bezienswaardigheid', droog: true, centrum: false,
    props: [],
    rollen: [{ rol: 'toerist', dx: 0, dy: 0, da: 0, pose: 'horloge' }, { rol: 'toerist', dx: 1.0, dy: 0.5, da: -2.4, pose: 'talk' }],
  },
};
export const EVENT_IDS = Object.keys(EVENT_KINDS);

// Wat ze zeggen (tekstballonnen, Nederlands, af en toe een Gronings woord). Per soort, per rol.
export const EVENT_LINES = {
  muzikant: { muzikant: ['Een muntje voor de muziek?', 'Deze is voor Grunn!', 'Verzoeknummers? Ik ken er drie.', 'Zing maar mee, hoor!', 'Dank je wel, mooi mens!'] },
  kraampje: { verkoper: ['Verse limonade, één euro!', 'Boeken, drie voor een tientje!', 'Alles moet weg, behalve de tafel!', 'Zelf geplukt, die aardbeien!'] },
  ijscokar: { verkoper: ['Wie wil er een ijsje?', 'Aardbei is op, sorry!', 'Twee bollen, met of zonder slagroom?', 'Niet duwen, er is genoeg!'], klant: ['Hoe lang duurt het nog?', 'Ik neem gewoon vanille.'] },
  parkeerruzie: {
    bestuurder: ['Dit was míjn plek!', 'Ik stond hier al tien minuten te wachten!', 'Ik heb hier de hele ochtend voor gedraaid!'],
    buurman: ['Er staat geen naam op, hè!', 'Dan had je maar sneller moeten zijn!', 'Ik bel de wijkagent, hoor!'],
  },
  hond: { baasje: ['Bello! Hier!', 'Hij doet niks, hoor!', 'Bello, kom nou!', 'Wie heeft de riem losgelaten? O, ik.'] },
  lekkeband: { fietser: ['Alweer lek!', 'Wie heeft hier glas laten liggen?', 'Nou loop ik dus naar huis.', 'Heeft iemand een plakset?'] },
  afspraak: { wachtende: ['Hij zou er om tien over zijn.', 'Waar blijft ze nou?', 'Zeg maar niks, ik ben al vijf minuten te laat.'], bellende: ['Ik sta er bijna, echt waar!', 'Ik ben er over twee minuten.'] },
  selfie: { fotograaf: ['Iedereen dichter bij elkaar!', 'Nog één, die was scheef.', 'Ik heb er zeven, kies maar.'], vriend: ['Mijn goeie kant, hè!', 'Is de toren er ook goed op?'] },
  portemonnee: { zoeker: ['Ik had ze net nog!', 'In welke zak zat dat ding?', 'Even rustig denken.'], helper: ['Zit het niet in je jaszak?', 'Wanneer had je ze voor het laatst?'] },
  buren: { buurvrouw: ['Ze hebben je tuinhek weer geverfd, hè?', 'Wat een zomer, hè!', 'Hoe gaat het met je moeder?'], buurman: ['Het is weer een mooie dag.', 'Zeg dat wel, het blijft gewoon mooi.'] },
  rommelmarkt: { verkoper: ['Alles een euro, de rest ook!', 'Dit is nog van mijn oma geweest.', 'Mooi servies, bijna heel.'], snuffelaar: ['Wat wil je hiervoor hebben?', 'Doe maar twee voor één.'] },
  duo: { muzikant: ['Deze kennen jullie allemaal!', 'Een muntje voor de muziek?'], zanger: ['Zing maar mee!', 'Laat die toren maar trillen!', 'Nog één, daarna pauze.'] },
  bezorger: { bezorger: ['Nummer 14? Hier is er maar 12.', 'Waar zit die brievenbus nou?', 'Dat is een pakje voor de buren.'], voorbijganger: ['Dat is er verderop, hoor.', 'Ik denk de volgende straat.'] },
  wachtrij: { klant: ['Is er nog tompouce?', 'Een half brood, graag.', 'Ik sta hier al tien minuten.', 'De croissants zijn bijna op!'] },
  wadgids: { gids: ['Laarzen aan en blijf bij de groep!', 'Het wad is hier sterker dan jij, hoor.', 'Let op de vloed: die komt sneller dan je denkt.'], wandelaar: ['Waar zijn de zeehonden?', 'Dit is nog nat, hè?'] },
  zeehondenkijkers: { kijker: ['Daar ligt er een, op die zandbank!', 'Die kijkt me recht aan.', 'Stil, straks duikt hij weg.', 'Ik zie alleen een steen.'] },
  veerwachters: { wachtende: ['Hij zou er om half al zijn.', 'Altijd zomer, behalve voor de veerdienst.', 'Zou hij er al aankomen?'] },
  hekpraatje: { boer: ['Het wordt een beetje druilerig, dus storm.', 'Ik denk dat het morgen droog blijft.', 'Zo mooi weer, dat kan nooit lang duren.'], loonwerker: ['Mijn trekker heeft een naam, hoor.', 'Ze zeggen: morgen oogsten. Zeggen ze elk jaar.'] },
  oogstkraam: { verkoper: ['Verse bieten, zo van het land!', 'Pompoenen, drie voor een tientje!', 'Zelf geplukt, de bonen.'], klant: ['Zijn dit de grootste?', 'Doe maar een kilo.'] },
  veldvoetbal: { spits: ['Geef hem hier!', 'Vrij, ik sta vrij!', 'Die was bijna goed.'], verdediger: ['Hands!', 'Dat was nooit buitenspel.', 'Scheids, zeg eens wat!'], keeper: ['Kom maar op!', 'Ik had hem, echt.'], spelverdeler: ['Rustig opbouwen, mensen.', 'Links, links!'], wisselspeler: ['Mag ik nu erin?', 'Mijn benen doen het nog.'] },
  dijkpicknick: { picknicker: ['Wie heeft de komkommer meegenomen?', 'Daar vliegt een vlieger!', 'Het waait heerlijk hier.'] },
  aardappelkraam: { verkoper: ['Aardappels, vandaag van het land!', 'Zakken van tien, ook per kilo!', 'Handelen mag, ik ben toch te goedkoop.'], klant: ['Zijn dit kruimige?', 'Mijn schoonmoeder wil vastkokende.'] },
  brugwachters: { brugwachter: ['Hij gaat zo open, geduld!', 'Eén schip, dan jullie.', 'De brug houdt van een beetje rust.'], fietser: ['Ik kom te laat!', 'Is dit nou echt nodig?'] },
  schuitwachters: { kijker: ['Daar komt de eerste schuit!', 'Die blijft vast lang drijven.', 'Wie wint de parade?'] },
  dorpsdichter: { dichter: ['Een dorp, een kerk, een koe, een knoop.', 'Ik rijm alles, ook als het niets betekent.', 'De wolk, de wind, het wiel, wat een gevoel!'], luisteraar: ['Mooi! Wat betekent het?', 'Doe die van de koe nog eens.'] },
  heemkundige: { heemkundige: ['In deze bocht stond vroeger een herberg.', 'Elke steen hier heeft een verhaal.', 'Dit pand is ouder dan het dorp zelf, ongeveer.'], luisteraar: ['Echt waar?', 'Is er ook een quiz?'] },
  pannenkoekenkraam: { verkoper: ['Pannenkoeken met spek, de koeken van het land!', 'Met stroop of met suiker?', 'Een rond verhaal, dat is mijn pannenkoek.'], klant: ['Eén met spek, graag.', 'Heb je ook appel?'] },
  rotondepraatje: { dorpeling: ['Het is een rotonde, geen kruispunt!', 'Wij noemen hem de Kwakel, hoor.', 'Mijn opa noemde hem anders.'] },
  fietsenmaker: { fietsenmaker: ['Een fiets is een gedachte op twee wielen.', 'Aan de band ligt het niet, aan de bedoeling wel.', 'Alles wat lekt, wil ook weer gevuld worden.'], klant: ['Kan het vandaag nog?', 'Wat zeg je nu?'] },
  borrelcommissie: { voorzitter: ['Agendapunt een: de borrel van vrijdag.', 'Wij zijn een serieuze commissie, hoor.', 'De notulen van de vorige borrel zijn zoek.'], lid: ['Ik zet het in het draaiboek.', 'Kunnen we dit niet gewoon een borrel noemen?'] },
  marktkoopman: { koopman: ['Ik weet alles, maar ik zeg niks.', 'Kijk, dat is nou kwaliteit!', 'Het weer? Dat hangt ervan af, hè.'], klant: ['Wat is de prijs?', 'Mag het ietsje minder?'] },
  schuilen: { schuiler: ['Het houdt zo wel op.', 'Dit zou droog blijven, zeiden ze.', 'Mijn paraplu ligt thuis, natuurlijk.'] },
  regenfietsers: { fietser: ['Zomerbui, hè.', 'Dit is geen regen, dit is een fietsbeproeiing.', 'Nog even en het is weer droog.'] },
  plasmeters: { meter: ['Dit is minstens twee centimeter.', 'Een meter hebben we nog niet nodig.'], kijker: ['Zal ik een liniaal halen?', 'Ik spring er wel overheen.'] },
  krantenlezer: { lezer: ['Daar staat weer niks in over mijn straat.', 'Lees dit eens, ongelooflijk.', 'Ze schrijven dat het droog blijft. Raad eens.'], buurman: ['Ik lees hem morgen wel.', 'Ze schrijven altijd hetzelfde.'] },
  bakfietsouders: { ouder: ['Heb je je gymtas bij je?', 'Nog vijf minuten, dan gaat de bel.', 'Wie heeft mijn bakfiets gezien? O, hier.'] },
  verhuizers: { verhuizer: ['Links! Nee, jouw links!', 'Die bank paste vorige week nog.', 'Even draaien, nog een beetje.'], buurvrouw: ['Zal ik de deur vasthouden?', 'Dat past nooit door die gang.'] },
  straatquiz: { quizmaster: ['Vraag drie: hoe heet de lange toren?', 'Het goede antwoord is nee. Nee, wacht, ja.', 'Geen telefoons, jullie!'], deelnemer: ['Mag ik de hoofdstad nog een keer horen?', 'Ik zeg: Groningen.'] },
  fotoshoot: { fotograaf: ['Iets meer naar links, nee, terug.', 'Prachtig! Nog één, met meer gevoel.'], model: ['Is dit mijn goede kant?', 'Ik sta al vijf minuten te lachen.'], assistent: ['Ik hou de reflector vast.', 'De zon is weg, wacht even.'] },
  bruiloftsfoto: { fotograaf: ['Iedereen kijkt naar mij, ja?', 'Nog een met de toren erachter.'], bruid: ['Zit mijn sluier goed?', 'Ik ben al drie keer getrouwd op deze foto.'], bruidegom: ['Hoe lang duurt dit nog?', 'Lachen, zegt hij.'], gast: ['Wat een prachtig stel.', 'Wanneer is de taart?'] },
  fietsruzie: { eigenaar: ['Hier stond mijn fiets, honderd procent zeker!', 'Wie zet er nou een fiets op mijn plek?'], passant: ['Ik zag hem hier niet staan, hoor.', 'Misschien had je een andere rek.'] },
  eendenvoerders: { voerder: ['Niet te veel brood, zegt de gemeente.', 'Die ene heeft al drie keer gehad.'] },
  schaakspelers: { speler: ['Jouw beurt. Al tien minuten.', 'Ik zie wat je van plan bent.', 'Niet meelezen, jij.'], kijker: ['Neem de paard!', 'Ik zou de toren laten staan.'] },
  yogagroepje: { docent: ['Adem in, adem uit, en laat het gaan.', 'Voel je voeten in het gras.', 'Nog één keer, en dan thee.'], deelnemer: ['Mijn knie kraakt.', 'Dit voelt zo goed.'] },
  autowasser: { wasser: ['Elke zaterdag, zonder uitzondering.', 'Er zit nog een vlekje.', 'Die lak is zo glad als een spiegel.'], buurvrouw: ['Mooi, hoor, die glans.', 'Doe de mijne ook maar even.'] },
  busstop: { wachtende: ['Hij komt altijd net niet.', 'Volgens de app is hij er over twee minuten.', 'Ik loop wel.'] },
  avondwandelaars: { wandelaar: ['Wat een prachtige avond.', 'Kijk, de lucht kleurt.', 'Hij moet nog even plassen.'] },
  fietstoeristen: { toerist: ['Is dit de knooppuntroute?', 'Volgens de kaart is dit de Hoge Der A.', 'We zijn al twee keer langsgekomen.'] },
  toeristen: { toerist: ['Waar is die toren nou?', 'Volgens de kaart staan we in het water.', 'Is dit nog Groningen?', 'Even een foto, iedereen lachen!'] },
};

// Het gebied van een plek voor de gebiedsscènes: de streek (regioleven.js streekAt) en of de speler in de stad is.
// streek: het id van een streek of null; -> 'stad' | 'kust' | 'hogeland' | 'veen' | 'west' | null
const GEBIED_VAN_STREEK = { lauwerskust: 'kust', hogeland: 'hogeland', hunsingo: 'hogeland', eemsdelta: 'hogeland', veenkolonien: 'veen', oldambt: 'veen', westerwolde: 'veen', westerkwartier: 'west' };
export const GEBIEDEN = ['stad', 'kust', 'hogeland', 'veen', 'west'];
export function gebiedOf(streek, inCity) {
  if (inCity) return 'stad';
  return (streek && GEBIED_VAN_STREEK[streek]) || null;
}

const normHour = (h) => (Number.isFinite(h) ? ((h % 24) + 24) % 24 : 12);
const inHours = (h, [a, b]) => { const x = normHour(h); return a <= b ? x >= a && x < b : x >= a || x < b; };

// Mag er nu een nieuwe scène beginnen? st: { lastEndAt, active }, ctx: { playerSpeed, busy }.
export function mayStart(st, now, ctx = {}) {
  if (st.active) return false;
  if (now < EVENT.firstAfter) return false;
  if (now - (st.lastEndAt ?? -Infinity) < EVENT.minGap) return false;
  if (ctx.busy) return false;
  if ((ctx.playerSpeed || 0) > EVENT.maxPlayerSpeed) return false;
  return true;
}

// De kans van deze check (roll 0..1 van de aanroeper).
export const rollsStart = (roll) => roll < EVENT.chance;

// Welke soort past nu? ctx: { hour, wet, weekend, inCity, gebied (gebiedOf), has: { plein, stoep, park, auto, fietsenrek, bezienswaardigheid } }.
export function eligibleKinds(ctx) {
  const out = [];
  for (const id of EVENT_IDS) {
    const k = EVENT_KINDS[id];
    if (!inHours(ctx.hour, k.uren)) continue;
    if (k.droog && (ctx.wet || 0) > 0.25) continue;
    if (k.regen && !((ctx.wet || 0) > 0.25)) continue;   // een regenscène alleen bij regen
    if (k.weekend && !ctx.weekend) continue;               // een weekendscène alleen op zaterdag of zondag
    if (k.centrum && !ctx.inCity) continue;
    if (k.gebied && k.gebied !== ctx.gebied) continue;   // een gebiedsscène alleen in zijn eigen gebied
    if (ctx.has && ctx.has[k.plek] === false) continue;
    out.push(id);
  }
  return out;
}

// In een eigen gebied wegen de gebiedsscènes dubbel: je merkt waar je bent (#1381 tot #1384).
export const GEBIED_BOOST = 3;
const weightOf = (id) => EVENT_KINDS[id].gewicht * (EVENT_KINDS[id].gebied ? GEBIED_BOOST : 1);
export function pickKind(ctx, roll) {
  const list = eligibleKinds(ctx);
  let total = 0;
  for (const id of list) total += weightOf(id);
  if (total <= 0) return null;
  let r = Math.max(0, Math.min(0.999999, Number.isFinite(roll) ? roll : 0)) * total;
  for (const id of list) { r -= weightOf(id); if (r < 0) return id; }
  return list[list.length - 1];
}

// De duur van een scène (s), roll 0..1.
export function durationOf(id, roll = 0.5) {
  const k = EVENT_KINDS[id];
  if (!k) return 0;
  return k.duur[0] + (k.duur[1] - k.duur[0]) * Math.max(0, Math.min(1, roll));
}

// Plek en richting van elke rol en prop: (x, y, angle) is het anker van de scène, angle de kijkrichting van de hoofdrol
// (naar de straat). rolls: toeval per optionele rol (kans). -> { rollen: [{ rol, x, y, angle, pose }], props: [{ id, x, y, angle }] }
export function layout(id, x, y, angle, rolls = []) {
  const k = EVENT_KINDS[id];
  if (!k) return null;
  const c = Math.cos(angle), s = Math.sin(angle);
  const at = (dx, dy) => ({ x: x + c * dx - s * dy, y: y + s * dx + c * dy });
  const rollen = [];
  k.rollen.forEach((r, i) => {
    if (r.kans != null && !((rolls[i] ?? 0) < r.kans)) return;
    const p = at(r.dx, r.dy);
    rollen.push({ rol: r.rol, x: p.x, y: p.y, angle: angle + r.da, pose: r.pose });
  });
  const props = k.props.map((p) => { const q = at(p.dx, p.dy); return { id: p.id, x: q.x, y: q.y, angle: angle + p.da }; });
  return { rollen, props };
}

// Is de scène voorbij? ev: { until }, dPlayer: afstand van de dichtstbijzijnde speler. -> null | 'tijd' | 'weg'
export function endReason(ev, now, dPlayer) {
  if (dPlayer > EVENT.despawnDist) return 'weg';
  if (now >= ev.until) return 'tijd';
  return null;
}

// De volgende regel van een scène: om de beurt per rol, niet te vaak (gap s). -> { rolIndex, line } of null.
export const LINE_GAP = 7;
export function nextLine(id, ev, now, roll = 0.5, hearDist = 0) {
  if (hearDist > 26) return null;
  if (now - (ev.lineAt ?? -Infinity) < LINE_GAP) return null;
  const lines = EVENT_LINES[id];
  if (!lines || !ev.rollen || !ev.rollen.length) return null;
  for (let k = 0; k < ev.rollen.length; k++) {
    const i = ((ev.turn || 0) + k) % ev.rollen.length;
    const pool = lines[ev.rollen[i].rol];
    if (!pool || !pool.length) continue;
    return { rolIndex: i, line: pool[Math.floor(Math.max(0, Math.min(0.999999, roll)) * pool.length)] };
  }
  return null;
}

// Hoeveel scènes geeft een uur (of n s) vrij spelen met deze regels? Voor de test en de beeldpagina: een simulatie met
// een gegeven toevalsbron, zonder wereld (elke check heeft een plek). De klok loopt mee: een speldag duurt 24 minuten
// (daynight.js DAY_LENGTH_S), dus een uur spelen is tweeënhalve dag met nachten zonder scènes.
const GAME_HOURS_PER_S = 24 / (24 * 60);
// #1619: een zeldzame scène (gewicht onder 1,5) levert "erbij geweest" op voor wie er lang genoeg bij stond (prestatie, set 'straatscenes').
export const ERBIJ_AFSTAND = 22;   // m: zo dichtbij hoort bij "erbij"
export const ERBIJ_SECONDEN = 15;  // s dichtbij voordat het telt
export const isZeldzaam = (id) => !!EVENT_KINDS[id] && EVENT_KINDS[id].gewicht < 1.5;
export const telErbij = (nearS, dPlayer, dt) => (dPlayer <= ERBIJ_AFSTAND ? (nearS || 0) + dt : (nearS || 0));
export const erbijGeweest = (id, nearS) => isZeldzaam(id) && nearS >= ERBIJ_SECONDEN;

export function simulateCount(seconds, rng, ctx = { hour: 14, wet: 0, inCity: true }) {
  const st = { lastEndAt: -Infinity, active: null };
  let n = 0;
  for (let t = 0; t < seconds; t += EVENT.checkEvery) {
    if (st.active && t >= st.active.until) { st.lastEndAt = st.active.until; st.active = null; }
    if (!mayStart(st, t, {}) || !rollsStart(rng())) continue;
    const id = pickKind({ ...ctx, hour: ctx.hour + t * GAME_HOURS_PER_S }, rng());
    if (!id) continue;
    st.active = { id, until: t + durationOf(id, rng()) };
    n++;
  }
  return n;
}
