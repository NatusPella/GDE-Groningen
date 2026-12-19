// #1679: iemand overeind helpen (helpPassant) en iemand omver lopen (passantDuwen), met het dagplafond van buurtgroet.js.
//   node scripts/passanthulp_test.mjs
import assert from 'node:assert/strict';
import { ligtOpGrond, helpKans, helpOp, duwTik, HELP, DUW, BEDANKT, BOOS } from '../game/js/passanthulp.js';
import { straatHaak, STRAAT_HAKEN } from '../game/js/buurtgroet.js';
import { readFileSync } from 'node:fs';

let n = 0;
const t = (naam, fn) => { fn(); n++; console.log('ok  ' + naam); };
const ped = (o = {}) => ({ id: 1, x: 10, y: 10, state: 'wander', radius: 0.35, ragdoll: { phase: 'sim', dead: false, hitAt: 0, lieFor: 3, downT: 1 }, ...o });

t('een liggende voetganger is te helpen, een staande of dode niet', () => {
  assert.equal(ligtOpGrond(ped(), 5), true);
  assert.equal(ligtOpGrond(ped({ ragdoll: null }), 5), false);
  assert.equal(ligtOpGrond(ped({ state: 'dead' }), 5), false);
  assert.equal(ligtOpGrond(ped({ ragdoll: { phase: 'sim', dead: true, hitAt: 0 } }), 5), false);
  assert.equal(ligtOpGrond(ped({ isCop: true }), 5), false);
});
t('hij ligt nog niet of staat al op: geen hulp; vlak na de klap ook niet', () => {
  assert.equal(ligtOpGrond(ped({ ragdoll: { phase: 'pending', hitAt: 0 } }), 5), false);
  assert.equal(ligtOpGrond(ped({ ragdoll: { phase: 'getup', hitAt: 0 } }), 5), false);
  assert.equal(ligtOpGrond(ped({ ragdoll: { phase: 'sim', hitAt: 4.9 } }), 5), false);
  assert.equal(ligtOpGrond(ped({ ragdoll: { phase: 'sim', hitAt: 4.9 - HELP.wacht } }), 5), true);
});
t('helpKans kiest de dichtstbijzijnde binnen bereik', () => {
  const a = ped({ id: 1, x: 11 }), b = ped({ id: 2, x: 10.5 }), ver = ped({ id: 3, x: 40 });
  assert.equal(helpKans([a, ver, b], { x: 10, y: 10 }, 5), b);
  assert.equal(helpKans([ver], { x: 10, y: 10 }, 5), null);
  assert.equal(helpKans(null, { x: 0, y: 0 }, 5), null);
  assert.equal(helpKans([a], null, 5), null);
});
t('helpen zet hem overeind en hij bedankt', () => {
  const p = ped();
  const r = helpOp(p, 5, 0);
  assert.ok(r && BEDANKT.includes(r.regel));
  assert.equal(p.ragdoll.lieFor, 0);
  assert.ok(p.ragdoll.downT > 4);
  assert.equal(p.speechText, r.regel);
  assert.equal(p._geholpen, true);
  assert.equal(helpOp(p, 6), null, 'één keer per val');
  assert.equal(ligtOpGrond(p, 6), false);
});
t('de bedankregel loopt de hele lijst door en blijft binnen de grenzen', () => {
  for (const roll of [0, 0.3, 0.99, 1, 5, NaN]) assert.ok(BEDANKT.includes(helpOp(ped(), 5, roll).regel));
});
t('duwen: alleen rennend, in contact, niet bij een agent of een liggende, en niet twee keer binnen de wachttijd', () => {
  const p = { x: 0, y: 0, radius: 0.4 };
  const v = (o = {}) => ped({ x: 0.7, y: 0, ragdoll: null, ...o });
  assert.ok(BOOS.includes(duwTik(p, DUW.minSnelheid + 1, v(), 10, 0.1)));
  assert.equal(duwTik(p, 2, v(), 10), null, 'lopend is geen duwen');
  assert.equal(duwTik(p, 6, v({ x: 3 }), 10), null, 'geen contact');
  assert.equal(duwTik(p, 6, v({ isCop: true }), 10), null);
  assert.equal(duwTik(p, 6, v({ state: 'dead' }), 10), null);
  assert.equal(duwTik(p, 6, ped({ x: 0.7, y: 0 }), 10), null, 'een liggende wordt niet geduwd');
  const w = v();
  assert.ok(duwTik(p, 6, w, 10));
  assert.equal(duwTik(p, 6, w, 12), null, 'wachttijd');
  assert.ok(duwTik(p, 6, w, 10 + DUW.cooldown + 0.1));
  assert.equal(duwTik(null, 6, w, 99), null);
});
t('het dagplafond houdt uitbuiten tegen: vier keer helpen telt, de vijfde niet', () => {
  let l = null, telt = 0;
  for (let i = 0; i < 7; i++) { const r = straatHaak(l, 'helpPassant', 3); l = r.ledger; if (r.telt) telt++; }
  assert.equal(telt, STRAAT_HAKEN.helpPassant.perDag);
  assert.equal(straatHaak(l, 'helpPassant', 4).telt, true, 'een nieuwe dag begint leeg');
  assert.ok(STRAAT_HAKEN.passantDuwen.delta < 0 && STRAAT_HAKEN.helpPassant.delta > 0);
});
t('bedrading: E-prompt, activiteit, player-haak en push-parameter staan er', () => {
  const lees = (f) => readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
  assert.match(lees('prompts.js'), /passantHelpPrompt\(world\)/);
  assert.match(lees('main.js'), /id: 'passanthulp'[^\n]*tryHelpPassant/);
  assert.match(lees('player.js'), /passantHaak\.duw\(world, this, p/);
  assert.match(lees('scene3d.js'), /qp\.push = world\.time < \(player\.duwtUntil/);
  assert.match(lees('passanthulplive.js'), /recordStraat\('helpPassant'/);
  assert.match(lees('passanthulplive.js'), /recordStraat\('passantDuwen'/);
});
console.log(`passanthulp: alle ${n} checks groen`);
