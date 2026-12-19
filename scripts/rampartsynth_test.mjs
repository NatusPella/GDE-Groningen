// De wal op volle hoogte (#1221): een ring van voetpaden krijgt een aarden wal, een kruisend pad of een kort pad niet.
// node scripts/rampartsynth_test.mjs
import { rampartSynthProfile, rampartHeights, isRingPath } from '../game/js/rampartsynth.js';
import { heritageAreaById } from '../game/js/heritagearea.js';
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const A = heritageAreaById('bourtange'), [cx, cy] = A.at, S = A.rampart.synth;
const arc = (r, a0, a1, k = 24) => Array.from({ length: k + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / k; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
const ring = { cat: 'foot', pts: arc(130, 0, 1.2) };
const h = rampartSynthProfile(ring);
ok(h && h.length === ring.pts.length, 'een boog om het middelpunt wordt een wal');
ok(h && h[0] === 0 && h[h.length - 1] === 0 && Math.max(...h) === S.height, 'oprit aan beide uiteinden, volle hoogte in het midden');
ok(h && h.every((v, i) => i === 0 || Math.abs(v - h[i - 1]) / Math.hypot(ring.pts[i][0] - ring.pts[i - 1][0], ring.pts[i][1] - ring.pts[i - 1][1]) < 0.35), 'de oprit is niet steiler dan ca. 19 graden');
ok(S.height > A.rampart.minZ && S.height <= A.rampart.maxZ, 'de hoogte past in de grenzen van de wal');
const radial = { cat: 'foot', pts: [[cx + 100, cy], [cx + 130, cy], [cx + 160, cy]] };
ok(rampartSynthProfile(radial) === null && !isRingPath(A, radial.pts), 'een pad dat de ring kruist (radiaal) blijft op de grond');
ok(rampartSynthProfile({ cat: 'foot', pts: arc(130, 0, 0.1) }) === null, 'een kort stuk blijft op de grond');
ok(rampartSynthProfile({ cat: 'normal', pts: arc(130, 0, 1.2) }) === null, 'een gewone weg wordt geen wal');
ok(rampartSynthProfile({ cat: 'foot', pts: arc(60, 0, 1.5) }) === null, 'een pad binnen de ring (het plein) blijft op de grond');
ok(rampartSynthProfile({ cat: 'foot', z: [0, 2, 0], pts: arc(130, 0, 1.2) }) === null, 'een pad met eigen hoogte houdt die');
ok(rampartSynthProfile({ cat: 'foot', pts: arc(130, 0, 1.2).map(([x, y]) => [x + 9000, y]) }) === null, 'buiten een gebied niets');
ok(rampartHeights([[0, 0], [10, 0]], 3, 14).every((v) => v >= 0 && v <= 3), 'een kort pad blijft binnen de hoogte');
const V = heritageAreaById('vismarkt');
ok(!!V && V.traffic.cars === false && V.traffic.bikes === true && V.facade.noShopSigns === false, 'de Vismarkt is een autoluw gebied met winkels (derde gebied)');
console.log(`rampartsynth_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
