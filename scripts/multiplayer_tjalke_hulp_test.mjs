// Samen spelen, de rit naar Tjalke (G17, #1460): de bemanning leest de kaart vanuit de auto. Een E telt alleen als de helper bij de auto is
// (hij rijdt mee); eerst telde een E van overal in de wereld.
//   node scripts/multiplayer_tjalke_hulp_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const job = (await import('../game/js/sidejob_tjalke.js')).default;
const { HULP_MAX } = await import('../game/js/bijbaanhulp.js');

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const meld = [], msgs = [];
const c = { world: { coopMeld: (slot, t) => meld.push({ slot, t }) }, vehicle: { x: 100, y: 50 }, data: { s: { klaar: false }, help: 0 }, msg: (t) => msgs.push(t) };

ok(job.helperActie(c, { slot: 1, x: 400, y: 50 }) === false && c.data.help === 0, 'ver van de auto: geen hulp');
ok(meld.some((m) => m.slot === 1 && /Stap in de auto/.test(m.t)), 'de gast hoort waarom');
ok(job.helperActie(c, null) === false, 'zonder plek: geen hulp');
ok(job.helperActie(c, { slot: 1, x: 101, y: 51 }) === true && c.data.help === 1, 'in de auto: de bemanning leest mee');
ok(msgs.some((t) => /Extra fooi/.test(t)), 'met een fooi');
for (let i = 0; i < HULP_MAX + 2; i++) job.helperActie(c, { slot: 1, x: 100, y: 50 });
ok(c.data.help === HULP_MAX, 'hooguit HULP_MAX keer');
c.data.s.klaar = true; c.data.help = 0;
ok(job.helperActie(c, { slot: 1, x: 100, y: 50 }) === false, 'na de aankomst niet meer');

console.log(`multiplayer_tjalke_hulp_test: ${n}/${n} ok`);
