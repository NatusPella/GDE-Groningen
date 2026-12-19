// De maatschap (maatschap.js) en het veld per vak (veldwerk.js), puur: geen net.   node scripts/maatschap_test.mjs
// Bewijst: oprichten, uitnodigen en aanvaarden met een stemming (de voorsteller wint bij gelijk), kas en inleg, gezamenlijke aankoop, winstverdeling (gelijk, naar werk,
// instelbaar) die exact optelt, volgorde-onafhankelijk samenvoegen van ops, opslaan en laden (migratie van een oude boerderij zonder maatschap), vertrek met aandeel,
// en de balans: samen werken levert per uur meer op dan solo en overdracht maakt geen geld.
import assert from 'node:assert/strict';
import * as MS from '../game/js/partnership.js';
import * as VW from '../game/js/fieldwork.js';
import * as B from '../game/js/boerderij.js';
import { installeerOpslag } from './coop/netsessie.mjs';
installeerOpslag();   // nooit de echte opslag (gde-save-v1, gde-settings, gde-prestaties-v1)

let n = 0;
const t = (naam, f) => { try { f(); n++; console.log('  ok ' + naam); } catch (e) { console.error('FAIL ' + naam + '\n  ' + String((e && e.stack) || e).split('\n').slice(0, 6).join('\n   ')); process.exitCode = 1; } };
const A = 'aaaaaaaa', Bb = 'bbbbbbbb', C = 'cccccccc';

function drieMaten() {
  const { stand: s } = MS.found('mtest1', 'De Drie Akkers', A, 'Anna');
  for (const l of [Bb, C]) {
    const op = MS.stelVoor(s, A, 'lid-aan', { lid: l, naam: l === Bb ? 'Bram' : 'Cor' }, 'inv' + l[0]);
    assert.ok(MS.afgeleid(s).leden[l] === undefined);
    assert.ok(op, 'voorstel');
    MS.pasOp(s, { o: 'lid', lid: l, naam: l === Bb ? 'Bram' : 'Cor' });
    assert.equal(MS.afgeleid(s).leden[l].rol, 'maat');
  }
  return s;
}

t('oprichten, uitnodigen: bij een gelijkspel wint de voorsteller; een uitgenodigde is pas lid als hij aanvaardt', () => {
  const { stand: s } = MS.found('mtest1', 'De Drie Akkers', A, 'Anna');
  assert.deepEqual(Object.keys(MS.afgeleid(s).leden), [A]);
  const op = MS.stelVoor(s, A, 'lid-aan', { lid: Bb, naam: 'Bram' }, 'inv1');
  assert.ok(op);
  assert.equal(MS.besluitUitslag(s.bes.inv1), 'ja', 'één kiezer (de voorsteller): ja');
  assert.equal(MS.afgeleid(s).leden[Bb], undefined, 'zonder aanvaarden geen lid');
  MS.pasOp(s, { o: 'lid', lid: Bb, naam: 'Bram' });
  assert.equal(MS.afgeleid(s).leden[Bb].rol, 'maat');
  assert.equal(MS.stelVoor(s, Bb, 'rol', { lid: A, rol: 'maat' }, 'rol1') !== null, true);
});

t('een stemming met drie maten: twee ja wint, twee nee wint nee, en gelijk (twee maten) is aan de voorsteller; niet antwoorden telt als nee na sluiten', () => {
  const s = drieMaten();
  assert.deepEqual(Object.keys(MS.afgeleid(s).leden).sort(), [A, Bb, C].sort());
  s.kas = {}; MS.pasOp(s, { o: 'kas', id: 'kas1', lid: A, soort: 'inleg', bedrag: 5000, t: s.t + 1 });
  const op = MS.stelVoor(s, A, 'koop-perceel', { perceel: 'p1', prijs: 3000 }, 'kp1');
  assert.equal(MS.besluitUitslag(s.bes.kp1), null, 'drie kiezers: één ja is nog niet beslist');
  MS.stem(s, Bb, 'kp1', false);
  assert.equal(MS.besluitUitslag(s.bes.kp1), null);
  MS.stem(s, C, 'kp1', true);
  assert.equal(MS.besluitUitslag(s.bes.kp1), 'ja');
  assert.deepEqual(MS.afgeleid(s).percelen.map((p) => p.perceel), ['p1']);
  assert.equal(MS.afgeleid(s).kas, 2000);
  // twee nee
  MS.stelVoor(s, A, 'koop-machine', { type: 'maaidorser', uid: 'mm1', prijs: 1000 }, 'km1');
  MS.stem(s, Bb, 'km1', false); MS.stem(s, C, 'km1', false);
  assert.equal(MS.besluitUitslag(s.bes.km1), 'nee');
  assert.equal(MS.afgeleid(s).machines.length, 0);
  // geen antwoord: telt als nee zodra gesloten
  MS.stelVoor(s, Bb, 'naam', { naam: 'Nieuwe Naam' }, 'nm1');
  assert.equal(MS.besluitUitslag(s.bes.nm1), null);
  MS.sluitStemming(s, 'nm1');
  assert.equal(MS.besluitUitslag(s.bes.nm1), 'nee');
  assert.equal(MS.afgeleid(s).naam, 'De Drie Akkers');
});

