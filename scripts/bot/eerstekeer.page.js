// Eerste-keer-melding in het echte spel (UX-ronde 01-12): opent een winkel (kleding) en een tweede keer, en leest de meldingen.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
for (let i = 0; i < 600 && !window.__bot; i++) await sleep(100);
const B = window.__bot;
if (!B) return JSON.stringify({ result: 'FOUT', reason: 'window.__bot ontbreekt' });
const out = {};
const txt = (sel) => [...document.querySelectorAll(sel)].map((e) => (e.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
const cine = await import('/js/cinematics.js');
for (let i = 0; i < 80 && cine.isCinematicActive(); i++) { try { cine.skipCinematic(); } catch (e) { /* geen */ } await sleep(400); }
await sleep(2000);
const S = await import('/js/shops.js');
const fake = (type) => ({ type, name: 'Testwinkel', tagline: '', x: B.player.x, y: B.player.y });
for (const type of ['kleding', 'kleding', 'super']) {
  try { S.openShopFromInterior(B.world, fake(type)); } catch (e) { out['fout-' + type] = String(e).slice(0, 100); }
  await sleep(1500);
  out[type + Date.now() % 1000] = txt('#hud .hud-msg, #hud .hud-messages, .hud-feed, #hud [class*="msg"]').slice(0, 6);
  B.shot('eerste-' + type + '-' + Object.keys(out).length);
  await B.press('escape', 120); await sleep(900); B.shot('eerste-na-' + type + '-' + Object.keys(out).length);
}
return JSON.stringify({ result: 'KLAAR', reason: 'eerstekeer', out });
