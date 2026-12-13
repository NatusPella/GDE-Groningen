// De testmatrix van de epic Invoer, menu's en camera (#1541): per scenario welke test het dekt. De matrix is de releasegate voor de
// invoerlaag: elke rij moet een bestaande test noemen en die test moet slagen. Een nieuw scenario krijgt hier een rij.
//   node scripts/invoer_matrix_test.mjs            (draait elke rij)
//   node scripts/invoer_matrix_test.mjs --lijst    (alleen de matrix tonen)
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

export const MATRIX = [
  // Escape, blur en focus
  ['Escape opent en sluit het menu precies één keer, ook na blur en focus (#1526)', 'invoer_menu_test.mjs'],
  ['De muis terugvragen na het menu mislukt: één korte hint (#1526)', 'lockhint_test.mjs'],
  ['Geen cameradelta met een menu, kaart of wiel open (#1519)', 'invoer_menu_test.mjs'],
  // Escape in scènes
  ['Escape in een scène opent het lokale menu met Scène overslaan (#1530)', 'invoer_menu_test.mjs'],
  ['Scène overslaan met vasthouden, tik doet niets, ook muis en vinger (#1551)', 'cinematics_hold_test.mjs'],
  ['De voortgang van het vasthouden (#1551)', 'skiphold_test.mjs'],
  // Menu en kaart
  ['Twee focusniveaus sidebar en scherm, Escape gaat eerst naar de sidebar (#1547)', 'menuniveau_test.mjs'],
  ['Menu: focusvolgorde en overgangen met de controller', 'controller_menu_test.mjs'],
  ['Menu: D-pad en stick door alle schermen', 'controller_nav_test.mjs'],
  ['Kaart met controller: pannen, zoomen, focus wisselen, B terug (#1545)', 'kaartpad_test.mjs'],
  ['Kaartmenu en popups', 'kaartmenu_test.mjs'],
  // Controller
  ['Controller valt weg of verliest focus (#1297)', 'pad_wegval_test.mjs'],
  ['Controller in het spel: elke knop per situatie', 'controller_ingame_test.mjs'],
  ['Dode zone en stuurcurve als instelling, analoge triggers (#1288)', 'padinstelling_test.mjs'],
  ['Analoge pedalen en stuurcurve', 'pedalfeel_test.mjs'],
  ['Elke actie per context heeft een hint met een bestaand glyph (#1551)', 'hint_coverage_test.mjs'],
  // Toetsen
  ['Omgezette toets met Ctrl (#1297)', 'remap_modifier_test.mjs'],
  ['Tikstand rennen op een snel scherm (#1297)', 'holdlatch_dt_test.mjs'],
  // Camera
  ['Camera verspringt niet bij kijken en lopen, ook binnen (#1553, #1517)', 'camera_spong_test.mjs'],
  ['Camera-logger voor een sprong boven 30 graden (#1553)', 'camjumplog_test.mjs'],
  // Radio
  ['Radiowiel met de muis, zender blijft bij instappen (#1518)', 'radiowiel_test.mjs'],
  // Samen spelen: invoer en camera zijn lokaal per speler, een gast heeft geen eigen updateGameplay
  ['Samen spelen: de kalender en de klok blijven bij het slapen kloppen (#1297)', 'kalenderklok_test.mjs'],
];

if (process.argv.includes('--lijst')) {
  for (const [naam, test] of MATRIX) console.log(`${test.padEnd(34)} ${naam}`);
  process.exit(0);
}

let n = 0, fails = 0;
const gedaan = new Map();
for (const [naam, test] of MATRIX) {
  n++;
  const pad = new URL('./' + test, import.meta.url);
  if (!fs.existsSync(pad)) { fails++; console.log(`FAIL ${naam}: ${test} bestaat niet`); continue; }
  if (!gedaan.has(test)) {
    const r = spawnSync(process.execPath, [pad.pathname.replace(/^\/([A-Za-z]:)/, '$1')], { encoding: 'utf8', timeout: 180000 });
    gedaan.set(test, r.status === 0);
  }
  if (!gedaan.get(test)) { fails++; console.log(`FAIL ${naam}: ${test} slaagt niet`); }
}
console.log(`invoer_matrix_test: ${n} scenario's, ${gedaan.size} tests, ${fails} mislukt`);
process.exit(fails ? 1 : 0);
