// Kentekens met tekens (#1694): verzonnen (nooit een echt kenteken), vast per auto, atlas met 16 cellen, vlakken op de auto.
// node scripts/kenteken_test.mjs
import './node3d.mjs';
import * as K from '../game/js/kenteken.js';
const K3 = await import('../game/js/kenteken3d.js');
const THREE = await import('three');
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const set = new Set();
let allFake = true, allFmt = true;
for (let i = 0; i < 400; i++) { const t = K.kentekenTekst('auto-' + i); set.add(t); if (!K.isVerzonnenKenteken(t)) allFake = false; if (!/^[A-Z]{2}-[1-9]\d\d-[A-Z]$/.test(t)) allFmt = false; }
ok(allFake && allFmt, 'elk kenteken heeft de vorm XX-123-X met minstens twee klinkers (nooit een echt kenteken)');
ok(set.size > 300, 'de kentekens verschillen per auto', set.size);
ok(K.kentekenTekst('a') === K.kentekenTekst('a'), 'vast per auto');
ok(!K.isVerzonnenKenteken('GD-123-B') && !K.isVerzonnenKenteken('12-ABC-3'), 'een echt ogend kenteken (zonder klinkers) telt niet als verzonnen');
const cells = ATLAS_CELLS();
function ATLAS_CELLS() { const l = []; for (let i = 0; i < K.ATLAS.cols * K.ATLAS.rows; i++) l.push(K.atlasUv(i)); return l; }
ok(cells.length === 16 && cells.every(([u0, v0, u1, v1]) => u0 >= 0 && v0 >= 0 && u1 <= 1 && v1 <= 1 && u1 > u0 && v1 > v0), 'zestien uv-cellen binnen de atlas');
ok(new Set(cells.map((c) => c.join())).size === 16, 'de cellen overlappen niet');
ok(Array.from({ length: 16 }, (_, i) => K.atlasTekst(i)).every(K.isVerzonnenKenteken), 'alle atlasplaten zijn verzonnen');
const g = new THREE.Group();
const plaat = K3.attachPlates(g, { id: 'v7', len: 4.2 });
plaat.geometry.computeBoundingBox();
const bb = plaat.geometry.boundingBox;
ok(g.children.length === 1 && plaat.name === 'kenteken' && bb.max.x > 2.1 && bb.min.x < -2.1, 'een mesh met twee vlakken, voor en achter de bumper (een knoop per auto)');
const g2 = new THREE.Group(), plaat2 = K3.attachPlates(g2, { id: 'v8', len: 4.6 });
ok(plaat.material === plaat2.material, 'een gedeeld materiaal voor alle platen');
ok(K3.attachPlates(new THREE.Group(), { id: 'v7', len: 4.2 }).geometry === plaat.geometry, 'dezelfde plaat en lengte delen hun geometrie');
const uvs = plaat.geometry.attributes.uv;
ok(uvs.count === 12 && Array.from({ length: uvs.count }, (_, i) => uvs.getX(i)).every((u) => u >= 0 && u <= 1), 'de uv van beide platen ligt op hun atlascel');
ok(K.kentekenOpAuto({ id: 1, model: { name: 'sedan', len: 4.2 } }) && !K.kentekenOpAuto({ id: 1, model: { name: 'van', len: 5 } }) && !K.kentekenOpAuto({ id: 1, isBus: true, model: { name: 'bus', len: 11 } }) && !K.kentekenOpAuto({ id: 1, wrecked: true, model: { name: 'sedan', len: 4 } }), 'alleen gewone personenauto\'s krijgen de platen');
console.log(`kenteken_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
