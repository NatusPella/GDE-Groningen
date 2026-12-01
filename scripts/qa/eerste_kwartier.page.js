// Eerste kwartier als nieuwe speler (UX-ronde 01-12): echt door het menu, de opening in real time uitkijken, daarna lopen, kaart en pauzemenu.
// Page-script voor scripts/qa/menufoto.mjs --page=eerste_kwartier.page.js. Geeft een JSON terug en maakt beelden ([capture] naam).
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
const key = (k, code, ty) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const tap = (k, code) => { key(k, code, 'keydown'); key(k, code, 'keyup'); };
const uit = { stappen: [], menu: [] };
const note = (naam, data) => uit.stappen.push({ naam, ...data });
const tekst = (el) => ((el && el.innerText) || '').replace(/\s+/g, ' ').trim();
let nr = 0;
const cap = (naam) => { nr++; console.log(`[capture] k${String(nr).padStart(3, '0')}-${naam}`); };
const sichtbaar = () => [...document.querySelectorAll('button, [role=button]')].filter((b) => b.offsetParent && !b.disabled).slice(0, 14).map((b) => tekst(b).slice(0, 30));
// 1. het menu
await sleep(2500);
cap('boot-menu');
note('menu0', { knoppen: sichtbaar(), tekst: tekst(document.body).slice(0, 500) });
let laatste = ''; let gestart = false;
for (let i = 0; i < 200 && !gestart; i++) {
  gestart = document.body.classList.contains('game-started');
  if (gestart) break;
  const t = tekst(document.body).slice(0, 400);
  if (t !== laatste) { cap('menu-stap'); uit.menu.push({ i, knoppen: sichtbaar(), tekst: t.slice(0, 300) }); laatste = t; }
  if (i % 3 === 2) tap('Enter', 'Enter');
  await sleep(1000);
}
const dbg = window.__debug;
for (let i = 0; i < 120 && !(dbg && dbg.world && dbg.world.map); i++) await sleep(500);
const w = dbg.world; const p = w.player;
const cine = await imp('cinematics');
note('gestart', { positie: [Math.round(p.x), Math.round(p.y)], cine: cine.isCinematicActive() });
// 2. de opening in real time
let metCine = false; let wacht = 0;
for (; wacht < 60 && !cine.isCinematicActive(); wacht++) await sleep(500);
const t0 = Date.now(); let n = 0;
while (cine.isCinematicActive() && Date.now() - t0 < 240000) { n++; if (n % 2 === 0) cap(`opening-${Math.round((Date.now() - t0) / 1000)}s`); await sleep(2500); metCine = true; }
note('opening', { wachtOpStartS: wacht / 2, duurS: Math.round((Date.now() - t0) / 1000), metCine });
await sleep(2500);
cap('na-opening');
note('na-opening', { stap: window.__story && window.__story.state ? JSON.stringify(window.__story.state()).slice(0, 300) : null, hud: tekst(document.getElementById('hud')).slice(0, 400), speler: [Math.round(p.x), Math.round(p.y)] });
w.devInvuln = true;
// 3. eerste beweging: wachten, dan lopen
await sleep(6000); cap('stil-6s');
note('stil', { hud: tekst(document.getElementById('hud')).slice(0, 500) });
key('w', 'KeyW', 'keydown');
for (let i = 0; i < 8; i++) { await sleep(1500); cap(`lopen-${i}`); }
key('w', 'KeyW', 'keyup');
note('gelopen', { speler: [Math.round(p.x), Math.round(p.y)], hud: tekst(document.getElementById('hud')).slice(0, 500) });
// 4. kaart en pauzemenu
tap('m', 'KeyM'); await sleep(2500); cap('kaart'); note('kaart', { tekst: tekst(document.body).slice(0, 500) });
tap('Escape', 'Escape'); await sleep(1500); cap('na-esc-1');
tap('Escape', 'Escape'); await sleep(1500); cap('na-esc-2');
note('pauze', { tekst: tekst(document.body).slice(0, 800) });
tap('Escape', 'Escape'); await sleep(1500); cap('na-esc-3');
return JSON.stringify(uit);
