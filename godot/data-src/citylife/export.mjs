// Writes citylife.json and ../../text/citylife.nl.json from the village outings, the Ommeland passport and the
// nightlife of the JavaScript game. Run: node godot/data-src/citylife/export.mjs
// The stock and prices live in a module that needs three.js, so they are repeated here (game/js/dorpsuitjes.js).
import { writeFileSync } from 'node:fs';
import { VILLAGES, QUIZ } from '../../../game/js/ommelandlines.js';
import { FINDS, REGIO_EVENTS } from '../../../game/js/regioleven.js';
import { AGENDA } from '../../../game/js/evenementen.js';
import { DORP_STREEK } from '../../../game/js/ommelandpaspoort.js';
import { day } from '../../../game/js/calendar.js';
import { HERKENNINGSPUNTEN } from '../../../game/js/herkenningspunten.js';

const out = (name, data) => writeFileSync(new URL(name, import.meta.url), data);
const text = {};
// code is English: the kinds of the game in JavaScript get English names here
const KIND = {
  boot: 'boat',
  molen: 'mill',
  toren: 'tower',
  wierde: 'mound',
  klok: 'bell',
  winkel: 'shop',
  strandtent: 'kiosk',
  fiets: 'bikes',
};
const say = (key, value) => {
  text[key] = value;
  return key;
};
const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

const item = (id, name, desc, price, health = 0, armor = 0) => {
  say(`citylife.item.${id}.name`, name);
  say(`citylife.item.${id}.desc`, desc);
  return { id, price, health, armor };
};
const stock = {
  shop: [
    item('karnemelk', 'Karnemelk', 'Een koude beker, +20 gezondheid', 3, 20),
    item('kaas', 'Oude boerenkaas', 'Een dikke plak, +45 gezondheid', 6, 45),
    item('krentenwegge', 'Krentenwegge', 'Een halve, met boter. Volle gezondheid', 9, 100),
    item('metworst', 'Metworst', 'Om op te kauwen, +15 pantser', 7, 0, 15),
  ],
  kiosk: [
    item('ijsje', 'IJsje', 'Twee bollen, +15 gezondheid', 3, 15),
    item('patat', 'Patatje met', '+30 gezondheid', 4, 30),
    item('kibbeling', 'Kibbeling', 'Met saus, +50 gezondheid', 7, 50),
  ],
  cafe: [
    item('kovvie', 'Kovvie met kouk', 'Koffie met koek, +30 gezondheid', 6, 30),
    item('bier', 'Een biertje', 'Eentje dan, +15 gezondheid', 4, 15),
  ],
  bikes: [item('huurfiets', 'Huurfiets', 'Stevig, zwaar en met een bel', 5)],
};

const speaker = (who) => (who && who !== 'duo' ? say(`citylife.who.${slug(who)}`, who) : who === 'duo' ? 'duo' : null);
const place = (dorp, role, d) => {
  const base = `citylife.village.${slug(dorp)}.${role}`;
  const lines = {};
  const all = Array.isArray(d.lines) ? Object.fromEntries(d.lines.map((l, i) => [String(i), l])) : d.lines || {};
  for (const [k, v] of Object.entries(all)) lines[k] = say(`${base}.line.${k}`, v);
  return {
    kind: KIND[d.kind] ?? d.kind,
    name: say(`${base}.name`, d.name),
    plain: d.name,
    label: d.label ? say(`${base}.label`, d.label) : null,
    sub: d.sub ? say(`${base}.sub`, d.sub) : null,
    speaker: speaker(d.who),
    lines,
  };
};

const agendaAt = new Map(AGENDA.map((ev) => [ev.plaats, ev]));
const villages = Object.entries(VILLAGES).map(([name, V]) => {
  const streek = DORP_STREEK[name];
  const agenda = agendaAt.get(name);
  const regio = REGIO_EVENTS.find((e) => e.streek === streek);
  const ev = agenda
    ? { id: agenda.id, day: agenda.from, agenda: true, name: say(`citylife.event.${agenda.id}`, agenda.naam) }
    : regio
      ? {
          id: regio.id,
          day: day(regio.month, regio.date),
          agenda: false,
          name: say(`citylife.event.${regio.id}`, regio.name),
        }
      : null;
  return {
    name,
    streek,
    gro: V.gro ? say(`citylife.village.${slug(name)}.gro`, V.gro) : null,
    teaser: say(`citylife.village.${slug(name)}.teaser`, V.teaser),
    special: place(name, 'special', V.special),
    amenity: place(name, 'amenity', V.amenity),
    finds: FINDS.filter((f) => f.streek === streek).map((f) => f.id),
    event: ev,
  };
});

