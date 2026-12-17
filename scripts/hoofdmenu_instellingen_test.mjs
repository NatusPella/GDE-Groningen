// Instellingen vanuit het hoofdmenu (28-11, eigenaar: "gaat niet goed"): het pauzemenu (prestart) lag onder het hoofdmenu en de rail
// had een Spel-onderdeel dat een leeg paneel en een fout gaf. Deze test legt de twee vast; het beeld staat in de voor/na-pagina (.scr).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PRESTART_SECTIONS, keuzekaartBlokkeertMenu } from '../game/js/pausestate.js';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const css = (f) => fs.readFileSync(new URL(`../game/js/${f}`, import.meta.url), 'utf8');
// de z-index van de eerste regel met precies deze kiezer
const zVan = (bron, kiezer) => {
  const kop = kiezer.replace(/[.#]/g, (c) => `\\${c}`);
  const m = bron.match(new RegExp(`(?:^|\\n)${kop}\\s*\\{[^}]*?z-index:\\s*(\\d+|var\\(--ds-laag-[a-z-]+\\))`));
  if (!m) return null;
  if (/^\d+$/.test(m[1])) return Number(m[1]);
  // een laag uit het register (ds-tokens.css)
  const laag = m[1].match(/--ds-laag-([a-z-]+)/)[1];
  const t = css('ds-tokens.css').match(new RegExp(`--ds-laag-${laag}:\\s*(\\d+)`));
  return t ? Number(t[1]) : null;
};

// 1. het onderdeel Spel hoort niet in het menu boven het hoofdmenu: elk tabblad ervan is voor een lopend spel
ok(PRESTART_SECTIONS.includes('settings'), 'Instellingen staat in het menu boven het hoofdmenu');
ok(!PRESTART_SECTIONS.includes('spel'), 'Spel staat er niet in (alle tabbladen ervan zijn voor een lopend spel)');
ok(PRESTART_SECTIONS[0] === 'settings', 'Instellingen is het eerste onderdeel (de rail opent erop)');

// 2. de lagen: het pauzemenu in het hoofdmenu ligt boven het hoofdmenu (#online-start, .os-overlay)
const hoofdmenuZ = zVan(css('onlineconsent.css'), '.os-overlay');
const menuZ = zVan(css('pausemenu.css'), '#pause-menu.prestart');
ok(hoofdmenuZ > 0, 'het hoofdmenu heeft een laag');
ok(menuZ > hoofdmenuZ, `Instellingen (z ${menuZ}) ligt boven het hoofdmenu (z ${hoofdmenuZ})`);

// 3. het hoofdmenu wijkt zolang Instellingen open is (de kaart, niet de achtergrond)
ok(/body:has\(#pause-menu\.prestart\.visible\) #online-start\.sp-hm \.sp-hm-wrap\s*\{\s*visibility:\s*hidden/.test(css('ds-spel.css')), 'de kaart van het hoofdmenu is verborgen zolang Instellingen open is');
// 4. de toetsen: een keuzekaart blokkeert het pauzemenu, behalve Instellingen die het hoofdmenu zelf opende (anders waren Escape en de pijlen daar dood)
ok(keuzekaartBlokkeertMenu(true, false) === true, 'een keuzekaart zonder Instellingen houdt de toetsen');
ok(keuzekaartBlokkeertMenu(true, true) === false, 'Instellingen vanuit het hoofdmenu krijgt de toetsen');
ok(keuzekaartBlokkeertMenu(false, false) === false, 'zonder keuzekaart blokkeert niets');
console.log(`hoofdmenu_instellingen_test: ${n} controles ok`);
