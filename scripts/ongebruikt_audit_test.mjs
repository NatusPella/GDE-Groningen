// De audit "gebouwd maar niet gebruikt" (scripts/ongebruikt_audit.mjs) op een kleine nepboom: bereikbaarheid
// (statisch, import(), new URL), exports, vlaggen, perfoff, data, instellingen; daarna de echte repo tegen de baseline
// (scripts/ongebruikt_baseline.json: alleen kleiner worden).
//   node scripts/ongebruikt_audit_test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyseer, baselineVan, vergelijk } from './ongebruikt_audit.mjs';

let fouten = 0;
const ok = (c, m) => { if (!c) { fouten++; console.log('FAIL ' + m); } };
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const t = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-ongebruikt-'));
const w = (p, s) => { const f = path.join(t, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
try {
  w('game/index.html', '<script type="module" src="js/main.js"></script>');
  w('game/js/main.js', `import { gebruikt } from './a.js';\nimport { perfOff, FLAGS } from './devflags.js';\nimport { settings } from './settings.js';\nconst x = FLAGS.gelezen && perfOff('echt') && settings.gelezenSleutel;\nconst m = () => import('./lazy.js');\nconst wk = new Worker(new URL('./w.js', import.meta.url));\nconst d = fetch('data/x.json');\n`);
  w('game/js/a.js', 'export const gebruikt = 1;\nexport const nergens = 2;\nexport const alleenTest = 3;\n');
  w('game/js/orphan.js', 'export const o = 1;\n');
  w('game/js/testonly.js', 'export const t = 1;\n');
  w('game/js/lazy.js', 'export const l = 1;\n');
  w('game/js/w.js', 'export const w = 1;\n');
  w('game/js/devflags.js', "export const FLAGS = Object.freeze({\n  gelezen: has('gelezen'),\n  weesvlag: has('weesvlag'),\n});\nexport const perfOff = () => false;\n");
  w('game/js/settings.js', 'const BASE_DEFAULTS = {\n  gelezenSleutel: 1,\n  weesSleutel: 2,\n};\nexport const settings = {};\n');
  w('game/data/x.json', '{}'); w('game/data/y.json', '{}');
  w('game/ui.css', '.knop { } .nergensklasse { }');
  w('game/js/ui.js', "const k = 'knop';\n");
  w('scripts/a_test.mjs', "import { alleenTest } from '../game/js/a.js';\nimport '../game/js/testonly.js';\n// ?perfoff=echt+doodnaam\n");

  const r = analyseer(t);
  const onb = new Map(r.a.onbereikbaar.map((x) => [x.file, x.soort]));
  ok(onb.get('game/js/orphan.js') === 'wees', 'orphan is wees');
  ok(onb.get('game/js/testonly.js') === 'alleen-tests', 'testonly is alleen-tests');
  ok(!onb.has('game/js/lazy.js'), 'import() maakt lazy bereikbaar');
  ok(!onb.has('game/js/w.js'), 'new URL(import.meta.url) maakt w bereikbaar');
  ok(!onb.has('game/js/a.js') && !onb.has('game/js/main.js'), 'statisch bereikbaar');
  const a = r.b.perModule.find((x) => x.file === 'game/js/a.js');
  ok(a && a.geheel.join() === 'nergens', `nergens is geheel ongebruikt (nu: ${a && a.geheel})`);
  ok(a && a.alleenTests === 1, 'alleenTest telt als alleen-tests');
  ok(r.c.vlaggenZonderLezer.map((x) => x.vlag).join() === 'weesvlag', 'alleen weesvlag zonder lezer: ' + JSON.stringify(r.c.vlaggenZonderLezer));
  ok(r.c.perfoffDood.join() === 'doodnaam', 'doodnaam wordt nergens gelezen: ' + r.c.perfoffDood);
  ok(r.d.ongebruikt.join() === 'game/data/y.json', 'y.json ongebruikt: ' + r.d.ongebruikt);
  ok(r.e.zonderLezer.join() === 'weesSleutel', 'weesSleutel zonder lezer: ' + r.e.zonderLezer);
  ok(r.f.klassenOngebruikt.join() === 'nergensklasse', 'css: ' + r.f.klassenOngebruikt);
  ok(vergelijk(r, baselineVan(r)).length === 0, 'baseline van zichzelf is schoon');
  const b2 = baselineVan(r); b2.onbereikbaar = []; ok(vergelijk(r, b2).length > 0, 'nieuwe onbereikbare module valt op');
} finally { fs.rmSync(t, { recursive: true, force: true }); }

// de echte repo: niets erbij t.o.v. de baseline
const bpad = path.join(ROOT, 'scripts', 'ongebruikt_baseline.json');
ok(fs.existsSync(bpad), 'scripts/ongebruikt_baseline.json bestaat (node scripts/ongebruikt_audit.mjs --write)');
if (fs.existsSync(bpad)) {
  const echt = vergelijk(analyseer(ROOT), JSON.parse(fs.readFileSync(bpad, 'utf8')));
  for (const f of echt) ok(false, f);
}
console.log(fouten ? `ongebruikt_audit_test: ${fouten} fouten` : 'ongebruikt_audit_test: ok');
process.exit(fouten ? 1 : 0);
