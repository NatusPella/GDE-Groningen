// Een brug over een packrand (#1712, docs/WEGEN-REALISME.md): elk pack lost zijn deel van de brug apart op; het tweede pack
// neemt het profiel van het eerste over waar ze overlappen (province_profile.mjs sameProfileAcrossPacks), zodat de helften op
// de tegelrand op dezelfde hoogte aansluiten en de eigen einden van het tweede deel hun hoogte houden.
//   node scripts/brug_packrand_test.mjs
import './node3d.mjs';
const { sameProfileAcrossPacks } = await import('./world/province_profile.mjs');
const { nearestOn } = await import('./world/bridge_audit.mjs');
let n = 0, fails = 0;
const ok = (c, m, d = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (d !== '' ? ' ' + d : '')); } };

// pack A: de brug van x=0 (oprit, 5,22 m) tot zijn packmarge bij x=16; pack B: van zijn marge bij x=6 tot de oprit bij x=24
const A = { osm: 7, bridge: true, pts: [[0, 0], [8, 0], [12, 0], [16, 0]], z: [5.22, 5.6, 5.8, 5.97] };
const B = { osm: 7, bridge: true, pts: [[6, 0], [12, 0], [16, 0], [24, 0]], z: [5.94, 5.65, 5.6, 5.22] };
const seen = new Map();
ok(sameProfileAcrossPacks([A], seen).reused === 0, 'het eerste pack houdt zijn profiel');
const r = sameProfileAcrossPacks([B], seen);
ok(r.reused === 1, 'het tweede pack neemt het over');
const cut = 10; // de tegelrand
const zA = nearestOn(A, cut, 0).z, zB = nearestOn(B, cut, 0).z;
ok(Math.abs(zA - zB) < 0.02, 'de helften sluiten op de tegelrand aan', `${zA} vs ${zB}`);
ok(B.z[3] === 5.22, 'het eigen einde (de oprit) houdt zijn hoogte', B.z[3]);
ok(A.z.join() === '5.22,5.6,5.8,5.97', 'het eerste pack blijft onaangeraakt');
// een andere weg en een weg zonder overlap blijven zoals ze zijn
const C = { osm: 8, bridge: true, pts: [[0, 50], [10, 50]], z: [0, 1] };
const D = { osm: 7, bridge: true, pts: [[100, 0], [110, 0]], z: [1, 2] };
sameProfileAcrossPacks([C, D], seen);
ok(C.z.join() === '0,1' && D.z.join() === '1,2', 'geen overlap: niets veranderd');

console.log(`brug_packrand_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
