// Klanttevredenheid van winkels in Bezit (#1102): pure regels, opslag en migratie, invloed op omzet en events, het scherm en de balans.
//   node scripts/businesssatisfaction_test.mjs   Schrijft nooit naar echte opslag.
import assert from 'node:assert/strict';
import * as S from '../game/js/businesssatisfaction.js';
import * as BZ from '../game/js/business.js';
import * as BS from '../game/js/businessstaff.js';
import { normalizeBezit, serializeBezit, newBezit } from '../game/js/bezit.js';
import { bedrijvenHtml, tevredenheidHtml, klantenCijfers } from '../game/js/bezitbedrijven.js';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join('\n   ')); } };
const T = S.TEVREDEN;
const winkel = (o = {}) => ({ id: 4242, type: 'bakker', cls: 'shop', m2: 120, p: 100000, base: 100000, q: 100, cfg: BZ.normalizeCfg({ staff: [BS.existingClerk(4242)], ...(o.cfg || {}) }), ...o, ...(o.cfg ? { cfg: BZ.normalizeCfg({ staff: [BS.existingClerk(4242)], ...o.cfg }) } : {}) });
const ctx = (day, extra = {}) => ({ day, town: { id: 'x', name: 'Winsum', houses: 1500 }, owned: 1, sameType: 0, event: {}, ...extra });
const loop = (biz, dagen, mk = (d) => ctx(d)) => { let cur = biz, last = null; for (let d = 1; d <= dagen; d++) { const r = BZ.stepDay(cur, mk(d)); cur = r.biz; last = r.report; } return { biz: cur, last }; };
const score = (biz) => S.scoreOf(biz.cfg.tv);