const quiz = QUIZ.map(([q, right, ...wrong], i) => ({
  question: say(`citylife.quiz.${i}.question`, q),
  answers: [right, ...wrong].map((a, j) => say(`citylife.quiz.${i}.answer.${j}`, a)),
}));

const data = {
  villages,
  quiz,
  stock,
  regio: REGIO_EVENTS.map((e) => ({ id: e.id, streek: e.streek, day: day(e.month, e.date) })),
  churches: HERKENNINGSPUNTEN.filter((p) => p.soort === 'church').map((p) => [
    Math.round(p.x * 10) / 10,
    Math.round(p.y * 10) / 10,
  ]),
};
out('citylife.json', JSON.stringify(data, null, 1) + '\n');

// the words of the screens themselves
const ui = {
  menu: 'Ommeland-paspoort',
  title: 'Ommeland-paspoort',
  tab: 'Dorpen',
  'shop.tab': 'Te koop',
  'quiz.tab': 'Dorpsquiz',
  'shop.buy': 'Koop voor €{0}',
  'shop.rent': 'Huren voor €{0}',
  'shop.thanks': 'Smakelijk!',
  'shop.cheers': 'Proost!',
  'shop.bike': 'Veel plezier!',
  'blocked.police': 'Niet nu: eerst de politie kwijt',
  'blocked.mission': 'Niet tijdens een missie',
  'blocked.money': 'Te weinig geld',
  'blocked.far': 'Loop er eerst heen',
  'act.shop': 'Iets kopen',
  'act.kiosk': 'Iets bestellen',
  'act.cafe': 'Iets bestellen',
  'act.bikes': 'Fiets huren',
  'quiz.pays': 'Vraag {0} van 3 · goed is €10',
  'quiz.honour': 'Vraag {0} van 3 · voor de eer',
  'quiz.choose': 'Dit is het',
  'quiz.result': 'Dorpsquiz: {0} van 3 goed',
  'quiz.earned': 'Dorpsquiz: {0} van 3 goed · +€{1}',
  'view.stop': 'Stoppen met kijken',
  'tennis.swing': 'Slaan',
  'tennis.title': 'Padelles',
  'tennis.ball': 'Bal {0} van {1} · raak: {2}',
  'tennis.press': 'Druk {E} als de bal in het groene vak is',
  'tennis.lob': 'Lob: houd {action:foot_run} ingedrukt en sla dan',
  'tennis.hit': 'Raak',
  'tennis.early': 'Te vroeg',
  'tennis.late': 'Te laat',
  'tennis.wrong': 'Dat was niet de goede slag',
  'tennis.result': 'Padelles: {0} van {1} raak',
  'tennis.fit': 'Padelles: {0} van {1} raak · volle gezondheid',
  'tower.photo': 'Foto gemaakt: jij tegen de scheve toren van Beem. De toren wint',
  'done.title': 'Dorpsuitje',
  done: '{0} · {1} van {2} dorpen gedaan',
  egg: 'Ommelander eierbal gevonden! {0}/{1} · +€{2}, volle gezondheid',
  teaser: '{0}: {1}. Kijk op de wegwijzer.',
  'teaser.egg': '{0}: {1}. Ergens in het dorp ligt ook een eierbal. Kijk op de wegwijzer.',
  closed: 'Gesloten. Open van {0} tot {1}.',
  'passport.part.uitje': 'Uitje',
  'passport.part.eierbal': 'Eierbal',
  'passport.part.vondst': 'Vondst',
  'passport.part.evenement': 'Evenement',
  'passport.egg.where': 'Verstopt in het dorp',
  'passport.finds': '{0} van {1} in de streek',
  'passport.missed': '{0} · gemist, telt niet mee',
  'passport.row': '{0} · {1} van {2}',
  'passport.done': 'gedaan',
  'passport.open': 'nog te doen',
  'passport.total': '{0} van {1} dorpen compleet',
  'passport.near.villages': 'Bijna compleet: {0} van {1} dorpen',
  'passport.near.eggs': 'Bijna compleet: {0} van {1} eierballen',
  'passport.near.finds': 'Bijna compleet: {0} van {1} vondsten',
  'passport.hint': 'Uitje, eierbal, vondst en evenement. Neem de trein vanaf het station.',
  signpost: '{0} · {1} m',
  duo: 'Maatje',
};
for (const [k, v] of Object.entries(ui)) say(`citylife.${k}`, v);
out('../../text/citylife.nl.json', JSON.stringify(text, null, 1) + '\n');
console.log(villages.length, 'villages,', quiz.length, 'questions,', data.churches.length, 'churches');
