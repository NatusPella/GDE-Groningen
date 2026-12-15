// Alle woningen te koop of te huur (#1409): aanbod uit id, grootte en wijk; vast per id; bord rond een punt; startaanbod gelijk aan de keuzekaart.   node scripts/woningaanbod_test.mjs
import assert from 'node:assert/strict';
import * as A from '../game/js/woningaanbod.js';
import { STARTWONINGEN } from '../game/js/startwoning.js';
import { SYNTH_BASE } from '../game/js/housing.js';

let n = 0, fails = 0;
import * as B from '../game/js/woningbord.js';
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join('\n   ')); } };
const rij = (osm, over = {}) => ({ osm, x: 100, y: 200, m2: 80, type: 'house', h: 6, ...over });

t('alleen woonfuncties krijgen aanbod', () => {
  assert.ok(A.aanbodVoor(rij(11)) && A.aanbodVoor(rij(12, { type: 'apartments' })) && A.aanbodVoor(rij(13, { type: 'terrace' })));
  for (const type of ['retail', 'shed', 'church', 'industrial']) assert.equal(A.aanbodVoor(rij(14, { type }), 'Helpman'), null, type);
  assert.equal(A.aanbodVoor(null), null); assert.equal(A.aanbodVoor({ osm: 'x', type: 'house' }), null);
});

t('gedeterministisch: dezelfde rij en wijk geven altijd hetzelfde aanbod (host en gast zien hetzelfde)', () => {
  for (let id = 1; id <= 200; id++) assert.deepEqual(A.aanbodVoor(rij(id), 'Paddepoel'), A.aanbodVoor(rij(id), 'Paddepoel'));
  const a = A.aanbodVoor(rij(7), 'Helpman');
  assert.equal(a.id, 7); assert.ok(a.modus === 'koop' || a.modus === 'huur');
});

t('prijs: volgt grootte en wijk, binnen 10% van de basis, afgerond op 50; huur is een vast deel per dag', () => {
  const kl = A.aanbodVoor(rij(21, { m2: 50, h: 3 }), 'Selwerd'), gr = A.aanbodVoor(rij(21, { m2: 140, h: 3 }), 'Selwerd');
  assert.ok(gr.prijs > kl.prijs, 'groter is duurder');
  const duur = A.aanbodVoor(rij(22), 'Binnenstad'), goed = A.aanbodVoor(rij(22), 'Lewenborg');
  assert.ok(duur.prijs > goed.prijs, 'binnenstad duurder dan Lewenborg');
  for (let id = 1; id <= 300; id++) {
    const o = A.aanbodVoor(rij(id, { m2: 100, h: 3 }), '');
    assert.ok(o.prijs >= 100 * 300 * 0.9 - 50 && o.prijs <= 100 * 300 * 1.1 + 50, `prijs ${o.prijs}`);
    assert.equal(o.prijs % 50, 0);
    assert.equal(o.huurPerDag, Math.round(o.prijs * A.HUUR_RATE));
  }
  assert.equal(A.wijkFactor('onbekend dorp'), 1); assert.equal(A.wijkFactor(' Helpman '), 1.3);
});

t('modus: flats worden vooral gehuurd, huizen vooral gekocht, en beide komen voor', () => {
  let flatHuur = 0, huisKoop = 0;
  for (let id = 1; id <= 400; id++) { if (A.aanbodVoor(rij(id, { type: 'apartments' })).modus === 'huur') flatHuur++; if (A.aanbodVoor(rij(id)).modus === 'koop') huisKoop++; }
  assert.ok(flatHuur > 200 && flatHuur < 400, `flats huur ${flatHuur}`); assert.ok(huisKoop > 200 && huisKoop < 400, `huizen koop ${huisKoop}`);
});

t('gesynthetiseerde woningen (housing.js) kopen via Bezit: viaBezit', () => {
  assert.equal(A.aanbodVoor(rij(SYNTH_BASE + 5)).viaBezit, true); assert.equal(A.aanbodVoor(rij(5)).viaBezit, false);
});