t('te weinig kas: de aankoop vervalt voor iedereen gelijk; een loonwerker stemt niet en een niet-lid kan niets voorstellen', () => {
  const s = drieMaten();
  MS.stelVoor(s, A, 'koop-perceel', { perceel: 'p9', prijs: 9999 }, 'dure');
  MS.stem(s, Bb, 'dure', true);
  assert.equal(MS.afgeleid(s).percelen.length, 0); assert.ok(MS.afgeleid(s).afgekeurd.includes('dure'));
  MS.stelVoor(s, A, 'rol', { lid: C, rol: 'loonwerker' }, 'lwr1'); MS.stem(s, Bb, 'lwr1', true);
  assert.equal(MS.afgeleid(s).leden[C].rol, 'loonwerker');
  assert.equal(MS.stelVoor(s, C, 'naam', { naam: 'x' }, 'zzz1'), null, 'een loonwerker stelt niets voor');
  assert.equal(MS.stelVoor(s, 'dddddddd', 'naam', { naam: 'x' }, 'zzz2'), null, 'een buitenstaander ook niet');
  const op = MS.stelVoor(s, A, 'naam', { naam: 'Nieuw' }, 'nam1');
  assert.deepEqual(s.bes.nam1.kiezers.sort(), [A, Bb].sort(), 'de loonwerker is geen kiezer');
});

t('winstverdeling: gelijk, naar werk en instelbaar; het bedrag telt exact op en wie ontbreekt krijgt niets', () => {
  const s = drieMaten();
  const som = (o) => Object.values(o).reduce((x, y) => x + y, 0);
  let w = MS.gewichten(s); assert.deepEqual(w, { [A]: 1, [Bb]: 1, [C]: 1 });
  assert.equal(som(MS.splitAmount(100, w)), 100);
  assert.deepEqual(MS.splitAmount(100, w), { [A]: 34, [Bb]: 33, [C]: 33 }, 'grootste rest, bij gelijk de laagste lid-id');
  MS.stelVoor(s, A, 'verdeling', { modus: 'werk' }, 'vdl1'); MS.stem(s, Bb, 'vdl1', true);
  MS.pasOp(s, { o: 'werk', lid: A, n: 6 }); MS.pasOp(s, { o: 'werk', lid: Bb, n: 3 });
  w = MS.gewichten(s); assert.deepEqual(w, { [A]: 6, [Bb]: 3, [C]: 0 });
  assert.deepEqual(MS.splitAmount(900, w), { [A]: 600, [Bb]: 300, [C]: 0 });
  const op = MS.verkoopUitkering(s, A, 900, 'uit1', 0, { gewas: 'graan', kg: 5000 });
  assert.ok(op); assert.equal(MS.shareOf(s.uit.uit1, A) + MS.shareOf(s.uit.uit1, Bb) + MS.shareOf(s.uit.uit1, C), 900);
  MS.pasOp(s, { o: 'werk', lid: C, n: 5 });          // na de uitkering telt alleen nieuw werk: de basis is de stand van toen
  w = MS.gewichten(s);   assert.equal(w[C], 5); assert.equal(w[A], 0);
  MS.stelVoor(s, A, 'verdeling', { modus: 'instelbaar', aandelen: { [A]: 50, [Bb]: 30, [C]: 20 } }, 'vdl2'); MS.stem(s, Bb, 'vdl2', true);
  assert.deepEqual(MS.splitAmount(1000, MS.gewichten(s)), { [A]: 500, [Bb]: 300, [C]: 200 });
});

