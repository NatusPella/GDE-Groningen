// Het woningbord in Bezit (#1409, golf 10): pure sectie en knoppen, plus de bronscan van de koppeling in bezitui.js.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { woningenSectie, woningActie, bordAanbod, woningMarkers, woningVersie, kaartRijen } from '../game/js/bezitwoningen.js';
import { readMarkt } from '../game/js/woningmarkt.js';
import { planMarkers, bezitVersion } from '../game/js/bezitmarker.js';
import { newBezit } from '../game/js/bezit.js';

const rows = Array.from({ length: 30 }, (_, i) => ({ osm: 1000 + i, x: 100 + i * 20, y: 50, m2: 80, type: i % 3 === 0 ? 'apartments' : 'house', h: 6 }));
const base = { rows, x: 100, y: 50, wijkVan: () => 'Helpman' };
let n = 0; const t = (naam, f) => { f(); n++; console.log('ok', naam); };

t('sectie bevat het bord en data-wb-knoppen', () => {
  const h = woningenSectie({ ...base, st: null, money: 1e7 });
  assert.match(h, /data-bz-woningen/); assert.match(h, /data-wb="(koop|huur)"/); assert.match(h, /Helpman/);
});
t('aanbod is gelijk voor elke speler (alleen geld en markt verschillen)', () => {
  assert.deepEqual(bordAanbod(rows, 100, 50, () => 'Helpman'), bordAanbod(rows, 100, 50, () => 'Helpman'));
});
t('lege streek geeft het lege bord', () => assert.match(woningenSectie({ rows: [], x: 0, y: 0 }), /Geen woningen in de buurt/));
t('koop en huur gaan van het geld van de speler en gebruiken het aanbod uit de rij', () => {
  for (const o of bordAanbod(rows, 100, 50, base.wijkVan)) {
    const r = woningActie({ wb: o.modus, id: o.id }, { ...base, st: readMarkt(null), money: 1e7, dag: 3 });
    assert.equal(r.ok, true); assert.equal(r.money, 1e7 - (o.modus === 'huur' ? o.huurPerDag : o.prijs));
    assert.ok(r.text.length > 5);
  }
});
t('te weinig geld: melding, geld ongewijzigd', () => {
  const o = bordAanbod(rows, 100, 50, base.wijkVan)[0];
  const r = woningActie({ wb: o.modus, id: o.id }, { ...base, st: readMarkt(null), money: 1 });
  assert.equal(r.ok, false); assert.equal(r.money, 1); assert.match(r.text, /geld/);
});
t('onbekend id of knop verandert niets', () => {
  const r = woningActie({ wb: 'koop', id: 'nep' }, { ...base, st: readMarkt(null), money: 1e7 });
  assert.equal(r.ok, false); assert.equal(r.money, 1e7);
  assert.equal(woningActie({ wb: 'raar', id: 1000 }, { ...base, money: 5 }).ok, false);
});
t('opzeggen en verhuizen', () => {
  const huurId = bordAanbod(rows, 100, 50, base.wijkVan).find((o) => o.modus === 'huur').id;
  const a = woningActie({ wb: 'huur', id: huurId }, { ...base, st: readMarkt(null), money: 1e6 });
  const z = woningActie({ wb: 'zegop', id: huurId }, { ...base, st: a.state, money: a.money });
  assert.equal(z.ok, true); assert.equal(z.money, a.money);
  assert.equal(woningActie({ wb: 'verhuis', id: huurId }, { ...base, st: a.state, money: a.money }).ok, true);
});
t('bronscan: bezitui koppelt het bord en de data-wb-knoppen', () => {
  const src = fs.readFileSync(new URL('../game/js/bezitui.js', import.meta.url), 'utf8');
  assert.match(src, /from '\.\/bezitwoningen\.js'/); assert.match(src, /woningenSectie\(/); assert.match(src, /closest\('\[data-wb\]'\)/);
  assert.match(src, /woningActie\(/);
});
t('markeringen: alleen eigen woningen, hoofdwoning eerst herkenbaar, onbekende rij valt weg', () => {
  const a = woningActie({ wb: 'huur', id: bordAanbod(rows, 100, 50, base.wijkVan).find((o) => o.modus === 'huur').id }, { ...base, st: readMarkt(null), money: 1e6 });
  const k = woningActie({ wb: 'koop', id: bordAanbod(rows, 100, 50, base.wijkVan).find((o) => o.modus === 'koop').id }, { ...base, st: a.state, money: a.money });
  const m = woningMarkers(k.state);
  assert.equal(m.length, 2); assert.equal(m.filter((x) => x.label === 'Hoofdwoning').length, 1);
  assert.equal(woningMarkers(null).length, 0);
  const oud = JSON.parse(JSON.stringify(k.state)); for (const r of [...Object.values(oud.huur), ...Object.values(oud.koop)]) { delete r.x; delete r.y; }
  assert.equal(woningMarkers(oud).length, 0, 'een contract zonder plek krijgt geen paal');
});
t('planMarkers zet woningen als paal met key w:id binnen de straal, ver weg niet', () => {
  const bezit = newBezit();
  const w = [{ id: '1000', x: 110, y: 50, h: 6, label: 'Huurwoning', sub: 'x' }, { id: '1001', x: 9000, y: 50, label: 'Ver' }];
  const out = planMarkers({ player: { x: 100, y: 50 }, bezit, woningen: w });
  assert.deepEqual(out.map((m) => m.key), ['w:1000']); assert.equal(out[0].kind, 'building');
});
t('versie verandert als de contracten veranderen', () => {
  const a = woningActie({ wb: 'huur', id: bordAanbod(rows, 100, 50, base.wijkVan).find((o) => o.modus === 'huur').id }, { ...base, st: readMarkt(null), money: 1e6 });
  assert.notEqual(woningVersie(readMarkt(null)), woningVersie(a.state));
  const bz = newBezit();
  assert.notEqual(bezitVersion(bz, [], 0), bezitVersion(bz, [], woningVersie(a.state)));
});
t('bronscan: de paal-laag haalt de markeringen uit de eigen markt', () => {
  const src = fs.readFileSync(new URL('../game/js/bezitmarker3d.js', import.meta.url), 'utf8');
  assert.ok(src.includes('woningMarkers(getMarkt())')); assert.ok(src.includes('woningVersie(getMarkt())'));
});
const vierkant = (x, y, z) => [[x, y], [x + z, y], [x + z, y + z], [x, y + z]];
const kaart = { buildingsNear: () => [
  { osm: 11, type: 'house', pts: vierkant(100, 50, 10), h: 6 }, { osm: 11, type: 'house', pts: vierkant(100, 50, 10), h: 6 },
  { osm: 12, type: 'apartments', pts: vierkant(120, 50, 20), h: 15 }, { osm: 13, type: 'retail', pts: vierkant(140, 50, 10) },
  { osm: 0, type: 'house', pts: vierkant(1, 1, 5) }, { osm: 14, type: 'house', pts: [[0, 0]] }, null,
] };
t('kaartRijen: woonpanden uit de kaart met oppervlakte en midden, geen winkels, geen dubbelen, geen kapotte rijen', () => {
  const r = kaartRijen(kaart, 100, 50);
  assert.deepEqual(r.map((x) => x.osm), [11, 12]);
  assert.equal(r[0].m2, 100); assert.equal(r[0].x, 105); assert.equal(r[1].m2, 400);
  assert.deepEqual(kaartRijen(null, 0, 0), []); assert.deepEqual(kaartRijen({}, 0, 0), []);
  assert.equal(bordAanbod(r, 100, 50, () => '').length, 2, 'het bord maakt er aanbod van');
});
t('de pandindex heeft geen woningen: bezitui voedt het bord uit de kaart, niet uit de index', () => {
  const src = fs.readFileSync(new URL('../game/js/bezitui.js', import.meta.url), 'utf8');
  assert.ok(src.includes('kaartRijen(world && world.map'));
});
t('verkopen via het bord: geld erbij, knop alleen bij een gekochte woning', () => {
  const koopO = bordAanbod(rows, 100, 50, base.wijkVan).find((o) => o.modus === 'koop');
  const k = woningActie({ wb: 'koop', id: koopO.id }, { ...base, st: readMarkt(null), money: 1e7 });
  const v = woningActie({ wb: 'verkoop', id: koopO.id }, { ...base, st: k.state, money: k.money });
  assert.equal(v.ok, true); assert.equal(v.money, k.money + Math.round(koopO.prijs * 0.9));
  assert.match(woningenSectie({ ...base, st: k.state, money: 5, sel: koopO.id }), /data-wb="verkoop"/);
  assert.doesNotMatch(woningenSectie({ ...base, st: readMarkt(null), money: 5, sel: koopO.id }), /data-wb="verkoop"/);
  assert.equal(woningActie({ wb: 'verkoop', id: koopO.id }, { ...base, st: readMarkt(null), money: 5 }).ok, false);
});
t('bronscan: dayTick geeft de huur door aan het dagrapport en het rapport kent huur', () => {
  const live = fs.readFileSync(new URL('../game/js/bezitlive.js', import.meta.url), 'utf8');
  assert.ok(live.includes('huurInRapport(rep, tik, dag)'));
  assert.ok(fs.readFileSync(new URL('../game/js/holdingreport.js', import.meta.url), 'utf8').includes("['huur', 'huur']"));
});
t('bronscan: Woningen is een eigen tabblad (pausemenu, bezitui, featurereveal) en geen sectie meer onder Te koop', () => {
  const ui = fs.readFileSync(new URL('../game/js/bezitui.js', import.meta.url), 'utf8');
  const pm = fs.readFileSync(new URL('../game/js/pausemenu.js', import.meta.url), 'utf8');
  assert.ok(ui.includes('export function woningenView('));
  assert.ok(ui.includes('els.woningen.innerHTML = kader + woningenView(world)'));
  assert.ok(!ui.includes('woningCtx(world, null, p).html'), 'tekoopView toont het bord niet meer');
  assert.ok(ui.includes('[els.overzicht, els.bedrijven, els.tekoop, els.woningen]'));
  assert.ok(pm.includes("['woningen', 'Woningen']") && pm.includes('data-sub="woningen"'));
  assert.equal(pm.split("woningen: q('woningen')").length - 1, 2);
  assert.ok(fs.readFileSync(new URL('../game/js/featurereveal.js', import.meta.url), 'utf8').includes("woningen: 'panden', snack"));
});
console.log(`${n} tests`);
