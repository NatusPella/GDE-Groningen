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
const [f, r] = K3.attachPlates(g, { id: 'v7', len: 4.2 });
ok(g.children.length === 2 && f.position.x > 2.1 && r.position.x < -2.1, 'twee vlakken, voor en achter de bumper');
ok(f.material === r.material, 'een gedeeld materiaal voor alle platen');
const uvs = f.geometry.attributes.uv;
ok(uvs.count === 4 && Array.from({ length: 4 }, (_, i) => uvs.getX(i)).every((u) => u >= 0 && u <= 1), 'de uv van de plaat ligt op zijn atlascel');
ok(K.kentekenOpAuto({ id: 1, model: { name: 'sedan', len: 4.2 } }) && !K.kentekenOpAuto({ id: 1, model: { name: 'van', len: 5 } }) && !K.kentekenOpAuto({ id: 1, isBus: true, model: { name: 'bus', len: 11 } }) && !K.kentekenOpAuto({ id: 1, wrecked: true, model: { name: 'sedan', len: 4 } }), 'alleen gewone personenauto\'s krijgen de platen');
console.log(`kenteken_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
