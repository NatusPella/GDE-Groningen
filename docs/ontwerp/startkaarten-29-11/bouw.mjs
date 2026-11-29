// Bouwt de drie mockups van de kaart "Hoe pittig moet het zijn?" (ontwerp 29-11, eigenaar: "te veel tekst") naar
// docs/ontwerp/startkaarten-29-11/{a,b,c}-*.html. Alleen DS3-CSS uit game/js (geen nieuwe kleur of lettertype).
//   node docs/ontwerp/startkaarten-29-11/bouw.mjs   daarna: node docs/ontwerp/startkaarten-29-11/schiet.mjs
import fs from 'node:fs';
import { pagina as paginaVan } from './pagina.mjs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const { icoon } = await import(pathToFileURL(path.join(ROOT, 'game', 'js', 'icons.js')).href);
const { keyLabelHtml } = await import(pathToFileURL(path.join(ROOT, 'game', 'js', 'keycap.js')).href);
const { LEVEL_TEXT } = await import(pathToFileURL(path.join(ROOT, 'game', 'js', 'difficulty.js')).href);
const { levelMeters, CARD_TEXT } = await import(pathToFileURL(path.join(ROOT, 'game', 'js', 'difficultycard.js')).href);

const pagina = (titel, body, css) => paginaVan(titel, body, { css });



const NIVEAUS = [['ontspannen', '1'], ['standaard', '2'], ['uitdagend', '3']];
const kort = { ontspannen: 'Meer tijd, rustige politie', standaard: 'Zoals bedoeld', uitdagend: 'Krap en scherp' };
const woorden = (id) => levelMeters(id).map((m) => `${m.label} ${m.woord}`).join(', ');
const meters = (id, mod = '') => `<span class="dk-meters ${mod}" role="img" aria-label="${woorden(id)}">${levelMeters(id).map((m) => `<span class="dk-meter" data-n="${m.n}" title="${m.label}: ${m.woord}">${icoon(m.icoon)}<span class="dk-blok"><i></i><i></i><i></i></span></span>`).join('')}</span>`;
const kaart = (id, toets, extra = '') => `<button type="button" class="sk-keuze dk-keuze" ${id === 'standaard' ? 'autofocus' : ''}><span class="sk-toets">${keyLabelHtml(toets)}</span><span class="sk-label">${LEVEL_TEXT[id].naam}</span>${id === 'standaard' ? '<span class="dk-tag">Aanbevolen</span>' : ''}<span class="sk-uitleg">${kort[id]}</span>${meters(id)}${extra}</button>`;
const kop = `<p class="os-eb">${CARD_TEXT.eyebrow}</p><h2>${CARD_TEXT.titel}</h2>`;
const aanpassen = `<div class="os-knoppen dk-onder"><button type="button" class="os-knop dk-aanpassen dk-klein">${CARD_TEXT.aanpassen} <span class="sk-toets-in">${keyLabelHtml('4')}</span></button></div>`;

const basis = '.dk-meters{flex-direction:row;flex-wrap:wrap;gap:6px 14px;margin-top:auto;padding-top:10px}.dk-meter{display:inline-flex;gap:6px;grid-template-columns:none}.dk-keuze{min-height:150px}.dk-klein{font-size:19px;padding:6px 16px}';
const A = pagina('A: grote kaarten', `<section class="os-kaart sk-kaart dk-kaart">${kop}<div class="sk-knoppen dk-knoppen">${NIVEAUS.map(([i, t]) => kaart(i, t)).join('')}</div>${aanpassen}</section>`, basis);
// B: rijen onder elkaar: naam en zin links, meters rechts (voor smalle schermen)
const rij = (id, t) => `<button type="button" class="sk-keuze dk-keuze" ${id === 'standaard' ? 'autofocus' : ''} style="flex-direction:row;align-items:center;min-height:0;gap:18px"><span class="sk-toets" style="position:static">${keyLabelHtml(t)}</span><span style="display:flex;flex-direction:column;gap:2px;flex:1"><span class="sk-label" style="font-size:26px">${LEVEL_TEXT[id].naam}</span><span class="sk-uitleg">${kort[id]}</span></span>${id === 'standaard' ? '<span class="dk-tag">Aanbevolen</span>' : ''}${meters(id, 'b')}</button>`;
const B = pagina('B: rijen', `<section class="os-kaart sk-kaart dk-kaart" style="width:min(640px,100%)">${kop}<div class="sk-knoppen" style="grid-template-columns:1fr">${NIVEAUS.map(([i, t]) => rij(i, t)).join('')}</div>${aanpassen}</section>`, basis + '.dk-meters.b{margin:0;padding:0}');
// C: alleen naam en zin; de meters alleen bij de kaart met focus
const C = pagina('C: kaarten, meters bij focus', `<section class="os-kaart sk-kaart dk-kaart">${kop}<div class="sk-knoppen dk-knoppen">${NIVEAUS.map(([i, t]) => kaart(i, t)).join('')}</div>${aanpassen}</section>`, basis + '.dk-keuze .dk-meters{visibility:hidden}.dk-keuze:focus .dk-meters,.dk-keuze:hover .dk-meters{visibility:visible}.dk-keuze{min-height:120px}');
fs.writeFileSync(path.join(HERE, 'a-grote-kaarten.html'), A);
fs.writeFileSync(path.join(HERE, 'b-rijen.html'), B);
fs.writeFileSync(path.join(HERE, 'c-meters-bij-focus.html'), C);
console.log('mockups klaar');
