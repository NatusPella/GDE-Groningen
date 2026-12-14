// #1610 (audit2-platforms 5): een uitgave die de pagina overneemt terwijl het spel draait, mengde oude en nieuwe bestanden zonder iets te zeggen.
// web/web.js moet dan één keer melden dat er een nieuwe versie is; een eerste bezoek (nog geen worker) krijgt niets. web.js draait in een vm.
//   node scripts/web_nieuwe_versie_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
function draai({ controller }) {
  const bron = fs.readFileSync(path.join(ROOT, 'web/web.js'), 'utf8')
    .replace('__GDE_CACHE__', 'gde-test').replace('__GDE_SIZES__', '{}').replace('__GDE_COUNTER__', "''").replace('__GDE_HOME__', "''").replace('__GDE_SILENT__', 'false')
    .replace("import('./js/main.js')", "__importeer('./js/main.js')");
  const toegevoegd = [], luisteraars = [];
  const status = { textContent: '', classList: { add() {}, contains: () => false } };
  const el = () => ({ style: {}, setAttribute() {}, addEventListener() {}, remove() {}, canPlayType: () => 'probably', getContext: () => ({}) });
  const sandbox = {
    Element: class {}, HTMLMediaElement: class {}, Response: class {}, ReadableStream: class {}, Headers: class {}, DOMException: class extends Error {},
    URL, console, setTimeout, clearTimeout, Promise,
    location: { search: '', hostname: 'localhost', href: 'http://localhost/' },
    navigator: { serviceWorker: { controller, addEventListener: (t, f) => luisteraars.push([t, f]) } },
    document: { baseURI: 'http://localhost/', createElement: el, querySelector: (sel) => (/ld-status/.test(sel) ? status : null), body: { appendChild: (e) => toegevoegd.push(e) } },
    __importeer: () => Promise.resolve({}),
  };
  sandbox.window = sandbox;
  sandbox.fetch = () => Promise.reject(new Error('geen netwerk in de test'));
  sandbox.Audio = function () {};
  vm.runInNewContext(bron, sandbox);
  const wissel = () => luisteraars.filter(([t]) => t === 'controllerchange').forEach(([, f]) => f());
  return { sandbox, wissel, get meldingen() { return toegevoegd.filter((e) => e.id === 'gde-nieuwe-versie'); } };
}

{ // een pagina die al onder een worker stond: de overname meldt één keer
  const r = draai({ controller: {} });
  assert.equal(r.meldingen.length, 0, 'zonder wissel geen melding');
  r.wissel(); r.wissel();
  assert.equal(r.meldingen.length, 1, 'precies één melding');
  const t = r.meldingen[0].textContent;
  assert.match(t, /nieuwe versie van het spel/);
  assert.ok(!/Safari|Chrome|Firefox|Edge/.test(t), 'geen merknamen');
}
{ // een eerste bezoek: de worker neemt de pagina over zonder dat er een oude bouw draait
  const r = draai({ controller: null });
  r.wissel();
  assert.equal(r.meldingen.length, 0, 'eerste bezoek: geen melding');
}
console.log('web_nieuwe_versie_test: ok');
