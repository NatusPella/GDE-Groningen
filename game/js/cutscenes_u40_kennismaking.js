// De regie van de kennismakingsscènes van de 40-uurbrief (29-11): acht gewone dagen waarop een bekend figuur de volgende bijbaan voorstelt.
// Zelfde formaat als cutscenes_h1h3.js (zie cutscenes_akte1.js voor een spec); de gegevens (plek, figuur, props) staan in u40_kennismaking_data.js, de
// plekken zijn dezelfde als die van de eerdere H1-H3-scènes (al op de echte kaart gecontroleerd). Nog niet in beeld bekeken.
// Samen spelen: een reisstap is per speler (#429); de scène is lokaal en speelt voor wie het doel bereikt, niets gaat over het net.
import { MORE_SPECS as S } from './cutscenes_akte1.js';
import { u40Scenes } from './u40_kennismaking_data.js';

const WIDE = (from, to, look) => ({ from, to, look, fov: 48, until: 1 });
const GEST = ['talk', 'shrug', 'point', 'talk', 'nod'];

export const U40_SCENES = u40Scenes().map((sc) => sc.id);

for (const sc of u40Scenes()) {
  const beats = [];
  let g = 0;
  sc.regels.forEach(([wie], i) => {
    if (wie === 'TESSA') beats.push({ on: i, actor: 'tessa', anim: i % 2 ? 'hips' : 'shrug' });
    else if (wie === 'TAMMO') beats.push({ on: i, actor: 'tammo', anim: i % 2 ? 'nod' : 'point' });
    else beats.push({ on: i, actor: sc.npc, anim: GEST[g++ % GEST.length] });
  });
  const props = {};
  sc.props.forEach(([kind, at, face], i) => { props['p' + i] = { kind, at, face }; });
  S[sc.id] = {
    fx: [{ t: 1.0, fx: 'naam', text: sc.kaart, dur: 2.8 }],
    place: { at: sc.plek.at, facing: sc.plek.facing },
    fit: { radii: [3, 6, 9] },
    light: 'dag',
    coverage: 'ots',
    cast: { [sc.npc]: { key: sc.npc, at: [4.2, 0.2], face: 180, anim: 'idle', gest: GEST } },
    props,
    open: [{ actor: sc.npc, face: 'actor:tessa' }, { actor: 'tessa', face: 'actor:' + sc.npc }, { actor: 'tammo', face: 'actor:' + sc.npc }],
    beats,
    shots: [],
    wide: WIDE([-4.2, 4.2, 3.0], [-2.6, 3.2, 2.4], 'mid:' + sc.npc + ',tessa@1.3'),
  };
}