t('alle getallen staan in één tabel en de gewichten tellen op tot 1', () => {
  assert.ok(Object.isFrozen(T) && Object.isFrozen(T.WEIGHTS));
  assert.ok(Math.abs(Object.values(T.WEIGHTS).reduce((a, b) => a + b, 0) - 1) < 1e-9);
  assert.deepEqual(Object.keys(T.WEIGHTS).sort(), [...S.REDEN_IDS].sort());
});
t('omzetfactor: neutraal op NEUTRAL, begrensd bonus en malus, monotoon', () => {
  assert.equal(S.revenueFactor(T.NEUTRAL), 1);
  assert.equal(S.revenueFactor(100), 1 + T.MAX_BONUS);
  assert.equal(S.revenueFactor(0), 1 - T.MAX_MALUS);
  let prev = 0; for (let s = 0; s <= 100; s += 5) { const f = S.revenueFactor(s); assert.ok(f >= prev); prev = f; }
  assert.equal(S.revenueFactor(NaN), S.revenueFactor(T.START));
});
t('zonder tv (oude save) begint de winkel op START en rekent gewoon', () => {
  const b = winkel();
  assert.equal(b.cfg.tv, undefined);
  assert.equal(S.scoreOf(b.cfg.tv), T.START);
  const r = BZ.stepDay(b, ctx(5));
  assert.equal(r.report.factors.tevreden, S.revenueFactor(T.START));
  assert.ok(r.biz.cfg.tv && Number.isFinite(r.biz.cfg.tv.s));
});
t('opslag: tv overleeft normalizeCfg en een save-rondje, rommel wordt gezuiverd', () => {
  const tv = { s: 61.26, h: [50, 55, 'x', 58] };
  const c = BZ.normalizeCfg({ tv });
  assert.deepEqual(c.tv, { s: 61.3, h: [50, 55, 58] });
  assert.equal(BZ.normalizeCfg({ tv: { s: 'kapot' } }).tv, undefined);
  assert.equal(BZ.normalizeCfg({}).tv, undefined);
  const b = newBezit(); b.buildings.add(77); b.bstate[77] = { kind: 'bakker', p: 5000, q: 90, cfg: { pr: 1, tv: { s: 140, h: new Array(20).fill(30) } } };
  const terug = normalizeBezit(JSON.parse(JSON.stringify(serializeBezit(b))));
  assert.equal(terug.bstate[77].cfg.tv.s, 100);
  assert.equal(terug.bstate[77].cfg.tv.h.length, T.HISTORY);
});
t('een goed gerunde winkel groeit naar hoge tevredenheid, een verwaarloosde zakt', () => {
  const goed = loop(winkel({ cfg: { staff: [{ id: 'a', name: 'A', skill: 70, role: 'kassier' }, { id: 'b', name: 'B', skill: 70, role: 'medewerker' }] } }), 40).biz;
  const slecht = loop(winkel({ q: 40, cfg: { pr: 1.6, st: 0.2, staff: [] } }), 40).biz;
  assert.ok(score(goed) > 80, `goed ${score(goed)}`);
  assert.ok(score(slecht) < 40, `slecht ${score(slecht)}`);
});
t('elke reden telt: schoonheid, voorraad, personeel, prijs en wachttijd verschuiven het doel', () => {
  const basis = S.targetScore(S.reasonScores({ personeel: 1, voorraad: 1, prijs: 1, onderhoud: 1 }, [{ skill: 70 }]));
  for (const [naam, f, staff] of [['wachttijd', { personeel: 0.3, voorraad: 1, prijs: 1, onderhoud: 1 }, [{ skill: 70 }]], ['voorraad', { personeel: 1, voorraad: 0.3, prijs: 1, onderhoud: 1 }, [{ skill: 70 }]],
    ['prijs', { personeel: 1, voorraad: 1, prijs: 0.2, onderhoud: 1 }, [{ skill: 70 }]], ['schoonheid', { personeel: 1, voorraad: 1, prijs: 1, onderhoud: 0.6 }, [{ skill: 70 }]], ['personeel', { personeel: 1, voorraad: 1, prijs: 1, onderhoud: 1 }, [{ skill: 10 }]]])
    assert.ok(S.targetScore(S.reasonScores(f, staff)) < basis - 5, naam);
});
t('trend: stijgend na verbetering, dalend na verwaarlozing, redenen zwakste eerst met tip', () => {
  let b = loop(winkel({ q: 40, cfg: { staff: [] } }), 20).biz;
  b = loop({ ...b, q: 100, cfg: { ...b.cfg, staff: [{ id: 'a', name: 'A', skill: 70, role: 'kassier' }, { id: 'b', name: 'B', skill: 70, role: 'medewerker' }] } }, 6).biz;
  const o = S.overview(b.cfg.tv, S.reasonScores({ personeel: 1, voorraad: 0.5, prijs: 1, onderhoud: 1 }, b.cfg.staff));
  assert.equal(o.trend, 'stijgend');
  assert.equal(o.redenen[0].id, 'voorraad');
  assert.ok(o.redenen[0].tip);
  const dal = S.overview({ s: 40, h: [70, 65, 60, 50] }, {});
  assert.equal(dal.trend, 'dalend'); assert.equal(dal.woord, 'Ontevreden');
});
t('events: een dag dicht kost tevredenheid, een feestdag helpt een tevreden winkel meer dan een ontevreden', () => {
  const b = winkel();
  const dicht = BZ.stepDay(b, ctx(3, { event: { closed: true, note: 'Staking' } })).biz;
  assert.equal(score(dicht), T.START - T.CLOSED_DROP);
  const uren0 = BZ.stepDay(winkel({ cfg: { hr: 0 } }), ctx(3)).biz;
  assert.equal(score(uren0), T.START - T.CLOSED_DROP);
  const feest = (s) => BZ.stepDay({ ...b, cfg: { ...b.cfg, tv: { s, h: [] } } }, ctx(3, { event: { revMult: 1.2 } })).report.revenue / BZ.stepDay({ ...b, cfg: { ...b.cfg, tv: { s, h: [] } } }, ctx(3)).report.revenue;
  assert.ok(feest(100) > feest(10), `${feest(100)} ${feest(10)}`);
  assert.equal(S.feestMult(0.5, 10), 0.5);
});
t('omzet en klanten in beeld volgen de tevredenheid', () => {
  const b = winkel();
  const hoog = BZ.stepDay({ ...b, cfg: { ...b.cfg, tv: { s: 100, h: [] } } }, ctx(8)).report, laag = BZ.stepDay({ ...b, cfg: { ...b.cfg, tv: { s: 0, h: [] } } }, ctx(8)).report;
  assert.ok(hoog.revenue > laag.revenue); assert.ok(hoog.customers >= laag.customers);
});
t('settleDays zet de score voort over meerdere dagen (laden en slapen)', () => {
  const r = BZ.settleDays(winkel(), 0, 30, (d) => ctx(d));
  assert.ok(r.biz.cfg.tv && r.biz.cfg.tv.h.length === T.HISTORY);
  const los = loop(winkel(), 30).biz;
  assert.deepEqual(r.biz.cfg.tv, los.cfg.tv);
});
t('verhuur, bedrijfsruimte en mobiele winkel hebben geen tevredenheid en veranderen niet', () => {
  assert.equal(BZ.stepDay({ id: 5, type: 'woning', cls: 'rent', m2: 90, p: 90000, q: 100, cfg: BZ.normalizeCfg({}) }, ctx(2)).biz.cfg.tv, undefined);
  assert.equal(BZ.stepDay({ id: 6, type: 'industrie', cls: 'industry', m2: 400, p: 90000, q: 100, cfg: BZ.normalizeCfg({}) }, ctx(2)).biz.cfg.tv, undefined);
  assert.equal(BZ.stepDay(BZ.newMobile('frietwagen', 0), ctx(2)).biz.cfg.tv, undefined);
});
t('beheerscherm: score, trend, redenen en tips staan erin; verhuur niet', () => {
  const m = { osm: 4242, place: 'Winsum', houses: 1500, sameType: 0, kind: { type: 'bakker' }, biz: winkel({ q: 50, cfg: { staff: [] } }) };
  const mooi = tevredenheidHtml(m, 4, 1);
  assert.match(mooi, /data-tevredenheid="4242"/); assert.match(mooi, /Wachttijd/); assert.match(mooi, /Schoonheid/); assert.match(mooi, /Trend:/);
  const scherm = bedrijvenHtml({ mine: [m], day: 4, owned: 1 });
  assert.match(scherm, /Tevredenheid/);
  assert.equal(tevredenheidHtml({ osm: 1, place: 'X', kind: { type: 'woning' }, biz: { id: 1, cls: 'rent', type: 'woning', m2: 80, p: 50000, q: 100, cfg: BZ.normalizeCfg({}) } }, 4, 1), '');
  assert.ok(klantenCijfers(m, 4, 1).tevreden.score >= 0);
});
t('balans: de tevredenheid verandert de dagopbrengst van een gewone winkel milder dan 16 procent en een goed gerunde winkel ligt hoogstens 7 procent boven neutraal', () => {
  const norm = (b) => { const f = BZ.stepDay({ ...b, cfg: { ...b.cfg, tv: { s: T.NEUTRAL, h: [] } } }, ctx(9)).report.revenue; return f; };
  const b = winkel();
  const bovenaf = BZ.stepDay({ ...b, cfg: { ...b.cfg, tv: { s: 100, h: [] } } }, ctx(9)).report.revenue / norm(b);
  const onderaf = BZ.stepDay({ ...b, cfg: { ...b.cfg, tv: { s: 0, h: [] } } }, ctx(9)).report.revenue / norm(b);
  assert.ok(bovenaf <= 1 + T.MAX_BONUS + 0.001 && bovenaf > 1, String(bovenaf));
  assert.ok(onderaf >= 1 - T.MAX_MALUS - 0.001 && onderaf < 1, String(onderaf));
  // een standaardwinkel (één kassier, alles op de standaardknop) eindigt dicht bij de startscore: de rendementsschatting blijft kloppen
  const eind = score(loop(winkel(), 60).biz);
  assert.ok(Math.abs(eind - T.START) <= 25, `eind ${eind}`);
  // 365 dagen op de standaardstand: de totale omzet wijkt hoogstens 6 procent af van een winkel die altijd op NEUTRAL bleef
  let vast = 0, echt = 0, cur = winkel();
  for (let d = 1; d <= 365; d++) { const r = BZ.stepDay({ ...cur, q: 100 }, ctx(d)); cur = r.biz; echt += r.report.revenue; vast += BZ.stepDay({ ...winkel(), cfg: { ...winkel().cfg, tv: { s: T.NEUTRAL, h: [] } } }, ctx(d)).report.revenue; }
  assert.ok(Math.abs(echt / vast - 1) < 0.06, `jaar ${echt / vast}`);
});
console.log(`businesssatisfaction_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
