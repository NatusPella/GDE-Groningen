// Hogeland en Veenkoloniën (29-11, #1382): negen nieuwe reisstappen (h5-ypie, h5-weer, h5-loonwerker, h5-oogstfeest, h6-scheids, h6-cafe, h7-toren, h14-kanaal,
// h14-terapel) met hun regie: sprekers in beeld, de genoemde voorwerpen erbij, de anderen eruit en een camera die de spreker toont (cutscenes_h4h6.js voor het formaat).
// Reisstappen spelen via storyfun.js playStepScene; de plek staat vast in `place` (WGS84), gekozen met scripts/qa/scene_plek_zoeker.mjs en bewaakt door
// scripts/hogeland_plekken_test.mjs (niet in een gebouw, water of veld, een weg vlakbij, de camera niet door een gebouw). De regels komen uit het verhaal
// (script.json, bron docs/verhaal/nieuw/09-script-hogeland.md); hier staat alleen de regie. `on` is het begin van een regel; scripts/cutscenes_h5h14_test.mjs
// bewaakt dat elke beat zijn regel vindt. Maten zijn lokaal aan de plek: f vooruit, s links (m). Samen spelen: elke scène is per speler lokaal (eigen voortgang, #429);
// de plek is gewoon wereld van de host. Nog niet in beeld bekeken (geen Electron in deze ronde).
import { MORE_SPECS as S } from './cutscenes_akte1.js';

const WIDE = (from, to, look, until = 1) => ({ from, to, look, fov: 50, until });

// --- h5-ypie: een stal naast Zeldenrust, Ypie met de emmer, de koeien wachten ---
S['h5-ypie'] = {
  place: { at: [53.3951, 6.5372], facing: 90 },
  coverage: 'ots',
  closeGap: 1.25,
  earlyTurn: 0.5,
  light: 'avond-buiten',
  duo: { tammo: { at: [0, 0.7], face: 0, anim: 'idle' }, tessa: { at: [0.3, -0.7], face: 0, anim: 'idle' } },
  cast: {
    ypie: { key: 'ypie', at: [4.0, 0.6], face: 190, anim: 'idle', gest: ['talk', 'hips', 'point', 'shrug'] },
  },
  props: {
    koe1: { kind: 'koe', at: [6.4, -2.4, 0], face: 90 }, // 0,8 m verder weg: niet voor de camera als Tessa en Tammo naar de staart lopen (CS-C12)
    koe2: { kind: 'koe', at: [6.8, 2.6, 0], face: 80 },
    melkbus: { kind: 'melkbus', at: [2.0, -3.8, 0], face: 0 },
    hek: { kind: 'weidehek', at: [9.0, 0, 0], face: 90 },
  },
  open: [{ actor: 'ypie', face: 'actor:tammo' }, { actor: 'tammo', face: 'actor:ypie' }, { actor: 'tessa', face: 'actor:ypie' }],
  beats: [
    { on: 'Dat is Zeldenrust', actor: 'ypie', anim: 'point' },
    { on: 'Tante Aaltje zei', actor: 'tessa', anim: 'look' },
    { on: 'Een week. Er moest', actor: 'ypie', anim: 'shrug' },
    { on: 'Dank u wel', actor: 'tammo', anim: 'nod' },
    { on: 'Ik zeg niet dat jullie', actor: 'ypie', anim: 'hips' },
    { on: 'Niks. Dat is niet slecht', actor: 'ypie', anim: 'nod' },
    { on: 'Jij houdt de staart', actor: 'ypie', anim: 'point' },
    { on: 'Jij houdt de staart', dt: 1.0, actor: 'tessa', walk: [[5.0, -1.6]], speed: 1.4 },
    { on: 'De staart.', actor: 'tammo', walk: [[5.2, 1.2]], speed: 1.3 },
    { on: 'Dat wordt wat', actor: 'ypie', anim: 'talk' },
    { on: 'Hij heeft gelijk', actor: 'tessa', anim: 'point' },
    { on: 'Morgen moet het hooi', actor: 'ypie', anim: 'point' },
    { on: 'Foppe in Usquert', actor: 'tessa', face: 'actor:ypie' },
    { on: 'Vraag niet naar de tijd', actor: 'ypie', anim: 'wave' },
  ],
  shots: [],
  wide: WIDE([-4.0, 3.4, 3.0], [-2.0, 2.2, 2.4], 'mid:ypie,tammo@1.3'),
};

