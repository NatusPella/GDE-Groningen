// Eén ding tegelijk in beeld (kwaliteitsronde 0.70, squad S6, #1477): bronchecks op de HUD-rommel die geen eigen pure test heeft.
//   node scripts/meldingen_rust_test.mjs
// - een flashback of gewone dag is één kaart, niet vijf of zes toasts, en komt niet tijdens het rijden (cityday.js)
// Samen spelen: alles hier is lokaal per speler (kaarten, HUD); er gaat niets over het net.
import fs from 'node:fs';
import { chipBottom } from '../game/js/hintkit.js';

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

// ---- de radiowielhint: in een HUD-zone, niet over menu, laadscherm, ondertitel of locatiekaart ----
{
  const chip = { left: 540, right: 740, height: 40 };
  ok(chipBottom({ viewH: 720, chip, obstacles: [] }) === 168, 'zonder obstakel staat de chip op zijn gewone plek');
  // 720p: de locatiekaart (305-555 breed, 510-590 hoog) raakte de chip (beeld ui/08)
  const loc = { left: 305, right: 555, top: 510, bottom: 590 };
  const b = chipBottom({ viewH: 720, chip, obstacles: [loc] });
  ok(b === 720 - 510 + 10, 'de chip schuift boven de locatiekaart die hij raakt', b);
  ok(chipBottom({ viewH: 720, chip, obstacles: [{ left: 0, right: 200, top: 500, bottom: 700 }] }) === 168, 'een vlak dat hij niet raakt telt niet');
  ok(chipBottom({ viewH: 720, chip, obstacles: [{ left: 0, right: 1280, top: 200, bottom: 720 }] }) === null, 'past hij nergens onder 60% van het beeld, dan niet tonen');
  ok(chipBottom({ viewH: NaN, chip }) === null && chipBottom({ viewH: 720 }) === null, 'zonder maten geen plek');
  const rh = read('game/js/radiowielhint.js');
  ok(!/z-index: 640/.test(rh) && /z-index: 30;/.test(rh), 'de chip ligt onder het pauzemenu (40) en het laadscherm (50), niet meer op 640');
  ok(rh.includes("noticeHeldBy([MISSIE_HOLD, 'mission', 'intensity']).length > 0") && rh.includes('const blocked = !!(inWinkel || held ||'), 'laden, film, een menu of de kaart en een gesprek met ondertitel houden de chip tegen');
  ok(rh.includes('bottom: var(--rh-bottom, 168px)') && rh.includes('chipBottom({'), 'de plek is gemeten in plaats van vaste px');
  ok(rh.includes('.hud-fcol') && rh.includes('.ds-sub:not(:empty)') && rh.includes('#story-skip:not([hidden])'), 'de locatiekaart, de ondertitel en de overslaanknop zijn obstakels');
}

// ---- de Kiekdoar-ticker: regio van de speler, geen nieuws dat ongezien wegvalt; de politiestatus niet omgekeerd ----
{
  const rl = read('game/js/regiolevenrt.js');
  ok(rl.includes("if ((nieuwsT -= dt) <= 0 && !w.paused && !playerBusy(w).busy) {") && rl.includes('if (n && getSettings().nieuwsInBeeld) showCard('), 'de ticker haalt pas een regel uit de rij als hij hem kan tonen');
  ok(!rl.includes("regio: 'groningen', plaats") && rl.includes('regionAt(hp.x, hp.y)'), 'de regio volgt de plek van de speler (Friesland, Drenthe)');
  const ws = read('game/js/wantedstate.js');
  ok(ws.includes("return phase === 'zoeken' ? 'Ze zoeken je' : 'Ze zien je';"), 'politiestatus: in de achtervolging zien ze je, bij het zoeken zoeken ze je');
}

// ---- #1442: de draaihint (staand touch) onder het doel ----
{
  const t = read('game/js/touch.js'), hp = read('game/js/hud_panel.js');
  ok(t.includes('calc(var(--hud-b-bottom-px, 0px) + 8px)'), 'de draaihint staat onder de onderkant van zone B');
  ok(hp.includes("document.documentElement.style.setProperty('--hud-b-bottom-px'"), 'hud_panel.js meet zone B in schermpx op <html>');
}

console.log(`meldingen_rust_test: ${n - fails}/${n} ok${fails ? `, ${fails} FOUT` : ''}`);
process.exit(fails ? 1 : 0);
