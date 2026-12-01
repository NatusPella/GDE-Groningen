// De kaart "Hoe pittig moet het zijn?" in het echte spel (UX-ronde 01-12): opent hem zoals Nieuw spel dat doet (openDifficultyCard), met beelden van niveaus en Aanpassen.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const key = (k, code) => { for (const ty of ['keydown', 'keyup']) for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const imp = (f) => import('/js/' + f + '.js');
const tekst = (el) => ((el && el.innerText) || '').replace(/\s+/g, ' ').trim();
for (let i = 0; i < 240 && !(window.__debug && window.__debug.world && window.__debug.world.map); i++) await sleep(500);
const cine = await imp('cinematics');
for (let i = 0; i < 60 && cine.isCinematicActive(); i++) { try { cine.skipCinematic(); } catch (e) { /* geen */ } await sleep(500); }
await sleep(2500);
const D = await imp('difficultyui');
const p = D.openDifficultyCard({});
await sleep(1800); console.log('[capture] d01-niveaus');
const uit = { niveaus: tekst(document.body).slice(0, 400) };
key('ArrowRight', 'ArrowRight'); await sleep(800); console.log('[capture] d02-focus');
key('4', 'Digit4'); await sleep(1500); console.log('[capture] d03-aanpassen');
uit.aanpassen = tekst(document.body).slice(0, 600);
key('Escape', 'Escape'); await sleep(800);
key('Escape', 'Escape'); await sleep(800); console.log('[capture] d04-dicht');
return JSON.stringify(uit);
