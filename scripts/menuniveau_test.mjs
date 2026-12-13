// #1547: twee focusniveaus in het hoofdmenu en het escape-menu: sidebar en scherm, en de overgangen daartussen.
//   node scripts/menuniveau_test.mjs
import fs from 'node:fs';
import { focusNiveau, escapeActie, terugLabel, NIVEAU_SIDEBAR, NIVEAU_SCHERM } from '../game/js/menuniveau.js';

let n = 0, fails = 0;
const ok = (c, naam) => { n++; if (!c) { fails++; console.log('FAIL ' + naam); } };

ok(focusNiveau({ inSidebar: true }) === NIVEAU_SIDEBAR, 'focus op een onderdeel: sidebar');
ok(focusNiveau({ inScherm: true }) === NIVEAU_SCHERM, 'focus op een optie: scherm');
ok(focusNiveau({}) === null && focusNiveau() === null, 'geen focus: geen niveau');

// een volledige reeks: de speler zit in het scherm van Instellingen
let niveau = NIVEAU_SCHERM;
ok(escapeActie({ niveau }) === 'naar-sidebar', 'Escape of B in het scherm gaat naar de sidebar, niet het menu uit');
niveau = NIVEAU_SIDEBAR;
ok(escapeActie({ niveau }) === 'sluit', 'een tweede Escape of B, nu in de sidebar, sluit het menu');
ok(escapeActie({ niveau: NIVEAU_SCHERM, direct: true }) === 'sluit', 'rechtstreeks geopend (kaart, telefoon): Escape sluit gewoon');
ok(escapeActie({ niveau: NIVEAU_SCHERM, kind: true }) === 'standaard', 'een kind-onderdeel gebruikt zijn eigen terugweg naar de ouder');
ok(escapeActie({}) === 'sluit', 'zonder niveau (nergens focus) sluit Escape');

// de hint onderin volgt het niveau
ok(terugLabel({ niveau: NIVEAU_SCHERM }) === 'terug naar de lijst', 'in het scherm: B is terug naar de lijst');
ok(terugLabel({ niveau: NIVEAU_SIDEBAR }) === 'sluiten', 'in de sidebar: B sluit');
ok(terugLabel({ niveau: NIVEAU_SIDEBAR, prestart: true }) === 'terug naar het hoofdmenu', 'in het hoofdmenu: terug naar het hoofdmenu');
ok(terugLabel({ niveau: NIVEAU_SCHERM, direct: true }) === 'doorgaan', 'rechtstreeks geopend: doorgaan');

// de bedrading in het menu
const pm = fs.readFileSync(new URL('../game/js/pausemenu.js', import.meta.url), 'utf8');
ok(/escapeActie\(\{ niveau: menuNiveau\(\) \}\) === 'naar-sidebar'/.test(pm) && /naarSidebar\(\);/.test(pm), 'pausemenu.js: goBack gaat vanuit het scherm eerst naar de sidebar');
ok(/root\.dataset\.niveau = niveau/.test(pm), 'pausemenu.js: het niveau staat op het menu (voor de gedempte markering)');
ok(/terugLabel\(\{ niveau: root\.dataset\.niveau/.test(pm), 'pausemenu.js: het B-label onderin volgt het niveau');
const css = fs.readFileSync(new URL('../game/js/pausemenu.css', import.meta.url), 'utf8');
ok(/\[data-niveau="scherm"\] \.ra\[aria-current="true"\]/.test(css), 'pausemenu.css: de sidebar-markering is gedempt in het scherm');
ok(/\[data-niveau="sidebar"\] \.ra:focus-visible/.test(css), 'pausemenu.css: de focus in de sidebar is sterk zichtbaar');

console.log(`menuniveau_test: ${n} controles, ${fails} mislukt`);
process.exit(fails ? 1 : 0);
