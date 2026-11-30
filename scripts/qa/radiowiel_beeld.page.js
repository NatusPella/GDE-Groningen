// Page half of scripts/qa/radiowiel_beeld.mjs (desktop --perf-script body; radiowiel 30-11): stapt in een auto, neemt een beeld van de hint (groot),
// houdt N vast (het wiel), kiest met een pijl, neemt een beeld, laat los (bevestigt) en neemt nog een beeld van de kleine hint.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const key = (type, k, code) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(type, { key: k, code, bubbles: true, cancelable: true })); };
const tap = async (k, code, ms = 90) => { key('keydown', k, code); await sleep(ms); key('keyup', k, code); await sleep(120); };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { await tap(' ', 'Space'); await sleep(700); }
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const cine = await import('/js/cinematics.js');
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
w.clock = 14;
const st = document.head.appendChild(document.createElement('style'));
st.textContent = '#loading,#load-screen{display:none !important}';
const out = { stappen: [], fouten: [] };
const shot = async (naam, ms = 900) => { await sleep(ms); console.log('[capture] radiowiel-' + naam); await sleep(900); };
// een gewone auto in de buurt
const auto = (w.vehicles || []).filter((v) => v && !v.isBoat && !v.isBike && !v.isHeli && !v.isPlane && !v.isBus && !v.dead).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
out.auto = auto ? auto.model && auto.model.name : null;
if (!auto) { clearInterval(skipper); return JSON.stringify({ fout: 'geen auto gevonden', ...out }); }
p.x = auto.x + 2; p.y = auto.y + 1; p.vx = p.vy = 0; p.z = 0; p.vz = 0;
await sleep(800);
p.enterVehicle(auto, w);
await sleep(2500);
out.inVehicle = !!p.inVehicle;
await shot('1-hint-groot', 1200);
const hint = document.getElementById('radio-hint');
out.hint = hint ? { hidden: hint.hidden, klasse: hint.className, tekst: hint.textContent } : null;
// N vasthouden: het wiel opent na 0,4 s
key('keydown', 'n', 'KeyN');
await sleep(900);
out.wielOpen = !!document.getElementById('radio-wiel') && document.getElementById('radio-wiel').style.display !== 'none';
await shot('2-wiel-open', 300);
key('keydown', 'ArrowRight', 'ArrowRight'); key('keyup', 'ArrowRight', 'ArrowRight');
await sleep(300);
key('keydown', 'ArrowRight', 'ArrowRight'); key('keyup', 'ArrowRight', 'ArrowRight');
await shot('3-wiel-gekozen', 400);
out.gekozen = window.__radio ? window.__radio.station() : null;
key('keyup', 'n', 'KeyN');
await sleep(800);
out.nu = window.__radio ? window.__radio.station() : null;
out.wielNaLoslaten = !!document.getElementById('radio-wiel') && document.getElementById('radio-wiel').style.display !== 'none';
await shot('4-na-loslaten', 600);
clearInterval(skipper);
return JSON.stringify(out);
