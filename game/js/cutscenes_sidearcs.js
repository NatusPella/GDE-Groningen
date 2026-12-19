// Staging of the four introductions of the side-story arcs per area (19-12, #1381 #1382; docs/verhaal/nieuw/09-script-zijbogen.md): optional travel
// steps h9g-jutter (Noordpolderzijl), h9g-donker (Lauwersmeer), h7g-winkel (Eenrum) and h7g-pieper (Wildervank), each meeting an invented figure of a
// side arc (game/js/sidearcs.js). Same format as cutscenes_westerkwartier.js (see cutscenes_akte1.js for a spec): people with a spot and a heading,
// the props from the text, a camera that shows the speaker from the front and a fixed scene spot `place` ({ at: [lat, lon], facing }). Sizes are local
// to the spot: f forward (along `facing`), s to the left (m).
// The spots were checked on 19-12 against the OSM tiles of the province (scripts/qa/plek_zoek.mjs; scripts/regie_zijbogen_test.mjs with GDE_OSM_DIR):
// on or beside a road, outside buildings and water. Not yet seen in an image (only the map and the data are checked).
// Multiplayer (Samen spelen): a travel step is per player (#429); this scene is local and plays for whoever reaches the goal, nothing goes over the
// network and nothing is in a save (the step itself, its id and its order are new and migrate with mootAfter).
import { MORE_SPECS as S } from './cutscenes_akte1.js';

const WIDE = (from, to, look, extra = {}) => ({ from, to, look, fov: 48, until: 1, ...extra });
const CLOSE = (on, target, extra = {}) => ({ on, dt: 0, shot: 'close', target, dist: 1.2, side: 0.2, fov: 28, ...extra });
const FIT = { radii: [4, 7, 10] };
const nameCard = (text, at = 1.0, dur = 2.6) => ({ t: at, fx: 'naam', text, dur });
const DUO = { tammo: { at: [-0.3, 0.7], face: 0, anim: 'idle' }, tessa: { at: [-0.2, -0.7], face: 0, anim: 'idle' } };
const GEST = ['talk', 'point', 'nod', 'hips', 'talk'];

// --- h9g-jutter: the little harbour of Noordpolderzijl, Aukje on an upturned crate with her book and a crate full of numbered finds ---
S['h9g-jutter'] = {
  noEnd: true,
  place: { at: [53.43292, 6.58250], facing: 250 },
  coverage: 'ots',
  fit: FIT,
  light: 'dag',
  fx: [nameCard('Aukje Dijkema, jutter', 0.8)],
  duo: DUO,
  cast: { aukje: { key: 'aukje', at: [2.6, 0.1], face: 180, anim: 'idle', gest: GEST, carry: 'schrift' } },
  props: {
    schrift: { kind: 'map', at: [2.6, 0.1, 1.0] },
    krat: { kind: 'krat', at: [2.9, -1.0, 0] },
    bord: { kind: 'bord', at: [4.2, 2.2, 0], face: 180 },
  },
  open: [{ actor: 'aukje', face: 'actor:tessa' }],
  beats: [
    { on: 'Moi. Jullie komen van Klaas', actor: 'aukje', anim: 'wave' },
    { on: 'Wij hebben geen laarzen aan', actor: 'tessa', anim: 'shrug' },
    { on: 'Daarom. Klaas stuurt altijd', actor: 'aukje', anim: 'point' },
    { on: 'Wat de zee terugbrengt', actor: 'aukje', face: 'prop:krat' },
    { on: 'Nummer vierduizend honderdtwaalf', actor: 'aukje', anim: 'talk' },
    { on: 'Die is van Klaas', actor: 'tammo', anim: 'point' },
    { on: 'Hij verliest hem expres', actor: 'tessa', anim: 'talk' },
    { on: 'Klaas zegt dat het de wind is', actor: 'aukje', anim: 'nod' },
    { on: 'Wij kunnen helpen zoeken', actor: 'tessa', anim: 'nod' },
    { on: 'Ik koop wel laarzen', actor: 'tammo', anim: 'shrug' },
  ],
  shots: [CLOSE('Klaas zegt dat het de wind is', 'aukje', { dist: 1.3, side: 0.4, dt: 0.7 }), { on: 'Wij hebben geen laarzen aan', dt: 0.5, shot: 'cut', at: [-5, -4.5, 5.6], look: 'mid:tammo,aukje@1.0', fov: 50 }, { on: 'Nummer vierduizend honderdtwaalf', dt: 0, shot: 'insert', target: 'aukje@1.3', dist: 2.6, angle: 180, fov: 32 }, CLOSE('Die is van Klaas', 'tammo'), CLOSE('Wij kunnen helpen zoeken', 'tessa'), CLOSE('Wat is jutten', 'tammo')],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,aukje@1.3'),
};