// --- h5-weer: het erf van Foppe bij Usquert, het krijtbord en de lucht ---
S['h5-weer'] = {
  place: { at: [53.40120, 6.61065], facing: 90 }, // op de kaart gezocht (hogeland_plekken_test): de oude plek lag in een gebouw
  coverage: 'ots',
  closeGap: 1.25,
  earlyTurn: 0.5,
  light: 'ochtend',
  duo: { tammo: { at: [0, 0.7], face: 0, anim: 'idle' }, tessa: { at: [0.3, -0.7], face: 0, anim: 'idle' } },
  cast: {
    foppe: { key: 'foppe', at: [4.0, 0.6], face: 190, anim: 'idle', gest: ['point', 'shrug', 'hips', 'talk'] },
  },
  props: {
    krijt: { kind: 'krijtbord', at: [3.4, -2.0, 0], face: 160 },
    baal: { kind: 'hooibaal', at: [7.0, -3.0, 0], face: 0 },
    hek: { kind: 'weidehek', at: [8.0, 4.0, 0], face: 90 },
  },
  open: [{ actor: 'foppe', face: 'actor:tessa' }, { actor: 'tammo', face: 'actor:foppe' }, { actor: 'tessa', face: 'actor:foppe' }],
  beats: [
    { on: 'Westenwind. Vijf', actor: 'foppe', anim: 'look' },
    { on: 'Goedemorgen. Ypie', actor: 'tessa', anim: 'wave' },
    { on: 'De zwaluwen vliegen', actor: 'foppe', anim: 'point' },
    { on: 'Dus dat is', actor: 'tammo', anim: 'shrug' },
    { on: 'Is dat veel regen', actor: 'tessa', anim: 'look' },
    { on: 'Vorig jaar was', actor: 'foppe', anim: 'hips' },
    { on: 'Dat is storm', actor: 'tammo', anim: 'point' },
    { on: 'Dat zeg ik', actor: 'foppe', anim: 'nod' },
    { on: 'Dus vandaag maaien', actor: 'tessa', anim: 'talk' },
    { on: 'Niet slecht', actor: 'foppe', anim: 'shrug' },
    { on: 'Eelko heeft de grote', actor: 'foppe', anim: 'point' },
    { on: 'Een maaier met een naam', actor: 'tammo', anim: 'shrug' },
    { on: 'Alles heeft hier', actor: 'foppe', anim: 'hips' },
  ],
  shots: [],
  wide: WIDE([-4.6, 3.4, 3.0], [-2.6, 2.2, 2.4], 'mid:foppe,tessa@1.3'),
};

// --- h5-loonwerker: het loonbedrijf bij Uithuizen, de trekker Ludmilla en de maaier Gerrit ---
S['h5-loonwerker'] = {
  place: { at: [53.40618, 6.66933], facing: 90 }, // op de kaart gezocht: de oude plek lag 57 m van een weg; 5 m naar het oosten, 9 m van de gevel (regie_diepte_erf_veld_test)
  coverage: 'ots',
  closeGap: 1.25,
  earlyTurn: 0.5,
  light: 'dag',
  duo: { tammo: { at: [0, 0.7], face: 0, anim: 'idle' }, tessa: { at: [0.3, -0.7], face: 0, anim: 'idle' } },
  cast: {
    eelko: { key: 'eelko', at: [4.0, 0.7], face: 190, anim: 'idle', gest: ['point', 'hips', 'talk', 'shrug'] },
  },
  props: {
    ludmilla: { kind: 'trekker', at: [6.0, 3.8, 0], face: 160 },
    gerrit: { kind: 'hooibaal', at: [8.6, -1.6, 0], face: 80 },
    hek: { kind: 'hek', at: [3.2, -4.0, 0], face: 0 },
    baal: { kind: 'hooibaal', at: [9.0, 3.4, 0], face: 20 },
  },
  open: [{ actor: 'eelko', face: 'actor:tessa' }, { actor: 'tammo', face: 'actor:eelko' }, { actor: 'tessa', face: 'actor:eelko' }],
  beats: [
    { on: 'Dit is Dame Ludmilla', actor: 'eelko', anim: 'point' },
    { on: 'U geeft al uw machines', actor: 'tessa', anim: 'look' },
    { on: 'Een machine die een naam', actor: 'eelko', anim: 'hips' },
    { on: 'En de rest?', actor: 'tammo', anim: 'shrug' },
    { on: 'De rest heeft nog geen', actor: 'eelko', anim: 'shrug' },
    { on: 'Foppe belde', actor: 'eelko', anim: 'point' },
    { on: 'Wat moeten we doen', actor: 'tessa', anim: 'talk' },
    { on: 'Hek open, hek dicht', actor: 'eelko', anim: 'nod' },
    { on: 'Hek open.', actor: 'tammo', anim: 'point' },
    { on: 'En aan het eind van de zomer', actor: 'eelko', anim: 'talk' },
    { on: 'Wie is Mintje', actor: 'tessa', anim: 'shrug' },
    { on: 'De bietenkoningin', actor: 'eelko', anim: 'wave' },
  ],
  shots: [],
  wide: WIDE([-4.8, 3.6, 3.0], [-2.8, 2.4, 2.4], 'mid:eelko,tessa@1.3'),
};

