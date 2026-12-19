// Animaties met voorwerpen (#1460, docs/ANIMATIE-OBJECTEN.md): eten, drinken, bellen en de tas op de echte modulaire mens, zonder GPU.
// Grenzen (scripts/lib/animobj_meting.mjs LIMITS): greep <= 1,5 cm, hand-as <= 8 graden, lippunt tot mond <= 2 cm bij het contact, doorsteek van het hoofd
// <= 3 cm, geen doorsteek van de romp, inhoud en verschijnen/verdwijnen kloppen, slok 1,2 tot 2,5 s, hap 1,0 tot 2,0 s met 2 tot 4 s kauwen, links en rechts
// deterministisch, geen restant na afloop. De brede bouw (x en z 1,08 maal) wordt gemeten en gemeld maar zit niet in de grens (zie de doc).
//   node scripts/animatie_objecten_test.mjs
import * as L from './lib/animobj_meting.mjs';
const { G, H, A, M, LIMITS } = L;
let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };

// 1. de tabel
for (const act of ['drink', 'eat']) {
  ok(G.ITEMS[act].length <= 8, `${act}: hoogstens 8 voorwerpen (3 bits in het netwerk-id: 1..7; de achtste kiest alleen het zaad)`);
  for (const it of G.ITEMS[act]) ok(G.SPECS[it] && G.SPECS[it].act === act, `${it} staat in SPECS als ${act}`);
}
for (const [k, s] of Object.entries(G.SPECS)) {
  ok(s.id === k && Array.isArray(s.G) && s.G.length === 3 && Number.isFinite(s.h) && s.h > 0.05, `${k}: maten en greep`);
  ok(!s.lip || (s.lip[1] <= s.h / 2 + 1e-9), `${k}: het lippunt ligt in het voorwerp`);
}
// 2. geometrie: gedeeld, binnen budget, eindig, rechts en links
for (const it of L.ALL_ITEMS) for (const side of ['R', 'L']) for (const st of [0, 1, 2, 3, 9]) {
  const g = H.itemGeometry(it, st, side), tris = g.attributes.position.count / 3, bud = G.SPECS[it].budget || G.PROP_TRI_BUDGET;
  ok(tris > 0 && tris <= bud, `${it} ${side} stage ${st}: ${tris} driehoeken (budget ${bud})`);
  ok(g.userData.shared === true && g.attributes.color && !g.attributes.position.array.some((v) => !Number.isFinite(v)), `${it} ${side} stage ${st}: gedeeld, met kleur, eindig`);
  ok(H.itemGeometry(it, st, side) === g, `${it} ${side} stage ${st}: dezelfde geometrie bij elke vraag (geen allocatie)`);
}
{ const R = H.itemGeometry('mok', 3, 'R'), Lg = H.itemGeometry('mok', 3, 'L'); R.computeBoundingBox(); Lg.computeBoundingBox(); ok(R.boundingBox.max.z > 0.05 && Lg.boundingBox.min.z < -0.05 && Math.abs(R.boundingBox.max.z + Lg.boundingBox.min.z) < 1e-6, 'het hengsel van de mok zit aan de kant van de hand (gespiegeld voor links)'); }

