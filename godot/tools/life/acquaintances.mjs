// Exports the lines of the residents who get to know a player (game/js/kennissen.js, issue 1618).
//   node godot/tools/life/acquaintances.mjs
// Writes godot/data-src/life/acquaintances.json and godot/text/acquaintances.nl.json. A line with a name is written
// once per character, so that a text key is all that travels.
import fs from 'node:fs';

const root = new URL('../../../', import.meta.url);
const k = await import(new URL('game/js/kennissen.js', root).href);
const residents = await import(new URL('game/js/residents.js', root).href);

const NAMES = { tammo: 'Tammo', tessa: 'Tessa' };
const STANDING = { gezicht: 'face', bekende: 'known', 'goede-bekende': 'good', vriend: 'friend' };
const DAYS = { face: 1, known: 3, good: 7, friend: 15 };
const STATES = {
  wanted: { sterren: 1, gezondheid: 100, uur: 14, nat: 0, geld: 0 },
  hurt: { sterren: 0, gezondheid: 10, uur: 14, nat: 0, geld: 0 },
  night: { sterren: 0, gezondheid: 100, uur: 1, nat: 0, geld: 0 },
  wet: { sterren: 0, gezondheid: 100, uur: 14, nat: 1, geld: 0 },
  rich: { sterren: 0, gezondheid: 100, uur: 14, nat: 0, geld: 9000 },
};

const text = {};
const line = (id, pick) => {
  const [tammo, tessa] = [pick(NAMES.tammo), pick(NAMES.tessa)];
  if (tammo === tessa) {
    text[id] = tammo;
    return { tammo: id, tessa: id };
  }
  [text[`${id}.tammo`], text[`${id}.tessa`]] = [tammo, tessa];
  return { tammo: `${id}.tammo`, tessa: `${id}.tessa` };
};

// the lines are not exported by the module: ask for every one by rolling over the whole range
const collect = (id, standing, context) => {
  const res = { name: 'X', label: 'x' };
  const lines = new Map();
  for (let i = 0; i < 20000; i++) {
    const roll = i / 20000;
    const [a, b] = [context(roll, NAMES.tammo), context(roll, NAMES.tessa)];
    if (a === null) continue;
    const said = k.kennisReactie(res, DAYS[standing], a, roll);
    if (!lines.has(said)) lines.set(said, k.kennisReactie(res, DAYS[standing], b, roll));
  }
  return [...lines].map(([tammo, tessa], i) => line(`${id}.${i}`, (name) => (name === NAMES.tammo ? tammo : tessa)));
};

const calm = { sterren: 0, gezondheid: 100, uur: 14, nat: 0, geld: 0 };
const greet = {};
const react = {};
for (const standing of Object.values(STANDING))
  greet[standing] = collect(`acq.greet.${standing}`, standing, (roll, naam) => ({ ...calm, naam }));
for (const [state, values] of Object.entries(STATES)) {
  react[state] = {};
  // below 0.55 a resident speaks of the state
  for (const standing of Object.values(STANDING))
    react[state][standing] = collect(`acq.react.${state}.${standing}`, standing, (roll, naam) =>
      roll < 0.55 ? { ...values, naam } : null,
    );
}
const group = {};
for (const [from, standing] of Object.entries(STANDING))
  group[standing] = k.GROEP_LIJNEN[from].map((said, i) => line(`acq.group.${standing}.${i}`, () => said).tammo);
const all = line('acq.group.all', () => k.GROEP_ALLEMAAL).tammo;

// ---- the later part of issue 1618, which the JavaScript game never had: bringing something, a note on the mat, phone numbers
const plain = (id, said) => line(id, () => said).tammo;
const list = (id, said) => said.map((s, i) => plain(`${id}.${i}`, s));
// the same order as Acquaintances.Treats
const ask = list('acq.favour.ask', [
  'Zeg, neem je een keer een krentenbol voor me mee? Die van jou smaken altijd beter.',
  'Als je toch langs de winkel komt: een bakje koffie zou ik niet afslaan.',
  'Heb jij toevallig drop? Breng eens wat mee, dan ben je mijn held.',
  "Ik heb zo'n trek in een eierbal. Neem er een voor me mee als je wilt.",
  'Een kroket. Meer vraag ik niet van het leven. Neem je er een mee?',
]);
const thanks = list('acq.favour.thanks', [
  'Je hebt eraan gedacht! Dat vergeet ik niet.',
  'Ach, wat lief. Precies wat ik zocht.',
  'Kijk, daar heb je vrienden voor.',
]);
list('acq.note', [
  'Briefje op de mat: "Nog bedankt voor gisteren. Er ligt iets lekkers voor je bij de deur."',
  'Briefje op de mat: "Ik had er te veel van. Neem maar, je verdient het."',
  'Briefje op de mat: "Jij bent een goeie. Groetjes!"',
]);
plain('acq.phone.added', 'Je hebt nu mijn nummer. Bel gerust.');
plain('acq.phone.sub', 'Iemand uit de buurt');
list('acq.phone.call', [
  'Moi! Alles goed? Ik zag je laatst nog lopen.',
  'Fijn dat je belt. Kom gerust eens langs, de koffie staat klaar.',
  'Hier niks bijzonders. Behalve dat de buurman weer met zijn heggenschaar bezig is.',
]);
const spot = (x) => [{ x, y: 0 }];
for (const r of residents.buildRoster({
  huis: spot(0),
  werk: spot(300),
  winkel: spot(200),
  horeca: spot(250),
  park: spot(150),
  school: spot(280),
  station: spot(400),
  uitgaan: spot(350),
}))
  text[`acq.name.${r.id}`] = r.name;

const write = (path, data) => fs.writeFileSync(new URL('godot/' + path, root), JSON.stringify(data, null, 1) + '\n');
write('data-src/life/acquaintances.json', { format: 1, greet, react, group, all, ask, thanks });
write('text/acquaintances.nl.json', text);
console.log(`${Object.keys(text).length} texts`);
