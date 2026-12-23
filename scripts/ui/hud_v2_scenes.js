// Het beeld tijdens het spelen in UI versie 2 (ADR 0096): node scripts/ui_shots.mjs --scenes=scripts/ui/hud_v2_scenes.js
// QA 29-11 (groep ui): HUD, meldingen, winkel en dealer, wachtstap, trein; voor scripts/ui_shots.mjs.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
for (let i = 0; i < 40 && !document.body.classList.contains('game-started'); i++) {
  // a touch run taps the menu instead: the news panel of a fresh profile closes, 'Nieuw spel' is tapped
  if (/[?&]touch=1/.test(location.search)) {
    const news = document.querySelector('#start-screen .ss-news');
    if (news && !news.hidden) { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', code: 'Escape', bubbles: true })); } await sleep(500); }
    const item = (window.__menuStart ? { click: () => window.__menuStart('doorgaan') } : null);
    if (item) item.click();
  }
  for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true })); }
  await sleep(2500);
  for (let k = 0; k < 6 && window.__debug && window.__debug.world.paused; k++) {
    for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true })); }
    await sleep(700);
  }
}
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const cine = await imp('cinematics');
const VEH = await imp('vehicle');
const PM = await imp('pausemenu');
const { P = (x, y) => [x, y] } = await imp('worldframe').catch(() => ({}));
const ONLY = (window.__shotsOnly || '').split(',').filter(Boolean);
const want = (n) => !ONLY.length || ONLY.includes(n);
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const teleport = (x, y) => {
  if (p.inVehicle) p.exitVehicle(map, w);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.z = 0; p.vz = 0;
  p.gz = map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0;
};
const shot = async (name, wait = 1200) => { await sleep(wait); console.log('[capture] ' + name); await sleep(600); };
const key = (ty, k, code) => { for (const tg of [window, document]) tg.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const cap = async (name, wait = 800) => { await sleep(wait); const n = window.__capAck || 0; console.log('[capture] ' + name); for (let i = 0; i < 300 && (window.__capAck || 0) === n; i++) await sleep(100); };
const settle = async () => { await sleep(1500); for (let i = 0; i < 60 && document.querySelector('.ls.on:not(.out)'); i++) await sleep(500); await sleep(1500); };
const GL = await imp('goal'); const info = [];
let lastTop = ''; const count = async (ms) => {
  let n = 0; const tally = {}; const o = new MutationObserver((l) => { n += l.length; for (const m of l) { const t = m.target.nodeType === 3 ? m.target.parentElement : m.target; const key = (String((t && t.getAttribute && t.getAttribute('class')) || (t && t.nodeName) || '?')).slice(0, 40) + ':' + m.type + ':' + (m.attributeName || ''); tally[key] = (tally[key] || 0) + 1; } });
  o.observe(document.getElementById('hud'), { subtree: true, childList: true, attributes: true, characterData: true });
  await sleep(ms); o.disconnect(); lastTop = Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => k.replace(/[^a-z0-9-]+/gi, '_').slice(0, 28) + '-' + Math.round(v / (ms / 1000))).join('__'); return Math.round(n / (ms / 1000) * 10) / 10;
};
w.clock = 11;
teleport(100, 77); await settle();
GL.setGoal({ kind: 'place', id: 'hud', name: 'Vismarkt', x: p.x + 500, y: p.y + 300 }, { quiet: true });
await cap('hud-lopen', 3000);
await sleep(9000);
const stil = await count(6000); await cap('dom-stil-' + String(stil).replace('.', '_'), 100); await cap('src-stil__' + lastTop, 100);
const proto = w.vehicles.find((v) => v.model && !v.isBoat && !v.isBike && !v.isScooter && !v.isHeli && !v.isPlane && !v.isPolice);
const rp = map.nearestRoadPoint(p.x, p.y, 80, false);
const car = new VEH.Vehicle(rp ? rp.x : p.x + 4, rp ? rp.y : p.y, 0, proto ? proto.model : undefined); w.vehicles.push(car);
p.enterVehicle(car, w);
GL.setGoal({ kind: 'place', id: 'hud2', name: 'Noordlaren', x: p.x + 2500, y: p.y + 2500 }, { quiet: true });
await sleep(3500);
const drive = setInterval(() => { car.speed = 9; car.vx = Math.cos(car.angle) * 9; car.vy = Math.sin(car.angle) * 9; }, 50);
await sleep(1500);
const rij = await count(6000); await cap('dom-rij-' + String(rij).replace('.', '_'), 100); await cap('src-rij__' + lastTop, 100);
await cap('hud-rijden', 200);
clearInterval(drive); car.speed = 0; car.vx = 0; car.vy = 0;
p.exitVehicle(map, w);
w.devInvuln = false; w.health = 100; await sleep(300); w.health = 38; w.armor = 60;
await cap('hud-schade', 900);
w.wanted = 2;
await cap('hud-gezocht', 1800);
w.wanted = 0;
w.addMessage('Tip: houd Shift ingedrukt om te rennen', 8, { kind: 'tip' });
w.addMessage('Je hebt €50 gekregen', 8, { kind: 'geld' });
await cap('hud-meldingen', 2500);
info.push('klaar');
console.log('INFO ' + info.join(' | '));
clearInterval(skipper);
console.log('[capture-done]');
