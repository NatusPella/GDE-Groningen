// Pakket 12 (#1143): het vertrekbord met de eerstvolgende treinen als tijdlijn in het echte spel. De speler staat stil bij een station
// (Groningen en een landhalte); het bord verschijnt na BORD_STIL s stilstaan. Beelden bij '[capture] <naam>', plus de maten van het bord.
//   node scripts/qa/f3m_beeld.mjs --squad=p12 --page=vertrekbord --out=<map in de eigen worktree>
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const key = (k, code, down) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, code, bubbles: true })); };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { key(' ', 'Space', true); key(' ', 'Space', false); await sleep(700); }
const D = window.__debug; const w = D.world; const p = w.player;
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const SL = await imp('stationlife');
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
const keep = setInterval(() => { w.wanted = 0; }, 250);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const out = { stations: [], errs: [] };
window.addEventListener('error', (e) => { if (out.errs.length < 8) out.errs.push(String(e.message)); });
await sleep(6000);
if (p.inVehicle) p.exitVehicle(w.map, w);
const alle = SL.allStations();
out.aantal = alle.length;
const kies = [/Groningen$|^Groningen/i, /Winsum/i, /Zuidhorn/i].map((re) => alle.find((s) => re.test(s.name)) || null).filter(Boolean);
for (const [i, s] of kies.entries()) {
  w.clock = i === 0 ? 8.5 : 17.25; // ochtendspits en avond
  p.x = s.x; p.y = s.y; p.vx = p.vy = 0; p.z = 0; p.vz = 0;
  for (let k = 0; k < 40; k++) { await sleep(1500); const e = document.querySelector('.stl'); if (e && e.offsetParent && e.getBoundingClientRect().width > 50) break; } // inladen en stilstaan: het bord komt na BORD_STIL
await sleep(1500);
  const el = document.querySelector('.stl');
  const bord = el && el.closest('[class*="mg"]');
  const r = (x) => { const b = x && x.getBoundingClientRect ? x.getBoundingClientRect() : null; return b ? { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } : null; };
  out.stations.push({ naam: s.name, bord: r(bord), tijdlijn: r(el), regels: el ? el.innerText.slice(0, 400) : null, venster: [innerWidth, innerHeight] });
  console.log('[capture] vertrekbord-' + i); await sleep(800);
}
clearInterval(skipper); clearInterval(keep);
return JSON.stringify(out);