// 3. de cyclus
for (const it of [...G.ITEMS.drink, ...G.ITEMS.eat]) {
  const s = G.SPECS[it];
  if (s.act === 'drink') ok(s.sipT >= LIMITS.sipMin && s.sipT <= LIMITS.sipMax, `${it}: slok ${s.sipT} s tussen ${LIMITS.sipMin} en ${LIMITS.sipMax}`);
  else {
    ok(s.biteT >= LIMITS.biteMin && s.biteT <= LIMITS.biteMax, `${it}: hap ${s.biteT} s tussen ${LIMITS.biteMin} en ${LIMITS.biteMax}`);
    const chew = G.DOWN + G.REST.eat; ok(chew >= LIMITS.chewMin && chew <= LIMITS.chewMax, `${it}: kauwen ${chew} s`);
  }
  let prev = 2, mono = true, shownLate = true, fullAgain = false;
  const per = G.periodOf(s);
  for (let t = 0; t < per; t += 0.05) { const c = G.consumptie(s, t); if (c.fill > prev + 1e-9 && c.fill < 0.999) mono = false; prev = c.fill; if (c.up < -1e-9 || c.up > 1 + 1e-9 || c.jaw < -1e-9 || c.jaw > 1) mono = false; }
  ok(mono, `${it}: de inhoud daalt alleen en alle waarden blijven tussen 0 en 1`);
  ok(G.consumptie(s, 0).fill === 1 && G.consumptie(s, s.n * G.roundDur(s) + 0.1).fill === 0, `${it}: begint vol en eindigt leeg`);
  ok(!G.consumptie(s, per - 0.2).shown && G.consumptie(s, per + 0.01).shown && G.consumptie(s, per + 0.01).fill > 0.99, `${it}: aan het eind weg, daarna een nieuw voorwerp`);
  ok(G.consumptie(s, 1e9 + 0.3).fill >= 0 && Number.isFinite(G.consumptie(s, NaN).up) && Number.isFinite(G.consumptie(s, -3).up), `${it}: oneindige of negatieve tijd geeft geen NaN`);
  // de hand staat stil in de rustpunten van de slok of hap: de stand verandert nauwelijks in het midden van het contact
  const R = G.roundDur(s), u0 = G.UP + 0.4 * (s.act === 'eat' ? s.biteT : s.sipT);
  ok(Math.abs(G.consumptie(s, u0).up - 1) < 1e-9 && Math.abs(G.consumptie(s, u0 + 0.2).up - 1) < 1e-9, `${it}: tijdens het contact blijft de hand op de mond`);
}
// 4. IK-kern
{
  const S = [0, 0, 0], E = [0, 0, 0], W = [0, 0, 0];
  ok(G.twoBoneIK(S, [0.3, 0, 0], 0.3, 0.3, [0, -1, 0], E, W) && Math.abs(Math.hypot(E[0], E[1], E[2]) - 0.3) < 1e-9 && Math.abs(Math.hypot(W[0] - E[0], W[1] - E[1], W[2] - E[2]) - 0.3) < 1e-9 && E[1] < 0, 'twoBoneIK: bereikbaar, botlengtes kloppen, de elleboog wijst naar de pool');
  ok(!G.twoBoneIK(S, [1, 0, 0], 0.3, 0.3, [0, -1, 0], E, W) && Math.abs(W[0] - 0.6) < 1e-3, 'twoBoneIK: buiten bereik wordt de arm gestrekt, false');
  ok(!G.twoBoneIK(S, [0, 0, 0], 0.3, 0.3, [0, -1, 0], E, W) && Number.isFinite(E[0] + E[1] + E[2]), 'twoBoneIK: doel op de schouder geeft geen NaN');
}
// 5. het net: een voorwerp-variant is optioneel en achterwaarts compatibel
{
  const sm = A.createAnimState(); A.requestUpper(sm, 'drink');
  ok(A.encodeUpper(sm) === A.UPPER.indexOf('drink'), 'zonder voorwerp is de byte gelijk aan die van vroeger');
  sm.upperItem = 3; const id = A.encodeUpper(sm);
  ok(id === (A.UPPER.indexOf('drink') | 48) && id < 128, 'met voorwerp 3 past het id in 7 bits');
  ok(A.upperName(id) === 'drink' && A.upperItemOf(id) === 3, 'ontvanger leest actie en voorwerp');
  const b = A.createAnimState(); A.applyRemoteUpper(b, id); ok(A.UPPER[b.upper] === 'drink' && b.upperItem === 3, 'een gast zet de actie en het voorwerp');
  const w = A.createAnimState(); A.requestUpper(w, 'wave'); w.upperItem = 5; ok(A.encodeUpper(w) === A.UPPER.indexOf('wave'), 'een zwaai krijgt nooit een voorwerp-bits');
  ok(A.upperName(16 | A.UPPER.indexOf('wave')) === null && A.upperName(200) === null && A.upperName(16) === null, 'onbekende combinaties zijn niets (een oudere ontvanger laat ze ook vallen)');
  const seed = 1234; ok(G.pickItem('drink', seed, 0) === G.pickItem('drink', seed, 0) && G.ITEMS.drink.includes(G.pickItem('drink', seed, 0)), 'zonder variant kiest iedereen hetzelfde voorwerp uit het zaad');
  const seen = new Set(); for (let s = 1; s < 300; s++) seen.add(G.pickItem('eat', s, 0)); ok(seen.size === G.ITEMS.eat.length, 'de zaden gebruiken alle eetvoorwerpen');
  ok(G.pickItem('drink', 5, 2) === G.ITEMS.drink[1], 'variant 2 is het tweede voorwerp');
}
// 6. linkshandig: deterministisch en ongeveer een op de tien
{ const h = L.handedness(400); ok(h.stable, 'dezelfde seed geeft dezelfde hand'); ok(h.share > 0.05 && h.share < 0.16, `ongeveer 10% linkshandig (${(h.share * 100).toFixed(1)}%)`); }
// 7. de metingen op de echte mens
const results = [];
for (const it of L.ALL_ITEMS) {
  const r = L.auditItem(it); results.push(r);
  if (r.anim === 'stok' || r.anim === 'rollator') { ok(r.flags.length === 0, `${it}: ${r.flags.join('; ') || 'ok'}`); continue; }
  ok(r.grip <= LIMITS.grip, `${it}: greep ${r.grip} cm <= ${LIMITS.grip}`);
  if (r.axis != null) ok(r.axis <= LIMITS.axis, `${it}: hand-as ${r.axis} graden <= ${LIMITS.axis}`);
  if (r.lip != null) ok(r.lip <= LIMITS.lip, `${it}: lippunt tot mond/oor ${r.lip} cm <= ${LIMITS.lip}`);
  if (r.headPen != null) ok(r.headPen <= LIMITS.headPen, `${it}: hoofd ${r.headPen} cm <= ${LIMITS.headPen}`);
  if (r.torsoPen != null) ok(r.torsoPen <= LIMITS.torsoPen, `${it}: romp ${r.torsoPen} cm <= ${LIMITS.torsoPen}`);
  ok(r.after, `${it}: na afloop geen voorwerp, mond dicht en vingers open`);
  if (r.anim === 'drink' || r.anim === 'eat') {
    ok(r.statusOk && r.visibleOk, `${it}: inhoud en verschijnen kloppen`);
    ok(r.arcMonotone, `${it}: de hand komt vloeiend dichter bij de mond`);
    ok(r.arcBow >= 1 && r.arcBow <= 20, `${it}: de weg is een boog (${r.arcBow} cm)`);
    ok(r.jawOk, `${it}: de mond opent bij een hap`);
  }
  if (r.anim === 'phone') ok(r.restDrift <= 1, `telefoon: de hand staat stil (${r.restDrift} cm)`);
}
// de verschillende lichamen: de brede bouw wordt wel gemeten (geen NaN) maar niet gegrenst
{ const r = results.find((x) => x.item === 'rollator'); ok(r.tris >= 600 && r.tris <= 1200, `rollator: ${r.tris} driehoeken (600 tot 1200)`); ok(r.foldedWidth < r.openWidth * 0.5, `rollator: dichtgeklapt ${r.foldedWidth} cm tegen open ${r.openWidth} cm`); }
for (const r of results) if (r.anim !== 'stok' && r.anim !== 'rollator') ok(Object.values(r.wide).every((v) => v === null || Number.isFinite(v)), `${r.item}: brede bouw eindig`);
// dragen (bestaande houding, niet van deze module): hoe ver de handpalm van het doel van HOLD_AT blijft; het getal staat in de doc als afwijking
const carryMiss = {};
for (const mode of ['front', 'up', 'low']) { const c = L.measureCarry(mode, L.BODIES.filter((b) => !b.nonUniform)); const w = Math.max(...c.map((x) => x.reach)); carryMiss[mode] = w; ok(w <= 15, `dragen ${mode}: handen binnen 15 cm van het doel (${w} cm; de audit meldt het getal)`); }
console.log(fails ? `FAIL: ${fails} van ${n}` : `animatie_objecten_test: ${n} checks groen`);
process.exit(fails ? 1 : 0);
