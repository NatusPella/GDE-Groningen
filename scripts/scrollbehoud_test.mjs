// Scrollen in Land en bedrijf (29-11): een lijst van 100 rijen is scrolbaar, de scrollstand blijft bij opnieuw tekenen en de selectie blijft in beeld.
// Het gedrag zit in game/js/scrollbehoud.js (puur, met een nagebootst scrollgebied) en in de CSS-keten van het boerderijpaneel (bronchecks).
// De echte layout is bekeken met een headless-Chrome-proefpagina (.scr, niet in git); dit bestand dekt de logica en de regels.
//   node scripts/scrollbehoud_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bewaarScroll, inBeeld, houInBeeld } from '../game/js/scrollbehoud.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL ' + name); } };

// Een nagebootst scrollgebied: 100 rijen van 40 px in een gebied van 400 px (met de bovenkant op y = 100).
class Gebied {
  constructor(rijen, rijH = 40, h = 400) { this.rijen = rijen; this.rijH = rijH; this.clientHeight = h; this._top = 0; this.y = 100; }
  get scrollHeight() { return this.rijen * this.rijH; }
  get scrollTop() { return this._top; }
  set scrollTop(v) { this._top = Math.max(0, Math.min(v, this.scrollHeight - this.clientHeight)); }
  getBoundingClientRect() { return { top: this.y, bottom: this.y + this.clientHeight }; }
  rij(i) { const g = this; return { getBoundingClientRect() { const t = g.y + i * g.rijH - g._top; return { top: t, bottom: t + g.rijH }; } }; }
}

// 1. een lijst met 100 items is scrolbaar en de balk kan tot onderaan
const g = new Gebied(100);
ok(g.scrollHeight > g.clientHeight, '100 rijen zijn hoger dan het gebied');
g.scrollTop = 1e9;
ok(g.scrollTop === g.scrollHeight - g.clientHeight, 'scrollen komt onderaan uit en niet verder');
g.scrollTop = 0;

// 2. de scrollstand blijft bij opnieuw tekenen
g.scrollTop = 1234;
const herstel = bewaarScroll(g);
g.scrollTop = 0; // opnieuw getekend: de balk springt naar boven
herstel();
ok(g.scrollTop === 1234, 'de scrollstand komt terug na het tekenen');

// 3. een kortere lijst na het tekenen: begrensd, geen fout
g.scrollTop = 3000;
const h2 = bewaarScroll(g);
g.rijen = 20; g.scrollTop = 0; h2();
ok(g.scrollTop === g.scrollHeight - g.clientHeight, 'een kortere lijst begrenst de stand op het nieuwe maximum');
g.rijen = 100;

// 4. een ander onderdeel begint bovenaan
g.scrollTop = 800;
const h3 = bewaarScroll(g, false);
g.scrollTop = 500; h3();
ok(g.scrollTop === 0, 'een ander onderdeel begint bovenaan');

// 5. geen gebied: geen fout
ok(typeof bewaarScroll(null) === 'function' && bewaarScroll(null)() === undefined, 'zonder gebied is bewaarScroll een lege functie');
ok(houInBeeld(null, null) === null && inBeeld(null, null) === true, 'zonder gebied of element gebeurt er niets');

// 6. de selectie blijft in beeld, in beide richtingen, en alleen het gebied scrolt
g.scrollTop = 0;
const laag = g.rij(30); // rij 30 ligt op y = 100 + 1200: ver onder het gebied
ok(!inBeeld(g, laag), 'een rij ver onderaan is niet in beeld');
houInBeeld(g, laag);
ok(inBeeld(g, laag), 'na houInBeeld is de rij onderaan in beeld');
g.scrollTop = 2000;
const hoog = g.rij(2);
ok(!inBeeld(g, hoog), 'een rij ver bovenaan is niet in beeld');
houInBeeld(g, hoog);
ok(inBeeld(g, hoog), 'na houInBeeld is de rij bovenaan in beeld');
const zichtbaar = g.rij(g.scrollTop / g.rijH + 3);
const voor = g.scrollTop;
houInBeeld(g, zichtbaar);
ok(g.scrollTop === voor, 'een rij die al in beeld is scrolt niets');

// 7. de CSS-keten: de Boerderij-sub is een kolom met hoogtegrens, .bd-pane scrolt, de andere bladen scrollen zelf
const css = fs.readFileSync(path.join(root, 'game/js/farm.css'), 'utf8');
ok(/\.pm-vsub\.pm-boerderij \{[^}]*display: flex; flex-direction: column; min-height: 0/.test(css), 'de Boerderij-sub is een kolom met min-height 0');
ok(/\.pm-vsub\.pm-boerderij > \.bd-main \{[^}]*display: flex[^}]*min-height: 0/.test(css), '.bd-main is flex en krimpt (de oude regel zette display: block)');
ok(/\.bd-main > \.bd-pane \{[^}]*min-height: 0/.test(css), '.bd-pane krimpt tot de hoogte van het blad');
ok(/\.pm-vsub\.pm-bezit-sub \{[^}]*overflow-y: auto/.test(css), 'Overzicht, Bedrijven, Te koop, Snackwagen en Club scrollen zelf');
const menu = fs.readFileSync(path.join(root, 'game/js/menu.css'), 'utf8');
ok(/\.m-pane \{[^}]*overflow-y: auto/.test(menu), '.m-pane (de basis van .bd-pane) heeft overflow-y: auto');
const pm = fs.readFileSync(path.join(root, 'game/js/pausemenu.css'), 'utf8');
ok(/\.pm-vopd:not\(\[hidden\]\) \{ display: flex; flex-direction: column; min-height: 0; \}/.test(pm), 'Opdrachten is een kolom, ook als Personages nog niet is geopend');

// 8. de panelen bewaren hun scrollstand bij het opnieuw tekenen
const bd = fs.readFileSync(path.join(root, 'game/js/boerderijui.js'), 'utf8');
ok(/bewaarScroll\(oudPane, getekendOnderdeel === gekozen\)/.test(bd) && /herstelScroll\(nieuwPane\)/.test(bd), 'boerderijui bewaart en herstelt de scrollstand');
ok(/houInBeeld\(nieuwPane, document\.activeElement\)/.test(bd), 'boerderijui houdt de focus in beeld');
ok(/scrollTop = 0; \/\/ ander onderdeel/.test(bd), 'een ander onderdeel (focusin op een tab) begint bovenaan');
const bz = fs.readFileSync(path.join(root, 'game/js/bezitui.js'), 'utf8');
ok(/subs\.map\(\(p\) => bewaarScroll\(p\)\)/.test(bz) && /herstelScroll\.forEach/.test(bz), 'bezitui bewaart en herstelt de scrollstand van elk blad');

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
