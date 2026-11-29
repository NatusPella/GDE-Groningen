// De boot- en laadfout van een bezoeker zonder WebGL is vriendelijk Nederlands (webcheck 28-11):
// - game/js/loaderror.js: WebGL-fouten krijgen de uitleg, andere fouten houden hun eigen melding;
// - web/web.js (de loader van de webbouw) draait hier echt, in een vm met een nepbrowser: zonder WebGL staat de
//   uitleg op het laadscherm en wordt het spel (js/main.js, 16 MB) niet geladen; met WebGL wordt het wel geladen.
//   node scripts/loaderror_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { bootErrorText, WEBGL_MESSAGE } from '../game/js/loaderror.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0;
const ok = (fn, wat) => { n++; try { fn(); } catch (e) { console.log('FAIL ' + wat + ': ' + e.message); process.exitCode = 1; } };

ok(() => {
  assert.equal(bootErrorText(new Error('Error creating WebGL context.')), WEBGL_MESSAGE);
  assert.equal(bootErrorText('THREE.WebGLRenderer: A WebGL context could not be created'), WEBGL_MESSAGE);
  assert.equal(bootErrorText({ message: 'Het laden duurt te lang. Controleer je verbinding.' }), 'Het laden duurt te lang. Controleer je verbinding.');
  assert.equal(bootErrorText(null), '');
}, 'bootErrorText');
ok(() => {
  assert.ok(!/[A-Za-z]*error|context|renderer/i.test(WEBGL_MESSAGE.replace('WebGL', '')), 'geen technisch Engels in de melding');
  assert.ok(/hardwareversnelling/.test(WEBGL_MESSAGE) && /browser/.test(WEBGL_MESSAGE));
}, 'de melding is Nederlands en zegt wat te doen');

// web.js in een nepbrowser
function draai(glBeschikbaar) {
  const bron = fs.readFileSync(path.join(ROOT, 'web/web.js'), 'utf8')
    .replace('__GDE_CACHE__', 'gde-test').replace('__GDE_SIZES__', '{}').replace('__GDE_COUNTER__', "''").replace('__GDE_HOME__', "''").replace('__GDE_SILENT__', 'false')
    .replace("import('./js/main.js')", "__importeer('./js/main.js')");
  const status = { textContent: '', classList: { s: new Set(), add(c) { this.s.add(c); }, contains(c) { return this.s.has(c); } } };
  const geladen = [];
  class HTMLMediaElement { get src() { return ''; } set src(v) { /* nep */ } play() { return Promise.resolve(); } pause() { /* nep */ } }
  class Element { removeAttribute() { /* nep */ } }
  const sandbox = {
    HTMLMediaElement, Element, Response: class {}, ReadableStream: class {}, Headers: class {}, DOMException: class extends Error {},
    URL, console, setTimeout, clearTimeout, Promise,
    location: { search: '', hostname: 'localhost', href: 'http://localhost/' },
    navigator: {},
    document: {
      baseURI: 'http://localhost/',
      createElement: (tag) => (tag === 'canvas' ? { getContext: () => (glBeschikbaar ? {} : null) } : { canPlayType: () => '' }),
      querySelector: (sel) => (/ld-status/.test(sel) ? status : null),
      body: { appendChild() { /* nep */ } },
    },
    __importeer: (spec) => { geladen.push(spec); return Promise.resolve({}); },
  };
  sandbox.window = sandbox;
  sandbox.fetch = () => Promise.reject(new Error('geen netwerk in de test'));
  sandbox.Audio = function () { /* nep */ };
  sandbox.Audio.prototype = HTMLMediaElement.prototype;
  vm.runInNewContext(bron, sandbox);
  return { status, geladen };
}

ok(() => {
  const r = draai(false);
  assert.equal(r.status.textContent, WEBGL_MESSAGE, 'de uitleg staat op het laadscherm (web.js en loaderror.js zeggen hetzelfde)');
  assert.ok(r.status.classList.contains('error'), 'in de foutstand');
  assert.deepEqual(r.geladen, [], 'het spel wordt niet eens geladen');
}, 'web.js zonder WebGL');
ok(() => {
  const r = draai(true);
  assert.deepEqual(r.geladen, ['./js/main.js'], 'met WebGL start het spel');
  assert.ok(!r.status.classList.contains('error'));
}, 'web.js met WebGL');

console.log(`loaderror_test: ${process.exitCode ? 'FOUT' : n + '/' + n + ' ok'}`);