// --- h5-oogstfeest: het erf van Zeldenrust met de feesttent in aanbouw en de bietenkoningin ---
S['h5-oogstfeest'] = {
  place: { at: [53.3956, 6.54205], facing: 90 },
  coverage: 'ots',
  closeGap: 1.25,
  earlyTurn: 0.5,
  light: 'gouden-uur',
  duo: { tammo: { at: [0, 0.7], face: 0, anim: 'idle' }, tessa: { at: [0.3, -0.7], face: 0, anim: 'idle' } },
  cast: {
    mintje: { key: 'mintje', at: [4.2, 0.6], face: 190, anim: 'idle', gest: ['point', 'hips', 'talk', 'shrug'] },
  },
  props: {
    tafel1: { kind: 'terrastafel', at: [7.0, 3.2, 0], face: 0 },
    tafel2: { kind: 'terrastafel', at: [7.0, -3.2, 0], face: 0 },
    bank: { kind: 'bank', at: [3.0, 3.6, 0], face: 90 },
    bord: { kind: 'bord', at: [9.4, 0, 0], face: 180 },
    krat: { kind: 'krat', at: [2.2, -3.6, 0], face: 20 },
  },
  open: [{ actor: 'mintje', face: 'actor:tessa' }, { actor: 'tammo', face: 'actor:mintje' }, { actor: 'tessa', face: 'actor:mintje' }],
  beats: [
    { on: 'Dit is de goede plek', actor: 'mintje', anim: 'point' },
    { on: 'Mevrouw Mintje', actor: 'tessa', anim: 'wave' },
    { on: 'Ik ben koningin geweest', actor: 'mintje', anim: 'hips' },
    { on: 'Bij ons?', actor: 'tammo', anim: 'shrug' },
    { on: 'Het Oogstfeest is er', actor: 'mintje', anim: 'talk' },
    { on: 'En wie doet het eten', actor: 'tessa', anim: 'look' },
    { on: 'Geesje de eieren', actor: 'mintje', anim: 'point' },
    { on: 'Dan hebben we tweehonderd', actor: 'tessa', anim: 'talk' },
    { on: 'Tweehonderd is te weinig', actor: 'mintje', anim: 'nod' },
    { on: 'De bank is zwaar', actor: 'tammo', anim: 'shrug' },
    { on: 'Dat is een goede bank', actor: 'mintje', anim: 'nod' },
    { on: 'Hindrik zou dit mooi', actor: 'mintje', anim: 'look' },
  ],
  shots: [],
  wide: WIDE([-4.6, 3.4, 3.0], [-2.6, 2.2, 2.4], 'mid:mintje,tessa@1.3'),
};

