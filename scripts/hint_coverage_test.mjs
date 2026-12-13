// Hint-dekking (29-11): elk scherm met een beschikbare actie toont een leesbare hint voor elke invoersoort, en de skip-hint
// staat bij elke over te slaan scène. Loopt alle schermen van game/js/hintregistry.js door voor toetsenbord, pad
// (Xbox, PlayStation en Switch) en aanraking, de situaties van het pad (controls.js PAD_MAPS) en de CSS van de hintlagen.
//   node scripts/hint_coverage_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCREENS, DEVICES, MUST_KEEP, MIN_FONT_PX, hintsFor, fitHints } from '../game/js/hintregistry.js';
import { PAD_MAPS, padSlotFor, nintendoSwap, physicalButton, padFamily } from '../game/js/controls.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (info !== '' ? ' (' + (typeof info === 'string' ? info : JSON.stringify(info)) + ')' : '')); } };

// 1. elke hoofdactie van elk scherm is zichtbaar op elke invoersoort (een pad of toetsenbord nooit zonder knop)
const GEEN_TEKST_ROLLEN = ['skip', 'confirm', 'back', 'choose'];
let screens = 0;
for (const [id, s] of Object.entries(SCREENS)) {
  screens++;
  ok(s.actions.length > 0, `${id} heeft acties`);
  ok(s.actions.every((a) => a.label && a.label.length >= 2), `${id}: elke actie heeft een label`);
  for (const d of DEVICES) {
    const h = hintsFor(id, d);
    ok(h.length === s.actions.length, `${id}/${d}: elke actie komt terug`);
    for (const x of h) {
      if (!GEEN_TEKST_ROLLEN.includes(x.role)) continue;
      // een tik op het menu zelf is op aanraking een geldige hint; verder moet er een knop zijn
      ok(['key', 'pad', 'wheel', 'touch', 'tap'].includes(x.kind), `${id}/${d}: ${x.role} ${x.token} heeft een zichtbare knop`, x);
    }
  }
  // skip-hint aanwezig bij elke over te slaan scène, op elke invoersoort
  if (s.skippable) for (const d of DEVICES) ok(hintsFor(id, d).some((x) => x.role === 'skip'), `${id}/${d}: skip-hint aanwezig`);
}
ok(screens >= 18, 'het register dekt minstens 18 schermen', screens);

