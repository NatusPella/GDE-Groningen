// Hoofdmenu en Nieuw spel als nieuwe speler (UX-ronde 01-12). Draai met GDE_MENU_TEST=1 via scripts/qa/menufoto.mjs --page=eerste_kwartier_menu.page.js.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tap = (k, code) => { for (const ty of ['keydown', 'keyup']) for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const tekst = (el) => ((el && el.innerText) || '').replace(/\s+/g, ' ').trim();
const uit = { stappen: [] };
let nr = 0; let laatste = '';
const cap = (naam) => { nr++; console.log(`[capture] m${String(nr).padStart(2, '0')}-${naam}`); };
const knoppen = () => [...document.querySelectorAll('button, [role=button]')].filter((b) => b.offsetParent && !b.disabled).slice(0, 16).map((b) => tekst(b).slice(0, 36));
await sleep(3000);
const laden = () => { const l = document.getElementById('loading'); return !!(l && l.offsetParent && !l.classList.contains('done')); };
for (let i = 0; i < 240; i++) {
  if (document.body.classList.contains('intro-montage') || document.body.classList.contains('cine-hide-hud')) { cap('film'); break; }
  const t = tekst(document.body).slice(0, 500);
  if (t !== laatste) { cap('stap'); uit.stappen.push({ i, knoppen: knoppen(), tekst: t.slice(0, 350), focus: document.activeElement ? tekst(document.activeElement).slice(0, 40) : '' }); laatste = t; }
  if (!laden() && i % 4 === 3) tap('Enter', 'Enter');
  await sleep(1000);
}
await sleep(4000); cap('laden-of-film');
return JSON.stringify(uit);
