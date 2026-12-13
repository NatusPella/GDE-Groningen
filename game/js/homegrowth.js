// Thuis groeit mee (#1372, bijbel 28-11 deel 3 par. 2.2): de vier thuisstanden als zuivere regels uit het verhaal, naast het datamodel
// van homebase.js (dat zegt WAAR de speler woont per stap). Dit bestand zegt HOE het thuis eruitziet: kaal, opgeknapt, met een tweede huis
// (de hoeve) en als verzameling bij het slot (het museum van wat je deed). Pure regels op een verhaalmomentopname ({ done, completed },
// zie beppe_visit_rules.js); geen DOM, geen wereld, geen opslag. De 3D-kant (home3d.js, thuis3d.js) leest `homeGrowth(snap)` en zet
// de voorwerpen neer; zolang die koppeling nog niet in beeld is gecontroleerd staat dat in docs/VERHAAL-THUIS-21-11.md.
//
// Stand 1, de flat kaal: bed, tafel, gele fiets, raam op de straat (opening).
// Stand 2, opgeknapt: na het werkbewijs (M03, mijlpaal van hoofdstuk 2, rond 2 tot 3 uur): verf, kast, foto van Beppe (na de soep, N3).
// Stand 3, een tweede huis: de hoeve van A1 (rond 15 tot 25 uur); nooit verplicht, de flat blijft bezoekbaar.
// Stand 4, het museum: bij het slot (F5, de stille avond): de muren tonen wat je deed; plek voor de stille slotscène.
// Samen spelen: elke speler heeft zijn eigen thuis en dus zijn eigen stand (voortgang per speler, #429); een gast ziet in andermans
// wereld zijn eigen woning, de wereld verandert niet door een thuisstand. Geen thuisstand geeft geld of verandert een einde.
import { STEPS, stepDone } from './storyarc.js';

export const GROWTH_STAGES = ['kaal', 'opgeknapt', 'tweede-huis', 'museum'];

// Welke stap zet welke stand open (de stand is de hoogste die open is, behalve 'tweede-huis': dat is een extra, geen vervanger).
export const GROWTH_STEPS = { opgeknapt: 'M03', hoeve: 'A1', museum: 'F5' };

// De voorwerpen per stand: id, de zin erbij (Nederlands, voor de speler), de stap die hem inleidt (het voorwerp verschijnt pas ná die scène).
export const GROWTH_ITEMS = [
  { id: 'verf', stand: 'opgeknapt', na: 'M03', tekst: 'De muur is geverfd, in de kleur die Tessa uitzocht.' },
  { id: 'kast', stand: 'opgeknapt', na: 'M03', tekst: 'Een kast voor de papieren, want Tessa bewaart elke brief.' },
  { id: 'foto-beppe', stand: 'opgeknapt', na: 'N3', tekst: 'Een foto van Beppe, tussen de koelkastmagneten.' },
  { id: 'bord-hoeve', stand: 'tweede-huis', na: 'A1', tekst: 'De sleutel van de hoeve, aan een haak bij de deur.' },
  { id: 'foto-oogst', stand: 'tweede-huis', na: 'A1', tekst: 'Een foto van de eerste oogst, scheef opgehangen.' },
  { id: 'muur-verzameling', stand: 'museum', na: 'F5', tekst: 'De muur vol foto\'s, briefjes en voorwerpen van deze zomer.' },
  { id: 'stille-plek', stand: 'museum', na: 'F5', tekst: 'Twee stoelen bij het raam, voor de stille avond.' },
];

const stepIndex = (id) => STEPS.findIndex((s) => s.id === id);

// Is deze stap (of een latere) gedaan of overgeslagen? (zelfde lezing als beppe_visit_rules.js visitUnlocked)
function reached(snap, id) {
  const k = stepIndex(id);
  if (k < 0) return false;
  const done = new Set(snap && Array.isArray(snap.done) ? snap.done : []);
  const passed = new Set(snap && Array.isArray(snap.completed) ? snap.completed : []);
  for (let i = k; i < STEPS.length; i++) if (stepDone(i, (x) => done.has(x), (x) => passed.has(x))) return true;
  return false;
}

// De thuisstand bij deze verhaalmomentopname. `stand`: de hoogste hoofdstand (kaal, opgeknapt of museum); `tweedeHuis`: de hoeve is
// open als extra woning; `voorwerpen`: wat nu in beeld hoort; `eersteHuisBezoekbaar`: de flat blijft altijd te bezoeken.
export function homeGrowth(snap) {
  const museum = reached(snap, GROWTH_STEPS.museum);
  const hoeve = reached(snap, GROWTH_STEPS.hoeve);
  const opgeknapt = reached(snap, GROWTH_STEPS.opgeknapt);
  const stand = museum ? 'museum' : opgeknapt ? 'opgeknapt' : 'kaal';
  const voorwerpen = GROWTH_ITEMS.filter((it) => reached(snap, it.na));
  return { stand, tweedeHuis: hoeve, voorwerpen, eersteHuisBezoekbaar: true };
}

// Waar elk voorwerp in de flat staat (platte plek van flatplan.js: u, v, h in meters, rot; dezelfde vorm als FLAT_DRESSING in
// akte1sets.js). Geen nieuwe assets: de registers van props en interieur. `verf` heeft geen eigen model (de wandkleur volgt de stand,
// WALL_PAINT) en de verhuisdozen verdwijnen zodra de flat is opgeknapt.
const Q = Math.PI / 2;
export const GROWTH_PLACEMENT = {
  kast: [{ id: 'ladekast', u: 0.3, h: 0, v: 4.75, rot: 0 }],
  'foto-beppe': [{ id: 'lijst', prop: true, u: 2.2, h: 0.42, v: 5.12, rot: Q, op: 'wand' }],
  'foto-oogst': [{ id: 'lijst', prop: true, u: 3.55, h: 0.42, v: 5.12, rot: Q, op: 'wand' }],
  'bord-hoeve': [{ id: 'lijst', prop: true, u: 4.3, h: 0.42, v: 5.12, rot: Q, op: 'wand' }],
  'muur-verzameling': [
    { id: 'lijst', prop: true, u: 0.075, h: 0.55, v: 2.2, rot: 0, op: 'wand' },
    { id: 'lijst', prop: true, u: 0.075, h: 0.4, v: 2.9, rot: 0, op: 'wand' },
    { id: 'poster', prop: true, u: 0.075, h: 0.3, v: 3.6, rot: 0, op: 'wand' },
  ],
  'stille-plek': [
    { id: 'keukenstoel', u: 5.0, h: 0, v: 2.7, rot: Q },
    { id: 'keukenstoel', u: 5.0, h: 0, v: 3.3, rot: Q },
  ],
};
// De wandkleur per stand (kaal laat de standaardkleur staan: null).
export const WALL_PAINT = { kaal: null, opgeknapt: 0xe9d8b8, museum: 0xe9d8b8 };

// De extra stukken voor buildFlat3D, de `vervangt`-namen die nu wegvallen en de wandkleur.
export function growthDressing(g) {
  const items = [];
  for (const v of (g && g.voorwerpen) || []) for (const e of GROWTH_PLACEMENT[v.id] || []) items.push(e);
  const weg = new Set();
  if (g && g.stand !== 'kaal') weg.add('dozen');
  return { items, weg, verf: g ? (WALL_PAINT[g.stand] ?? null) : null };
}
