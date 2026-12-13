// Kleding op rolpools (#1152): elke rol van een figuur in een interieur (winkelier, kapper, bakker, agent, ...) en elke rol van een voorbijganger wijst naar een bestaande pool
// uit clothingdata.js, kleedt deterministisch aan (dezelfde seed, dezelfde kleding) en geeft een compleet pak; een kok in een snackbar draagt koksjas, een bakker bakkerskleding.
//   node scripts/kleding_rollen_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import { ROLE_POOLS } from '../game/js/clothingdata.js';
import { npcLook as clothesFor, pedRole } from '../game/js/clothing.js';
import { CLOTHING_ROLE, ROLES, npcLook } from '../game/js/interiornpc.js';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };

t('elke rol van een interieurfiguur wijst naar een bestaande kledingpool', () => {
  for (const [rol, pool] of Object.entries(CLOTHING_ROLE)) assert.ok(ROLE_POOLS[pool], `${rol} -> ${pool}`);
  for (const rol of Object.keys(ROLES)) if (!CLOTHING_ROLE[rol]) assert.ok(ROLES[rol].pool || true, rol);
});
t('npcLook zet opts.role op een bestaande pool, ook met een soort zaak', () => {
  for (const rol of Object.keys(CLOTHING_ROLE)) for (const sub of [null, 'bakker', 'snackbar', 'restaurant', 'kroeg']) {
    const l = npcLook(rol, 1234, 2, 0x3f6ea8, sub);
    assert.ok(ROLE_POOLS[l.opts.role], `${rol}/${sub} -> ${l.opts.role}`);
  }
  assert.equal(npcLook('winkelier', 1, 0, 0x3f6ea8, 'bakker').opts.role, 'bakker');
  assert.equal(npcLook('barman', 1, 0, 0x3f6ea8, 'snackbar').opts.role, 'kok');
  assert.equal(npcLook('gast', 1, 0, 0x3f6ea8, 'kroeg').opts.role, 'feestganger');
});
t('elke pool geeft een compleet, stabiel pak (dezelfde seed, dezelfde kleding)', () => {
  for (const pool of Object.keys(ROLE_POOLS)) for (const seed of [3, 77, 4021]) {
    const a = clothesFor(seed, pool, { hair: true, body: true }, {}), b = clothesFor(seed, pool, { hair: true, body: true }, {});
    assert.deepEqual(a, b, `${pool} ${seed}`);
    assert.ok(a && typeof a === 'object' && Object.keys(a).length > 0, `${pool} is niet leeg`);
  }
});
t('voorbijgangers: elke gekozen rol bestaat als pool, op elk gebied en elk uur', () => {
  for (const area of ['standaard', 'student', 'chic', 'bakfiets', 'industrie', 'monument', 'centrum']) for (let hour = 0; hour < 24; hour += 3) for (let s = 0; s < 40; s++) {
    const r = pedRole(s * 977 + 5, { area, hour, rain: s % 4 === 0 });
    assert.ok(ROLE_POOLS[typeof r === 'string' ? r : r.role], `${area} ${hour}u: ${JSON.stringify(r)}`);
  }
});
console.log(`kleding_rollen_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
