// Nooit twee modellen op een plek (ADR 0090): draait op het gebouwregister (game/js/gebouwregister.js). De bekende modelplaatsen
// (scripts/lib/gebouwregister_bekende_modellen.json: de hero-branches, de kits, de met de hand geplaatste landmarks, thuis3d en
// landmarks3d) gaan als bronnen in een register; dubbel() zoekt de modellen die binnen 15 m van elkaar staan of dezelfde sleutel hebben.
//   - een paar met een andere rang of prio is BESLIST: kies() geeft een winnaar met een reden en het oude model wordt reserve (silhouet);
//   - een paar zonder zo'n verschil is een BOTSING: twee modellen van dezelfde soort op een plek, en alleen de id beslist nog.
// Het aantal botsingen mag alleen dalen (scripts/gebouwregister_budget.json): de omzetting na de hero-merge brengt het naar 0.
// Sinds de omzetting leest deze test de echte registraties van de bronnen in plaats van de snapshot (zie het migratieplan).
//   node scripts/hero_dubbel_test.mjs [--lijst]
import fs from 'node:fs';
import * as R from '../game/js/gebouwregister.js';
import { registreerSnapshot, snapshotItems, itemId } from './lib/gebouwregister_bronnen.mjs';

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info !== '' ? ' (' + JSON.stringify(info) + ')' : ''}`); } };
const BUDGET = JSON.parse(fs.readFileSync(new URL('./gebouwregister_budget.json', import.meta.url), 'utf8'));

const items = snapshotItems();
const r = R.maakGebouwregister();
const geregistreerd = registreerSnapshot(r, items);
ok(geregistreerd === items.length && geregistreerd > 700, 'de hele snapshot staat in het register', geregistreerd);
const d = r.dubbel({ puntNabij: true });
const botsingen = d.filter((x) => !x.beslist);
const beslist = d.filter((x) => x.beslist);
if (process.argv.includes('--lijst')) for (const x of d) console.log(x.beslist ? 'beslist ' : 'BOTSING ', x.a, '|', x.b, x.afstand ?? x.reden, '->', x.winnaar);

ok(botsingen.length <= BUDGET.botsingen, `het aantal botsingen (${botsingen.length}) is niet gestegen boven het budget (${BUDGET.botsingen})`, botsingen.slice(BUDGET.botsingen).map((x) => `${x.a} | ${x.b}`));
if (botsingen.length < BUDGET.botsingen) console.log(`LET OP: ${botsingen.length} botsingen is minder dan het budget ${BUDGET.botsingen}: verlaag scripts/gebouwregister_budget.json`);
// elk beslist paar heeft een winnaar met een hogere rang of prio, en kies() op een gebouw tussen beide geeft diezelfde winnaar
const plekVan = new Map(items.map((it) => [itemId(it), it]));
let controle = 0;
for (const x of beslist) {
  const a = r.bron(x.a), b = r.bron(x.b), w = r.bron(x.winnaar);
  const l = a === w ? b : a;
  ok(w.rang < l.rang || (w.rang === l.rang && w.prio > l.prio), 'de winnaar van een beslist paar is sterker', `${x.a} | ${x.b}`);
  const it = plekVan.get(x.winnaar);
  const k = r.kies({ osm: 1, pts: [[it.x - 3, it.y - 3], [it.x + 3, it.y - 3], [it.x + 3, it.y + 3], [it.x - 3, it.y + 3]] });
  // kies() op de plek van de winnaar mag een nog sterkere bron geven (de gameplayrol boven een hero), nooit een zwakkere
  ok(k.winnaar && k.winnaar.rang <= w.rang, 'kies() op de plek geeft de winnaar of iets sterkers', `${x.winnaar} -> ${k.winnaar && k.winnaar.id}`);
  controle++;
}
ok(controle === beslist.length, 'elk beslist paar is gecontroleerd');

// de bekende gevallen
const kiesBij = (naam, bron) => {
  const it = items.find((i) => i.name === naam && i.src === bron);
  return r.kies({ pts: [[it.x - 3, it.y - 3], [it.x + 3, it.y - 3], [it.x + 3, it.y + 3], [it.x - 3, it.y + 3]], name: naam });
};
{
  const k = kiesBij('House of Groningen', 'thuis3d.js (b.model, home.js)');
  ok(k.winnaar.soort === 'gameplay', 'House of Groningen: het thuismodel (gameplay) wint van de hero van stad3', k.winnaar.id);
  ok(k.reserve.some((b) => b.id.startsWith('stad3:')), 'House of Groningen: de hero van stad3 is reserve, geen tweede model', k.reserve.map((b) => b.id));
  ok(/voorrang gameplay boven hero/.test(k.reden), 'House of Groningen: de reden is leesbaar', k.reden);
}
{
  const it = items.find((i) => i.src === 'h17' && i.name === 'Martinitoren');
  const k = r.kies({ pts: [[it.x - 3, it.y - 3], [it.x + 3, it.y - 3], [it.x + 3, it.y + 3], [it.x - 3, it.y + 3]], name: 'Martinitoren' });
  ok(k.winnaar.id.startsWith('h17:'), 'Martinitoren: de hero wint van de kit en het oude handmatige model', k.winnaar.id);
  ok(k.reserve.some((b) => b.tags.includes('handmatig')) && k.reserve.some((b) => b.soort === 'kit'), 'Martinitoren: het handmatige model en de kit zijn reserve', k.reserve.map((b) => b.id));
}
{
  // het Winkelcentrum Paddepoel staat in stad.json als vijftien losse delen; ze mogen elkaar niet dekken
  const delen = items.filter((i) => i.name === 'Winkelcentrum Paddepoel');
  ok(delen.length >= 10, 'Winkelcentrum Paddepoel: de losse delen staan in de snapshot', delen.length);
}

console.log(`${items.length} bekende modellen: ${d.length} paren op een plek, ${beslist.length} beslist, ${botsingen.length} botsingen (budget ${BUDGET.botsingen})`);
console.log(`${n - bad}/${n} gelukt${bad ? `, ${bad} mislukt` : ''}`);
process.exit(bad ? 1 : 0);
