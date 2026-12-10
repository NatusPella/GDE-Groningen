// Test van de pure kant van scripts/gezondheid.mjs (borging, #1460): marges, vergelijken met de baseline, wanneer een run de
// baseline wordt, de omzetting van test_all-, beeld- en botuitvoer en de lengte van de samenvatting.
// Draaien: node scripts/gezondheid_test.mjs
import assert from 'node:assert/strict';
import * as G from './lib/gezondheid.mjs';

let n = 0;
const t = (naam, f) => { f(); n++; };
const it = (id, status, getallen = {}, fout = '') => ({ id, status, secs: getallen.secs || 1, getallen: { secs: 1, ...getallen }, fout });

t('marges: richting, absolute en relatieve marge, ruisdrempel', () => {
  assert.equal(G.buitenMarge('secs', 4, 7), null, 'korte tijden: ruis');
  assert.equal(G.buitenMarge('secs', 30, 50), null, 'binnen het dubbele');
  assert.ok(G.buitenMarge('secs', 30, 90).slechter, 'meer dan het dubbele en 15 s erbij');
  assert.ok(G.buitenMarge('ssim', 0.8, 0.95).beter, 'hoger SSIM is beter');
  assert.equal(G.buitenMarge('ssim', 0.95, 0.94), null);
  assert.ok(G.buitenMarge('ssim', 0.95, 0.9).slechter);
  assert.ok(G.buitenMarge('nan', 0, 1).slechter, 'een NaN-waarschuwing is altijd te veel');
  assert.ok(G.buitenMarge('missies', 3, 2).slechter);
  assert.ok(G.buitenMarge('missies', 2, 3).beter);
  assert.equal(G.buitenMarge('fpsP5', 30, 25), null, 'fps: 25 procent marge');
  assert.ok(G.buitenMarge('fpsP5', 30, 20).slechter);
  assert.ok(G.buitenMarge('onbekend', 100, 120).slechter, 'standaard: 10 procent beide kanten op');
  assert.equal(G.buitenMarge('onbekend', 100, 105), null);
  assert.equal(G.buitenMarge('x', undefined, 3), null, 'geen oud getal: niets te vergelijken');
});

t('vergelijk: nieuw rood, andere fout, blijft rood, nieuw groen, nieuw overgeslagen, getallen, nieuw en verdwenen', () => {
  const base = [it('a', 'PASS'), it('b', 'PASS'), it('c', 'FAIL', {}, 'fout x'), it('d', 'FAIL', {}, 'fout y'), it('e', 'FAIL', {}, 'oud'), it('f', 'PASS', { wees: 3 }), it('weg', 'PASS'), it('g', 'PASS')];
  const nu = [it('a', 'PASS'), it('b', 'FAIL', {}, 'kapot'), it('c', 'FAIL', {}, 'fout x'), it('d', 'PASS'), it('e', 'FAIL', {}, 'nieuw'), it('f', 'PASS', { wees: 4 }), it('g', 'SKIP'), it('h', 'PASS')];
  const v = G.vergelijk(base, nu);
  assert.deepEqual(v.nieuwRood.map((x) => x.id), ['b']);
  assert.deepEqual(v.andereFout.map((x) => x.id), ['e']);
  assert.deepEqual(v.blijftRood.map((x) => x.id), ['c']);
  assert.deepEqual(v.nieuwGroen.map((x) => x.id), ['d']);
  assert.deepEqual(v.nieuwOvergeslagen.map((x) => x.id), ['g']);
  assert.deepEqual(v.getallen.map((g) => `${g.id}.${g.naam}`), ['f.wees']);
  assert.deepEqual(v.nieuw, ['h']);
  assert.deepEqual(v.verdwenen, ['weg']);
  assert.equal(v.regressies, 3, 'nieuw rood, andere fout en een slechter getal');
  assert.equal(G.magBaselineWorden(v), false);
  const deel = G.vergelijk(base, [it('a', 'PASS')], { deel: true });
  assert.deepEqual(deel.verdwenen, [], 'een deelrun meldt niets als verdwenen');
});

