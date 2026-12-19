// UI-kritiekharnas zonder browser (#1260, #1236, #1213): node scripts/ui_critic_pure_test.mjs
// Bouwt de pure HUD- en kaartfragmenten met een fixture en keurt ze tegen de eigen CSS van het spel (zie scripts/ui_critic/purefixtures.mjs).
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { leesHtml, controleer, allCss, klassenInCss, klassenInJs, FIXTURES } from './ui_critic/purefixtures.mjs';
import { SCREENS } from './ui_critic/catalogus.mjs';

let n = 0;
const ok = (c, naam) => { n++; assert.ok(c, naam); };
// de lezer zelf
ok(leesHtml('<div class="a b"><p>Hoi</p><br><img src="x"></div>').fouten.length === 0, 'goede HTML');
ok(leesHtml('<div><p>Hoi</div>').fouten.length > 0, 'een niet gesloten tag valt op');
ok(leesHtml('<div id="x"></div><span id="x"></span>').fouten.some((f) => /dubbele id/.test(f)), 'een dubbele id valt op');
ok([...leesHtml('<p class="een twee">a</p>').klassen].join() === 'een,twee', 'klassen');
ok(leesHtml('<p>a &amp; b</p>').tekst === 'a & b', 'tekst en entiteiten');
ok(controleer('<p>Je hebt undefined euro</p>', {}).fouten.length > 0 && controleer('<p>NaN%</p>', {}).fouten.length > 0, 'code in de tekst valt op');
ok(controleer('<div class="x"></div>', {}).fouten.some((f) => /leeg/.test(f)), 'een leeg scherm valt op');
const zr = controleer('<p class="bestaatniet">hallo wereld</p>', { cssKlassen: new Set(['wel']) });
ok(zr.zonderRegel.join() === 'bestaatniet' && zr.onopgemaakt, 'een scherm zonder CSS valt op');
ok(!controleer('<p class="a b c d">hallo wereld</p>', { cssKlassen: new Set(['a', 'b', 'c']) }).onopgemaakt, 'een haakklasse zonder regel valt niet op');
// de fixtures tegen de echte css
const gameDir = fileURLToPath(new URL('../game', import.meta.url));
const cssKlassen = new Set([...klassenInCss(allCss(gameDir)), ...klassenInJs(gameDir)]);
ok(cssKlassen.size > 500, 'de CSS van het spel is gelezen (' + cssKlassen.size + ' klassen)');
const imp = (f) => import('../game/js/' + f + '.js');
// toestandsvlaggen die alleen in JS of in een scherm-eigen blok bestaan hoeven geen regel
const TOEGESTAAN = ['on', 'visible', 'good', 'bad', 'leeg', 'nu', 'klaar', 'straks', 'live', 'vervallen', 'actief'];
for (const f of FIXTURES) {
  let html;
  try { html = await f.bouw(imp); } catch (e) { assert.fail(`${f.id}: bouwen mislukt: ${String(e.message).slice(0, 120)}`); }
  const r = controleer(html, { cssKlassen, toegestaan: TOEGESTAAN });
  ok(r.fouten.length === 0, `${f.id}: ${r.fouten.join('; ')}`);
  ok(!r.onopgemaakt, `${f.id}: te veel klassen zonder CSS-regel (${r.zonderRegel.length} van ${r.klassen}): ${r.zonderRegel.join(', ')}`);
  ok(SCREENS.some((s) => s.id === f.id) || f.id === 'hud-vertrekbord', `${f.id} staat ook in de browsercatalogus`);
}
ok(FIXTURES.length >= 8, 'minstens acht fixtures');
console.log(`ui_critic_pure_test: ${n} controles ok (${FIXTURES.length} fixtures)`);
