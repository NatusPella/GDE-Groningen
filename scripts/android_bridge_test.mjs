// De Android-brug (android/scripts/android-bridge.js) in node, met een nagebootste Capacitor, window en document (F4o, kwaliteitsronde 0.70).
// Er is hier geen emulator en geen Android-SDK; dit bewijst wat de brug zelf doet:
//   - een Range-verzoek (wereldtegels, geluidspacks) krijgt precies het gevraagde stuk met een kloppende Content-Range,
//     en een tweede verzoek op hetzelfde bestand leest het niet opnieuw;
//   - verzoeken zonder Range of naar een andere oorsprong gaan ongewijzigd door;
//   - de terugknop is Escape (het pauzemenu, net als de Pauze-knop van touch.js);
//   - naar de achtergrond opent het pauzemenu, maar sluit het niet als het al open stond (de Escape wisselde het menu).
//   node scripts/android_bridge_test.mjs [--bron=<pad naar een andere android-bridge.js>]
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

let n = 0, fails = 0;
const ok = (c, name, info) => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== undefined ? ' ' + JSON.stringify(info) : ''}`); } };

const bron = (process.argv.find((a) => a.startsWith('--bron=')) || '').slice(7) || fileURLToPath(new URL('../android/scripts/android-bridge.js', import.meta.url));
const src = fs.readFileSync(bron, 'utf8');
const ORIGIN = 'https://localhost';

function setup() {
  const listeners = {};
  const keys = [];
  const fetched = [];
  let pauseVisible = false;
  const file = new Uint8Array(1000).map((_, i) => i % 251);
  const nativeFetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.url;
    fetched.push({ url, range: new Headers((init && init.headers) || undefined).get('Range') });
    return new Response(file.slice().buffer, { status: 200 });
  };
  const document = {
    baseURI: ORIGIN + '/index.html',
    activeElement: null,
    body: {},
    documentElement: { classList: { add() {} } },
    querySelector: (sel) => (sel === '#pause-menu.visible' && pauseVisible ? {} : null),
  };
  const window = {
    fetch: nativeFetch,
    dispatchEvent: (ev) => keys.push(ev.type + ':' + ev.key),
    Capacitor: { Plugins: { App: { addListener: (name, fn) => { listeners[name] = fn; } } } },
  };
  class KeyboardEvent { constructor(type, o) { this.type = type; this.key = o.key; } }
  const ctx = vm.createContext({ window, document, location: { origin: ORIGIN }, navigator: {}, Headers, Response, URL, KeyboardEvent });
  vm.runInContext(src, ctx);
  return { window, listeners, keys, fetched, file, setPause: (v) => { pauseVisible = v; } };
}

{
  const t = setup();
  const r = await t.window.fetch(ORIGIN + '/world/tiles/a.pack', { headers: { Range: 'bytes=10-19' } });
  const buf = new Uint8Array(await r.arrayBuffer());
  ok(r.status === 206, 'Range: status 206', r.status);
  ok(buf.length === 10 && buf[0] === t.file[10] && buf[9] === t.file[19], 'Range: precies het gevraagde stuk', Array.from(buf));
  ok(r.headers.get('content-range') === 'bytes 10-19/1000', 'Range: Content-Range klopt', r.headers.get('content-range'));
  const r2 = await t.window.fetch(ORIGIN + '/world/tiles/a.pack', { headers: { Range: 'bytes=990-' } });
  const b2 = new Uint8Array(await r2.arrayBuffer());
  ok(b2.length === 10 && r2.headers.get('content-range') === 'bytes 990-999/1000', 'Range open einde: tot het eind van het bestand', r2.headers.get('content-range'));
  const r3 = await t.window.fetch(ORIGIN + '/world/tiles/a.pack', { headers: { Range: 'bytes=995-2000' } });
  ok((await r3.arrayBuffer()).byteLength === 5, 'Range voorbij het eind wordt afgekapt');
  ok(t.fetched.length === 1 && t.fetched[0].range === null, 'het bestand is één keer heel gelezen (zonder Range naar de kapotte server)', t.fetched);
  const w = await t.window.fetch(ORIGIN + '/audio/x.webm', { headers: { Range: 'bytes=0-3' } });
  ok(w.headers.get('content-type') === 'audio/webm', 'een geluidspack krijgt audio/webm');
  t.fetched.length = 0;
  await t.window.fetch(ORIGIN + '/index.json');
  ok(t.fetched.length === 1, 'zonder Range: gewoon doorgegeven');
  await t.window.fetch('https://elders.example/x.bin', { headers: { Range: 'bytes=0-3' } });
  ok(t.fetched.length === 2 && t.fetched[1].range === 'bytes=0-3', 'een andere oorsprong: ongewijzigd doorgegeven');
}

{
  const t = setup();
  t.listeners.backButton();
  ok(t.keys.join(',') === 'keydown:Escape,keyup:Escape', 'terugknop: Escape (het pauzemenu)', t.keys);
  t.keys.length = 0;
  t.listeners.appStateChange({ isActive: false });
  ok(t.keys.join(',') === 'keydown:Escape,keyup:Escape', 'naar de achtergrond: het pauzemenu gaat open', t.keys);
  t.keys.length = 0;
  t.listeners.appStateChange({ isActive: false });
  ok(t.keys.length === 0, 'een tweede achtergrondmelding doet niets');
  t.listeners.appStateChange({ isActive: true });
  ok(t.keys.length === 0, 'terug uit de achtergrond: niets (de speler zit in het pauzemenu)');
  t.setPause(true);
  t.listeners.appStateChange({ isActive: false });
  ok(t.keys.length === 0, 'stond het pauzemenu al open, dan sluit de achtergrond het niet', t.keys);
}

console.log(`android_bridge_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