t('bord: binnen de straal, dichtstbij eerst, max, filter op modus, wijk uit wijkVan', () => {
  const rows = [rij(1, { x: 0, y: 0 }), rij(2, { x: 300, y: 0 }), rij(3, { x: 100, y: 0 }), rij(4, { x: 5000, y: 0 }), rij(5, { x: 50, y: 0, type: 'retail' })];
  const b = A.bordRond(rows, 0, 0, { straal: 800, wijkVan: () => 'Paddepoel' });
  assert.deepEqual(b.map((o) => o.id), [1, 3, 2]); assert.ok(b.every((o) => o.wijk === 'Paddepoel' && o.naam.endsWith('in Paddepoel')));
  assert.equal(A.bordRond(rows, 0, 0, { max: 1 }).length, 1); assert.equal(A.bordRond(null, 0, 0).length, 0);
  assert.ok(A.bordRond(rows, 0, 0, { modus: 'huur' }).every((o) => o.modus === 'huur'));
});

t('woonoppervlak en kamers volgen voetafdruk en type, niet alles op het plafond (#1705)', () => {
  // een grote of samengevoegde voetafdruk wordt verdeeld over meerdere woningen
  const blok = A.aanbodVoor(rij(31, { m2: 900, h: 9, type: 'house' }));
  assert.ok(blok.m2 <= 220 && blok.kamers < 8, `blok ${blok.m2} m2 ${blok.kamers} kamers`);
  // het type begrenst: een rijtjeswoning wordt nooit zo groot als een vrijstaande woning met dezelfde voetafdruk
  const rij1 = A.aanbodVoor(rij(32, { m2: 140, h: 9, type: 'terrace' })), vrij = A.aanbodVoor(rij(32, { m2: 140, h: 9, type: 'detached' }));
  assert.ok(rij1.m2 <= A.TYPE_MAX_M2.terrace && vrij.m2 > rij1.m2, `${rij1.m2} tegen ${vrij.m2}`);
  // een gemengde buurt: de uitkomst loopt uiteen en nauwelijks iets staat op de bovengrens
  const types = ['house', 'terrace', 'semidetached_house', 'detached', 'residential', 'yes'];
  const set = new Set(); let max = 0, kamers8 = 0; const N = 600;
  for (let id = 1; id <= N; id++) {
    const o = A.aanbodVoor(rij(id, { m2: 40 + ((id * 37) % 340), h: 3 * (1 + (id % 4)), type: types[id % types.length] }));
    set.add(o.m2); if (o.m2 >= 260) max++; if (o.kamers >= 8) kamers8++;
  }
  assert.ok(set.size > 40, `te weinig spreiding: ${set.size}`);
  assert.ok(max < N * 0.12 && kamers8 < N * 0.05, `${max} op 260 m2, ${kamers8} op 8 kamers`);
  assert.deepEqual(A.aanbodVoor(rij(31, { m2: 900, h: 9 })), blok, 'per pand gedeterministisch');
});

t('startaanbod: de vier appartementen van de keuzekaart met dezelfde huur', () => {
  const s = A.startAanbod();
  assert.equal(s.length, STARTWONINGEN.length);
  for (const w of STARTWONINGEN) { const o = s.find((x) => x.id === `start:${w.id}`); assert.ok(o && o.modus === 'huur' && o.huurPerDag === w.huurPerDag && o.start); }
});

t('woningbord: enkelvoud bij een kamer (#1705, beeld 15-12)', () => {
  assert.equal(B.kamersTekst(1), '1 kamer');
  assert.equal(B.kamersTekst(2), '2 kamers');
  assert.doesNotMatch(B.kamersTekst(1), /kamers/);
});

console.log(fails ? `${fails} van ${n} mislukt` : `OK ${n}/${n}`);
process.exit(fails ? 1 : 0);