t('ops samenvoegen: elke volgorde en elke herhaling geeft dezelfde afgeleide stand; een stem voor zijn voorstel wacht even', () => {
  const s = drieMaten();
  MS.pasOp(s, { o: 'kas', id: 'kas1', lid: A, soort: 'inleg', bedrag: 4000, t: s.t + 1 });
  MS.pasOp(s, { o: 'kas', id: 'kas2', lid: Bb, soort: 'inleg', bedrag: 2000, t: s.t + 1 });
  MS.stelVoor(s, A, 'koop-perceel', { perceel: 'p2', prijs: 3000 }, 'kpx'); MS.stem(s, Bb, 'kpx', true);
  const ops = MS.alleOps(s);
  const uit = (lijst) => { const x = MS.emptyState(); for (const op of lijst) MS.pasOp(x, op); for (const op of lijst) MS.pasOp(x, op); return JSON.stringify(MS.afgeleid(x)); };
  const goed = uit(ops);
  assert.equal(uit([...ops].reverse().sort((a, b) => (a.o === 'maak' ? -1 : b.o === 'maak' ? 1 : 0))), goed);
  const bes = ops.findIndex((o) => o.o === 'bes' && o.id === 'kpx'), stem = ops.findIndex((o) => o.o === 'stem' && o.b === 'kpx');
  const wissel = [...ops]; [wissel[bes], wissel[stem]] = [wissel[stem], wissel[bes]];
  assert.equal(uit(wissel), goed, 'stem eerst, voorstel daarna');
  assert.ok(JSON.parse(goed).percelen.length === 1);
  const gelezen = MS.readState(JSON.parse(JSON.stringify(s)));
  assert.equal(JSON.stringify(MS.afgeleid(gelezen)), JSON.stringify(MS.afgeleid(s)), 'opslaan en laden');
});

t('opslaan en laden per speler: een oude boerderij zonder maatschap krijgt een lege, een kapotte wordt leeg, een goede blijft', () => {
  const oud = B.nieuweBoerderij(); delete oud.maatschap;
  const b = B.normaliseer(JSON.parse(JSON.stringify(oud)));
  assert.equal(b.maatschap.lid, ''); assert.deepEqual(b.maatschap.stand, {});
  const eigen = B.nieuweBoerderij();
  const { stand } = MS.found('mopslag', 'Opslag', A, 'Anna'); eigen.maatschap.lid = A; eigen.maatschap.stand[stand.id] = stand; eigen.maatschap.actief = stand.id;
  const terug = B.normaliseer(JSON.parse(JSON.stringify(eigen)));
  assert.equal(terug.maatschap.lid, A); assert.equal(terug.maatschap.actief, 'mopslag'); assert.equal(MS.afgeleid(terug.maatschap.stand.mopslag).leden[A].naam, 'Anna');
  const kapot = B.normaliseer(JSON.parse(JSON.stringify({ ...eigen, maatschap: { lid: 'xx', stand: { a: { id: '!!' } }, geboekt: 5 } })));
  assert.equal(kapot.maatschap.lid, ''); assert.deepEqual(kapot.maatschap.stand, {});
});

t('vertrek: wie weggaat krijgt zijn aandeel, de rest blijft; de kas schiet niet in de min en er ontstaat geen geld', () => {
  const s = drieMaten();
  MS.pasOp(s, { o: 'kas', id: 'kas1', lid: A, soort: 'inleg', bedrag: 3000, t: s.t + 1 });
  MS.pasOp(s, { o: 'kas', id: 'kas2', lid: Bb, soort: 'inleg', bedrag: 3000, t: s.t + 1 });
  MS.stelVoor(s, A, 'koop-perceel', { perceel: 'p3', prijs: 4000 }, 'kpp'); MS.stem(s, Bb, 'kpp', true);
  assert.equal(MS.afgeleid(s).kas, 2000);
  MS.pasOp(s, { o: 'verlaat', id: 'vl1', lid: Bb, t: s.t + 1 });
  const a = MS.afgeleid(s);
  assert.equal(a.leden[Bb], undefined); assert.ok(a.uitstap[Bb].bedrag > 0 && a.uitstap[Bb].bedrag <= 3000);
  assert.ok(a.kas >= 0);
  const uitbetaald = Object.values(a.uitstap).reduce((x, y) => x + y.bedrag, 0);
  assert.ok(uitbetaald + a.kas + a.percelen.reduce((x, p) => x + Math.round(p.prijs * MS.VERKOOP_FACTOR), 0) <= 6000 + 1, 'er komt geen geld bij');
  const persoon = { lid: Bb, geboekt: {} };
  const boek = MS.dueBookings(s, persoon);
  assert.equal(boek.length, 1); MS.markBooked(persoon, boek[0].sleutel); assert.equal(MS.dueBookings(s, persoon).length, 0, 'één keer boeken');
});

