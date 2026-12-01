// #1444: de aankomstplek na een arrestatie of ziekenhuisopname vraagt zijn tegels aan zodra de afvoer begint.
//   node scripts/respawn_prefetch_test.mjs
import './node3d.mjs';
const { prefetchArrival, ARRIVAL_PREFETCH_RADIUS } = await import('../game/js/respawn.js');
let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };
const calls = [];
const w = { map: { prefetchPoints: (pts, o) => { calls.push({ pts, o }); return Promise.reject(new Error('tegel stuk')); } } };
ok(prefetchArrival(w, { x: -2582, y: -571 }) === true, 'prefetch gestart');
ok(calls.length === 1 && calls[0].pts[0][0] === -2582 && calls[0].pts[0][1] === -571, 'rond de aankomstplek');
ok(calls[0].o.radius === ARRIVAL_PREFETCH_RADIUS && ARRIVAL_PREFETCH_RADIUS >= 300, 'straal van minstens 300 m');
await new Promise((r) => setTimeout(r, 20)); // een mislukte tegel mag geen onverwerkte fout geven (het proces zou stoppen)
ok(prefetchArrival({ map: {} }, { x: 1, y: 1 }) === false, 'een kaart zonder prefetch geeft geen fout');
ok(prefetchArrival(w, { x: NaN, y: 1 }) === false, 'een plek zonder coördinaten wordt overgeslagen');
ok(prefetchArrival({ map: { prefetchPoints() { throw new Error('x'); } } }, { x: 1, y: 1 }) === false, 'een gooiende prefetch breekt de afvoer niet');
console.log(fails ? `${fails} van ${n} mislukt` : `respawn_prefetch_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