// --- h6-scheids: het veld van De Hoekers, de scheidsrechter, het scorebord dat nooit klopt ---
S['h6-scheids'] = {
  place: { at: [53.39254, 6.55614], facing: 0 },
  coverage: 'ots',
  closeGap: 1.25,
  earlyTurn: 0.5,
  light: 'gouden-uur',
  duo: { tammo: { at: [0, 0.7], face: 0, anim: 'idle' }, tessa: { at: [0.3, -0.7], face: 0, anim: 'idle' } },
  cast: {
    marten: { key: 'marten', at: [4.0, 0.4], face: 190, anim: 'idle', gest: ['point', 'hips', 'shrug', 'talk'] },
    eppo: { key: 'eppo', at: [3.4, -3.8], face: 120, anim: 'idle', gest: ['nod', 'hips', 'talk'] },
    albert: { key: 'albert', at: [3.4, 4.0], face: 240, anim: 'idle', gest: ['shrug', 'talk', 'point'] },
  },
  props: {
    bord: { kind: 'bord', at: [2.4, 5.6, 0], face: 200 },
    bal: { kind: 'bal', at: [1.6, 0.2, 0], face: 0 },
    paal1: { kind: 'paaltje', at: [9.0, 2.4, 0], face: 0 },
    paal2: { kind: 'paaltje', at: [9.0, -2.4, 0], face: 0 },
  },
  open: [{ actor: 'marten', face: 'actor:tessa' }, { actor: 'tammo', face: 'actor:marten' }, { actor: 'tessa', face: 'actor:marten' }, { actor: 'eppo', face: 'actor:marten' }, { actor: 'albert', face: 'actor:marten' }],
  beats: [
    { on: 'Even stil. Ik heb een fluitje', actor: 'marten', anim: 'wave' },
    { on: 'Ja, goed zo', actor: 'eppo', anim: 'nod' },
    { on: 'Scheidsrechter?', actor: 'tessa', anim: 'look' },
    { on: 'Marten fluit al dertig', actor: 'albert', anim: 'talk' },
    { on: 'Ik zie genoeg', actor: 'marten', anim: 'hips' },
    { on: 'Zij kreeg de bal', actor: 'tammo', anim: 'point' },
    { on: 'Dan is het een corner', actor: 'marten', anim: 'shrug' },
    { on: 'Het scorebord klopt niet', actor: 'tessa', anim: 'point' },
    { on: 'Het klopt nooit', actor: 'albert', anim: 'shrug' },
    { on: 'Eppo, je zegt het weer', actor: 'marten', anim: 'point' },
    { on: 'Ik zag het niet. Dus', actor: 'marten', anim: 'wave' },
  ],
  shots: [],
  wide: WIDE([-4.0, 3.8, 3.2], [-2.0, 2.4, 2.4], 'mid:marten,albert@1.4'),
};

// --- h6-cafe: het terras van café De Wierde in Baflo, na de wedstrijd ---
S['h6-cafe'] = {
  place: { at: [53.35980, 6.50112], facing: 0 }, // op de kaart gezocht: het oude punt lag 121 m van een weg
  coverage: 'ots',
  closeGap: 1.25,
  earlyTurn: 0.5,
  light: 'avond-buiten',
  duo: { tammo: { at: [0, 0.7], face: 0, anim: 'idle' }, tessa: { at: [0.3, -0.7], face: 0, anim: 'idle' } },
  cast: {
    harmke: { key: 'harmke', at: [4.0, 0.5], face: 190, anim: 'idle', gest: ['talk', 'point', 'hips', 'shrug'] },
    eppo: { key: 'eppo', at: [2.6, -3.0], face: 120, anim: 'idle', gest: ['nod', 'talk'] },
    albert: { key: 'albert', at: [2.8, 3.4], face: 240, anim: 'idle', gest: ['shrug', 'talk'] },
  },
  props: {
    tafel1: { kind: 'terrastafel', at: [2.6, -6.4, 0], face: 0 },
    tafel2: { kind: 'terrastafel', at: [2.8, 6.4, 0], face: 0 },
    krijt: { kind: 'krijtbord', at: [6.6, 0, 0], face: 180 },
    viltje: { kind: 'bierviltje', at: [3.2, 0.2, 0.9] },
    tas: { kind: 'tas', at: [0, 0.7, 0.9] },
  },
  open: [{ actor: 'tammo', carry: 'tas' }, { actor: 'harmke', face: 'actor:tessa' }, { actor: 'tessa', face: 'actor:harmke' }, { actor: 'eppo', face: 'actor:tessa' }, { actor: 'albert', face: 'actor:harmke' }],
  beats: [
    { on: 'Wat mag het zijn', actor: 'harmke', anim: 'wave' },
    { on: 'We hebben niet echt', actor: 'tessa', anim: 'shrug' },
    { on: 'Marten zei van wel', actor: 'harmke', anim: 'hips' },
    { on: 'Ja, goed zo', actor: 'eppo', anim: 'nod' },
    { on: 'Eppo bedoelt', actor: 'harmke', anim: 'point' },
    { on: 'Voor haar het sap', actor: 'tammo', anim: 'point' },
    { on: 'Zaterdag het dorpstoernooi', actor: 'harmke', anim: 'point' },
    { on: 'Wie heeft ons opgegeven', actor: 'tessa', anim: 'look' },
    { on: 'Ik. Dat doe ik altijd', actor: 'harmke', anim: 'hips' },
    { on: 'Ze betaalt niets', actor: 'albert', anim: 'shrug' },
    { on: 'Dat bedoel ik', actor: 'harmke', anim: 'talk' },
    { on: 'Een boete voor een toren', actor: 'tessa', anim: 'shrug' },
    { on: 'Voor scheef staan', actor: 'harmke', anim: 'point' },
  ],
  shots: [],
  wide: WIDE([-4.0, 3.8, 3.2], [-2.0, 2.4, 2.4], 'mid:harmke,tessa@1.4'),
};

