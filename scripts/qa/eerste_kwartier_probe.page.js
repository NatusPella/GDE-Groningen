// Sonde (UX-ronde 01-12): staat de lopen-regel in de doelkaart na de opening? Volgt de HUD-klassen tijdens de echte opening.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
const uit = { tijdlijn: [] };
for (let i = 0; i < 120 && !(window.__debug && window.__debug.world && window.__debug.world.map); i++) await sleep(500);
const w = window.__debug.world;
const cine = await imp('cinematics');
const m = () => document.querySelector('#hud .hud-mission');
const snap = (tag) => uit.tijdlijn.push({ tag, t: Math.round(w.time * 10) / 10, cine: cine.isCinematicActive(), mission: m() ? m().className : null, hidden: m() ? m().hidden : null, titel: m() ? (m().querySelector('.hud-mission-label') || {}).textContent : null, body: document.body.className.replace(/\s+/g, ' ').slice(0, 200) });
for (let i = 0; i < 520; i++) { snap('t' + i); await sleep(500); if (i > 40 && !cine.isCinematicActive() && i > 100) { for (let j = 0; j < 20; j++) { snap('na'); await sleep(500); } break; } }
return JSON.stringify(uit);
