// Eén ding tegelijk in beeld (kwaliteitsronde 0.70, squad S6, #1477): bronchecks op de HUD-rommel die geen eigen pure test heeft.
//   node scripts/meldingen_rust_test.mjs
// - een flashback of gewone dag is één kaart, niet vijf of zes toasts, en komt niet tijdens het rijden (cityday.js)
// Samen spelen: alles hier is lokaal per speler (kaarten, HUD); er gaat niets over het net.
import fs from 'node:fs';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FOUT ${name}${info !== '' ? ` (${info})` : ''}`); } };
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

// ---- flashbacks en gewone dagen: één kaart ----
{
  const cd = read('game/js/cityday.js');
  const upd = cd.slice(cd.indexOf('export function updateCityDay'));
  ok(!/addMessage\(/.test(cd), 'cityday.js zet geen losse toasts meer neer (een flashback was vijf of zes toasts)');
  ok(/showCard\(w, \{ kind: 'tip'/.test(cd) && /bodyHtml: html/.test(cd), 'alle regels staan samen op één kaart');
  ok(/const rustigNu = \(w\) => \{[^\n]*!playerBusy\(w\)\.busy[^\n]*inVehicle/.test(cd), 'de kaart wacht tot de speler rustig is en niet rijdt');
  ok(/if \(rustigNu\(w\)\) toonKaart\(w, cd\.queue\.shift\(\)\);/.test(upd), 'de wachtrij van cityday toont de kaart pas als het rustig is');
  ok(/category: 'informational'/.test(cd) && /isGast\(w\)\) return;/.test(upd), 'informatief, en een gast draait het niet (zoals voorheen)');
}

// ---- het doel niet onder de filmbalk en niet onder een keuzepaneel ----
{
  const css = read('game/js/hud_panel.css');
  ok(css.includes('body:has(#cine.letterbox) #hud .hud-zone-b { top: max(') && css.includes('calc(11vh / var(--ui, 1) + 10px)'), 'onder de filmbalk (11vh) zakt zone B eronder (M12)');
  ok(css.includes('body.mg-on #hud .hud-mission, body.mg-on #hud .hud-route, body.mg-on #hud .hud-gps { display: none !important; }'), 'een keuzepaneel (mg-on) laat het doel wijken, ook als minigamekit.js nog niet geladen is (M26)');
  const cine = read('game/js/hud_panel.css');
  ok(/#cine \{[^}]*--bar: 11vh;/.test(cine), 'de filmbalk is nog 11vh (anders de regel van zone B meenemen)');
}

console.log(`meldingen_rust_test: ${n - fails}/${n} ok${fails ? `, ${fails} FOUT` : ''}`);
process.exit(fails ? 1 : 0);