t('veldwerk: de keten per vak, een claim per vak (laagste wie wint), dubbel werk telt eenmaal en de laagste wie krijgt de eer', () => {
  const v = VW.newFieldwork({ key: `${A}:p1`, eigenaar: A, perceel: 'p1', ha: 1.2, kgTotaal: 3200, prijsKg: 0.25, groeiUren: 10 });
  assert.equal(VW.canDoTask(v, 0, 'zaaien', 0).ok, false, 'eerst ploegen');
  assert.ok(VW.claimCell(v, 0, Bb, 0)); assert.equal(VW.claimCell(v, 0, C, 1), false, 'bezet'); assert.ok(VW.claimCell(v, 0, A, 2), 'de laagste wie wint'); assert.equal(v.claim[0], A);
  assert.ok(VW.claimCell(v, 0, C, 40), 'een verlopen claim telt niet');
  assert.ok(VW.finishStep(v, 0, 'ploegen', C, 41).nieuw); assert.equal(v.fase[0], VW.FASE.GEPLOEGD);
  assert.equal(VW.finishStep(v, 0, 'ploegen', Bb, 41.5).nieuw, true, 'een lagere wie neemt de eer over');
  assert.equal(VW.finishStep(v, 0, 'ploegen', C, 42).nieuw, false, 'een hogere wie niet');
  assert.equal(v.door['0.ploegen.1'].wie, Bb);
  assert.deepEqual(VW.afrekenen(v, C, 50), [], 'C verloor');
  assert.equal(VW.afrekenen(v, Bb, 41.6).length, 0, 'te vroeg');
  assert.deepEqual(VW.afrekenen(v, Bb, 50), [{ i: 0, taak: 'ploegen', cyc: 1 }]); assert.deepEqual(VW.afrekenen(v, Bb, 60), [], 'één keer');
  assert.equal(VW.finishStep(v, 0, 'oogsten', A, 50, 5).ok, false, 'nog niet gezaaid, nog niet rijp');
});

t('veldwerk: compacte codering (12 hexcijfers voor 16 vakken, één teken per claim) en samenvoegen met max', () => {
  const v = VW.newFieldwork({ key: `${A}:p1`, eigenaar: A, perceel: 'p1' });
  v.fase = [0, 1, 2, 3, 4, 5, 6, 6, 5, 4, 3, 2, 1, 0, 6, 1];
  const c = VW.codeerFasen(v.fase); assert.equal(c.length, 12); assert.deepEqual(VW.decodeerFasen(c), v.fase);
  assert.equal(VW.decodeerFasen('xyz'), null);
  VW.claimCell(v, 3, Bb, 0); const cl = VW.codeerClaims(v, 1, (w) => (w === Bb ? 2 : -1)); assert.equal(cl.length, 16); assert.equal(cl[3], '3');
  assert.equal(VW.decodeerClaims(cl, (i) => (i === 2 ? Bb : ''))[3], Bb);
  const x = VW.newFieldwork({ key: `${A}:p1`, eigenaar: A, perceel: 'p1' });
  x.fase[0] = 4; x.fase[1] = 0;
  assert.ok(VW.mergeState(x, { cyc: 1, f: c })); assert.equal(x.fase[0], 4, 'max: nooit terug'); assert.equal(x.fase[1], 1);
  assert.ok(JSON.stringify({ a: 'vf', key: v.key, y: 1, f: c, c: cl }).length < 200, 'een stand is klein');
});

