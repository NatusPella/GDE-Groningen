// node scripts/roadview_test.mjs: welke wegmeshes tekenen binnen de detailring (game/js/roadview.js).
import { boundsDistance, gateRoadReach } from '../game/js/roadview.js';

let fail = 0;
const ok = (name, cond, extra = '') => { if (!cond) fail++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name} ${extra}`); };

ok('binnen het vierkant is de afstand 0', boundsDistance([0, 0, 10, 10], 5, 5) === 0);
ok('naast het vierkant: de zijde', boundsDistance([0, 0, 10, 10], 25, 5) === 15);
ok('naast de hoek: de diagonaal', Math.abs(boundsDistance([0, 0, 10, 10], 13, 14) - 5) < 1e-9);
ok('een lange weg telt vanaf zijn dichtstbijzijnde rand', boundsDistance([-1000, 0, 1000, 4], 300, 100) === 96);

const mk = (b, visible = true) => [{ bounds: b }, { visible }];
const near = mk([0, 0, 20, 20]), far = mk([400, 0, 420, 20]), edge = mk([150, 0, 170, 20]), nob = [{ bounds: null }, { visible: true }], open = mk([500, 500, 510, 510]);
const meshes = new Map([near, far, edge, nob, open]);
const hidden = gateRoadReach(meshes, new Set([open[0]]), 0, 0, 150);
ok('ver weg: verborgen', far[1].visible === false);
ok('dichtbij: zichtbaar', near[1].visible === true);
ok('precies op de rand: zichtbaar', edge[1].visible === true);
ok('zonder omhullende: blijft zichtbaar', nob[1].visible === true);
ok('een open brugspan is aan scene3d.js (blijft zoals het is)', open[1].visible === true);
ok('telt de verborgen wegen', hidden === 1, String(hidden));
// de auto rijdt door: de weg komt de ring in en tekent weer
const h2 = gateRoadReach(meshes, null, 300, 0, 150);
ok('de weg die de ring bereikt tekent weer', far[1].visible === true && near[1].visible === false, `${h2}`);
// uitgezet: alles zichtbaar
gateRoadReach(meshes, null, 0, 0, 150, true);
ok('uit (perfoff=wegbereik): alles zichtbaar', [...meshes.values()].every((m) => m.visible));
process.exit(fail ? 1 : 0);
