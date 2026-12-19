// De vier leeftijdscategorieën (#1460): schema, migratie, lengte en proporties binnen de bandbreedtes, verdeling per plek en tijd, en de veiligheidsregels:
// een kind of tiener wordt nooit geraakt, beschoten, aangereden, opgeblazen, beroofd of gekozen als doelwit, nooit uitgekleed, nooit in een 18+-plek.
// Alles deterministisch (geen Math.random in de uitkomst). Zonder GPU en zonder Electron.
//   node scripts/leeftijd_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import './node3d.mjs';
import * as L from '../game/js/leeftijd.js';
import * as V from '../game/js/leeftijdverdeling.js';
import * as K from '../game/js/pedcat.js';

let n = 0, fails = 0;
const t = async (name, fn) => { n++; try { await fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const SEEDS = Array.from({ length: 3000 }, (_, i) => i * 7.31 + 0.5);
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

await t('schema: drie categorieën en de oude namen migreren (kind en tiener zijn student)', () => {
  assert.deepEqual([...L.CATEGORIEEN], ['student', 'volwassen', 'bejaard']);
  const naar = { young: 'student', adult: 'volwassen', old: 'bejaard', child: 'student', kid: 'student', minor: 'student', kind: 'student', tiener: 'student', student: 'student', volwassen: 'volwassen', bejaard: 'bejaard' };
  for (const [a, b] of Object.entries(naar)) assert.equal(L.migreerLeeftijd(a), b, a);
  for (const x of [undefined, null, '', 'zzz', {}, NaN, [] ]) assert.equal(L.migreerLeeftijd(x), 'volwassen', String(x));   // een onbekende waarde valt terug op volwassen
  assert.equal(L.migreerLeeftijd(24), 'student'); assert.equal(L.migreerLeeftijd(92), 'bejaard'); assert.equal(L.migreerLeeftijd(12), 'student', 'een leeftijd onder de 18 is student');
  for (const [cat, old] of [['student', 'young'], ['volwassen', 'adult'], ['bejaard', 'old']]) assert.equal(L.legacyVan(cat), old);
  for (const cat of L.CATEGORIEEN) assert.equal(L.migreerLeeftijd(L.legacyVan(cat)), cat, 'rondje oud -> nieuw');
});

await t('Tammo en Tessa zijn student, Oma Trijntje bejaard', async () => {
  const { DOSSIERS } = await import('../game/js/characterdossiers.js').catch(() => ({}));
  const lijst = DOSSIERS || [];
  const find = (id) => lijst.find((d) => d.id === id);
  if (lijst.length) {
    assert.equal(L.leeftijdVanJaren(find('tammo').age), 'student'); assert.equal(L.leeftijdVanJaren(find('anita')?.age ?? 24), 'student');
    assert.equal(L.leeftijdVanJaren(find('trijntje').age), 'bejaard');
  } else { assert.equal(L.leeftijdVanJaren(24), 'student'); }
  for (const j of [10, 17, 18, 27, 28, 64, 65]) assert.equal(L.leeftijdVanJaren(j), j < 28 ? 'student' : j < 65 ? 'volwassen' : 'bejaard', String(j));
});

await t('lengtebereik per categorie (man en vrouw) over 3000 zaden', () => {
  for (const cat of L.CATEGORIEEN) for (const vrouw of [false, true]) {
    const h = SEEDS.map((s) => L.lengteVan(s, cat, vrouw)), [lo, hi] = L.PROFIEL[cat].lengte[vrouw ? 'vrouw' : 'man'];
    assert.ok(Math.min(...h) >= lo - 1e-9 && Math.max(...h) <= hi + 1e-9, `${cat} ${vrouw}`);
  }
  assert.ok(mean(SEEDS.map((s) => L.lengteVan(s, 'bejaard', false))) < mean(SEEDS.map((s) => L.lengteVan(s, 'volwassen', false))), 'bejaarden iets kleiner');
  assert.ok(mean(SEEDS.map((s) => L.lengteVan(s, 'volwassen', true))) < mean(SEEDS.map((s) => L.lengteVan(s, 'volwassen', false))));
});

await t('proporties, gang en gezicht per categorie', () => {
  const P = L.PROFIEL;
  assert.ok(P.student.gang > P.volwassen.gang && P.volwassen.gang > P.bejaard.gang, 'student sneller, bejaard 0,8');
  assert.equal(P.bejaard.gang, 0.8); assert.ok(P.bejaard.stoep > 0 && P.student.stoep === 0 && P.volwassen.stoep === 0);
  assert.ok(P.bejaard.proporties.schouder < 1);
  assert.equal(P.bejaard.gezicht.rimpels, 1); assert.equal(P.student.gezicht.rimpels, 0, 'rimpels alleen bejaard (en een tikje volwassen)');
  assert.ok(P.student.haarkleur.geverfd > P.volwassen.haarkleur.geverfd && P.bejaard.haarkleur.grijs + P.bejaard.haarkleur.wit > 0.8, 'student gekleurd haar vaker; bejaard grijs of wit');
  assert.ok(P.bejaard.bril > P.volwassen.bril && P.bejaard.kapsels.man.bald > 0.3, 'bril vaker; kaal bij oudere mannen');
  assert.ok(P.bejaard.stem.toonhoogte < 1 && P.student.stem.toonhoogte > 1, 'stemgroep: studenten lichter, bejaarden lager');
  assert.ok(!('kind' in P), 'er is geen categorie onder de 18');
  // haar uit de verdeling: bejaard grijs of wit, student soms geverfd, kinderen geen grijs
  const kl = (cat) => SEEDS.map((s) => L.haarKeuze(s, cat, false).kleur);
  assert.ok(kl('bejaard').filter((k) => k === 'grijs' || k === 'wit').length > 0.8 * SEEDS.length);
  assert.ok(kl('volwassen').every((k) => k !== 'wit'));
  assert.ok(kl('student').some((k) => k === 'geverfd'));
  const stok = SEEDS.map((s) => L.leeftijdsVorm(s, 'bejaard', false).rekwisiet);
  assert.ok(stok.some((x) => x === 'stok') && stok.some((x) => x === 'rollator') && SEEDS.map((s) => L.leeftijdsVorm(s, 'volwassen', false).rekwisiet).every((x) => x === null));
});

await t('leeftijdVan is deterministisch en volgt de gewichten', () => {
  for (const s of SEEDS.slice(0, 200)) assert.deepEqual(L.leeftijdVan(s), L.leeftijdVan(s));
  const tel = (g) => { const c = { student: 0, volwassen: 0, bejaard: 0 }; for (const s of SEEDS) c[L.leeftijdVan(s, { gewichten: g }).cat]++; return c; };
  const std = tel(null); for (const c of L.CATEGORIEEN) assert.ok(std[c] > 0, c);
  assert.ok(Math.abs(std.student / SEEDS.length - L.STANDAARD_VERDELING.student) < 0.03);
  assert.equal(tel({ student: 0, volwassen: 1, bejaard: 0 }).volwassen, SEEDS.length);
  assert.equal(L.leeftijdVan(1, { cat: 'old' }).cat, 'bejaard');
  assert.equal(L.leeftijdVan(5, { cat: 'kind' }).cat, 'student', 'een oude kind-waarde is student');
});

// ---- verdeling ----
const wd = { ma: 1, di: 2, za: 6, zo: 0 };
const D = (uur, dag, plek, buurt = null, o = {}) => V.leeftijdVerdeling(buurt, uur, dag, plek, o);

await t('verdeling telt op tot 1, is eindig en heeft drie sleutels', () => {
  for (const plek of V.PLEKKEN) for (const uur of [0, 3, 7.9, 8, 12, 15.2, 18, 21.5, 23.9]) for (const dag of [0, 2, 6]) {
    const d = D(uur, dag, plek); assert.deepEqual(Object.keys(d).sort(), ['bejaard', 'student', 'volwassen']);
    assert.ok(Math.abs(d.student + d.volwassen + d.bejaard - 1) < 1e-9 && L.CATEGORIEEN.every((c) => Number.isFinite(d[c]) && d[c] >= 0), `${plek} ${uur}`);
  }
  assert.ok(Math.abs(D(NaN, NaN, 'standaard').volwassen) > 0);   // slechte invoer geeft nog steeds een verdeling
});

await t('studenten: universiteit, studentenwijk, cafés in de avond', () => {
  const s = (u, d, p, b) => D(u, d, p, b).student;
  assert.ok(s(11, wd.di, 'universiteit') > 2 * s(11, wd.di, 'standaard') && s(11, wd.di, 'universiteit') > s(11, wd.za, 'universiteit'));
  assert.ok(s(14, wd.di, 'studentenwijk') > 2 * s(14, wd.di, 'standaard'));
  assert.ok(s(22, wd.za, 'cafe') > s(22, wd.za, 'standaard') && s(1, wd.za, 'uitgaan') > 0.4);
  const jong = { a: [8, 40, 28, 14, 10], stu: 30 }, oud = { a: [12, 8, 20, 30, 30], stu: 0 };
  assert.ok(s(14, wd.di, 'standaard', jong) > 3 * s(14, wd.di, 'standaard', oud), 'het buurtprofiel telt mee');
});

await t('bejaarden: zorgcentra, markten, parken, kerken, overdag; \'s nachts en in het uitgaan kleine kans', () => {
  const b = (u, d, p, bu) => D(u, d, p, bu).bejaard;
  for (const p of ['zorgcentrum', 'markt', 'park', 'kerk', 'supermarkt']) assert.ok(b(10, wd.zo, p) > b(10, wd.zo, 'standaard') * 0.99, p);
  assert.ok(b(10, wd.di, 'zorgcentrum') > 0.5, 'bij een zorgcentrum is de helft bejaard');
  assert.ok(b(10, wd.zo, 'kerk') > 2 * b(10, wd.di, 'kerk') * 0.5);
  assert.ok(b(11, wd.di, 'standaard') > b(21.5, wd.di, 'standaard') && b(21.5, wd.di, 'standaard') > b(3, wd.di, 'standaard'));
  const nacht = b(2, wd.za, 'uitgaan');
  assert.ok(nacht > 0 && nacht < 0.04, `bejaarde om 02:00 in het uitgaanscentrum: kleine kans (${nacht})`);
  const oud = { a: [10, 8, 18, 28, 36], stu: 0 }, jong = { a: [20, 10, 30, 28, 12], stu: 0 };
  assert.ok(b(11, wd.di, 'standaard', oud) > 2 * b(11, wd.di, 'standaard', jong), 'de leeftijd van de buurt telt mee');
  const m = { leeftijd: { kind: 0.1, jong: 0.1, volwassen: 0.2, midden: 0.3, oud: 0.3 }, student: 0 };   // de vorm van buurtMix
  assert.ok(b(11, wd.di, 'standaard', m) > b(11, wd.di, 'standaard', jong));
});

await t('plek uit het wijkprofiel', () => {
  assert.equal(V.plekVoorWijk('student', 12), 'studentenwijk'); assert.equal(V.plekVoorWijk('centrum', 12), 'binnenstad'); assert.equal(V.plekVoorWijk('industrie', 12), 'industrie');
  assert.equal(V.plekVoorWijk('standaard', 23, { horeca: true }), 'uitgaan'); assert.equal(V.plekVoorWijk('standaard', 12, { horeca: true }), 'standaard');
  assert.equal(V.plekVoorWijk('centrum', 12, { school: 20 }), 'school'); assert.equal(V.plekVoorWijk('standaard', 12, { zorg: true }), 'zorgcentrum');
});

// ---- veiligheid ----
await t('alle kleding past op elke leeftijd (stukVoorLeeftijd)', () => {
  assert.equal(L.stukVoorLeeftijd({ id: 'pak' }, 'student'), true, 'alles past op elke leeftijd'); assert.equal(L.stukVoorLeeftijd({ id: 'x', advies: { student: 0.1 } }, 'student'), true);
  assert.equal(L.stukVoorLeeftijd({ id: 'pak' }, 'volwassen'), true); assert.equal(L.stukVoorLeeftijd({ id: 'x', advies: { bejaard: 0 } }, 'bejaard'), false, 'alleen een uitdrukkelijke 0 sluit uit; de NPC-selectie houdt er nog 0,02 van over');
});

await t('samen spelen: de categorie reist mee in het uiterlijkbericht', async () => {
  const X = await import('../game/js/coopextra.js');
  const lf = (s) => /lf: leeftijdCodeVan\(p\)/.test(s) && /\(u\.lf & 7\) << 3/.test(s) && /u\.lf = \(fl >> 3\) & 7/.test(s);
  assert.ok(lf(read('game/js/coopextra.js')));
  assert.ok(X.B_UITERLIJK === 2);
  const P = await import('../game/js/pedleeftijd.js');
  for (const cat of L.CATEGORIEEN) { const p = { _lookSeed: 12.3 }; P.zetLeeftijdVanNet(p, P.leeftijdCode(cat)); assert.equal(p.ageCat, cat); }
  const oud = { _lookSeed: 1 }; P.zetLeeftijdVanNet(oud, 0); assert.equal(oud.ageCat, undefined, 'een oudere versie stuurt 0: geen categorie');
});

await t('zetLeeftijd: vast bij het begin, bejaarden langzamer, agenten volwassen', async () => {
  const P = await import('../game/js/pedleeftijd.js');
  const wereld = { map: { meta: {} }, calendar: { day: 4 }, dayNight: { hour: 15.2 } };
  const tel = { student: 0, volwassen: 0, bejaard: 0 };
  for (const s of SEEDS.slice(0, 1500)) { const p = { _lookSeed: s, x: 0, y: 0 }; const c = P.zetLeeftijd(p, wereld); tel[c]++; assert.equal(P.zetLeeftijd(p, wereld), c, 'blijft gelijk'); if (c === 'bejaard') assert.ok(p.paceMul < 0.8); }
  for (const c of L.CATEGORIEEN) assert.ok(tel[c] > 0, `${c} komt voor op een doordeweekse middag`);
  const cop = { isCop: true, _lookSeed: 4 }; assert.equal(P.zetLeeftijd(cop, wereld), 'volwassen');
});

await t('studenten: groepjes van 2 tot 6, zitgedrag in park en studentenstraat, zomermiddag meer dan ochtend, uitgaan op vrijdag', () => {
  const g = (plek, u = 15, d = 3) => SEEDS.map((s) => V.studentGroep(s, plek, u, d));
  const gr = g('park'); assert.ok(Math.min(...gr.map((x) => x.grootte)) >= 1 && Math.max(...gr.map((x) => x.grootte)) <= 6);
  assert.ok(gr.filter((x) => x.grootte >= 2).length > 0.75 * SEEDS.length && gr.some((x) => x.grootte === 6), 'meestal een groepje');
  assert.ok(gr.some((x) => x.gedrag === 'picknick' && x.zit === 'gras') && g('studentenstraat').some((x) => x.gedrag === 'biertafel' && x.zit === 'biertafel'));
  assert.ok(g('academiegebouw').some((x) => x.zit === 'trap') && g('terras').every((x) => x.gedrag === 'terras'));
  assert.ok(g('roeiclub').every((x) => x.gedrag === 'roeien' && x.grootte >= 4));
  assert.ok(g('park', 23).every((x) => x.gedrag === 'lopen'), 'laat op de avond: op weg naar het uitgaan');
  assert.deepEqual(V.studentGroep(5, 'park', 15, 3), V.studentGroep(5, 'park', 15, 3));
  const s = (u, d, p) => D(u, d, p).student;
  assert.ok(s(16, wd.di, 'standaard') > s(9, wd.di, 'standaard'), 'zomermiddag meer dan ochtend');
  assert.ok(s(16, wd.zo, 'park') > s(16, wd.zo, 'standaard') * 1.5 && s(15, wd.di, 'studentenstraat') > 2 * s(15, wd.di, 'standaard'));
  assert.ok(D(23, 5, 'uitgaan').student > D(23, 2, 'uitgaan').student, 'vrijdagavond bij het uitgaan');
});

await t('bejaarden (ook met stok of rollator) zijn volwassenen voor schade; hulpmiddel blijft een animatie-gegeven', async () => {
  const C = await import('../game/js/combat.js'), { Pedestrian } = await import('../game/js/pedestrians.js');
  const schiet = (cat, hulp) => {
    const ped = new Pedestrian(10, 0, 0); ped.ageCat = cat; ped.hulpmiddel = hulp === undefined ? null : hulp; ped.x = 10; ped.y = 0;
    const world = { map: { buildingsNear: () => [], wallsNear: () => [], roadsNear: () => [] }, bullets: [{ x: 5, y: 0, vx: 60, vy: 0, damage: 50, traveled: 0, range: 100, owner: 'player', z: 1.2 }], pedestrians: [ped], vehicles: [], particles: [], time: 1, stats: { kills: 0, pedKills: 0 }, wanted: 0, input: { mouse: {} }, addMessage() {}, weapon: 'pistol' };
    C.updateBullets(0.1, world); return ped;
  };
  for (const h of ['stok', 'rollator', null]) assert.equal(schiet('bejaard', h).state, 'dead', `bejaarde met ${h}: gedraagt zich als een volwassene`);
  for (const cat of ['student', 'volwassen', 'kind']) assert.equal(schiet(cat).state, 'dead', `${cat}: gewone burger (een oude kind-waarde is student)`);
  const metHulp = SEEDS.filter((s) => L.hulpmiddelVan(s) !== null).length / SEEDS.length;
  assert.ok(metHulp > 0.15 && metHulp < 0.35, `ca. een kwart van de bejaarden: ${metHulp}`);
  assert.ok(SEEDS.filter((s) => L.hulpmiddelVan(s, 4) !== null).length > 2 * SEEDS.filter((s) => L.hulpmiddelVan(s) !== null).length * 0.9, 'bij een zorgcentrum meer');
  for (const c of [2, 3, 4, 5, 6]) assert.equal(L.leeftijdCodeVan({ ageCat: L.leeftijdVanCode(c).cat, hulpmiddel: L.leeftijdVanCode(c).hulpmiddel }), c, 'code rondje');
  assert.equal(L.leeftijdVanCode(1).cat, 'student', 'het net: een oude code 1 (kind) decodeert naar student'); assert.equal(L.leeftijdVanCode(0), null);
});

await t('bejaarden als groep: 2 tot 4 samen, zitten overdag op bankje of muurtje, rusten op de rollator, langzaam', () => {
  const g = (plek, u = 13) => SEEDS.map((s) => V.bejaardenGroep(s, plek, u, 3));
  for (const plek of ['terras', 'grotemarkt', 'park', 'zorgcentrum', 'markt']) { const x = g(plek); assert.ok(x.every((e) => e.grootte >= 2 && e.grootte <= 4), plek); }
  assert.ok(g('zorgcentrum').every((e) => e.grootte <= 3), 'zorgcentrum: 2 tot 3');
  const t1 = g('terras'); assert.ok(t1.filter((e) => e.gedrag === 'zitten').length > 0.35 * SEEDS.length && t1.some((e) => e.zit === 'terras'));
  assert.ok(g('plein').some((e) => e.zit === 'muurtje') && g('plein').some((e) => e.zit === 'bank'));
  assert.ok(g('plein').filter((e) => e.houding).every((e) => ['handen_knie', 'handen_schoot', 'benen_gekruist'].includes(e.houding)));
  assert.ok(g('park').filter((e) => e.gedrag === 'rusten').every((e) => e.hulpmiddel === 'rollator' && e.zit === 'rollator'));
  assert.ok(g('park', 2).every((e) => e.gedrag !== 'zitten'), 'niet in het holst van de nacht op een bankje');
  assert.ok(g('park').every((e) => e.tempo >= 0.6 && e.tempo <= 0.8 + 1e-9 && e.voorovergebogen));
  assert.ok(g('zorgcentrum').filter((e) => e.hulpmiddel).length > g('standaard').filter((e) => e.hulpmiddel).length);
  assert.deepEqual(V.bejaardenGroep(9, 'terras', 13, 3), V.bejaardenGroep(9, 'terras', 13, 3));
  for (const p of ['grotemarkt', 'bankje']) assert.ok(D(13, 3, p).bejaard > D(13, 3, 'standaard').bejaard);
});

await t('kleding: alles past op elke leeftijd, het advies is een kans, geen filter', async () => {
  const CD = await import('../game/js/clothingdata.js'), LK = await import('../game/js/leeftijdkleding.js');
  for (const it of CD.ITEMS) for (const c of L.CATEGORIEEN) { assert.ok(L.stukVoorLeeftijd(it, c), `${it.id} ${c}`); assert.ok(LK.adviesGewicht(it, c) >= 0.02, `${it.id} ${c} gewicht`); }
  assert.equal(LK.adviesGewicht({ id: 'x', advies: { bejaard: 0 } }, 'bejaard'), 0.02, 'gewicht laag, nooit nul');
  assert.equal(LK.adviesGewicht({ id: 'x', advies: { student: 3 } }, 'student'), 3);
  // een NPC-outfit met advies: een bejaarde krijgt weinig wielerkleding maar het kan
  let bejaardWieler = 0;
  for (const sd of SEEDS.slice(0, 600)) {
    const b = LK.adviesOutfit(sd, 'sporter', {}, 'bejaard'); assert.ok(b.top && b.shoes); if (Object.values(b).some((p) => /wieler|hardloop|voetbal|noppen|opwarm/.test(p))) bejaardWieler++;
  }
  const vol = SEEDS.slice(0, 600).filter((sd) => Object.values(LK.adviesOutfit(sd, 'sporter', {}, 'volwassen')).some((p) => /wieler|hardloop|voetbal|noppen|opwarm/.test(p))).length;
  assert.ok(bejaardWieler < vol, `bejaarden dragen minder wielerkleding (${bejaardWieler} tegen ${vol})`);
});

await t('INVARIANT: geen minderjarige personages: geen enkel gebouwd figuur heeft een categorie onder 18', async () => {
  const P = await import('../game/js/pedleeftijd.js'), PL = await import('../game/js/pedlook.js'), CO = await import('../game/js/castoutfits.js');
  for (const e of ['child', 'kid', 'minor', 'kind', 'tiener', 'toddler', 'young', 6, 12, 17]) { const c = L.migreerLeeftijd(e); assert.ok(L.CATEGORIEEN.includes(c), String(e)); assert.ok(L.geenMinderjarigen(c), String(e)); }
  assert.ok(!L.CATEGORIEEN.includes('kind') && !('kind' in L.PROFIEL) && !('kind' in L.STANDAARD_VERDELING));
  assert.equal(CO.ageClass({ age: 8 }), 'adult', 'een dossierleeftijd onder de 18 wordt als jongvolwassene gebouwd'); assert.equal(CO.ageClass({ age: 14 }), 'adult');
  // elke NPC, plek, uur en dag: nooit iets anders dan student, volwassen of bejaard; geen look.age 'child'; elke leeftijdsvorm heeft een lengte van een volwassene
  const plekken = V.PLEKKEN, wereld = (hour) => ({ map: { meta: {} }, calendar: { day: 2 }, dayNight: { hour } });
  for (const uur of [2, 8, 15.2, 21]) for (const s of SEEDS.slice(0, 400)) {
    const p = { _lookSeed: s, x: 0, y: 0 }, c = P.zetLeeftijd(p, wereld(uur)); assert.ok(L.CATEGORIEEN.includes(c), `uur ${uur}: ${c}`);
    const lk = PL.leeftijdLook(c, p, { look: { top: 'tee' } }, null, s % 2 > 1).look; assert.notEqual(lk.age, 'child'); assert.ok(L.geenMinderjarigen(lk.ageCat));
    assert.ok(L.leeftijdsVorm(s, c, false).lengte >= 1.5, 'lengte van een volwassene');
  }
  for (const plek of plekken) for (const uur of [3, 10, 15, 22]) for (const dag of [0, 3, 6]) { const d = D(uur, dag, plek); assert.deepEqual(Object.keys(d).sort(), ['bejaard', 'student', 'volwassen']); }
  assert.ok(D(15.2, wd.di, 'school').volwassen > 0 && D(15.2, wd.di, 'school').student > 0, 'bij scholen lopen studenten en volwassenen (personeel)');
  for (const f of ['game/js/pedestrians.js', 'game/js/scene3d.js', 'game/js/pedlook.js', 'game/js/models3d_people.js']) assert.ok(!/ageCat:\s*'kind'|'kinderen en tieners'/.test(read(f)), f);
  const net = await import('../game/js/coopextra.js'); assert.ok(net.B_UITERLIJK === 2);
});

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
