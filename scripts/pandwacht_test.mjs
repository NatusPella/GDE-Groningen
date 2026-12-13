// P28 (B2): de waakhond voor een speler in een voetafdruk zonder interieur.
//   node scripts/pandwacht_test.mjs
import { readFileSync } from 'node:fs';
const { pandScan, zetBuiten, inVoetafdruk, PAND_SCANS } = await import('../game/js/pandwacht.js');
let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (i !== '' ? ' (' + JSON.stringify(i) + ')' : '')); } };
const gebouw = { bounds: [-10, -10, 10, 10], pts: [[-10, -10], [10, -10], [10, 10], [-10, 10], [-10, -10]] };
const kaart = { buildingsNear: () => [gebouw], roadsNear: () => [], waysNear: () => [], store: null, escapeBuilding: (x, y) => [x, y + 12] };
const voet = { voet: true, binnen: false, gz: 0, bezig: false };
const p = { x: 0, y: 0, vx: 3, vy: 3 };
ok(inVoetafdruk(kaart, 0, 0) && !inVoetafdruk(kaart, 30, 30), 'binnen of buiten de voetafdruk');
let st = { n: 0 };
ok(pandScan(st, kaart, p, voet) === null && st.n === 1, 'de eerste scan wacht (geen vals alarm bij een korte passage)');
ok(PAND_SCANS === 2 && pandScan(st, kaart, p, voet) === 'weg', 'de tweede scan grijpt in');
const r = zetBuiten(kaart, p);
ok(p.y === 12 && p.vx === 0 && r.van.y === 0 && r.naar.y === 12, 'de speler staat buiten en de logregel kent beide plekken', r);
st = { n: 1 };
for (const [naam, f] of [['in een interieur', { ...voet, binnen: true }], ['in een voertuig of water', { ...voet, voet: false }], ['op een dak', { ...voet, gz: 6 }], ['in een film of menu', { ...voet, bezig: true }]]) {
  st.n = 1; ok(pandScan(st, kaart, { x: 0, y: 0 }, f) === null && st.n === 0, 'geen ingreep ' + naam);
}
st.n = 1; ok(pandScan(st, kaart, { x: 50, y: 0 }, voet) === null && st.n === 0, 'buiten de voetafdruk telt niet');
const tegels = { ...kaart, store: { keysAround: () => ['t'], missing: () => ['t'] }, tilesPending: () => false };
st.n = 1; ok(pandScan(st, tegels, { x: 0, y: 0 }, voet) === null && st.n === 0, 'tegels er nog niet: nog niet ingrijpen (placeNear regelt dat)');
const safety = readFileSync(new URL('../game/js/safety.js', import.meta.url), 'utf8');
ok(/pandScan\(pandStaat, w\.map, p,/.test(safety) && /zetBuiten\(w\.map, p\)/.test(safety) && /logError\('warn', `\[safety\] speler stond in een voetafdruk/.test(safety), 'safety.js: in de 2-s-scan, met een logregel met coördinaten');
console.log(fails ? `${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