t('balans: een volledig perceel samen levert het sololoon (voor de bonus), per uur meer dan solo; een eigenaar op zijn eigen veld krijgt geen loon', () => {
  const v = VW.newFieldwork({ key: `${A}:p1`, eigenaar: A, perceel: 'p1', ha: 1.2, kgTotaal: 3000, prijsKg: 0.25 });
  const solo = VW.TAKEN.filter((x) => VW.KETEN[x].loon && x !== 'spuiten').reduce((s, x) => s + VW.cellValue(v, x) * VW.VAKKEN, 0);
  const loon = (taak, deeln) => VW.stepPayout({ v, taak, werker: Bb, deelnemers: deeln }).loon;
  const perVak1 = loon('oogsten', 1), perVak3 = loon('oogsten', 3);
  assert.ok(perVak3 > perVak1, 'de groepsbonus');
  assert.ok(perVak3 <= Math.round(perVak1 * 1.5) + 1, 'maximaal 1,5x per vak');
  const hele = VW.VAKKEN * perVak1; assert.ok(Math.abs(hele - VW.cellValue(v, 'oogsten') * VW.VAKKEN) <= VW.VAKKEN, 'een heel veld solo is het loonwerk');
  // drie maten verdelen een veld: ieder doet 1/3 van de vakken in 1/3 van de tijd: per uur 1,5x het sololoon
  const samenPerMaat = Math.round(VW.VAKKEN / 3) * perVak3, soloPerMaat = Math.round(VW.VAKKEN / 3) * perVak1;
  assert.ok(samenPerMaat >= soloPerMaat, 'samen ≥ solo, voor dezelfde tijd');
  assert.equal(VW.stepPayout({ v, taak: 'ploegen', werker: A }).loon, 0, 'de eigenaar werkt voor zijn eigen oogst');
  assert.equal(VW.stepPayout({ v, taak: 'ploegen', werker: Bb, eigenaarsgroep: [Bb, A] }).loon, 0, 'een maat werkt voor zijn aandeel');
  assert.ok(solo > 0);
});

t('gewasmarkt blijft binnen de band met het seizoensverloop; de BRP-gewassen vallen op de gewassen van het spel; altijd zomer', async () => {
  const GM = await import('../game/js/gewasmarkt.js');
  const GK = await import('../game/js/cropcalendar.js');
  for (const g of Object.keys(GM.PRIJS_KG)) for (let d = 0; d < 300; d++) { const p = GM.dagprijs(g, d); assert.ok(p >= GM.PRIJS_KG[g] * 0.79 - 0.011 && p <= GM.PRIJS_KG[g] * 1.21 + 0.011, `${g} dag ${d}`); }
  assert.equal(GM.seizoensFactor('aardappelen', 0), 0);
  assert.equal(GK.brpToCrop('Zaaiuien').gewas, 'uien'); assert.equal(GK.brpToCrop('Silomaïs'), null); assert.equal(GK.brpToCrop('Snijmaïs').gewas, 'graan');
  assert.equal(GK.brpToCrop('Bloembollen').oostGroningen, true); assert.equal(GK.brpToCrop('Zomertarwe').variant, 'Tarwe'); assert.equal(GK.brpToCrop('Zomergerst').gewas, 'graan');
  for (const [g, per] of Object.entries(GK.KALENDER)) assert.deepEqual(Object.keys(per), [...GK.PERIODES], g);
  const alles = JSON.stringify(GK.KALENDER) + JSON.stringify(GK.PERIOD_NAME);
  assert.ok(!/\b(winter|sneeuw|ijs|vorst)\b/i.test(alles.replace(/winter(tarwe|gerst)/gi, '')), 'altijd zomer');
  assert.equal(GK.klussen('graan', 55).some((k) => k.taak === 'oogsten'), true);
});