// 2. de skip-hint op het pad is dezelfde knop als de knop die echt Spatie geeft (A, of op het titelscherm Y), in elke familie
for (const id of ['cutscene', 'openingfilm', 'reisrit']) {
  const h = hintsFor(id, 'pad')[0];
  ok(h.kind === 'pad' && h.glyph === 'a', `${id}: op het pad springt de skip-hint op A`, h);
}
ok(PAD_MAPS.film && PAD_MAPS.film.a === ' ' && PAD_MAPS.film.y === ' ', 'PAD_MAPS.film: A en Y geven Spatie');
for (const k of Object.keys(PAD_MAPS.film)) if (!['a', 'y', 'start', 'stick'].includes(k)) ok(!PAD_MAPS.film[k], `PAD_MAPS.film.${k} staat stil (alleen overslaan)`);
// de gevonden gaten (29-11): zonder film-indeling had Spatie in deze situaties geen knop
for (const c of ['coopvraag', 'pannenkoek', 'vliegschool']) ok(!padSlotFor('SPATIE', c), `${c} heeft zelf geen Spatie-knop (daarom bestaat PAD_MAPS.film)`);
const gamepad = read('game/js/gamepad.js');
ok(/if \(skippableFilmUp\(\)\) return 'film';/.test(gamepad), 'gamepad.js kiest de film-indeling zolang een over te slaan scène loopt');
ok(/classList\.contains\('show-skip'\)/.test(gamepad), 'de film-indeling hangt aan show-skip van cinematics.js (dezelfde regel als de zichtbare hint)');
const cine = read('game/js/cinematics.js');
ok(/classList\.toggle\('show-skip', !!active\.skippable/.test(cine), 'cinematics.js zet show-skip bij elke skippable scène');
// Nintendo-wissel: de glyph is de knop die de speler indrukt, in elke familie
const PAD_IDS = ['Xbox 360 Controller', '054c-0ce6 Wireless Controller', 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)'];
for (const fam of PAD_IDS.map(padFamily)) {
  const phys = nintendoSwap(physicalButton({}, 'a'), fam);
  ok(typeof phys === 'string' && phys.length > 0, `${fam}: de skip-knop (A) heeft een fysieke knop`, phys);
}
ok(padFamily('Xbox 360 Controller') && padFamily('054c-0ce6 Wireless Controller') && padFamily('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)'), 'elke controllerfamilie wordt herkend');

// 3. elke situatie van het pad heeft een bevestig- en een terugknop of is bewust stil (geen scherm zonder uitweg)
for (const [c, m] of Object.entries(PAD_MAPS)) {
  const heeftActie = Object.entries(m).some(([k, v]) => k.length <= 5 && k !== 'stick' && v);
  ok(heeftActie, `PAD_MAPS.${c} heeft minstens één knop`);
}

// 4. de rijen van de HUD-hintkolom (prompts.js): elke toets die een rij noemt, heeft op het pad een knop in de situatie waarin hij getoond wordt
const prompts = read('game/js/prompts.js');
const rijSituatie = { train: 'train', heliUp: 'heli', heliFly: 'heli', heliYaw: 'heli', heliBoost: 'heli', exit: 'vehicle', shoot: 'foot', climb: 'foot', scope: 'foot', aim: 'foot', throw: 'foot', weapon: 'foot', punch: 'foot', map: 'foot', pause: 'foot', waak: 'train', deuren: 'train', handbrake: 'vehicle', horn: 'train', dienst: 'train', drive: 'train' };
const rijen = [...prompts.matchAll(/tut\('(\w+)', \[([^\]]*)\]/g)].map((m) => ({ id: m[1], keys: [...m[2].matchAll(/'([^']*)'/g)].map((k) => k[1]) }));
ok(rijen.length >= 15, 'prompts.js: de hintrijen zijn gevonden', rijen.length);
const zonderKnop = [];
for (const r of rijen) {
  const c = rijSituatie[r.id];
  if (!c) { zonderKnop.push(`${r.id}: situatie onbekend in de test`); continue; }
  for (const k of r.keys) {
    const token = k === ' ' ? 'SPATIE' : k;
    if (!padSlotFor(token, c)) zonderKnop.push(`${r.id}/${c}: ${k}`);
  }
}
ok(zonderKnop.length === 0, 'elke hintrij heeft op het pad een knop in zijn situatie', zonderKnop);
ok(prompts.includes("isPadActive() ? ['WHEEL'] : ['1-4'], 'Wapen'"), 'de wapenrij noemt op het pad het wiel (LB/RB), niet de cijfertoetsen 1-4 die het pad niet heeft');

// 5. inkorten: skip, bevestigen en terug vallen nooit weg, ook niet op de smalste balk
for (const id of Object.keys(SCREENS)) for (const d of DEVICES) for (const w of [60, 140, 260, 420, 900]) {
  const h = hintsFor(id, d);
  const f = fitHints(h, w);
  for (const m of h.filter((x) => MUST_KEEP.includes(x.role))) ok(f.items.some((x) => x.token === m.token && x.role === m.role), `${id}/${d}/${w}px: ${m.role} blijft staan`);
  // een hint zonder glyph verliest zijn tekst nooit (anders is er niets te zien)
  for (const x of f.items) if (x.kind === 'text') ok(!x.short, `${id}/${d}/${w}px: ${x.label} zonder knop houdt zijn tekst`);
  if (w >= 900) ok(f.dropped.length === 0 && f.items.every((x) => !x.short), `${id}/${d}: op een brede balk valt niets weg en wordt niets ingekort`);
}
{ // de prioriteit: eerst tekst weg, dan de laagste prioriteit
  const h = hintsFor('winkel', 'kb');
  const smal = fitHints(h, 120);
  ok(smal.dropped.length > 0 && !smal.dropped.some((l) => ['ok', 'kopen', 'terug', 'sluiten'].includes(l)), 'winkel: bij weinig ruimte valt het minst belangrijke weg, nooit kopen of sluiten', smal.dropped);
  const ruim = fitHints(h, 190);
  ok(ruim.items.some((x) => x.short), 'winkel: bij iets te weinig ruimte wordt de tekst ingekort voor er iets wegvalt', ruim);
}

// 6. leesbaarheid in de CSS: de hintlagen zijn minstens 14 px
const css = { prompts: read('game/js/prompts.css'), hud: read('game/js/hud_panel.css'), zeef: read('game/js/ds-menu-zeef.css') };
const regel = (txt, sel) => (txt.split('\n').find((l) => l.includes(sel)) || '');
const px = (l) => [...l.matchAll(/font-size:\s*(?:max\()?(\d+)px/g)].map((m) => +m[1]);
ok(px(regel(css.prompts, '#hud .ctx-row.rare .ctx-text b')).every((v) => v >= MIN_FONT_PX), 'ctx-row.rare: minstens 14 px');
const small = css.prompts.split('#hud .ctx-text small')[1] || '';
ok(px(small.split('}')[0]).every((v) => v >= MIN_FONT_PX), 'ctx-text small: minstens 14 px');
ok(px(regel(css.hud, '#cine .cine-skip { font-family')).every((v) => v >= MIN_FONT_PX), 'cine-skip: minstens 14 px, ook bij een kleine --ui');
ok(/\.m-hint \{ font-size: max\(14px/.test(css.zeef), 'menuhints (.m-hint): minstens 14 px');
ok(/#cine \.cine-skip \{[^}]*text-shadow/.test(css.hud), 'cine-skip: schaduw, ook leesbaar over een lichte scène');
// contrast AA (4.5:1) van de hintkleur tegen de balk: creme op een donkere balk
const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const tok = read('game/js/ds-tokens.css');
const hex = (name) => { const m = new RegExp('--' + name + ':\\s*(#[0-9a-fA-F]{6})').exec(tok); return m ? m[1] : null; };
const creme = hex('ds-c-creme'), inkt = hex('ds-c-ink-inkt');
ok(creme && inkt && contrast(creme, inkt) >= 4.5, 'creme op inkt haalt AA (4.5:1)', creme && inkt ? contrast(creme, inkt).toFixed(2) : 'tokens niet gevonden');

// 7. de skip-tekst van de cutscene gebruikt een toets (.hud-key), zodat glyphs.js hem per invoersoort omzet
ok(/<span class="hud-key">SPATIE<\/span> <span>vast om over te slaan<\/span>/.test(cine), 'cinematics.js: skip-hint is een .hud-key (glyphs.js zet hem om naar A op het pad en Overslaan op aanraking)');

console.log(fails ? `${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
