// Routepijlen bij afslagen en de routelijn op de minimap (G41, besluit eigenaar 11-12): game/js/routearrows.js (puur), de bedrading in
// scene3d/routeribbon3d.js en de twee schakelaars in Instellingen. Geen THREE nodig voor de regels; de 3D-kant wordt op zijn
// prestatie-eisen gelezen (één InstancedMesh, gelezen met een tik, geen nieuwe objecten per frame).
//   node scripts/routearrows_test.mjs
import fs from 'node:fs';
import { turnsAhead, arrowsKey, ARROW_AHEAD_M, ARROW_MAX, ARROW_NEAR_M, ARROW_BACK_M, ARROW_HEIGHT_M } from '../game/js/routearrows.js';
import { nextTurn } from '../game/js/hudgps.js';
import { TAB_KEYS, SYNONYMS, dependency } from '../game/js/settingsrules.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; process.exitCode = 1; console.log('FAIL', name, info === '' ? '' : `(${info})`); } };
const near = (a, b, e = 0.01) => Math.abs(a - b) < e;

// rechtdoor: geen pijl
ok(turnsAhead([[0, 0], [50, 0], [100, 0], [150, 0]]).length === 0, 'rechtdoor: geen pijlen');
ok(turnsAhead(null).length === 0 && turnsAhead([[0, 0], [1, 0]]).length === 0, 'te weinig punten: geen pijlen');

// één bocht na 40 m: rechtsaf (wereld-y wijst naar het zuiden, dus +y is rechts als je naar +x rijdt)
{
  const pts = [[0, 0], [20, 0], [40, 0], [40, 20], [40, 60]];
  const a = turnsAhead(pts);
  ok(a.length === 1, 'één bocht, één pijl', a.length);
  ok(a[0].side === nextTurn(pts).side && a[0].side === 'rechts', 'dezelfde kant als de GPS-kaart', a[0].side);
  ok(near(a[0].heading, Math.PI / 2), 'de pijl wijst de nieuwe weg in', a[0].heading);
  ok(near(a[0].x, 40) && near(a[0].y, ARROW_BACK_M), 'de pijl staat net na het hoekpunt, op de weg waar je in moet', `${a[0].x},${a[0].y}`);
  ok(near(a[0].dist, 40), 'de afstand langs de route', a[0].dist);
}
// twee bochten: twee pijlen, in volgorde; een derde niet
{
  const pts = [[0, 0], [30, 0], [30, -30], [60, -30], [60, 0], [90, 0]];
  const a = turnsAhead(pts);
  ok(a.length === ARROW_MAX && ARROW_MAX === 2, 'hoogstens twee pijlen tegelijk', a.length);
  ok(a[0].side === 'links' && a[1].side === 'rechts' && a[0].dist < a[1].dist, 'de volgende en die erna, in volgorde', a.map((q) => q.side).join());
}
// te ver weg: geen pijl; vlak voor de bocht: weg
ok(turnsAhead([[0, 0], [ARROW_AHEAD_M + 20, 0], [ARROW_AHEAD_M + 20, 40]]).length === 0, 'een bocht verder dan de grens: nog geen pijl');
ok(turnsAhead([[0, 0], [ARROW_NEAR_M - 1, 0], [ARROW_NEAR_M - 1, 30], [ARROW_NEAR_M - 1, 60]]).length === 0, 'vlak voor de bocht: de pijl is weg');
// de sleutel verandert niet als je een paar decimeter verder rijdt (geen herbouw per frame)
{
  const a = turnsAhead([[0, 0], [40, 0], [40, 30], [40, 60]]), b = turnsAhead([[0.3, 0], [40, 0], [40, 30], [40, 60]]);
  ok(arrowsKey(a) === arrowsKey(b) && arrowsKey(a) !== '', 'zelfde bocht, zelfde sleutel');
}
// NaN in de route: geen NaN-pijl
ok(turnsAhead([[0, 0], [NaN, 0], [40, 0], [40, 30]]).every((q) => Number.isFinite(q.x) && Number.isFinite(q.y) && Number.isFinite(q.heading)), 'geen NaN in de pijlen');
ok(ARROW_HEIGHT_M > 1 && ARROW_HEIGHT_M < 3, 'de pijl zweeft boven auto\'s, onder lantaarns');

// instellingen: twee schakelaars, standaard aan, op het tabblad Interface
const read = (p) => fs.readFileSync(new URL(`../game/js/${p}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const settings = read('settings.js');
ok(/minimapRoute: true,/.test(settings) && /routeArrows: true,/.test(settings), 'beide staan standaard aan');
ok(TAB_KEYS.display.includes('minimapRoute') && TAB_KEYS.display.includes('routeArrows'), 'op het tabblad Interface');
ok(SYNONYMS.routeArrows && SYNONYMS.minimapRoute, 'vindbaar met zoekwoorden');
ok(dependency('minimapRoute', { showMinimap: false }) && !dependency('minimapRoute', { showMinimap: true }), 'de routelijn hangt aan de minimap');
const pm = read('pausemenu.js');
ok(/toggle\('minimapRoute', 'Routelijn op de minimap'/.test(pm) && /toggle\('routeArrows', 'Routepijlen bij afslagen'/.test(pm), 'twee rijen in Instellingen');
ok(/getSettings\(\)\.minimapRoute !== false\) for \(let pass = 0; pass < 2; pass\+\+\) for \(const route of getRoutes\(\)\)/.test(read('hud_panel.js')), 'de minimap tekent de lijn alleen als hij aanstaat');

// bedrading en prestaties van de 3D-kant
const rr = read('scene3d/routeribbon3d.js'), ra = read('scene3d/routearrows3d.js');
ok(/getSettings\(\)\.routeArrows !== false && !flying/.test(rr) && /updateRouteArrows3D\(scene, dt, pijlen,/.test(rr), 'de pijlen volgen de instelling en niet in de lucht');
ok(/hideRouteArrows3D\(\);\n\}/.test(rr), 'een film of titelkaart verbergt ze mee');
ok(/new THREE\.InstancedMesh\(/.test(ra) && (ra.match(/new THREE\.InstancedMesh\(/g) || []).length === 1, 'één InstancedMesh (één draw call)');
const perFrame = ra.slice(ra.indexOf('bobT += dt;'));
ok(!/new THREE\.|\.map\(|\{ \.\.\./.test(perFrame), 'per frame geen nieuwe objecten');
ok(/READ_EVERY_S = 0\.25/.test(ra) && /if \(k !== key\)/.test(ra), 'de route lezen met een tik, herbouwen alleen bij een andere bocht');
ok(/bevelEnabled: false, curveSegments: 1/.test(ra) && /MeshBasicMaterial/.test(ra), 'low-poly en platte kleur (DESIGN_SYSTEM.md)');

console.log(`routearrows_test: ${n - fails}/${n}`);
