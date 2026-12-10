// De losse zijmissie van #400 (game/js/missionsdata_zij.js): een korte missie met drie stappen bij de snackbar
// in de Herenstraat. Pure data, geen wereld: een nep-kaart zonder straten en een walk() die het punt teruggeeft.
// Draai: node scripts/missionsdata_zij_test.mjs
import { buildZijDefs, snackbarSpots, ZIJ_DEFS } from '../game/js/missionsdata_zij.js';

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ` (${info})` : ''}`); } };

const spot = (x, y) => ({ x, y, road: null });
const defs = buildZijDefs({ map: {}, walk: spot });
ok(defs.length === ZIJ_DEFS.length && defs.length === 3, 'three loose side missions (V3f)', `${defs.length}/${ZIJ_DEFS.length}`);
const d = defs[0];

// de def zelf: een eigen id, naast het verhaal, en een beloning
ok(d.mid === ZIJ_DEFS[0] && d.mid === 'snackbaroverlast', 'the def carries its own id');
ok(d.side === true, 'marked as a side mission (missions.js lists it outside the arc)');
ok(d.type === 'stages', 'a stages mission');
ok(typeof d.label === 'string' && d.label.length > 3, 'a label', d.label);
ok(Number.isFinite(d.reward) && d.reward > 0, 'a reward', String(d.reward));
ok(Number.isFinite(d.start.x) && Number.isFinite(d.start.y), 'a start');
ok(Array.isArray(d.intro) && d.intro.length === 2 && d.intro.every((t) => t.length > 40), 'an intro of two lines');
ok(typeof d.outro === 'string' && d.outro.length > 20, 'an outro');
ok(typeof d.say === 'string' && d.say.length > 20, 'a hint at the start');
ok(typeof d.timeUp === 'string' && d.timeUp.length > 20, 'a reason when the clock runs out');
ok(Array.isArray(d.costRow) && d.costRow.length === 2, 'what the mission leaves you with, on the success card');
ok(d.onFoot === true, 'on foot');

// de drie stappen: constateren, de zender kiezen, de wals op de maat (V3f, #1460: actief in plaats van vasthouden)
const kinds = d.stages.map((s) => s.kind);
ok(kinds.join() === 'goto,choice,timing', 'three steps: look, pick the station, keep the waltz in time', kinds.join());
ok(d.stages.every((s) => typeof s.label === 'string' && s.label.length > 8), 'every step says its goal in the HUD');
ok(d.stages.every((s) => typeof s.say === 'string' && s.say.length > 20), 'every step has a clear hint');
ok(d.stages.every((s) => s.target && Number.isFinite(s.target.x) && Number.isFinite(s.target.y)), 'every step has a spot');
ok(d.stages[0].mode === 'foot' && d.stages[0].radius >= 4, 'the first step is a walk up to the snack bar');
ok(d.stages[1].rounds.length === 1 && d.stages[1].rounds[0].options.length === 3 && d.stages[1].rounds[0].options.every((o) => o.ok !== false && !o.tag), 'the station choice is a joke: no answer costs anything');
ok(d.stages[2].rounds.length === 3 && d.stages[2].failAt === undefined && d.tagRows[d.stages[2].tagGood] && d.tagRows[d.stages[2].tagLow], 'the waltz is three rounds that cannot fail, both outcomes have a row');
ok(d.stages[1].target.x !== d.stages[0].target.x || d.stages[1].target.y !== d.stages[0].target.y, 'the music car is not the start');
ok(d.stages[2].target.x !== d.stages[1].target.x || d.stages[2].target.y !== d.stages[1].target.y, 'the group is not the music car');
ok(d.stages.every((s) => s.kind !== 'scene'), 'text only: no scene');

// V3f: de twee nieuwe zijmissies, data-only met bestaande stapsoorten, nooit falend op een QTE
for (const z of defs.slice(1)) {
  const m = z.mid;
  ok(z.side === true && z.type === 'stages' && ZIJ_DEFS.includes(m), m + ': a side mission with its own id');
  ok(Number.isFinite(z.reward) && z.reward > 0 && z.reward <= 200, m + ': a small reward like the snack bar', String(z.reward));
  ok(Number.isFinite(z.start.x) && Number.isFinite(z.start.y), m + ': a start');
  ok(Array.isArray(z.intro) && z.intro.length === 2 && typeof z.outro === 'string' && typeof z.timeUp === 'string' && z.costRow.length === 2, m + ': intro, outro, time-up and a row');
  ok(z.stages.length === 3 && z.stages.every((q) => ['goto', 'hold', 'choice', 'timing'].includes(q.kind)), m + ': three steps of known kinds', z.stages.map((q) => q.kind).join());
  ok(z.stages.some((q) => q.kind === 'timing' || q.kind === 'choice'), m + ': at least one active step');
  ok(z.stages.every((q) => typeof q.label === 'string' && q.label.length > 8 && typeof q.say === 'string' && q.say.length > 20), m + ': every step has a goal and a hint');
  ok(z.stages.filter((q) => q.kind === 'timing').every((q) => q.failAt === undefined && z.tagRows[q.tagGood] && z.tagRows[q.tagLow]), m + ': a timing never fails and both outcomes have a row');
  ok(z.stages.filter((q) => q.kind === 'choice').every((q) => q.rounds.every((r) => r.options.every((o) => o.ok !== false))), m + ': a choice is never wrong');
  const tekst = JSON.stringify(z);
  ok(!/\bde Grunn\b/.test(tekst) && !/\b(moord|dood|bloed|geweld|winter|sneeuw)\b/i.test(tekst), m + ': no violence, no winter');
}

// alleen tekst, geen echte merken/personen, en geen "de Grunn"
const all = JSON.stringify(d);
ok(!/\bde Grunn\b/.test(all), 'never "de Grunn"');
ok(!/\b(McDonald|KFC|Burger King|Domino|HEMA|Jumbo|Albert Heijn)\b/i.test(all), 'no real chain');
ok(!/\b(moord|dood|bloed|geweld)\b/i.test(all), 'no violence (satire, no harm)');

// de plek: de Herenstraat als de kaart hem kent, anders de terugval bij de Grote Markt
const spots = snackbarSpots({}, spot);
ok(spots.start.x === 100 && spots.start.y === 76, 'without a map the start falls back to the Grote Markt');
ok(spots.kar.x !== spots.start.x && spots.groep.x !== spots.kar.x, 'start, music car and group stand apart');
const named = snackbarSpots({ roadsNear: () => [{ name: 'Herenstraat', pts: [[0, 0], [40, 0]], cat: 'normal' }] }, spot);
ok(named.start.x !== 100 || named.start.y !== 76, 'with the Herenstraat on the map the start moves there', JSON.stringify(named.start));

console.log(bad ? `${bad} van ${n} mislukt` : `missionsdata_zij_test: ${n} controles ok`);
process.exit(bad ? 1 : 0);
