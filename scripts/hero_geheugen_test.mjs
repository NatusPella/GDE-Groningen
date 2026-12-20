// Hero-landmarks: het geheugen in het slechtste geval (docs/LANDMARKS-GEHEUGEN.md). Niet de ruwe som van alle modellen telt (die groeit met elk
// model) maar wat er TEGELIJK resident is: één harde grens van 40 MB (RESIDENT_BYTES) die de bouwcache met zijn LRU op afstand afdwingt
// (herolod.js evictByBytes, herolayer3d.js), niet per groep of cluster. Dit script toetst de echte regels:
//   1. evictByBytes: de verste gaat eerst, wat binnen zijn eigen bereik staat (keep) blijft, de uitkomst past in het budget;
//   2. een simulatie: een wereld van 700 modellen met willekeurige maten en een dichte kern, een camera die erdoor rijdt; per stap blijft de
//      resident-set (niveau 0 en 1, na de eviction van niveau 0 / niveau 1 / alles samen) onder RESIDENT_BYTES, zolang wat binnen zijn bereik staat zelf past;
//   3. allowHero0 telt het massaniveau van heroes buiten beeld niet mee in het driehoekenbudget.
//   node scripts/hero_geheugen_test.mjs
import * as LOD from '../game/js/landmarks/herolod.js';

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };
const MB = 1048576;

// 1. evictByBytes
{
  const list = [
    { id: 'a', d: 100, bytes: 6 * MB, keep: 200 },
    { id: 'b', d: 900, bytes: 6 * MB, keep: 400 },
    { id: 'c', d: 500, bytes: 6 * MB, keep: 400 },
    { id: 'd', d: 150, bytes: 6 * MB, keep: 400 },
  ];
  const drop = LOD.evictByBytes(list, 12 * MB);
  ok(drop.join() === 'b,c', 'de verste gaat eerst', drop.join());
  const keepAll = LOD.evictByBytes(list.map((h) => ({ ...h, keep: 1e9 })), 1 * MB);
  ok(keepAll.length === 0, 'wat binnen zijn eigen bereik staat blijft, ook boven het budget');
  ok(LOD.evictByBytes(list, 100 * MB).length === 0, 'onder het budget valt niets weg');
}

// 2. simulatie: pseudo-willekeurig maar vast (mulberry32)
let seed = 12345;
const rnd = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
{
  const N = 700, step = 'ultra';
  const models = [];
  for (let i = 0; i < N; i++) {
    const core = i < 150; // een dichte kern van 150 heroes op 2 x 2 km (stad 2 heeft er 222 verspreid over de stad)
    models.push({ id: 'm' + i, x: (core ? rnd() * 2000 : rnd() * 40000), y: (core ? rnd() * 2000 : (rnd() - 0.5) * 20000), t0: 15000 + rnd() * 45000, t1: 1000 + rnd() * 5500, reach: 1 });
  }
  let worst = 0;
  for (let cam = 0; cam < 6000; cam += 40) {
    let res0 = [], res1 = [];
    for (const m of models) {
      const d = Math.hypot(m.x - cam, m.y - 600);
      const r0 = LOD.heroRadius(step, m.reach);
      if (r0 > 0 && d < r0 * 1.5) res0.push({ id: m.id, d, r0, bytes: m.t0 * LOD.BYTES_PER_TRI, keep: r0 });
      if (d < LOD.LOD1_DIST * 1.5) res1.push({ id: m.id + ':1', d, bytes: m.t1 * LOD.BYTES_PER_TRI, keep: LOD.LOD1_DIST });
    }
    const gone0 = new Set(LOD.evictHero0(res0)); // hooguit 4 resident op niveau 0 (de regel van herolayer3d.js)
    res0 = res0.filter((h) => !gone0.has(h.id));
    const all = [...res0.map((h) => ({ ...h, id: h.id + ':0' })), ...res1];
    const drop = new Set([...LOD.evictByBytes(res0, LOD.L0_BYTES), ...LOD.evictByBytes(res1, LOD.L1_BYTES)]);
    const left = all.filter((h) => !drop.has(h.id.endsWith(':0') ? h.id.slice(0, -2) : h.id));
    const drop2 = new Set(LOD.evictByBytes(left, LOD.RESIDENT_BYTES));
    const total = left.filter((h) => !drop2.has(h.id)).reduce((s, h) => s + h.bytes, 0);
    worst = Math.max(worst, total);
  }
  console.log(`simulatie ${N} modellen, rit van 6 km: resident hooguit ${(worst / MB).toFixed(1)} MB (grens ${LOD.RESIDENT_BYTES / MB} MB)`);
  ok(worst <= LOD.RESIDENT_BYTES, 'de resident-set blijft onder de harde grens van 40 MB', (worst / MB).toFixed(1));
}

// 3. allowHero0: de massa van verre heroes telt niet mee
{
  const far = Array.from({ length: 600 }, (_, i) => ({ id: 'f' + i, d: 20000 + i, tris0: 40000, tris1: 5000, wantsHero: false }));
  const near = [{ id: 'near', d: 40, tris0: 40000, tris1: 5000, wantsHero: true }];
  const allowed = LOD.allowHero0([...far, ...near]);
  ok(allowed.has('near'), 'een hero op 40 m krijgt zijn heroniveau ondanks 600 verre modellen');
}

console.log(`${n - bad}/${n} gelukt${bad ? `, ${bad} mislukt` : ''}`);
process.exit(bad ? 1 : 0);