t('baseline: alleen zonder regressie en zonder nieuw overgeslagen; een deelrun houdt de rest', () => {
  const base = [it('a', 'PASS'), it('b', 'PASS')];
  assert.ok(G.magBaselineWorden(G.vergelijk(base, [it('a', 'PASS'), it('b', 'PASS')])));
  assert.equal(G.magBaselineWorden(G.vergelijk(base, [it('a', 'PASS'), it('b', 'SKIP')])), false, 'minder dekking wordt geen baseline');
  assert.equal(G.magBaselineWorden(G.vergelijk([], [it('a', 'SKIP')])), false, 'niets gemeten');
  assert.ok(G.magBaselineWorden(G.vergelijk([], [it('a', 'PASS'), it('b', 'FAIL', {}, 'f')])) === false, 'eerste meting met rood: nieuw rood telt');
  const nb = G.nieuweBaseline({ items: base }, [it('a', 'FAIL', {}, 'x')], { fase: 'licht', datum: 'd', commit: 'c', deel: true });
  assert.deepEqual(nb.items.map((i) => `${i.id}:${i.status}`), ['a:FAIL', 'b:PASS']);
});

t('omzetten: test_all-rapport, beeldvergelijking en spelbot', () => {
  const rap = { fases: { licht: { items: [{ id: 'test:x_test.mjs', status: 'FAIL', secs: 2, detail: 'AssertionError: 3 !== 4 in C:\\a\\b.mjs\nmeer' }, { id: 'dode-code', status: 'PASS', secs: 5, metrics: { wees: 2, ongebruikt: 9 } }] } } };
  const items = G.itemsUitTestAll(rap, ['licht']);
  assert.equal(items[0].id, 'licht:test:x_test.mjs');
  assert.equal(items[0].fout, 'AssertionError: # !== # in <pad>', 'getallen en paden genormaliseerd');
  assert.deepEqual(items[1].getallen, { secs: 5, wees: 2, ongebruikt: 9 });
  const b = G.itemsUitBeeld({ rijen: [{ id: 'menu', staat: 'gelijk', ssim: 0.99, aandeelSlecht: 0 }, { id: 'kerk', staat: 'afwijking', ssim: 0.7, aandeelSlecht: 0.2, redenen: ['SSIM 0.70 < 0.90'] }, { id: 'nieuw', staat: 'geen-referentie' }] });
  assert.deepEqual(b.map((i) => i.status), ['PASS', 'FAIL', 'SKIP']);
  assert.equal(b[0].getallen.ssim, 0.99);
  const bot = G.itemsUitBot({ ok: true, wallS: 600, getallen: { missies: 3, fpsP5: 31, nan: 0 } });
  assert.equal(bot[0].id, 'bot:borging');
  assert.equal(bot[0].getallen.missies, 3);
  assert.deepEqual(G.itemsUitBot(null), []);
});

t('samenvatting: hooguit max regels, alleen wat veranderd is', () => {
  const base = Array.from({ length: 60 }, (_, i) => it('t' + i, 'PASS'));
  const nu = Array.from({ length: 60 }, (_, i) => (i < 30 ? it('t' + i, 'FAIL', {}, 'fout ' + i) : i < 40 ? it('t' + i, 'SKIP') : it('t' + i, 'PASS')));
  const v = G.vergelijk(base, nu);
  const s = G.samenvatting(v, { fase: 'licht', baseline: { datum: 'x', commit: 'abc' }, rapport: 'r.md', max: 20 });
  assert.ok(s.length <= 20, `samenvatting ${s.length} regels`);
  assert.match(s[s.length - 1], /oordeel: 30 regressie/);
  const rustig = G.samenvatting(G.vergelijk(base, base), { fase: 'licht', baseline: { datum: 'x', commit: 'abc' } });
  assert.equal(rustig.length, 2, 'niets veranderd: kop en oordeel');
  assert.match(rustig[1], /geen regressie/);
  assert.match(G.rapportMd(v, { fase: 'licht', datum: 'd', commit: 'c' }), /## Nieuw rood \(30\)/);
});

console.log(`gezondheid_test: ${n} groepen OK`);