// --- h9g-donker: the shore of the Lauwersmeer, Okke on a bench beside a tripod without a camera, a single lamp far across the water ---
S['h9g-donker'] = {
  noEnd: true,
  place: { at: [53.39702, 6.21934], facing: 130 },
  coverage: 'ots',
  fit: FIT,
  light: 'dag',
  fx: [nameCard('Okke Bakker, donkerteller', 0.8)],
  duo: DUO,
  cast: { okke: { key: 'okke', at: [2.5, 0.2], face: 180, anim: 'idle', gest: GEST } },
  props: {
    statief: { kind: 'statief', at: [3.2, 1.2, 0] },
    bank: { kind: 'bank', at: [4.4, -0.6, 0], face: 180 },
  },
  open: [{ actor: 'okke', face: 'actor:tessa' }],
  beats: [
    { on: 'Zachtjes. Het donker slaapt nog', actor: 'okke', anim: 'nod' },
    { on: 'Het is twee uur', actor: 'tessa', anim: 'shrug' },
    { on: 'Juist. Dan moet je', actor: 'okke', anim: 'talk' },
    { on: 'Hoe tel je donker', actor: 'tammo', anim: 'talk' },
    { on: 'Daar staat één lamp', actor: 'okke', anim: 'point' },
    { on: 'Je vraagt het aan een lamp', actor: 'tammo', anim: 'shrug' },
    { on: 'Of iemand van de gemeente', actor: 'tessa', anim: 'hips' },
    { on: 'Jullie mogen een keer', actor: 'okke', anim: 'talk' },
    { on: 'Waarom met z', actor: 'tammo', anim: 'talk' },
    { on: 'Dan kijkt de een naar de sterren', actor: 'okke', anim: 'nod' },
  ],
  shots: [CLOSE('Dan kijkt de een naar de sterren', 'okke', { dist: 1.3, side: -0.4 }), CLOSE('Jullie mogen een keer', 'okke', { dist: 1.6, side: -0.4 }), { on: 'Het is twee uur', dt: 0.5, shot: 'cut', at: [-5, -4.5, 5.6], look: 'mid:tammo,okke@1.0', fov: 50 }, { on: 'Daar staat één lamp', dt: 0, shot: 'insert', target: 'okke@1.3', dist: 2.6, angle: 180, fov: 32 }, CLOSE('Hoe tel je donker', 'tammo'), CLOSE('Of iemand van de gemeente', 'tessa')],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,okke@1.3'),
};

