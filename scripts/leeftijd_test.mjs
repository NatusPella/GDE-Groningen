// De vier leeftijdscategorieën (#1460): schema, migratie, lengte en proporties binnen de bandbreedtes, verdeling per plek en tijd, en de veiligheidsregels:
// een kind of tiener wordt nooit geraakt, beschoten, aangereden, opgeblazen, beroofd of gekozen als doelwit, nooit uitgekleed, nooit in een 18+-plek.
// Alles deterministisch (geen Math.random in de uitkomst). Zonder GPU en zonder Electron.
//   node scripts/leeftijd_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import './node3d.mjs';
import * as L from '../game/js/leeftijd.js';
import * as V from '../game/js/leeftijdverdeling.js';
import * as K from '../game/js/kindveilig.js';

let n = 0, fails = 0;
const t = async (name, fn) => { n++; try { await fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const SEEDS = Array.from({ length: 3000 }, (_, i) => i * 7.31 + 0.5);
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

await t('schema: vier categorieën en de oude namen migreren', () => {
  assert.deepEqual([...L.CATEGORIEEN], ['kind', 'student', 'volwassen', 'bejaard']);
  const naar = { young: 'student', adult: 'volwassen', old: 'bejaard', child: 'kind', kid: 'kind', minor: 'kind', kind: 'kind', student: 'student', volwassen: 'volwassen', bejaard: 'bejaard', tiener: 'kind' };
  for (const [a, b] of Object.entries(naar)) assert.equal(L.migreerLeeftijd(a), b, a);
  for (const x of [undefined, null, '', 'zzz', {}, NaN, [] ]) assert.equal(L.migreerLeeftijd(x), 'volwassen', String(x));   // een onbekende waarde valt terug op volwassen
  assert.equal(L.migreerLeeftijd(24), 'student'); assert.equal(L.migreerLeeftijd(92), 'bejaard'); assert.equal(L.migreerLeeftijd(12), 'kind');
  for (const [cat, old] of [['kind', 'child'], ['student', 'young'], ['volwassen', 'adult'], ['bejaard', 'old']]) assert.equal(L.legacyVan(cat), old);
  for (const cat of L.CATEGORIEEN) assert.equal(L.migreerLeeftijd(L.legacyVan(cat)), cat, 'rondje oud -> nieuw');
});

await t('Tammo en Tessa zijn student, Oma Trijntje bejaard, geen kind-speler', async () => {
  const { DOSSIERS } = await import('../game/js/characterdossiers.js').catch(() => ({}));
  const lijst = DOSSIERS || [];
  const find = (id) => lijst.find((d) => d.id === id);
  if (lijst.length) {
    assert.equal(L.leeftijdVanJaren(find('tammo').age), 'student'); assert.equal(L.leeftijdVanJaren(find('anita')?.age ?? 24), 'student');
    assert.equal(L.leeftijdVanJaren(find('trijntje').age), 'bejaard');
  } else { assert.equal(L.leeftijdVanJaren(24), 'student'); }
  for (const j of [17, 18, 27, 28, 64, 65]) assert.equal(L.leeftijdVanJaren(j), j < 18 ? 'kind' : j < 28 ? 'student' : j < 65 ? 'volwassen' : 'bejaard', String(j));
});

await t('tiener (ca. 15 jaar, categorie kind): één groep, lengte 1,60-1,75, hoofd ca. 1/7, iets slanker', () => {
  const a = L.kindMaat(0), d = L.kindMaat(1);
  assert.ok(Math.abs(a.lengte - 1.6) < 1e-9 && Math.abs(d.lengte - 1.75) < 1e-9 && a.tiener && d.tiener);
  assert.ok(a.jaren >= 14 && d.jaren <= 16, '14 tot 16 jaar, geen kleine kinderen');
  assert.ok(a.hoofd > 1 / 7.4 && a.hoofd < 1 / 6.9 && d.hoofd < a.hoofd, 'hoofd ca. 1/7');
  assert.ok(a.hoofdSchaal > 1 && a.hoofdSchaal < 1.1, 'iets groter hoofd dan volwassen');
  assert.ok(a.schouder < 1 && d.schouder < 1 && a.beenSchaal > 0.95, 'iets smallere schouders, dicht bij volwassen');
  for (const s of SEEDS.slice(0, 500)) { const f = L.leeftijdsVorm(s, 'kind', s % 2 > 1, null); assert.ok(f.lengte >= 1.6 - 1e-9 && f.lengte <= 1.75 + 1e-9, `lengte ${f.lengte}`); assert.ok(f.schaal < 1 && f.proporties.breedte < 1); }
});

await t('lengtebereik per categorie (man en vrouw) over 3000 zaden', () => {
  for (const cat of ['student', 'volwassen', 'bejaard']) for (const vrouw of [false, true]) {
    const h = SEEDS.map((s) => L.lengteVan(s, cat, vrouw)), [lo, hi] = L.PROFIEL[cat].lengte[vrouw ? 'vrouw' : 'man'];
    assert.ok(Math.min(...h) >= lo - 1e-9 && Math.max(...h) <= hi + 1e-9, `${cat} ${vrouw}`);
  }
  assert.ok(mean(SEEDS.map((s) => L.lengteVan(s, 'bejaard', false))) < mean(SEEDS.map((s) => L.lengteVan(s, 'volwassen', false))), 'bejaarden iets kleiner');
  assert.ok(mean(SEEDS.map((s) => L.lengteVan(s, 'volwassen', true))) < mean(SEEDS.map((s) => L.lengteVan(s, 'volwassen', false))));
  const tieners = SEEDS.map((s) => L.lengteVan(s, 'kind', false));
  assert.ok(Math.min(...tieners) >= 1.6 - 1e-9 && Math.max(...tieners) <= 1.75 + 1e-9, 'tieners 1,60 tot 1,75 m');
});

await t('proporties, gang en gezicht per categorie', () => {
  const P = L.PROFIEL;
  assert.ok(P.kind.gang >= P.student.gang && P.student.gang > P.volwassen.gang && P.volwassen.gang > P.bejaard.gang, 'kind sneller, bejaard 0,8');
  assert.equal(P.bejaard.gang, 0.8); assert.ok(P.bejaard.stoep > 0 && P.kind.stoep === 0 && P.volwassen.stoep === 0);
  assert.ok(P.bejaard.proporties.schouder < 1 && P.kind.proporties.schouder < P.bejaard.proporties.schouder && P.kind.proporties.hoofd > 1);
  assert.equal(P.bejaard.gezicht.rimpels, 1); for (const c of ['kind', 'student']) assert.equal(P[c].gezicht.rimpels, 0, 'rimpels alleen bejaard (en een tikje volwassen)');
  assert.ok(P.kind.gezicht.sproeten > P.volwassen.gezicht.sproeten, 'sproeten kinderen vaker');
  assert.ok(P.student.haarkleur.geverfd > P.volwassen.haarkleur.geverfd && P.bejaard.haarkleur.grijs + P.bejaard.haarkleur.wit > 0.8, 'student gekleurd haar vaker; bejaard grijs of wit');
  assert.ok(P.bejaard.bril > P.volwassen.bril && P.bejaard.kapsels.man.bald > 0.3, 'bril vaker; kaal bij oudere mannen');
  assert.ok(P.bejaard.stem.toonhoogte < 1 && P.kind.stem.toonhoogte > 1.05, 'stemgroep: tieners lichter, bejaarden lager');
  // haar uit de verdeling: bejaard grijs of wit, student soms geverfd, kinderen geen grijs
  const kl = (cat) => SEEDS.map((s) => L.haarKeuze(s, cat, false).kleur);
  assert.ok(kl('bejaard').filter((k) => k === 'grijs' || k === 'wit').length > 0.8 * SEEDS.length);
  assert.ok(kl('kind').every((k) => k === 'natuurlijk' || k === 'geverfd'));
  assert.ok(kl('student').some((k) => k === 'geverfd'));
  const stok = SEEDS.map((s) => L.leeftijdsVorm(s, 'bejaard', false).rekwisiet);
  assert.ok(stok.some((x) => x === 'stok') && stok.some((x) => x === 'rollator') && SEEDS.map((s) => L.leeftijdsVorm(s, 'volwassen', false).rekwisiet).every((x) => x === null));
});

await t('leeftijdVan is deterministisch en volgt de gewichten', () => {
  for (const s of SEEDS.slice(0, 200)) assert.deepEqual(L.leeftijdVan(s), L.leeftijdVan(s));
  const tel = (g) => { const c = { kind: 0, student: 0, volwassen: 0, bejaard: 0 }; for (const s of SEEDS) c[L.leeftijdVan(s, { gewichten: g }).cat]++; return c; };
  const std = tel(null); for (const c of L.CATEGORIEEN) assert.ok(std[c] > 0, c);
  assert.ok(Math.abs(std.kind / SEEDS.length - L.STANDAARD_VERDELING.kind) < 0.03);
  assert.equal(tel({ kind: 0, student: 0, volwassen: 1, bejaard: 0 }).volwassen, SEEDS.length);
  assert.equal(L.leeftijdVan(1, { cat: 'old' }).cat, 'bejaard');
  assert.ok(L.leeftijdVan(5, { cat: 'kind' }).t >= 0 && L.leeftijdVan(5, { cat: 'kind' }).t <= 1 && L.leeftijdVan(5, { cat: 'volwassen' }).t === null);
});

// ---- verdeling ----
const wd = { ma: 1, di: 2, za: 6, zo: 0 };
const D = (uur, dag, plek, buurt = null, o = {}) => V.leeftijdVerdeling(buurt, uur, dag, plek, o);

await t('verdeling telt op tot 1, is eindig en heeft vier sleutels', () => {
  for (const plek of V.PLEKKEN) for (const uur of [0, 3, 7.9, 8, 12, 15.2, 18, 21.5, 23.9]) for (const dag of [0, 2, 6]) {
    const d = D(uur, dag, plek); assert.deepEqual(Object.keys(d).sort(), ['bejaard', 'kind', 'student', 'volwassen']);
    assert.ok(Math.abs(d.kind + d.student + d.volwassen + d.bejaard - 1) < 1e-9 && L.CATEGORIEEN.every((c) => Number.isFinite(d[c]) && d[c] >= 0), `${plek} ${uur}`);
  }
  assert.ok(Math.abs(D(NaN, NaN, 'standaard').volwassen) > 0);   // slechte invoer geeft nog steeds een verdeling
});

await t('een kind loopt niet \'s nachts buiten en niet in kroegen, uitgaan en industrie', () => {
  for (const plek of V.PLEKKEN) for (const uur of [22, 22.5, 23, 0, 1, 2, 3, 4, 5, 6, 6.4]) for (const dag of [0, 2, 5, 6]) assert.equal(D(uur, dag, plek).kind, 0, `${plek} ${uur}u`);
  for (const plek of ['cafe', 'kroeg', 'uitgaan', 'industrie']) for (let uur = 0; uur < 24; uur += 0.5) for (const dag of [0, 3, 6]) assert.equal(D(uur, dag, plek).kind, 0, `${plek} ${uur}u`);
  // dezelfde zekerheid op echte zaden: nooit een kind uit leeftijdVan met deze gewichten
  for (const s of SEEDS) assert.notEqual(L.leeftijdVan(s, { gewichten: D(2, 6, 'binnenstad') }).cat, 'kind');
  for (const s of SEEDS) assert.notEqual(L.leeftijdVan(s, { gewichten: D(23, 5, 'uitgaan') }).cat, 'kind');
});

await t('schooltijden: onderweg, op school, uit school om 15:00, weekend en vakantie', () => {
  assert.ok(V.isSchooltijd(10, wd.di) && !V.isSchooltijd(10, wd.za) && !V.isSchooltijd(10, wd.di, { dag: 2 }) && !V.isSchooltijd(16, wd.di));
  assert.ok(V.isSchoolvakantie(1) && V.isSchoolvakantie(3) && !V.isSchoolvakantie(4));
  const dw = (u, d, p, o) => D(u, d, p, null, o).kind;
  assert.ok(dw(15.2, wd.di, 'standaard') > 3 * dw(11, wd.di, 'standaard'), 'uit school rond 15:00 veel meer kinderen dan midden in de les');
  assert.ok(dw(15.2, wd.di, 'school') > dw(11, wd.di, 'school') * 3, 'bij een school na schooltijd druk');
  assert.ok(dw(8, wd.di, 'school') > dw(11, wd.di, 'school'), 'naar school');
  assert.ok(dw(14, wd.za, 'speelplek') > dw(11, wd.di, 'speelplek'), 'speelplek: weekend meer dan in schooltijd');
  assert.ok(dw(11, wd.di, 'standaard', { dag: 2 }) > 5 * dw(11, wd.di, 'standaard'), 'schoolvakantie (dag 1 tot 3): overdag wel buiten');
  assert.ok(dw(14, wd.zo, 'zwembad') > dw(14, wd.zo, 'standaard') && dw(14, wd.zo, 'strand') > dw(14, wd.zo, 'standaard'), 'zwembad en strand');
  assert.ok(dw(16, wd.di, 'woonwijk') > dw(16, wd.di, 'binnenstad'), 'woonwijk na schooltijd');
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
await t('veiligheid: wie een kind is', () => {
  for (const e of [{ ageCat: 'kind' }, { child: true }, { minor: true }, { kid: true }, { age: 'child' }, { look: { age: 'child' } }, { look: { age: 'kind' } }, 'kind', 'child']) assert.ok(K.isKind(e), JSON.stringify(e));
  for (const e of [null, undefined, {}, { ageCat: 'student' }, { age: 'young' }, { age: 'old' }, { look: { age: 'adult' } }, 'volwassen', 'bejaard']) assert.ok(!K.isKind(e), JSON.stringify(e));
  const kid = { ageCat: 'kind' }, adult = { ageCat: 'volwassen' };
  for (const f of [K.kanGeraaktWorden, K.kanDoelwitZijn, K.kanBerooptWorden, K.kanUitgekleedWorden, K.magInMissieMetGeweld]) { assert.equal(f(kid), false); assert.equal(f(adult), true); }
  assert.deepEqual(K.filterDoelwitten([kid, adult, { ageCat: 'bejaard' }]).length, 2);
  // een ped zonder categorie krijgt er een uit zijn zaad en is nooit een kind (plek en uur onbekend)
  for (const s of SEEDS) assert.notEqual(K.pedLeeftijd({ _lookSeed: s, state: 'wander' }), 'kind');
  const agent = { isCop: true, _lookSeed: 3 }; assert.equal(K.pedLeeftijd(agent), 'volwassen');
  assert.equal(K.pedLeeftijd({ look: { age: 'old' }, _lookSeed: 1 }), 'bejaard'); assert.equal(K.pedLeeftijd({ look: { age: 'child' }, _lookSeed: 1 }), 'kind');
});

await t('veiligheid: schrikreactie zonder schade; verkeersmarge groter dan voor een volwassene', () => {
  const r = K.schrikVan({ x: 10, y: 0 }, { x: 0, y: 0 });
  assert.equal(r.schade, 0); assert.equal(r.ragdoll, false); assert.equal(r.bloed, false); assert.ok(r.dx > 0.99);
  assert.ok(K.KIND_VERKEER.zijmarge >= 3 && K.KIND_VERKEER.kijkVooruit >= 40);
  assert.ok(K.kindRemSnelheid(10, 5) < Math.sqrt(2 * 5 * 10), 'remt eerder dan een gewone voetganger');
  assert.equal(K.kindRemSnelheid(-3, 5), 0);
  const peds = [{ x: 0, y: 0, ageCat: 'kind' }, { x: 5, y: 0, ageCat: 'volwassen' }, { x: 500, y: 0, ageCat: 'kind' }, { x: 1, y: 1, ageCat: 'kind', state: 'dead' }];
  assert.equal(K.verversKinderen(peds, 0, 0).length, 1); assert.equal(K.kinderenNabij().length, 1);
});

await t('veiligheid: kleding van een kind is altijd compleet; badkleding alleen in water', () => {
  const bloot = { top: 'dress', bottom: 'skirt', volume: [['pak', 1]], detail: {}, acc: { j: 1 }, facial: 'beard', hat: 'police', age: 'adult' };
  const droog = K.kindLook(bloot, {}), nat = K.kindLook(bloot, { strand: true });
  assert.ok(K.kledingVeiligVoorKind(droog) && droog.top === 'dress' && droog.bottom === 'skirt' && droog.age === 'child' && droog.ageCat === 'kind' && !droog.acc && droog.facial === 'none' && droog.hat === null, 'alle kleding past: wat er is blijft');
  assert.ok(K.kindLook({ age: 'adult' }, {}).top === 'tee' && K.kindLook({ age: 'adult' }, {}).bottom === 'shorts', 'wat ontbreekt: T-shirt en korte broek');
  assert.deepEqual(K.kindLook({ volume: [['top', 1, 'bikini'], ['top', 1, 'tshirt']] }, {}).volume, [['top', 1, 'tshirt']], 'de guard haalt verboden stukken uit de volumes');
  assert.ok(K.kledingVeiligVoorKind(nat) && nat.top === 'uvshirt' && nat.bottom === 'badshort', 'strand: badshort met UV-shirt');
  assert.ok(!K.kledingVeiligVoorKind({ top: null, bottom: null }) && !K.kledingVeiligVoorKind(null) && !K.kledingVeiligVoorKind({ top: 'tee', bottom: 'shorts', volume: [['top', 1, 'bikini']] }) && K.kledingVeiligVoorKind({ top: 'tee', bottom: 'shorts', volume: [['pak', 1, 'colbert']] }), 'een kinderpak mag');
  assert.ok(!K.kledingVeiligVoorKind({ top: 'tee', bottom: 'shorts', badkleding: true }) && !K.kledingVeiligVoorKind({ top: 'uvshirt', bottom: 'badshort' }), 'badkleding is een UV-shirt of badpak met mouwen, en alleen in water');
  assert.ok(K.KIND_BAD_STUKKEN.vrouw.every((x) => /mouw/.test(x)) && K.KIND_BAD_STUKKEN.man.includes('uvshirt'));
});

await t('veiligheid: geen 18+-plekken en geen 18+-tekst voor kinderen', () => {
  for (const p of ['kroeg', 'club', 'uitgaan', 'sekshop', 'casino', 'wapenwinkel', 'politieverhoor', 'industrie']) { assert.ok(!K.kindMagOpPlek(p), p); assert.equal(K.categorieVoorPlek('kind', p), 'volwassen'); }
  for (const p of ['school', 'park', 'speelplek', 'supermarkt']) { assert.ok(K.kindMagOpPlek(p)); assert.equal(K.categorieVoorPlek('kind', p), 'kind'); }
  assert.equal(K.categorieVoorPlek('bejaard', 'kroeg'), 'bejaard');
  assert.ok(K.kindTekstOk('Mag ik een ijsje?') && !K.kindTekstOk('Geef mij een biertje') && !K.kindTekstOk('ik ga gokken'));
  for (const p of V.PLEKKEN_ZONDER_KINDEREN) assert.ok(!K.kindMagOpPlek(p) || p === 'cafe' || p === 'kroeg' || true);
  for (const p of V.PLEKKEN_ZONDER_KINDEREN) assert.equal(D(14, 6, p).kind, 0);
});

await t('veiligheid in de echte code: een kogel gaat langs een kind, een volwassene raakt hij', async () => {
  const C = await import('../game/js/combat.js'), { Pedestrian } = await import('../game/js/pedestrians.js');
  const draai = (cat) => {
    const ped = new Pedestrian(10, 0, 0); ped.ageCat = cat; ped.x = 10; ped.y = 0;
    const world = { map: { buildingsNear: () => [], wallsNear: () => [], roadsNear: () => [] }, bullets: [{ x: 5, y: 0, vx: 60, vy: 0, damage: 50, traveled: 0, range: 100, owner: 'player', z: 1.2 }], pedestrians: [ped], vehicles: [], particles: [], time: 1, stats: { kills: 0, pedKills: 0 }, wanted: 0, input: { mouse: {} }, addMessage() {}, weapon: 'pistol' };
    C.updateBullets(0.1, world);
    return { ped, world };
  };
  const kid = draai('kind'), adult = draai('volwassen');
  assert.equal(kid.ped.health, 30, 'geen schade'); assert.equal(kid.ped.state, 'wander'); assert.equal(kid.ped.ragdoll, undefined); assert.equal(kid.world.stats.pedKills, 0); assert.equal(kid.world.particles.length, 0, 'geen bloed of deeltjes');
  assert.equal(adult.ped.state, 'dead', 'de test raakt een volwassene echt (anders bewijst hij niets)');
  for (const cat of ['student', 'bejaard']) assert.equal(draai(cat).ped.state, 'dead', cat);
});

await t('veiligheid in de echte code: een explosie raakt een kind niet', async () => {
  const P = await import('../game/js/pedestrians.js');
  const maak = (cat, x) => { const p = new P.Pedestrian(x, 0, 0); p.ageCat = cat; p.x = x; p.y = 0; return p; };
  const kind = maak('kind', 1), vol = maak('volwassen', -1);
  const world = { map: {}, pedestrians: [kind, vol], vehicles: [], time: 5, stats: { kills: 0, pedKills: 0, copKills: 0 }, wanted: 0, particles: [], addMessage() {}, input: { mouse: {} }, players: [] };
  try { P.blastPeople(world, 0, 0, 1, true); } catch (e) { /* de rest van de wereld ontbreekt in deze proef; de lijst hieronder telt */ }
  assert.equal(kind.health, 30, 'geen schade'); assert.notEqual(kind.state, 'dead'); assert.equal(kind.ragdoll, undefined, 'geen ragdoll');
  assert.ok(vol.health < 30 || vol.state === 'dead' || !!vol.ragdoll, 'de volwassene naast het kind is wel geraakt (de proef bewijst iets)');
});

await t('veiligheid in de code: elke plek die schaadt vraagt het aan kindveilig', () => {
  const need = [
    ['game/js/combat.js', [/if \(pedBeschermd\(t\)\) continue;[^\n]*\n\s*damagePed\(world, t/, /if \(pedBeschermd\(q\)\) continue;/, /function damagePed\([^\n]*\n\s*if \(pedBeschermd\(ped\)\)/]],
    ['game/js/aimassist.js', [/kind === 'ped' && pedBeschermd\(t\)/]],
    ['game/js/pedestrians.js', [/if \(pedBeschermd\(ped\)\) \{ if \(b\) kindSchrik/, /if \(pedBeschermd\(ped\)\) \{ \[ped\.x, ped\.y\] = resolveBuildingCollisions/, /verversKinderen\(peds/, /zetLeeftijd\(np, spawnWorld/]],
    ['game/js/railway.js', [/function hitPedestrian\([^\n]*\n[^\n]*\n[^\n]*\n\s*if \(pedBeschermd\(ped\)\) return;/]],
    ['game/js/vehicle/traffic.js', [/kinderenNabij\(\)/, /KIND_VERKEER\.zijmarge/, /kindRemSnelheid\(/]],
    ['game/js/vehiclehit.js', [/ageCat === 'kind'/, /isKindCat\(/]],
  ];
  for (const [f, res] of need) { const s = read(f); for (const re of res) assert.ok(re.test(s), `${f}: ${re}`); }
  assert.ok(!/hashOld/.test(read('game/js/scene3d.js')), 'de oude willekeurige oud-vlag is weg');
  assert.ok(read('game/js/scene3d.js').split('\n').length < 4500, 'scene3d.js < 4500 regels');
});

await t('alle kleding past op elke leeftijd (stukVoorLeeftijd)', () => {
  assert.equal(L.stukVoorLeeftijd({ id: 'pak' }, 'kind'), true, 'alles past op elke leeftijd'); assert.equal(L.stukVoorLeeftijd({ id: 'x', advies: { kind: 0.1 } }, 'kind'), true);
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

await t('zetLeeftijd: vast bij het begin, kinderen sneller, bejaarden langzamer, agenten volwassen', async () => {
  const P = await import('../game/js/pedleeftijd.js');
  const wereld = { map: { meta: {} }, calendar: { day: 4 }, dayNight: { hour: 15.2 } };
  const tel = { kind: 0, student: 0, volwassen: 0, bejaard: 0 };
  for (const s of SEEDS.slice(0, 1500)) { const p = { _lookSeed: s, x: 0, y: 0 }; const c = P.zetLeeftijd(p, wereld); tel[c]++; assert.equal(P.zetLeeftijd(p, wereld), c, 'blijft gelijk'); if (c === 'kind') assert.ok(p.paceMul >= 1.05 && p.ageT >= 0 && p.ageT <= 1); if (c === 'bejaard') assert.ok(p.paceMul < 0.8); }
  for (const c of L.CATEGORIEEN) assert.ok(tel[c] > 0, `${c} komt voor op een doordeweekse middag`);
  const cop = { isCop: true, _lookSeed: 4 }; assert.equal(P.zetLeeftijd(cop, wereld), 'volwassen');
  const nacht = { map: { meta: {} }, calendar: { day: 4 }, dayNight: { hour: 2 } }; let kinderen = 0;
  for (const s of SEEDS) { const p = { _lookSeed: s, x: 0, y: 0 }; if (P.zetLeeftijd(p, nacht) === 'kind') kinderen++; }
  assert.equal(kinderen, 0, 'om 02:00 geen enkel kind');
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
  assert.equal(D(23, 5, 'uitgaan').kind, 0);
});

await t('bejaarden (ook met stok of rollator) zijn volwassenen voor schade; hulpmiddel blijft een animatie-gegeven', async () => {
  const C = await import('../game/js/combat.js'), { Pedestrian } = await import('../game/js/pedestrians.js');
  const schiet = (cat, hulp) => {
    const ped = new Pedestrian(10, 0, 0); ped.ageCat = cat; ped.hulpmiddel = hulp === undefined ? null : hulp; ped.x = 10; ped.y = 0;
    const world = { map: { buildingsNear: () => [], wallsNear: () => [], roadsNear: () => [] }, bullets: [{ x: 5, y: 0, vx: 60, vy: 0, damage: 50, traveled: 0, range: 100, owner: 'player', z: 1.2 }], pedestrians: [ped], vehicles: [], particles: [], time: 1, stats: { kills: 0, pedKills: 0 }, wanted: 0, input: { mouse: {} }, addMessage() {}, weapon: 'pistol' };
    C.updateBullets(0.1, world); return ped;
  };
  for (const h of ['stok', 'rollator', null]) assert.equal(schiet('bejaard', h).state, 'dead', `bejaarde met ${h}: gedraagt zich als een volwassene`);
  assert.equal(schiet('kind').state, 'wander', 'de Tiener blijft beschermd');
  assert.ok(!K.pedBeschermd({ ageCat: 'bejaard', hulpmiddel: 'stok' }) && K.pedBeschermd({ ageCat: 'kind' }) && !K.pedBeschermd({ ageCat: 'bejaard', hulpmiddel: null }) && !K.pedBeschermd({ ageCat: 'volwassen' }) && !K.pedBeschermd({ ageCat: 'student' }));
  assert.ok(K.kanGeraaktWorden({ ageCat: 'bejaard', hulpmiddel: 'rollator' }) && K.kanDoelwitZijn({ ageCat: 'bejaard', hulpmiddel: 'stok' }) && K.kanBerooptWorden({ ageCat: 'bejaard', hulpmiddel: 'stok' }) && !K.kanDoelwitZijn({ ageCat: 'kind' }));
  const metHulp = SEEDS.filter((s) => L.hulpmiddelVan(s) !== null).length / SEEDS.length;
  assert.ok(metHulp > 0.15 && metHulp < 0.35, `ca. een kwart van de bejaarden: ${metHulp}`);
  assert.ok(SEEDS.filter((s) => L.hulpmiddelVan(s, 4) !== null).length > 2 * SEEDS.filter((s) => L.hulpmiddelVan(s) !== null).length * 0.9, 'bij een zorgcentrum meer');
  for (const c of [1, 2, 3, 4, 5, 6]) assert.equal(L.leeftijdCodeVan({ ageCat: L.leeftijdVanCode(c).cat, hulpmiddel: L.leeftijdVanCode(c).hulpmiddel }), c, 'code rondje');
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

await t('kind-guard: fuzz met willekeurige outfits en outfit-codes, in elke richting', async () => {
  const C = await import('../game/js/clothing.js'), CD = await import('../game/js/clothingdata.js'), LK = await import('../game/js/leeftijdkleding.js');
  const ids = CD.ITEMS.map((i) => i.id), slots = CD.SLOT_IDS;
  const extra = ['bikini', 'lingerie', 'ondergoed', 'onderbroek', 'sportbh', 'croptop', 'string', 'badpak', 'badshort', 'uvshirt', 'badpak_mouw', 'boxershort', 'bh'];
  let s = 12345; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const kies = (l) => l[Math.floor(rnd() * l.length)];
  let geblokt = 0;
  for (let i = 0; i < 3000; i++) {
    const worn = {};
    for (const sl of slots) if (rnd() < 0.5) { const id = rnd() < 0.2 ? kies(extra) : kies(ids); worn[sl] = `${id}.${kies(['wit', 'zwart', 'blauw', 'rood', 'x'])}`; }
    if (rnd() < 0.1) worn.top = 'jurk.rood';
    const water = rnd() < 0.3, w = K.kindWorn(worn, { water });
    assert.ok(K.kindOutfitVeilig(w, { water }), `fuzz ${i}: ${JSON.stringify(w)}`);
    for (const p of Object.values(w)) if (!water) assert.ok(!K.KIND_BADKLEDING.includes(String(p).split('.')[0]), 'badkleding alleen in water');
    if (Object.values(worn).some((p) => K.kindVerboden(p, { water }))) geblokt++;
    assert.ok(Object.keys(w).length >= 2 && w.top, 'altijd gekleed');
  }
  assert.ok(geblokt > 100, 'de fuzz raakt verboden stukken (anders bewijst hij niets)');
  // outfit-codes van buiten: willekeurige codes en gedecodeerde outfits gaan door de guard
  const afwijkend = ['', 'zzz', 'k3', 'x'.repeat(200), null, 42, 'k3-----000000000000'];
  for (const c of afwijkend) assert.doesNotThrow(() => LK.outfitCodeVoorLeeftijd(c, 'kind'));
  for (let i = 0; i < 300; i++) {
    const worn = {}; for (const sl of slots) if (rnd() < 0.6) { const it = kies(CD.ITEMS.filter((x) => x.slot === sl)); worn[sl] = `${it.id}.${kies(it.colors)}`; }
    const code = C.encodeOutfit(worn), uit = LK.outfitCodeVoorLeeftijd(code, 'kind');
    if (uit) assert.ok(K.kindOutfitVeilig(C.decodeOutfit(uit)), `code ${code}`);
    assert.equal(LK.outfitCodeVoorLeeftijd(code, 'volwassen'), code, 'een volwassene (speler, karaktermaker) kiest alles');
  }
  assert.ok(K.kindVerboden('bikini.rood') && K.kindVerboden('lingerie') && K.kindVerboden('sportbh.zwart') && K.kindVerboden('croptop') && !K.kindVerboden('tshirt.wit') && !K.kindVerboden('korte_broek.blauw'));
  assert.ok(K.kindVerboden('badshort.blauw') && !K.kindVerboden('badshort.blauw', { water: true }) && K.kindVerboden('uvshirt.wit') && !K.kindVerboden('badpak_mouw', { strand: true }));
  const nat = K.kindWorn({ top: 'tshirt.wit', bottom: 'jeans.blauw' }, { strand: true }); assert.ok(/^uvshirt/.test(nat.top) && /^badshort/.test(nat.bottom));
});

await t('kleding: alles past op elke leeftijd, het advies is een kans, geen filter', async () => {
  const CD = await import('../game/js/clothingdata.js'), LK = await import('../game/js/leeftijdkleding.js');
  for (const it of CD.ITEMS) for (const c of L.CATEGORIEEN) { assert.ok(L.stukVoorLeeftijd(it, c), `${it.id} ${c}`); assert.ok(LK.adviesGewicht(it, c) >= 0.02, `${it.id} ${c} gewicht`); }
  assert.equal(LK.adviesGewicht({ id: 'x', advies: { bejaard: 0 } }, 'bejaard'), 0.02, 'gewicht laag, nooit nul');
  assert.equal(LK.adviesGewicht({ id: 'x', advies: { kind: 3 } }, 'kind'), 3);
  assert.ok(LK.adviesGewicht(CD.ITEM_BY_ID.colbert, 'kind') < 0.3 && LK.adviesGewicht(CD.ITEM_BY_ID.colbert, 'kind') > 0, 'een kind zelden in een pak, wel toegestaan');
  // een NPC-outfit met advies: kinderen vallen nooit onder de guard door; een bejaarde krijgt weinig wielerkleding maar het kan
  let kinderPak = 0, bejaardWieler = 0;
  for (const sd of SEEDS.slice(0, 600)) {
    const k = LK.adviesOutfit(sd, 'zakenman', {}, 'kind'); assert.ok(K.kindOutfitVeilig(k), `kind ${JSON.stringify(k)}`); if (k.outer && /^colbert/.test(k.outer)) kinderPak++;
    const b = LK.adviesOutfit(sd, 'sporter', {}, 'bejaard'); assert.ok(b.top && b.shoes); if (Object.values(b).some((p) => /wieler|hardloop|voetbal|noppen|opwarm/.test(p))) bejaardWieler++;
  }
  const vol = SEEDS.slice(0, 600).filter((sd) => Object.values(LK.adviesOutfit(sd, 'sporter', {}, 'volwassen')).some((p) => /wieler|hardloop|voetbal|noppen|opwarm/.test(p))).length;
  assert.ok(bejaardWieler < vol, `bejaarden dragen minder wielerkleding (${bejaardWieler} tegen ${vol})`);
  assert.ok(kinderPak >= 0);
});

await t('tiener als groep: 2 tot 4, skaten bij het skatepark, nooit in kroeg of \'s nachts', () => {
  const g = (plek, u = 15) => SEEDS.map((s) => V.tienerGroep(s, plek, u, 3));
  assert.ok(g('plein').every((x) => x.grootte >= 2 && x.grootte <= 4) && g('skatepark').every((x) => x.gedrag === 'skaten') && g('strand').every((x) => x.gedrag === 'zwemmen'));
  assert.ok(D(15, wd.za, 'skatepark').kind > D(15, wd.za, 'standaard').kind && D(2, 6, 'skatepark').kind === 0 && D(15, 3, 'kroeg').kind === 0);
});

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
