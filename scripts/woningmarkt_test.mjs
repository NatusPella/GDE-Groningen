// Huren en kopen per speler (#1409): contracten, geld, dagelijkse huur zonder schuld, tolerante opslag, het bord en de koppeling met de save.   node scripts/woningmarkt_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../game/js/woningmarkt.js';
import * as B from '../game/js/woningbord.js';
import { aanbodVoor } from '../game/js/woningaanbod.js';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join('\n   ')); } };
const huurAanbod = { id: 'h1', modus: 'huur', huurPerDag: 40, prijs: 26000, viaBezit: false };
const koopAanbod = { id: 'k1', modus: 'koop', huurPerDag: 20, prijs: 9000, viaBezit: false };

t('huren: eerste dag betaal je meteen, het contract staat in de eigen markt, de eerste woning wordt je hoofdwoning', () => {
  const r = M.huur(null, huurAanbod, 100, 3);
  assert.ok(r.ok); assert.equal(r.money, 60); assert.deepEqual(r.state.huur.h1, { sinds: 3, perDag: 40 }); assert.equal(r.state.woon, 'h1');
});

t('huren faalt netjes: geen geld, niet te huur, via Bezit, al van jou; het geld blijft gelijk', () => {
  assert.equal(M.huur(null, huurAanbod, 39).reden, 'geld');
  assert.equal(M.huur(null, koopAanbod, 999).reden, 'geen-huur');
  assert.equal(M.huur(null, { ...huurAanbod, viaBezit: true }, 999).reden, 'via-bezit');
  assert.equal(M.huur(null, null, 5).reden, 'geen-aanbod');
  const a = M.huur(null, huurAanbod, 100);
  const b = M.huur(a.state, huurAanbod, a.money);
  assert.equal(b.reden, 'al-van-jou'); assert.equal(b.money, a.money);
});

t('kopen: het hele bedrag, eenmalig; te weinig geld of via Bezit mislukt; niet dezelfde woning twee keer', () => {
  const r = M.koop(null, koopAanbod, 10000, 1);
  assert.ok(r.ok && r.money === 1000 && r.state.koop.k1.prijs === 9000);
  assert.equal(M.koop(null, koopAanbod, 8999).reden, 'geld'); assert.equal(M.koop(null, huurAanbod, 99999).reden, 'geen-koop');
  assert.equal(M.koop(r.state, koopAanbod, 99999).reden, 'al-van-jou'); assert.equal(M.koop(null, { ...koopAanbod, viaBezit: true }, 99999).reden, 'via-bezit');
});

t('twee spelers, twee markten: een gast koopt voor zichzelf en raakt de markt van de ander niet', () => {
  const host = M.koop(null, koopAanbod, 10000).state, gast = M.huur(null, huurAanbod, 100).state;
  assert.ok(M.heeftWoning(host, 'k1') && !M.heeftWoning(host, 'h1')); assert.ok(M.heeftWoning(gast, 'h1') && !M.heeftWoning(gast, 'k1'));
});

t('dagHuur: betaalt per dag; kun je niet betalen, dan vervalt dat contract zonder schuld of boete', () => {
  const s = M.huur(null, huurAanbod, 100).state;
  const a = M.dagHuur(s, 100, 2); assert.equal(a.money, 20); assert.equal(a.betaald, 80); assert.deepEqual(a.vervallen, []);
  const b = M.dagHuur(s, 50, 3); assert.equal(b.money, 10); assert.deepEqual(b.vervallen, ['h1']); assert.equal(b.state.woon, null); assert.ok(b.money >= 0);
  assert.equal(M.dagHuur(s, 0, 1).money, 0, 'nooit onder nul');
});

t('opzeggen en verhuizen: opzeggen is gratis; verhuizen alleen naar een eigen woning', () => {
  const s = M.koop(M.huur(null, huurAanbod, 500).state, koopAanbod, 9500).state;
  assert.equal(M.verhuis(s, 'nergens').reden, 'niet-van-jou');
  assert.equal(M.verhuis(s, 'k1').state.woon, 'k1');
  const z = M.zegOp(s, 'h1'); assert.ok(z.ok && !z.state.huur.h1); assert.equal(M.zegOp(s, 'k1').reden, 'geen-huur');
});

