// P28: een J/N-vraag van Samen spelen neemt de voertuigbesturing niet over.
//   node scripts/vraag_voertuig_test.mjs
import { readFileSync } from 'node:fs';
import { PAD_MAPS, vraagOverlay, vraagSlotFor, vraagInloopKlaar, VRAAG_INLOOP_MS, coopVraag } from '../game/js/controls.js';

let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (i !== '' ? ' (' + JSON.stringify(i) + ')' : '')); } };

for (const c of ['vehicle', 'vehicleManual', 'bus', 'skutsje', 'trekker', 'heli', 'plane']) {
  const o = vraagOverlay(c);
  ok(o && Object.values(o).sort().join() === 'j,n', c + ': ja en nee op twee knoppen', o);
  for (const slot of Object.keys(o)) ok(!['a', 'rt', 'lt', 'ls'].includes(slot), c + ': gas, rem, stuur en spring blijven staan', slot);
  const ja = vraagSlotFor('J', c), nee = vraagSlotFor('N', c);
  ok(ja && nee && ja !== nee && o[ja] === 'j' && o[nee] === 'n', c + ': glyphs wijzen de antwoordknoppen aan', { ja, nee });
}
ok(vraagOverlay('foot') === null && vraagSlotFor('J', 'foot') === null, 'te voet blijft de coopvraag-indeling (A is ja, B is nee)');
ok(PAD_MAPS.coopvraag.a === 'j' && PAD_MAPS.coopvraag.b === 'n', 'coopvraag-indeling intact');
ok(PAD_MAPS.vehicle.rt === '@gas' && PAD_MAPS.vehicle.lt === '@brake', 'rij-indeling ongemoeid');

ok(!vraagInloopKlaar(1000, 1200) && vraagInloopKlaar(1000, 1000 + VRAAG_INLOOP_MS) && vraagInloopKlaar(null, 0), 'inlooptijd: eerst nog niet, daarna wel');
ok(coopVraag({ coopStem: {} }) && !coopVraag({}), 'coopVraag onveranderd');

// bronscan: de situatiekeuze zet een vraag niet vóór de voertuigindeling
const gp = readFileSync(new URL('../game/js/gamepad.js', import.meta.url), 'utf8');
const iV = gp.indexOf('const v = (hoofdspeler(w) && hoofdspeler(w).inVehicle) || gastStuurVoertuig(w);');
const iQ = gp.indexOf("if (!v && coopVraag(w)) return 'coopvraag';");
ok(iV > 0 && iQ > iV, 'gamepad.js: de vraag wint alleen te voet van de voertuigindeling');
ok(/vraagOverlay\(ctx\)/.test(gp) && /vraagInloopKlaar\(/.test(gp), 'gamepad.js: overlay en inlooptijd bedraad');

console.log(fails ? `${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