// --- h7-toren: het plein bij de scheve toren van Bedum, een boete aan het hek ---
S['h7-toren'] = {
  place: { at: [53.29982, 6.60114], facing: 0 },
  coverage: 'ots',
  closeGap: 1.25,
  earlyTurn: 0.5,
  light: 'dag',
  duo: { tammo: { at: [0, 0.7], face: 0, anim: 'idle' }, tessa: { at: [0.3, -0.7], face: 0, anim: 'idle' } },
  cast: {
    jantina: { key: 'jantina', at: [4.0, 0.6], face: 190, anim: 'idle', gest: ['point', 'hips', 'talk', 'shrug'] },
  },
  props: {
    bord: { kind: 'bord', at: [5.4, 3.2, 0], face: 200 },
    hek: { kind: 'hek', at: [6.6, 2.4, 0], face: 90 },
    bank: { kind: 'bank', at: [3.0, -4.4, 0], face: 90 },
  },
  open: [{ actor: 'jantina', face: 'actor:tessa' }, { actor: 'tammo', face: 'actor:jantina' }, { actor: 'tessa', face: 'actor:jantina' }],
  beats: [
    { on: 'Kijk. Kijk goed', actor: 'jantina', anim: 'point' },
    { on: 'Wie legt dat op', actor: 'tessa', anim: 'look' },
    { on: 'De Commissie Standplaatsen', actor: 'jantina', anim: 'hips' },
    { on: 'Dertien procent', actor: 'tammo', anim: 'shrug' },
    { on: 'De toren staat al eeuwen', actor: 'jantina', anim: 'point' },
    { on: 'Wie heeft het ondertekend', actor: 'tessa', anim: 'talk' },
    { on: 'J. Terpstra, voorzitter', actor: 'jantina', anim: 'hips' },
    { on: 'Hier staat', actor: 'tessa', anim: 'point' },
    { on: 'Dat noemen ze een grap', actor: 'jantina', anim: 'shrug' },
    { on: 'Hij staat prachtig', actor: 'tammo', anim: 'point' },
    { on: 'Dat zeg ik al drie dagen', actor: 'jantina', anim: 'nod' },
    { on: 'Bezwaar is ingediend', actor: 'jantina', anim: 'wave' },
  ],
  shots: [],
  wide: WIDE([-4.6, 3.4, 3.0], [-2.6, 2.2, 2.4], 'mid:jantina,tessa@1.3'),
};