t('opslag: een speler zonder contracten schrijft niets; terugschrijven en lezen is gelijk; rommel breekt niets', () => {
  assert.equal(M.marktSave(null), undefined); assert.equal(M.marktSave({ huur: {} }), undefined);
  const s = M.koop(M.huur(null, huurAanbod, 100).state, koopAanbod, 99999).state;
  assert.deepEqual(M.readMarkt(JSON.parse(JSON.stringify(M.marktSave(s)))), s);
  for (const rommel of [undefined, null, 5, 'x', [], { huur: 5 }, { huur: { a: null, b: { perDag: -3 }, c: { perDag: 'x' } }, woon: 'zzz' }]) {
    const r = M.readMarkt(rommel); assert.deepEqual(Object.keys(r.huur), []); assert.equal(r.woon, null);
  }
  const lang = {}; for (let i = 0; i < 100; i++) lang['w' + i] = { perDag: 5, sinds: 0 };
  assert.ok(Object.keys(M.readMarkt({ huur: lang }).huur).length <= M.MAX_CONTRACTEN);
});

t('singleton: loadMarkt zet de stand, een nieuw spel (undefined) maakt hem leeg', () => {
  M.loadMarkt(M.marktSave(M.huur(null, huurAanbod, 100).state)); assert.ok(M.heeftWoning(M.getMarkt(), 'h1')); assert.ok(M.getMarktSave());
  M.loadMarkt(undefined); assert.equal(M.getMarktSave(), undefined);
});

t('bord: HTML met prijs of huur, knop naar modus, uitgeschakeld zonder geld, escapet', () => {
  const rij = { osm: 31, x: 0, y: 0, m2: 80, type: 'house', h: 6 };
  const o = { ...aanbodVoor(rij, '<b>Helpman</b>'), modus: 'koop', prijs: 30000, dist: 12 };
  const arm = B.bordHtml({ aanbod: [o], money: 100 });
  assert.ok(arm.includes('data-wb="koop"') && arm.includes('disabled') && arm.includes('Je hebt er niet genoeg geld voor.') && !arm.includes('<b>Helpman</b>'));
  const rijk = B.bordHtml({ aanbod: [o], money: 99999 });
  assert.ok(!rijk.includes(' disabled') && rijk.includes('Kopen'));
  const h = { ...o, modus: 'huur', huurPerDag: 45 };
  assert.ok(B.bordHtml({ aanbod: [h], money: 99999 }).includes('data-wb="huur"') && B.prijsTekst(h).includes('per dag'));
  const eigen = M.huur(null, h, 99999).state;
  const html = B.bordHtml({ aanbod: [h], st: eigen, money: 5 });
  assert.ok(html.includes('data-wb="verhuis"') && html.includes('data-wb="zegop"') && html.includes('van jou'));
  assert.ok(B.bordHtml({ aanbod: [] }).includes('Geen woningen in de buurt'));
  assert.ok(B.bordHtml({ aanbod: [{ ...o, viaBezit: true }], money: 99999 }).includes('Land en bedrijf'));
});

