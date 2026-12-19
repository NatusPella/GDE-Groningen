// Modelgaten-test (melding van de eigenaar 19-12, docs/MODELGATEN-19-12.md): geen hero- of kitmodel met open zijkanten.
//   - elk heromodel (niveau 0, 1, ver) en elk provincie-kitmodel (niveau 0, 1, 2) haalt de zijkantdekking van 99%, zonder
//     ontbrekend gevelvlak, zonder zwevend deel; elk massief van een heromodel is gesloten;
//   - de lijst met bewust open delen is klein, elk met een reden, en elk item is nog nodig (anders weg uit de lijst);
//   - de meting is deterministisch (twee keer meten geeft hetzelfde).
//   node scripts/modelgaten_test.mjs
import './node3d.mjs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const L = await import('./lib/modelgaten_lib.mjs');
const H = await import('./lib/herotest_lib.mjs');
let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

const run = spawnSync(process.execPath, [path.join(ROOT, 'scripts/world/modelgaten_audit.mjs'), '--only=hero,kit', '--json', '--strict'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
let res = null;
try { res = JSON.parse(run.stdout.slice(run.stdout.indexOf('{'), run.stdout.lastIndexOf('}') + 1)); } catch (e) { void e; }
ok(res, 'de audit geeft een rapport', (run.stderr || '').slice(0, 300));
if (res) {
  const rows = res.rows.filter((r) => r.group === 'hero' || r.group === 'kit');
  ok(rows.filter((r) => r.group === 'hero').length >= 50, 'alle heromodellen gemeten', rows.filter((r) => r.group === 'hero').length);
  ok(rows.filter((r) => r.group === 'kit').length >= 80, 'alle kitmodellen gemeten', rows.filter((r) => r.group === 'kit').length);
  for (const r of rows) {
    const o = r.group === 'kit' ? L.KIT_OPEN[r.id] : null;
    ok(r.coverage >= (o ? o.min : 0.99), `${r.id}: zijkantdekking${o ? ' (bewust open: ' + o.min * 100 + '%)' : ''}`, `${(r.coverage * 100).toFixed(2)}%, gaten bij ${JSON.stringify(r.holeSample.slice(0, 2))}`);
    ok(r.missingFaces <= (o ? o.faces || 0 : 0), `${r.id}: geen ontbrekend gevelvlak`, r.missingFaces);
    ok(r.floating === 0, `${r.id}: niets zwevend`, r.floating);
    if (r.group === 'hero') ok(r.openSolids === 0, `${r.id}: elk massief gesloten`, r.openSolids);
  }
  ok(run.status === 0, 'de audit in strikte modus is groen', run.status);
  // de open-lijst: klein, met reden, en niet verouderd
  const ids = Object.keys(L.KIT_OPEN);
  ok(ids.length <= 8, 'de lijst met bewust open kits is klein', ids.length);
  for (const id of ids) {
    const r = rows.find((q) => q.id === id), o = L.KIT_OPEN[id];
    ok(o.reason && o.reason.length > 20, `${id}: bewust open met een reden`);
    ok(r && (r.coverage < 0.99 || r.missingFaces > 0), `${id}: staat nog terecht op de open-lijst (anders eruit)`, r && (r.coverage * 100).toFixed(2));
  }
}
// bewust open bij de heroes: alleen de Euroborg (de tribune naar het veld)
{
  const withOpen = H.R.HERO_ENTRIES.filter((e) => e.open).map((e) => e.id);
  ok(withOpen.length <= 2 && withOpen.every((id) => id === 'euroborg'), 'alleen de Euroborg heeft een bewust open deel', withOpen.join(','));
}
// deterministisch: twee keer meten
{
  const fp = H.F.HERO_FOOTPRINTS.find((f) => f.entry === 'stadsschouwburg');
  const entry = H.R.heroEntry(fp.entry);
  const meet = () => { const { P, solids } = L.fromBuilder(H.buildModel(entry, fp, 0).B); return JSON.stringify(L.measureModel(P, L.rectRing(fp.len, fp.wid), { solids })); };
  ok(meet() === meet(), 'deterministisch (zelfde model, zelfde meting)');
}
console.log(`${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
