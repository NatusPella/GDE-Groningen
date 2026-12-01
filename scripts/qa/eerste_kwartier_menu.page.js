// Hoofdmenu en Nieuw spel als nieuwe speler (UX-ronde 01-12). Draai met GDE_MENU_TEST=1 via scripts/qa/menufoto.mjs --page=eerste_kwartier_menu.page.js
// (leeg profiel): elke 300 ms kijken, een beeld bij elke verandering, na een korte pauze Enter op de standaardknop.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tap = (k, code) => { for (const ty of ['keydown', 'keyup']) for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const tekst = (el) => ((el && el.innerText) || '').replace(/\s+/g, ' ').trim();
const uit = { stappen: [] };
let nr = 0; let laatste = ''; let sindsVerandering = 0;
const cap = (naam) => { nr++; console.log(`[capture] m${String(nr).padStart(2, '0')}-${naam}`); };
const zichtbaar = () => [...document.body.querySelectorAll('*')].filter((e) => e.offsetParent && e.children.length === 0 && (e.textContent || '').trim()).map((e) => (e.textContent || '').trim()).filter((t) => t.length < 60).slice(0, 40).join(' | ');
for (let i = 0; i < 700; i++) {
  if (document.body.classList.contains('intro-montage') || document.body.classList.contains('cine-hide-hud')) { cap('film'); uit.film = true; break; }
  const l = document.getElementById('loading'); const laden = !!(l && l.offsetParent && !l.classList.contains('done'));
  const t = zichtbaar();
  if (t !== laatste) { laatste = t; sindsVerandering = 0; if (!laden) { cap('stap'); uit.stappen.push({ i, tekst: t.slice(0, 400) }); } } else sindsVerandering++;
  if (!laden && sindsVerandering === 5) { tap('Enter', 'Enter'); uit.stappen.push({ i, enter: true }); }
  await sleep(300);
}
return JSON.stringify(uit);
