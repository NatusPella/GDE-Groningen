// #1671: wijken met een gezicht: de stem per wijk (wijkstem.js), de Overlastronde (overlastronde.js, overlastrondelive.js) en het klussenbord per wijk.
//   node scripts/wijkgezicht_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { wijkRegel, wijkHeeftStem, wijkToon, wijkNamen, WIJKKANS } from '../game/js/wijkstem.js';
import { maakRonde, stapRonde, rondeRegel, RONDE } from '../game/js/overlastronde.js';

let n = 0;
const t = (naam, fn) => { fn(); n++; console.log('ok  ' + naam); };
const PUNTEN = [
  { name: 'Binnenstad', x: 0, y: 0 }, { name: 'Oosterpoort', x: 400, y: 100 }, { name: 'Paddepoel', x: -600, y: 900 }, { name: 'Selwerd', x: -900, y: 500 },
  { name: 'Korrewegwijk', x: 700, y: -200 }, { name: 'Zuiderpark', x: 100, y: -900 }, { name: 'Dichtbij', x: 20, y: 10 },
];

t('elke wijk met een stem heeft een toon en drie regels, zonder merken of winter', () => {
  const namen = wijkNamen();
  assert.ok(namen.length >= 20);
  for (const naam of namen) {
    assert.ok(wijkHeeftStem(naam) && wijkToon(naam), naam);
    const regels = new Set();
    for (let k = 0; k < 1; k += 0.1) regels.add(wijkRegel(naam, 0, k));
    assert.ok(regels.size >= 3, naam + ' heeft ' + regels.size + ' regels');
    for (const r of regels) assert.ok(r.length > 8 && !/sneeuw|winter|google|coca|albert heijn|jumbo/i.test(r), r);
  }
});
t('verschillende wijken klinken verschillend', () => {
  const alle = new Set();
  for (const naam of wijkNamen()) for (let k = 0; k < 1; k += 0.2) alle.add(wijkRegel(naam, 0, k));
  assert.ok(alle.size >= 55, 'aantal verschillende regels ' + alle.size);
  assert.notEqual(wijkToon('Oosterpoort'), wijkToon('Selwerd'));
});
t('alleen een deel van de groeten krijgt de stem van de wijk, en een onbekende wijk geen', () => {
  assert.equal(wijkRegel('Paddepoel', WIJKKANS + 0.01, 0), '');
  assert.ok(wijkRegel('Paddepoel', 0, 0) !== '');
  assert.equal(wijkRegel('Niemandsland', 0, 0), '');
  assert.equal(wijkRegel(null, 0, 0), '');
  assert.equal(wijkHeeftStem('Niemandsland'), false);
  assert.equal(wijkToon('Niemandsland'), null);
  assert.ok(wijkRegel('Paddepoel', 0, NaN) !== '');
});
t('een ronde kiest vijf verschillende wijken die uit elkaar liggen, de dichtstbijzijnde eerst', () => {
  const r = maakRonde(PUNTEN, { x: 0, y: 0 }, 3, 100);
  assert.equal(r.route.length, RONDE.punten);
  assert.equal(new Set(r.route.map((p) => p.wijk)).size, RONDE.punten);
  assert.equal(r.route[0].wijk, 'Binnenstad', 'de eerste is het dichtstbijzijnde punt');
  assert.notEqual(r.route[1].wijk, 'Dichtbij', 'een wijkpunt vlak naast het vorige is niet de volgende');
  for (let i = 1; i < r.route.length; i++) assert.ok(Math.hypot(r.route[i].x - r.route[i - 1].x, r.route[i].y - r.route[i - 1].y) >= RONDE.minAfstand, 'te dicht op elkaar');
  assert.equal(r.tot, 100 + RONDE.tijdS);
  assert.ok(r.route.every((p) => p.melding && !p.gemeld));
});
t('buiten de stad of zonder wijken is er geen ronde, en slechte invoer is veilig', () => {
  assert.equal(maakRonde([], { x: 0, y: 0 }), null);
  assert.equal(maakRonde(PUNTEN, { x: 50000, y: 50000 }), null);
  assert.equal(maakRonde(PUNTEN.slice(0, 2), { x: 0, y: 0 }), null, 'twee wijken is te weinig');
  assert.equal(maakRonde(null, { x: 0, y: 0 }), null);
  assert.equal(maakRonde(PUNTEN, null), null);
  assert.equal(maakRonde([{ name: 'x', x: NaN, y: 1 }], { x: 0, y: 0 }), null);
});
t('je meldt pas na even blijven staan bij de wijk, en loopt de ronde punt voor punt', () => {
  const r = maakRonde(PUNTEN, { x: 0, y: 0 }, 1, 0);
  let nu = 10, verdiend = 0;
  assert.equal(stapRonde(r, { x: 5000, y: 5000 }, 1, nu), null, 'ver weg gebeurt niets');
  for (const punt of r.route) {
    let ev = null;
    for (let s = 0; s < 20 && !ev; s++) { nu += 1; ev = stapRonde(r, { x: punt.x + 3, y: punt.y }, 1, nu); }
    assert.ok(ev && ev.bedrag >= RONDE.betaling, punt.wijk);
    verdiend += ev.bedrag;
    assert.ok(ev.tekst.includes(punt.melding), 'de melding van de wijk staat in de tekst');
  }
  assert.equal(r.status, 'klaar');
  assert.equal(r.verdiend, verdiend);
  assert.ok(verdiend >= RONDE.betaling * RONDE.punten);
  assert.match(rondeRegel(r, { x: 0, y: 0 }), /klaar/);
  assert.equal(stapRonde(r, { x: 0, y: 0 }, 1, nu), null, 'na afloop gebeurt niets meer');
});
t('een bijna-voorbijloper meldt niets: de timer begint opnieuw als je wegloopt', () => {
  const r = maakRonde(PUNTEN, { x: 0, y: 0 }, 1, 0);
  const p = r.route[0];
  for (let s = 0; s < 4; s++) stapRonde(r, { x: p.x, y: p.y }, 1, 10 + s);
  stapRonde(r, { x: p.x + 500, y: p.y }, 1, 15);
  assert.equal(r.wacht, 0);
  assert.equal(r.volgende, 0);
});
t('te laat: de ronde stopt met wat je al verdiende, zonder straf', () => {
  const r = maakRonde(PUNTEN, { x: 0, y: 0 }, 1, 0);
  const ev = stapRonde(r, { x: 5000, y: 0 }, 1, RONDE.tijdS + 1);
  assert.equal(ev.gebeurtenis, 'tijd');
  assert.equal(r.status, 'te laat');
  assert.equal(ev.bedrag, 0);
  assert.match(rondeRegel(r, null), /voorbij/);
});
t('snel klaar geeft een bonus met de regel als grap', () => {
  const r = maakRonde(PUNTEN, { x: 0, y: 0 }, 2, 0);
  let nu = 1, slot = null;
  for (const punt of r.route) { let ev = null; for (let s = 0; s < 20 && !ev; s++) { nu += 0.5; ev = stapRonde(r, { x: punt.x, y: punt.y }, 1, nu); } slot = ev; }
  assert.equal(slot.gebeurtenis, 'klaar');
  assert.equal(slot.bedrag, RONDE.betaling + RONDE.bonus);
  assert.match(slot.tekst, /Artikel|verdacht/);
});
t('de stand in beeld noemt de volgende wijk, de afstand en de resterende tijd', () => {
  const r = maakRonde(PUNTEN, { x: 0, y: 0 }, 1, 0);
  const s = rondeRegel(r, { x: 0, y: 0 }, 100);
  assert.match(s, /Ronde 1 van 5/);
  assert.match(s, /s over/);
  assert.equal(rondeRegel(null, null), '');
});
t('bedrading: de buurtwacht in de telefoon, de tik, de wijkstem in de groet en het klussenbord per wijk', () => {
  const lees = (f) => readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
  assert.match(lees('phone.js'), /id: 'wacht'[^\n]*wachtTalk/);
  assert.match(lees('phone.js'), /wijkKlusActie\(w, list, idx, c\)/);
  assert.match(lees('main.js'), /id: 'overlastronde'[^\n]*tickRonde/);
  assert.match(lees('pedestrians.js'), /wijkRegel\(wk\.name/);
});
console.log(`wijkgezicht: alle ${n} checks groen`);