// --- h7g-winkel: the square by the church of Eenrum, the shop on wheels with its hatch open and Reinder behind the counter ---
S['h7g-winkel'] = {
  noEnd: true,
  place: { at: [53.36265, 6.46122], facing: 360 },
  coverage: 'ots',
  fit: FIT,
  light: 'dag',
  fx: [nameCard('Reinder Smeenge, rijdende winkel', 0.8)],
  duo: DUO,
  cast: { reinder: { key: 'reinder', at: [2.6, 0.2], face: 180, anim: 'idle', gest: GEST } },
  props: {
    wagen: { kind: 'bestelbus', at: [6.0, 6.5, 0], face: 0 },
    bord: { kind: 'bord', at: [3.4, -1.8, 0], face: 180 },
    krat: { kind: 'krat', at: [2.2, -1.0, 0] },
  },
  open: [{ actor: 'reinder', face: 'actor:tessa' }],
  beats: [
    { on: 'Moi. Achteraan, alstublieft', actor: 'reinder', anim: 'wave' },
    { on: 'Er staan drie mensen', actor: 'tessa', anim: 'point' },
    { on: 'Die staan niet in de rij', actor: 'reinder', anim: 'hips' },
    { on: 'Wat verkoop je', actor: 'tammo', face: 'prop:wagen' },
    { on: 'Alles wat je vergeten bent', actor: 'reinder', anim: 'talk' },
    { on: 'Hij heeft al betaald', actor: 'tammo', anim: 'point' },
    { on: 'En hoe wordt het weer morgen', actor: 'tessa', anim: 'talk' },
    { on: 'Zoals vandaag', actor: 'reinder', anim: 'nod' },
    { on: 'Voor jullie', actor: 'reinder', anim: 'point' },
    { on: 'Dan rijden wij een keer mee', actor: 'tessa', anim: 'nod' },
  ],
  shots: [CLOSE('Zoals vandaag', 'reinder', { dist: 1.3, side: 0.4 }), { on: 'Er staan drie mensen', dt: 0.5, shot: 'cut', at: [-5, -4.5, 5.6], look: 'mid:tammo,reinder@1.0', fov: 50 }, { on: 'Alles wat je vergeten bent', dt: 0, shot: 'insert', target: 'reinder@1.3', dist: 2.6, angle: 180, fov: 32 }, CLOSE('Wat verkoop je', 'tammo'), CLOSE('En hoe wordt het weer morgen', 'tessa'), CLOSE('Hij heeft al betaald', 'tammo', { dt: 0.6 }), CLOSE('Achteraan, alstublieft', 'reinder', { dist: 1.5, side: 0.3 })],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,reinder@1.3'),
};

// --- h7g-pieper: the field along the canal in Wildervank, numbered rows on little posts and Annechien holding up a potato like a prize ---
S['h7g-pieper'] = {
  noEnd: true,
  place: { at: [53.07840, 6.86289], facing: 110 },
  coverage: 'ots',
  fit: FIT,
  light: 'dag',
  fx: [nameCard('Annechien Lanting, aardappelteler', 0.8)],
  duo: DUO,
  cast: { annechien: { key: 'annechien', at: [2.6, 0.1], face: 180, anim: 'idle', gest: GEST, carry: 'blok' } },
  props: {
    blok: { kind: 'klembord', at: [2.6, 0.1, 1.0] },
    paal: { kind: 'paaltje', at: [1.6, -1.8, 0] },
    bord: { kind: 'bord', at: [4.2, 2.0, 0], face: 180 },
  },
  open: [{ actor: 'annechien', face: 'actor:tessa' }],
  beats: [
    { on: 'Kijk. Rij zeventien', actor: 'annechien', anim: 'point' },
    { on: 'De buschauffeur zei dat u hulp zocht', actor: 'tessa', anim: 'talk' },
    { on: 'Annechien. Ik kweek aardappels', actor: 'annechien', anim: 'nod' },
    { on: 'Noem hem Gele Rakker', actor: 'tammo', anim: 'point' },
    { on: 'Te vrolijk', actor: 'annechien', anim: 'hips' },
    { on: 'In de Veenkoloniën is alles recht', actor: 'annechien', face: 'prop:paal' },
    { on: 'Waarom zoveel moeite', actor: 'tammo', anim: 'shrug' },
    { on: 'Wat schrijf je op', actor: 'tammo', anim: 'talk' },
    { on: 'Wij komen terug', actor: 'tessa', anim: 'nod' },
    { on: 'Dat dacht ik al', actor: 'annechien', anim: 'talk' },
  ],
  shots: [CLOSE('Een goede aardappel', 'annechien', { dist: 1.3, side: 0.4 }), { on: 'De buschauffeur zei dat u hulp zocht', dt: 0.5, shot: 'cut', at: [-5, -4.5, 5.6], look: 'mid:tammo,annechien@1.0', fov: 50 }, { on: 'In de Veenkoloniën is alles recht', dt: 1.0, shot: 'insert', target: 'annechien@1.3', dist: 2.6, angle: 180, fov: 32 }, CLOSE('Noem hem Gele Rakker', 'tammo'), CLOSE('Wij komen terug', 'tessa'), CLOSE('Waarom zoveel moeite', 'tammo'), CLOSE('Dat dacht ik al', 'annechien', { dist: 1.5, side: 0.3 })],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,annechien@1.3'),
};
