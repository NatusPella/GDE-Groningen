// #1427: een browser zonder Opus-in-WebM (Safari voor 18.4) krijgt van de Pages-bouw (alleen Opus, ADR 0048) geen
// geluid. web/web.js moet dat dan zeggen, in het Nederlands, eenmalig en wegklikbaar; met Opus of in een bouw met
// mp3-terugval komt er geen melding. web.js draait hier echt in een vm met een nepbrowser.
//   node scripts/web_opus_notice_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0;
const ok = (fn, wat) => { n++; try { fn(); } catch (e) { console.log('FAIL ' + wat + ': ' + e.message); process.exitCode = 1; } };

function draai({ opusOnly, canPlay, search = '', playFout = false }) {
  const bron = fs.readFileSync(path.join(ROOT, 'web/web.js'), 'utf8')
    .replace('__GDE_CACHE__', 'gde-test').replace('__GDE_SIZES__', '{}').replace('__GDE_COUNTER__', "''").replace('__GDE_HOME__', "''").replace('__GDE_SILENT__', String(opusOnly))
    .replace("import('./js/main.js')", "__importeer('./js/main.js')");
  const status = { textContent: '', classList: { s: new Set(), add(c) { this.s.add(c); }, contains(c) { return this.s.has(c); } } };
  const toegevoegd = [];
  class HTMLMediaElement {
    get src() { return ''; } set src(v) { /* nep */ } hasAttribute() { return false; } pause() { /* nep */ }
    play() { return playFout ? Promise.reject(Object.assign(new Error('kan niet decoderen'), { name: 'NotSupportedError' })) : Promise.resolve(); }
  }
  class Element { removeAttribute() { /* nep */ } }
  const sandbox = {
    HTMLMediaElement, Element, Response: class {}, ReadableStream: class {}, Headers: class {}, DOMException: class extends Error {},
    URL, console, setTimeout, clearTimeout, Promise,
    location: { search, hostname: 'localhost', href: 'http://localhost/' },
    navigator: {},
    document: {
      baseURI: 'http://localhost/',
      createElement: (tag) => (tag === 'canvas' ? { getContext: () => ({}) }
        : { canPlayType: (t) => (canPlay && /opus/.test(t) ? (canPlay === 'maybe' ? 'maybe' : 'probably') : ''), style: {}, setAttribute() { /* nep */ }, addEventListener() { /* nep */ }, remove() { /* nep */ } }),
      querySelector: (sel) => (/ld-status/.test(sel) ? status : null),
      body: { appendChild(el) { toegevoegd.push(el); } },
    },
    __importeer: () => Promise.resolve({}),
  };
  sandbox.window = sandbox;
  sandbox.fetch = () => Promise.reject(new Error('geen netwerk in de test'));
  sandbox.Audio = function () { /* nep */ };
  sandbox.Audio.prototype = HTMLMediaElement.prototype;
  vm.runInNewContext(bron, sandbox);
  // een getter: de melding kan ook later komen (een clip die niet te decoderen blijkt)
  return { sandbox, get toegevoegd() { return toegevoegd.filter((e) => e.id === 'gde-sound-notice'); } };
}

ok(() => {
  const r = draai({ opusOnly: true, canPlay: false });
  assert.equal(r.toegevoegd.length, 1, 'precies een melding');
  const tekst = r.toegevoegd[0].textContent;
  assert.match(tekst, /Geluid werkt niet in deze browser/);
  assert.match(tekst, /Werk je browser bij of probeer een andere browser/);
  assert.ok(!/Safari|Chrome|Firefox|Edge/.test(tekst), 'geen merknamen in de melding aan de speler (constitution 2)');
  assert.equal(r.sandbox.__gteWeb.opus, false);
}, 'Opus-only bouw zonder Opus: melding in het Nederlands');
ok(() => {
  assert.equal(draai({ opusOnly: true, canPlay: true }).toegevoegd.length, 0);
}, 'Opus-only bouw met Opus: geen melding');
ok(() => {
  assert.equal(draai({ opusOnly: false, canPlay: false }).toegevoegd.length, 0);
}, 'bouw met mp3-terugval: geen melding');
ok(() => {
  assert.equal(draai({ opusOnly: true, canPlay: true, search: '?mp3' }).toegevoegd.length, 1, '?mp3 dwingt de terugval af, dus de melding hoort erbij');
}, '?mp3 op een Opus-only bouw');
ok(() => {
  const r = draai({ opusOnly: true, canPlay: 'maybe' });
  assert.equal(r.toegevoegd.length, 0, 'eerst proberen, geen melding vooraf');
  assert.equal(r.sandbox.__gteWeb.opus, true, 'Opus wordt geprobeerd in plaats van zeker stil');
  assert.equal(draai({ opusOnly: false, canPlay: 'maybe' }).sandbox.__gteWeb.opus, false, 'met mp3-terugval blijft maybe bij mp3');
}, "Opus-only bouw, browser zegt 'maybe': Opus proberen");
const wacht = () => new Promise((r) => setTimeout(r, 20));
const speel = async (r) => { const a = new r.sandbox.Audio(); a.src = 'audio/voicelines/lines/x.mp3'; try { await a.play(); } catch (e) { /* de fout gaat naar het spel */ } await wacht(); };
await (async () => {
  const r = draai({ opusOnly: true, canPlay: 'maybe', playFout: true });
  await speel(r); await speel(r);
  ok(() => assert.equal(r.toegevoegd.length, 1, 'precies een melding na twee mislukte clips'), "'maybe' en de clip kan niet: dan de melding, eenmalig");
  const g = draai({ opusOnly: true, canPlay: 'maybe' });
  await speel(g);
  ok(() => assert.equal(g.toegevoegd.length, 0), "'maybe' en de clip speelt: geen melding");
})();
ok(() => {
  const build = fs.readFileSync(path.join(ROOT, 'web/build.mjs'), 'utf8');
  assert.ok(build.includes('__GDE_SILENT__'), 'build.mjs stempelt de plaatshouder');
}, 'build.mjs vult __GDE_SILENT__ in');

console.log(`web_opus_notice_test: ${process.exitCode ? 'FOUT' : n + '/' + n + ' ok'}`);