t('bronscan: de save schrijft en leest het veld woningmarkt', () => {
  const src = readFileSync(new URL('../game/js/savegame.js', import.meta.url), 'utf8');
  assert.ok(/woningmarkt: veilig\('woningmarkt'/.test(src) && /loadMarkt\(d\.woningmarkt\)/.test(src));
});

t('dagtik: huur per speldag sinds de laatste tik, de tekendag telt niet dubbel, de stand slaat de dag op', () => {
  const a = M.huur(null, huurAanbod, 500, 3);
  const r = M.tikHuur(a.state, a.money, 6);
  assert.equal(r.betaald, 120); assert.equal(r.money, 460 - 120); assert.equal(r.state.dag, 6); assert.deepEqual(r.vervallen, []);
  const nog = M.tikHuur(r.state, r.money, 6);
  assert.equal(nog.betaald, 0); assert.equal(nog.dagen, 0);
});
t('dagtik: te weinig geld laat het contract vervallen zonder schuld; het geld blijft niet negatief', () => {
  const a = M.huur(null, huurAanbod, 50, 0);                 // 10 over
  const r = M.tikHuur(a.state, a.money, 2);
  assert.deepEqual(r.vervallen, ['h1']); assert.ok(r.money >= 0); assert.equal(r.state.woon, null); assert.equal(M.heeftWoning(r.state, 'h1'), false);
});
t('dagtik: inhalen is begrensd en een lege markt kost niets', () => {
  const a = M.huur(null, huurAanbod, 1e6, 0);
  assert.equal(M.tikHuur(a.state, a.money, 500).dagen, M.MAX_INHAAL_DAGEN);
  assert.equal(M.tikHuur(null, 77, 9).money, 77);
});
t('dag overleeft de opslag en een kapotte dag wordt genegeerd', () => {
  const a = M.huur(null, huurAanbod, 500, 3);
  const r = M.tikHuur(a.state, a.money, 6);
  assert.equal(M.readMarkt(M.marktSave(r.state)).dag, 6);
  assert.equal(M.readMarkt({ ...M.marktSave(r.state), dag: 'x' }).dag, null);
});
t('bronscan: dayTick roept de huurtik aan, ook zonder bezit', () => {
  const src = readFileSync(new URL('../game/js/bezitlive.js', import.meta.url), 'utf8');
  const i = src.indexOf('export function dayTick'), j = src.indexOf('if (!hasHoldings(b))', i);
  assert.ok(i > 0 && j > i && src.slice(i, j).includes('woningHuurTik('));
});

t('plek van de woning blijft bewaard in het contract en een oud contract zonder plek blijft geldig', () => {
  const r = M.huur(null, { ...huurAanbod, x: 12.34, y: -5.6 }, 100, 1);
  assert.equal(M.readMarkt(M.marktSave(r.state)).huur.h1.x, 12.3);
  const oud = M.readMarkt({ huur: { h1: { sinds: 1, perDag: 40 } } });
  assert.equal(oud.huur.h1.x, undefined); assert.equal(oud.huur.h1.perDag, 40);
});
t('verkopen: 90% van de koopprijs terug, de hoofdwoning schuift door, een huur of vreemde woning kan niet', () => {
  const a = M.koop(null, koopAanbod, 20000, 1);
  const v = M.verkoop(a.state, 'k1', a.money);
  assert.ok(v.ok); assert.equal(v.opbrengst, 8100); assert.equal(v.money, a.money + 8100); assert.equal(v.state.woon, null); assert.equal(M.heeftWoning(v.state, 'k1'), false);
  const h = M.huur(null, huurAanbod, 100, 0);
  assert.equal(M.verkoop(h.state, 'h1', 5).reden, 'niet-van-jou'); assert.equal(M.verkoop(null, 'zzz', 5).money, 5);
});
t('dagrapport: huur staat erin, met of zonder bestaand rapport, en niets bij geen huur', () => {
  const tik = { betaald: 120, dagen: 3 };
  const r = M.huurInRapport({ net: 50, days: 3, from: 4, to: 6 }, tik, 6);
  assert.equal(r.huur, -120); assert.equal(r.net, -70);
  const los = M.huurInRapport(null, tik, 6);
  assert.deepEqual([los.from, los.to, los.days, los.huur, los.net], [4, 6, 3, -120, -120]);
  assert.equal(M.huurInRapport(null, { betaald: 0 }, 6), null);
  const rep = { net: 5 }; assert.equal(M.huurInRapport(rep, { betaald: 0 }, 1), rep);
});

console.log(fails ? `${fails} van ${n} mislukt` : `OK ${n}/${n}`);
process.exit(fails ? 1 : 0);