t('de kaartlaag Land, de voortgangsstrook en het overzicht: kleur per fase, wie doet wat, alles Nederlands, zonder nieuwe tekening', async () => {
  const LL = await import('../game/js/fieldmaplayer.js');
  const FSt = await import('../game/js/farmstatus.js');
  const { stand: s } = MS.found('mland1', 'De Drie Akkers', A, 'Anna');
  const v = VW.newFieldwork({ key: `${A}:wierdeakker`, eigenaar: A, perceel: 'wierdeakker', gewas: 'graan', ha: 2, groeiUren: 10, kgTotaal: 4000, prijsKg: 0.18 });
  const w = { time: 100, calendar: { day: 1 }, clock: 10, farmSamen: { persoon: { lid: A, actief: 'mland1', stand: { mland1: s } }, velden: { [v.key]: v } } };
  const uren = 34;
  const id = () => LL.fieldStatusId(v, uren);
  assert.equal(id(), 'braak');
  v.fase.fill(1); assert.equal(id(), 'geploegd');
  v.fase.fill(2); v.zaaiUren = 32; assert.equal(id(), 'zaailing');
  v.zaaiUren = 28; assert.equal(id(), 'groeiend'); v.zaaiUren = 20; assert.equal(id(), 'rijp');
  v.fase.fill(4); assert.equal(id(), 'stoppel');
  v.fase.fill(1); v.fase[3] = 0; assert.equal(id(), 'geploegd', 'half geploegd: er is nog werk');
  const pl = LL.sharedMapSpots(w);
  assert.equal(pl.length, 1); assert.ok(Number.isFinite(pl[0].x) && FSt.STATUS[pl[0].statusId], 'een status die de kaart kent'); assert.match(pl[0].sub, /Samen boeren/);
  VW.claimCell(v, 3, A, 99);
  const st = LL.sharedStrip(w);
  assert.match(st.titel, /Ploegen 15\/16/); assert.match(st.regels[0], /Bezig: Jij 1/);
  assert.match(st.regels.at(-1), /^(Juni|Juli|Augustus|Begin september): /, 'de zomerkalender geeft de klus van nu');
  const ov = LL.summaryLines(w);
  assert.match(ov[0], /Maatschap De Drie Akkers/); assert.ok(ov.some((r) => /Anna \(oprichter\): 100%/.test(r)));
  assert.match(LL.summaryLines({ farmSamen: { persoon: { stand: {} } } })[0], /geen maatschap/);
  for (const r of [...ov, ...st.regels, st.titel]) assert.ok(!/undefined|NaN|\[object/.test(r), r);
});

t('het blok Samen boeren in het boerderijscherm: uitleg zonder anderen, een knop om op te richten, de maten, de knoppen en de klikken (zonder sessie lokaal)', async () => {
  const FM = await import('../game/js/farmmultiplayer.js');
  const UI = await import('../game/js/partnershipui.js');
  const w = { money: 5000, time: 0, calendar: { day: 1 }, clock: 9, coopSelfName: 'Anna', messages: [], addMessage(m) { this.messages.push(m); }, input: { wasPressed: () => false, consume() {} } };
  assert.equal(UI.partnershipHtml(w), '', 'zonder spel met anderen geen blok');
  FM.openFarmMultiplayer(w, { persoon: MS.emptyPerson(), naam: 'Anna' });
  assert.match(UI.partnershipHtml(w), /Met medespelers kun je een maatschap vormen/);
  w.farmSamen.lidVanSlot[1] = 'bbbbbbbb';
  assert.match(UI.partnershipHtml(w), /Maatschap oprichten/);
  assert.ok(UI.partnershipClick(w, { ms: 'maak' }).ok);
  const html = UI.partnershipHtml(w);
  assert.match(html, /Samen boeren: Maatschap Anna/); assert.match(html, /Inleggen/); assert.match(html, /uitnodigen/); assert.match(html, /Maatschap verlaten/);
  assert.ok(!/undefined|NaN|\[object/.test(html), 'geen rommel in de tekst');
  assert.ok(UI.partnershipClick(w, { ms: 'inleg', n: '500' }).ok); assert.equal(w.money, 4500);
  assert.equal(UI.partnershipClick(w, { ms: 'inleg', n: '9999999' }).ok, false);
  assert.ok(UI.partnershipClick(w, { ms: 'opname', n: '100' }).ok); assert.equal(w.money, 4600);
  assert.equal(UI.partnershipClick(w, { ms: 'opname', n: '100000' }).ok, false, 'meer dan je inlegde kan niet');
  assert.ok(UI.partnershipClick(w, { ms: 'verdeling', modus: 'werk' }).ok);
  assert.match(FM.proposalText(w, Object.values(FM.activeState(w).bes).at(-1)), /naar werk/);
  assert.ok(UI.partnershipClick(w, { ms: 'koop', perceel: 'wierdeakker', prijs: '300' }).ok);
  assert.equal(MS.afgeleid(FM.activeState(w)).percelen.length, 1, 'alleen: de voorsteller is de enige kiezer en wint');
  assert.ok(UI.partnershipClick(w, { ms: 'verlaat' }).ok);
  assert.ok(w.money >= 4600, 'je aandeel (zijn deel van de waarde, hoogstens je inleg) is bijgeschreven');
});

console.log(`${n} ok`);