// --- h14-kanaal: het kanaalfeest in Stadskanaal, kramen, een weegbrug en bieten ---
S['h14-kanaal'] = {
  place: { at: [52.9930, 6.9560], facing: 90 },
  coverage: 'ots',
  closeGap: 1.25,
  earlyTurn: 0.5,
  light: 'dag',
  duo: { tammo: { at: [0, 0.7], face: 0, anim: 'idle' }, tessa: { at: [0.3, -0.7], face: 0, anim: 'idle' } },
  cast: {
    jurrien: { key: 'jurrien', at: [4.0, 0.6], face: 190, anim: 'idle', gest: ['talk', 'point', 'hips', 'shrug'] },
  },
  props: {
    kraam1: { kind: 'marktkraam', at: [6.0, 4.6, 0], face: 180 },
    kraam2: { kind: 'marktkraam', at: [6.0, -4.6, 0], face: 180 },
    bieten: { kind: 'krat', at: [9.0, 0.4, 0], face: 90 },
    weegbord: { kind: 'bord', at: [7.4, -1.8, 0], face: 180 },
  },
  open: [{ actor: 'jurrien', face: 'actor:tessa' }, { actor: 'tammo', face: 'actor:jurrien' }, { actor: 'tessa', face: 'actor:jurrien' }],
  beats: [
    { on: 'Dag. Jurrien', actor: 'jurrien', anim: 'wave' },
    { on: 'Dit zijn allemaal bieten', actor: 'tessa', anim: 'look' },
    { on: 'Dit zijn de eerste', actor: 'jurrien', anim: 'point' },
    { on: 'Veel bieten?', actor: 'tammo', anim: 'shrug' },
    { on: 'Tien kilometer kanaal', actor: 'jurrien', anim: 'hips' },
    { on: 'Eerlijk gezegd', actor: 'tessa', anim: 'nod' },
    { on: 'Veertig ton', actor: 'jurrien', anim: 'point' },
    { on: 'Er is een kanaal', actor: 'tammo', anim: 'point' },
    { on: 'Dat is toeval', actor: 'jurrien', anim: 'shrug' },
    { on: 'Waar gaan jullie heen', actor: 'jurrien', anim: 'talk' },
    { on: 'Berend. Dan gaan we', actor: 'tessa', anim: 'nod' },
    { on: 'Neem de lange weg', actor: 'jurrien', anim: 'point' },
  ],
  shots: [],
  wide: WIDE([-4.6, 3.4, 3.0], [-2.6, 2.2, 2.4], 'mid:jurrien,tessa@1.3'),
};

// --- h14-terapel: het dorpsveld bij Ter Apel, vijftien kartonnen kanonnen en een gele bus ---
S['h14-terapel'] = {
  place: { at: [52.8764, 7.0619], facing: 120 }, // dezelfde plek, op de kaart gedraaid: met 0 graden stond de cast in een gebouw
  coverage: 'ots',
  closeGap: 1.25,
  earlyTurn: 0.5,
  light: 'avond-buiten',
  duo: { tammo: { at: [0, 0.7], face: 0, anim: 'idle' }, tessa: { at: [0.3, -0.7], face: 0, anim: 'idle' } },
  cast: {
    berend: { key: 'berend', at: [4.0, 1.0], face: 190, anim: 'idle', gest: ['point', 'hips', 'talk', 'shrug'] },
    gea: { key: 'gea', at: [4.2, -2.4], face: 160, anim: 'idle', gest: ['hips', 'point', 'shrug', 'talk'] },
  },
  props: {
    kanon1: { kind: 'doos', at: [7.0, 3.6, 0], face: 90 },
    kanon2: { kind: 'doos', at: [7.0, 1.2, 0], face: 90 },
    kanon3: { kind: 'doos', at: [7.0, -1.2, 0], face: 90 },
    kanon4: { kind: 'doos', at: [7.0, -3.6, 0], face: 90 },
    bus: { kind: 'streekbus', at: [12.0, 0, 0], face: 90 },
  },
  open: [{ actor: 'berend', face: 'actor:tessa' }, { actor: 'gea', face: 'actor:berend' }, { actor: 'tammo', face: 'actor:gea' }, { actor: 'tessa', face: 'actor:berend' }],
  beats: [
    { on: 'Goidag. Dit is Gea', actor: 'berend', anim: 'point' },
    { on: 'Mijn veld. Mijn gras', actor: 'gea', anim: 'hips' },
    { on: 'Een kanon heeft een middenstip', actor: 'berend', anim: 'shrug' },
    { on: 'Een kanon heeft een rode', actor: 'gea', anim: 'point' },
    { on: 'Dit is dus het Beleg', actor: 'tessa', anim: 'look' },
    { on: 'Vijftien. Ik had', actor: 'berend', anim: 'shrug' },
    { on: 'Karton wordt nat', actor: 'tammo', anim: 'point' },
    { on: 'Net als Berend', actor: 'gea', anim: 'hips' },
    { on: 'Het kan hier wel droog', actor: 'tessa', anim: 'talk' },
    { on: 'Er komt niets', actor: 'gea', anim: 'talk' },
    { on: 'Dat is storm', actor: 'tammo', anim: 'shrug' },
    { on: 'Dat weet ik', actor: 'gea', anim: 'nod' },
    { on: 'Wij gaan met de bus', actor: 'berend', anim: 'point' },
  ],
  shots: [],
  wide: WIDE([-4.0, 3.8, 3.2], [-2.0, 2.4, 2.4], 'mid:berend,gea@1.4'),
};
