// P28: de wachter in index.html vóór de modules: een mislukte modulegrafiek of een boot die niet start geeft een foutregel en een knop.
//   node scripts/webboot_modulefout_test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (i !== '' ? ' (' + JSON.stringify(i) + ')' : '')); } };
const html = readFileSync(new URL('../game/index.html', import.meta.url), 'utf8');
const i = html.indexOf('window.__gdeModuleFout');
const start = html.lastIndexOf('<script>', i), eind = html.indexOf('</script>', i);
const code = html.slice(start + 8, eind);
ok(/<script type="module" src="js\/main\.js"><\/script>/.test(html), 'de moduletag staat er zonder inline handler (CSP, #1602)');
ok(html.indexOf(code) < html.indexOf('<script type="module" src="js/main.js"'), 'de wachter staat vóór de modules');

function maak() {
  const nodes = {};
  const st = { textContent: 'Grunn wordt wakker', className: 'ld-status' };
  const box = { kinderen: [], appendChild(k) { this.kinderen.push(k); } };
  const document = { querySelector: (s) => (s === '#loading .ld-status' ? st : s === '#loading .bt-load' ? box : null), getElementById: (id) => box.kinderen.find((k) => k.id === id) || null, createElement: () => ({ focus() {} }) };
  const timers = [];
  const win = { __gdeBoot: false };
  const luisteraars = [];
  const ctx = vm.createContext({ addEventListener: (naam, fn, vang) => luisteraars.push({ naam, fn, vang }), window: win, document, location: { reload() { ctx.herlaad = true; } }, setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.length; }, clearTimeout: (t) => { if (timers[t - 1]) timers[t - 1].f = null; } });
  vm.runInContext(code, ctx);
  return { st, box, win, timers, ctx, luisteraars };
}
{ const c = maak();
  const l = c.luisteraars.find((x) => x.naam === 'error');
  ok(!!l && l.vang === true, 'een error-luisteraar in de vangfase (een mislukte lading bubbelt niet)');
  l.fn({ target: { tagName: 'IMG', src: 'js/main.js' } }); l.fn({ target: { tagName: 'SCRIPT', src: 'https://x.test/anders.js' } }); l.fn({ target: c.win });
  ok(c.box.kinderen.length === 0, 'andere fouten doen niets');
  l.fn({ target: { tagName: 'SCRIPT', src: 'https://x.test/js/main.js' } });
  ok(c.box.kinderen.length === 1, 'een mislukte main.js geeft de foutregel');
}
{ const c = maak();
  c.win.__gdeModuleFout();
  ok(/kon niet worden geladen/.test(c.st.textContent) && /error/.test(c.st.className), 'modulefout: regel met oorzaak en vervolgstap', c.st.textContent);
  ok(c.box.kinderen.length === 1 && c.box.kinderen[0].id === 'boot-reload' && /ds-z-knop/.test(c.box.kinderen[0].className), 'modulefout: knop Opnieuw laden');
  c.box.kinderen[0].onclick(); ok(c.ctx.herlaad === true, 'de knop laadt de pagina opnieuw');
  c.win.__gdeModuleFout(); ok(c.box.kinderen.length === 1, 'niet dubbel'); }
{ const c = maak();
  ok(c.timers.length === 1 && c.timers[0].ms >= 30000 && c.timers[0].ms <= 90000, 'een timer van 30 tot 90 s', c.timers.map((t) => t.ms));
  c.timers[0].f(); ok(/duurt te lang/.test(c.st.textContent), 'timer zonder boot: de foutregel'); }
{ const c = maak(); c.win.__gdeBootGezien(); ok(c.timers[0].f === null, 'main.js gestart: de timer is weg'); c.win.__gdeBoot = true; c.win.__gdeModuleFout(); ok(c.box.kinderen.length === 0, 'geen foutregel als het spel draait'); }
const main = readFileSync(new URL('../game/js/main.js', import.meta.url), 'utf8');
ok(/async function boot\(\) \{\n  window\.__gdeBoot = true;/.test(main), 'boot() zet de vlag als eerste regel');
console.log(fails ? `${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
