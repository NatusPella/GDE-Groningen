// Eerste kwartier met echte invoer (UX-ronde 01-12, run.mjs --page=scripts/bot/eerstekwartier.page.js): na de opening meet het de
// lopen-regel in de doelkaart (16 s), loopt, opent kaart en pauzemenu en speelt M01 (Berend) tot en met zijn scène, met beelden.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
for (let i = 0; i < 600 && !window.__bot; i++) await sleep(100);
const B = window.__bot;
if (!B) return JSON.stringify({ result: 'FOUT', reason: 'window.__bot ontbreekt' });
const world = B.world, player = B.player;
world.devInvuln = true;
const out = { keys: [] };
const shot = (n) => B.shot('k-' + n);
const keysZichtbaar = () => { const e = document.querySelector('#hud .hud-obj-keys'); const m = document.querySelector('#hud .hud-mission'); return { hidden: e ? e.hidden : null, display: e ? getComputedStyle(e).display : null, fresh: m ? m.classList.contains('obj-fresh') : null, titel: m ? (m.querySelector('.hud-mission-label') || {}).textContent : null, tekst: e ? e.innerText.replace(/\s+/g, ' ').slice(0, 80) : null }; };
const cine = await imp('cinematics');
// de opening overslaan zoals een speler (Spatie ingedrukt), tot de film voorbij is
for (let i = 0; i < 80 && !(cine.isCinematicActive() || i > 20); i++) await sleep(250);
for (let i = 0; i < 200 && cine.isCinematicActive(); i++) { B.down(' '); await sleep(400); B.up(' '); await sleep(100); }
B.releaseAll();
const t0 = performance.now();
for (const s of [0.5, 4, 10, 15, 19]) { while ((performance.now() - t0) / 1000 < s) await sleep(100); out.keys.push({ s, ...keysZichtbaar() }); shot('lopenregel-' + s); }
// lopen met echte toetsen
B.down('w'); await sleep(3500); shot('lopen'); B.up('w');
out.na = { x: Math.round(player.x), y: Math.round(player.y) };
await B.press('m', 120); await sleep(2500); shot('kaart'); await B.press('escape', 120); await sleep(1200); shot('na-kaart-esc');
await B.press('escape', 120); await sleep(2000); shot('pauzemenu');
const PM = await imp('pausemenu');
for (const tab of ['verhaal', 'phone', 'telefoon']) { try { PM.openPauseMenu(tab); await sleep(1800); shot('menu-' + tab); } catch (e) { out['fout-' + tab] = String(e).slice(0, 80); } }
try { PM.closePauseMenu(); } catch (e) { /* al dicht */ }
await sleep(800);
// M01 (Berend): de scène zelf uitkijken
out.jump = window.__story.jump('M01');
await sleep(3000);
for (let i = 0; i < 40; i++) { shot('m01-' + String(i).padStart(2, '0')); if (!cine.isCinematicActive() && i > 4) break; await sleep(3000); }
await sleep(2500); shot('m01-na-scene');
out.hud = (document.getElementById('hud') || {}).innerText ? document.getElementById('hud').innerText.replace(/\s+/g, ' ').slice(0, 300) : '';
B.releaseAll();
return JSON.stringify({ result: 'KLAAR', reason: 'eerstekwartier', out });
