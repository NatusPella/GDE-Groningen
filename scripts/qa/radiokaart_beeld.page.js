// Page half of scripts/qa/radiokaart_beeld.mjs (desktop --perf-script body; kwaliteitsronde 0.70, F3q): de zenderwissel in beeld en in tijd.
// Stapt in een auto, wisselt van zender met de toets (MODE 'voor': Shift+N, de oude volgende-zendertoets; 'na': N kort), meet wanneer de
// kaart in beeld staat en wanneer het nieuwe nummer speelt, tikt snel door, houdt N vast voor het wiel, mikt met de muis en laat los.
// MODE zet radiokaart_beeld.mjs bovenaan dit bestand.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const key = (type, k, code, extra = {}) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(type, { key: k, code, bubbles: true, cancelable: true, ...extra })); };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
const tapSpace = async () => { key('keydown', ' ', 'Space'); await sleep(90); key('keyup', ' ', 'Space'); await sleep(120); };
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { await tapSpace(); await sleep(700); }
const D = window.__debug; const w = D.world; const p = w.player;
const cine = await import('/js/cinematics.js');
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
w.clock = 14;
const st = document.head.appendChild(document.createElement('style'));
st.textContent = '#loading,#load-screen{display:none !important}';
const out = { mode: MODE, stappen: [], fouten: [] };
const shot = async (naam, ms = 0) => { if (ms) await sleep(ms); console.log('[capture] radiokaart-' + MODE + '-' + naam); await sleep(700); };
let audioMod = null;
try { audioMod = await import('/js/audio/radio.js'); } catch (e) { out.fouten.push('audio/radio.js: ' + e.message); }
const curEl = () => (audioMod && audioMod.radioCurrentTrackEl ? audioMod.radioCurrentTrackEl() : null);
// de kaart: voor = de oude radiomelding, na = de zenderkaart
const cardOn = () => {
  const k = document.getElementById('radio-kaart');
  if (k) return k.classList.contains('on');
  const np = document.querySelector('#hud .hud-nowplaying');
  return !!(np && np.classList.contains('on'));
};
const auto = (w.vehicles || []).filter((v) => v && !v.isBoat && !v.isBike && !v.isHeli && !v.isPlane && !v.isBus && !v.dead && !v.isPolice).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
out.auto = auto ? auto.model && auto.model.name : null;
if (!auto) { clearInterval(skipper); return JSON.stringify({ fout: 'geen auto gevonden', ...out }); }
p.x = auto.x + 2; p.y = auto.y + 1; p.vx = p.vy = 0; p.z = 0; p.vz = 0;
await sleep(800);
p.enterVehicle(auto, w);
// de radio aan en de instapmelding laten uitlopen
if (window.__radio && !window.__radio.on()) window.__radio.toggle();
await sleep(12000);
out.inVehicle = !!p.inVehicle;
await shot('1-rijden');
// één wissel met de toets, met de tijd tot de kaart en tot het nieuwe nummer
async function wissel(label) {
  const was = window.__radio ? window.__radio.station() : null;
  const elWas = curEl();
  const t0 = performance.now();
  if (MODE === 'voor') { key('keydown', 'Shift', 'ShiftLeft', { shiftKey: true }); key('keydown', 'N', 'KeyN', { shiftKey: true }); await sleep(60); key('keyup', 'N', 'KeyN', { shiftKey: true }); key('keyup', 'Shift', 'ShiftLeft'); }
  else { key('keydown', 'n', 'KeyN'); await sleep(60); key('keyup', 'n', 'KeyN'); }
  let tKaart = null, tNummer = null;
  for (let i = 0; i < 200 && (tKaart == null || tNummer == null); i++) {
    if (tKaart == null && cardOn()) tKaart = performance.now() - t0;
    const el = curEl();
    if (tNummer == null && el && el !== elWas && !el.paused && el.currentTime > 0.05) tNummer = performance.now() - t0;
    if (tKaart != null && tNummer != null) break;
    // de kaart staat: nog even op het nummer wachten, dan door (anders loopt de kaart al uit voor de foto)
    if (tKaart != null && performance.now() - t0 > tKaart + 400) break;
    await sleep(16);
  }
  const r = { label, van: was, naar: window.__radio ? window.__radio.station() : null, kaartMs: tKaart == null ? null : Math.round(tKaart), nummerMs: tNummer == null ? null : Math.round(tNummer) };
  const el = curEl();
  r.startPositie = el && Number.isFinite(el.currentTime) ? Math.round(el.currentTime) : null;
  out.stappen.push(r);
  return r;
}
await wissel('wissel-1');
// waar staat de kaart echt (rechthoek, zichtbaarheid): een kaart met .on die niemand ziet telt niet
const kaartStaat = () => {
  const k = document.getElementById('radio-kaart');
  if (!k) return null;
  const r = k.getBoundingClientRect(), cs = getComputedStyle(k), hud = document.getElementById('hud'), hs = hud && getComputedStyle(hud);
  return { cls: k.className, x: Math.round(r.left), y: Math.round(r.top), b: Math.round(r.width), h: Math.round(r.height), weg: k.dataset.weg || null, film: cine.isCinematicActive(), opacity: cs.opacity, visibility: cs.visibility, display: cs.display, z: cs.zIndex, hud: hs && [hs.display, hs.visibility, hs.opacity].join('/'), ouder: k.parentElement && k.parentElement.id, vw: innerWidth, vh: innerHeight };
};
await sleep(150);
out.kaartNa150 = kaartStaat();
await shot('2-kaart-direct');
out.kaartNaShot = kaartStaat();
await sleep(1200);
await shot('3-kaart-later');
await sleep(9000);
// snel doortikken (drie keer)
for (let i = 0; i < 3; i++) { await wissel('snel-' + (i + 1)); await sleep(250); }
await shot('4-snel-doorgetikt', 100);
await sleep(9000);
// N vasthouden: het wiel
key('keydown', 'n', 'KeyN');
await sleep(900);
const wiel = document.getElementById('radio-wiel');
out.wielOpen = !!wiel && wiel.style.display !== 'none';
await shot('5-wiel-open', 200);
// de muis mikt rechtsonder
const svg = wiel && wiel.querySelector('.rw-svg');
if (svg) {
  const r = svg.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  for (let i = 1; i <= 6; i++) window.dispatchEvent(new PointerEvent('pointermove', { clientX: cx + (r.width * 0.35) * i / 6, clientY: cy + (r.height * 0.2) * i / 6, pointerType: 'mouse', bubbles: true }));
}
await shot('6-wiel-gemikt', 350);
out.gekozen = window.__radio ? window.__radio.station() : null;
key('keyup', 'n', 'KeyN');
await sleep(300);
out.naLoslaten = window.__radio ? window.__radio.station() : null;
await shot('7-na-loslaten', 300);
out.radio = audioMod && audioMod.radioState ? audioMod.radioState() : null; // tunes: het aantal afstemzwiepen; started: of de muziek liep (--stil)
clearInterval(skipper);
return JSON.stringify(out);
