// P28 (B3): een cameraOverride zonder eigenaar wordt losgelaten.   node scripts/camera_rest_test.mjs
import { readFileSync } from 'node:fs';
import { hangendeCamera, CAMERA_REST_S, REST_S } from '../game/js/scenerest.js';
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
const o = { position: { x: 1, y: 1 }, lookAt: { x: 2, y: 2 } };
ok(hangendeCamera({ override: o }) === true, 'override zonder eigenaar hangt');
ok(hangendeCamera({ override: null }) === false, 'geen override: niets');
ok(hangendeCamera({ override: o, bezig: true }) === false, 'een bezigheid is eigenaar');
ok(hangendeCamera({ override: o, gepauzeerd: true }) === false, 'pauze telt niet');
ok(hangendeCamera({ override: o, trein: true }) === false, 'treincamera is eigen');
ok(hangendeCamera({ override: { ...o, follow: true } }) === false && hangendeCamera({ override: { ...o, interior: true } }) === false, 'follow en interior zijn geldig');
ok(CAMERA_REST_S > REST_S, 'ruimer dan de gewone rest');
const s = readFileSync(new URL('../game/js/safety.js', import.meta.url), 'utf8');
ok(/hangendeCamera\(/.test(s) && /w\.cameraOverride = null/.test(s) && /isActivityActive/.test(s), 'safety.js laat de camera los');
console.log(fails ? `${fails} van ${n} mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
