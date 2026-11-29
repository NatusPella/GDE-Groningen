// Rendert de echte startkaarten van het spel (de HTML-functies uit game/js) naar losse pagina's voor een voor/na-beeld:
//   node docs/ontwerp/startkaarten-29-11/kaarten.mjs <voor|na>   schrijft .scr/startkaarten/<tag>/*.html
// daarna: node docs/ontwerp/startkaarten-29-11/schiet.mjs .scr/startkaarten/<tag>/shots <html,html,..>
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { pagina, ROOT } from './pagina.mjs';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.window = globalThis;
globalThis.navigator ??= {};
globalThis.document = { addEventListener() {}, removeEventListener() {}, hidden: false, body: null, head: null, activeElement: null };
const imp = (f) => import(pathToFileURL(path.join(ROOT, 'game', 'js', f)).href);
const tag = process.argv[2] || 'na';
const uit = path.join(ROOT, '.scr', 'startkaarten', tag);
fs.mkdirSync(uit, { recursive: true });
const rel = path.relative(uit, path.join(ROOT, 'game')).split(path.sep).join('/');
const schrijf = (naam, titel, html, o = {}) => fs.writeFileSync(path.join(uit, naam + '.html'), pagina(titel, html, { gameRel: rel, ...o }));

const UI = await imp('difficultyui.js');
const LUI = await imp('launchchoiceui.js');
const HM = await imp('hoofdmenu.js');
schrijf('moeilijkheid', 'Moeilijkheid', UI.levelViewHtml({ level: 'standaard' }), { css: '.dk-keuze[data-voorkeur]{}' });
schrijf('moeilijkheid-opties', 'Moeilijkheid, opties', UI.optionsViewHtml({ level: 'standaard', custom: {} }));
schrijf('hoofdmenu-nieuw', 'Hoofdmenu zonder save', LUI.hoofdmenuHtml({ items: HM.menuItems({ heeftSave: false, desktop: true, aantal: 0 }), summary: null, versie: 'v0.67' }), { overlay: false });
schrijf('hoofdmenu-save', 'Hoofdmenu met save', LUI.hoofdmenuHtml({ items: HM.menuItems({ heeftSave: true, desktop: true, aantal: 2 }), summary: { name: 'Tammo', playSeconds: 5400, savedAt: Date.now() - 3600000, money: 1200, goal: 'Haal de bestelling op' }, versie: 'v0.67' }), { overlay: false });
console.log('klaar', tag, uit);
