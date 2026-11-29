// Test voor game/js/stadiumcrowd.js (publiek van de Euroborg, 29-11): aantallen en dichtheid per gelegenheid en kwaliteit, deterministisch publiek, plafonds,
// reactie op een doelpunt (juichen, baal, golf: start, duur, einde), scorebord, vuurwerk en lopers.   node scripts/stadium_crowd_test.mjs
import * as C from '../game/js/stadiumcrowd.js';

let failed = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { failed++; console.log('FAIL ' + m); } };
const Q = ['laag', 'middel', 'hoog', 'ultra'];

// ---- de zitplaatsen ----
const g = C.seatGrid();
ok(g.n > 8000 && g.n < 30000, `zitplaatsen in een geloofwaardig aantal (${g.n})`);
let bad = 0, inPitch = 0;
for (let i = 0; i < g.n; i++) {
  if (![g.x[i], g.y[i], g.z[i], g.yaw[i]].every(Number.isFinite)) bad++;
  if (Math.abs(g.x[i]) < C.STADIUM.halfB && Math.abs(g.y[i]) < C.STADIUM.halfL) inPitch++;
}
ok(bad === 0, 'elke plaats heeft eindige getallen');
ok(inPitch === 0, 'geen plaats ligt op het veld');
ok(g.z.every((z) => z >= C.STADIUM.tierBase - 0.01 && z <= C.STADIUM.tierBase + C.STADIUM.tierRise + 0.01), 'de helling stijgt van 1,2 tot 16,7 m');
ok(C.seatGrid() === g, 'het raster is een keer berekend');
ok([...new Set(g.zone)].length === 4 && g.side.some((s) => s === C.SIDE_AWAY), 'vier tribunes en een uitvak');

// ---- de gelegenheid: dag 2 is de eerste zaterdag (thuis), 3 een zondag ----
const wed = C.occasionFor({ day: 2, hour: 19.5, match: { kind: 'league', division: 'kroon', rank: 3 } });
ok(wed.kind === 'wedstrijd' && wed.fill >= 0.8 && wed.fill <= 0.95, `wedstrijd: 80 tot 95 procent (${wed.fill})`);
ok(C.occasionFor({ day: 5, hour: 15, match: { kind: 'europe' } }).fill >= 0.9, 'Waddenbeker is vol');
ok(C.occasionFor({ day: 4, hour: 14, match: { kind: 'free' } }).fill <= 0.15, 'vrij spel: bijna leeg');
ok(C.occasionFor({ day: 4, hour: 14, match: { kind: 'coach' } }).kind === 'oefen', 'een coachwedstrijd is oefenen');
const dagdeel = (day, hour) => C.occasionFor({ day, hour });
ok(dagdeel(2, 18.5).kind === 'wedstrijddag' && dagdeel(2, 18.5).fill === C.FILL.wedstrijddag, 'thuiswedstrijd van buiten: vol tijdens het spel');
ok(dagdeel(2, 14.2).fill > 0 && dagdeel(2, 14.2).fill < 0.1, 'vier uur ervoor: het stadion loopt net vol');
ok(dagdeel(2, 17).fill > dagdeel(2, 15).fill, 'voor de aftrap vult het zich');
ok(dagdeel(2, 21.5).fill < dagdeel(2, 19).fill && dagdeel(2, 22.4).fill < 0.3, 'na de wedstrijd loopt het leeg');
ok(dagdeel(9, 18.5).kind === 'dag', 'een uitwedstrijd (week erna) laat de Euroborg leeg');
ok(dagdeel(3, 12).kind === 'dag' && dagdeel(3, 12).fill > 0 && dagdeel(3, 12).fill < 0.02, 'gewone dag: een paar mensen');
ok(dagdeel(3, 2).kind === 'nacht' && dagdeel(3, 2).fill === 0, 'nacht: uit');
ok(dagdeel(3, 23.5).kind === 'nacht', 'laat op de avond: uit');
ok(C.occasionFor({}).kind !== undefined, 'lege context geeft een gelegenheid');

// ---- aantallen per gelegenheid en kwaliteit ----
for (const q of Q) {
  const full = C.crowdCountFor(0.9, q), mid = C.crowdCountFor(0.1, q), few = C.crowdCountFor(0.004, q);
  ok(full <= C.capFor(q), `${q}: wedstrijd binnen het plafond (${full})`);
  ok(mid <= full && few <= mid, `${q}: dichtheid daalt met de gelegenheid (${full} > ${mid} > ${few})`);
  ok(few > 0 && few <= 48, `${q}: leeg stadion heeft een paar mensen (${few})`);
  ok(C.crowdCountFor(0, q) === 0, `${q}: nacht geen mensen`);
}
ok(C.CAPS.laag < C.CAPS.middel && C.CAPS.middel < C.CAPS.hoog && C.CAPS.hoog < C.CAPS.ultra, 'Laag weinig, Ultra veel');
ok(C.crowdCountFor(0.9, 'ultra') / g.n > 0.7 && C.crowdCountFor(0.9, 'ultra') <= g.n * 0.9, 'ultra benadert een vol stadion');
ok(C.capFor('onzin') === C.CAPS.hoog, 'een onbekende kwaliteit valt terug op hoog');
ok(C.fireworkCapFor('laag') < C.fireworkCapFor('ultra'), 'vuurwerkplafond per kwaliteit');

// ---- deterministisch publiek (host en gast zien hetzelfde) ----
const A = C.occupants(7002, 0.9, 'middel'), B = C.occupants(7002, 0.9, 'middel'), D = C.occupants(7003, 0.9, 'middel');
let same = true, diff = 0;
for (let i = 0; i < A.n; i++) { if (A.seat[i] !== B.seat[i] || A.shirt[i] !== B.shirt[i] || A.skin[i] !== B.skin[i] || A.phase[i] !== B.phase[i]) same = false; if (A.seat[i] !== D.seat[i]) diff++; }
ok(A.n === B.n && same, 'zelfde zaad en vulling geeft hetzelfde publiek');
ok(diff > A.n * 0.1, 'een andere speldag heeft een ander publiek');
const half = C.occupants(7002, 0.45, 'middel', { stewards: false }), setFull = new Set(Array.from(A.seat.subarray(0, A.nFans)));
ok(Array.from(half.seat.subarray(0, half.nFans)).every((s) => setFull.has(s)), 'een grotere vulling voegt plaatsen toe en haalt er geen weg');
ok(A.nFans === C.crowdCountFor(0.9, 'middel'), 'aantal figuren is het aantal van de gelegenheid');
for (const q of Q) { const o = C.occupants(7002, 0.95, q); ok(o.n <= C.capFor(q) + C.STEWARDS[q], `${q}: figuren inclusief stewards binnen plafond (${o.n})`); }
ok(A.role.some((r) => r === C.ROLE.steward) && Array.from(A.role).filter((r) => r === C.ROLE.steward).length === C.STEWARDS.middel, 'stewards langs het veld');
const drumFull = C.occupants(7002, 0.95, 'ultra');
ok(Array.from(drumFull.role).some((r) => r === C.ROLE.drummer), 'er zijn trommelaars');
ok(Array.from(drumFull.role).some((r) => r === C.ROLE.flag), 'er zijn vlaggendragers');
ok(Array.from(drumFull.side).some((s) => s === C.SIDE_AWAY), 'er zit een uitvak');
const homeScarf = Array.from(A.scarf).filter((s, i) => s && A.side[i] === 0).length;
ok(homeScarf > A.nFans * 0.3, `veel thuisfans met sjaal (${homeScarf})`);
ok(Array.from(A.x).every(Number.isFinite) && Array.from(A.z).every(Number.isFinite), 'alle figuren hebben een plek');
ok(A.z[A.n - 1] < 0.2, 'de laatste figuren (stewards) staan op de grond');
ok(C.occupants(1, 0, 'hoog').n === 0, 'nacht: niemand');

// ---- reacties: doelpunt, teleurstelling, golf ----
const p = { arms: 0, lift: 0, lean: 0 };
let st = C.makeReaction();
C.reactTo(st, { type: 'goal', side: C.SIDE_HOME }, 100, 1);
C.poseOf(st, 100.6, C.SIDE_HOME, C.ROLE.fan, 0.3, 0, p);
ok(p.arms > 0.5, `thuispubliek steekt de armen omhoog na het doelpunt (${p.arms.toFixed(2)})`);
C.poseOf(st, 100.6, C.SIDE_AWAY, C.ROLE.fan, 0.3, 0, p);
ok(p.arms <= 0.45 && p.lift <= 0, 'het uitvak baalt (handen op het hoofd, niet omhoog)');
C.poseOf(st, 100 + C.REACT.cheerS + C.REACT.downS + 2, C.SIDE_HOME, C.ROLE.fan, 0.3, 0, p);
ok(p.arms < 0.05 && p.lift < 0.01, 'de viering is na afloop voorbij');
ok(!C.reactionBusy(st, 100 + C.REACT.cheerS + C.REACT.downS + 2), 'daarna is er geen reactie meer bezig');
ok(C.reactionBusy(st, 101), 'tijdens de viering is de reactie bezig');
C.poseOf(st, 105, C.SIDE_HOME, C.ROLE.fan, 0.3, 0, p);
ok(p.arms > 0 && p.arms <= 1, 'de viering loopt op 5 s nog');
// een doelpunt tegen: het thuisvak baalt
const tegen = C.makeReaction(); C.reactTo(tegen, { type: 'goal', side: C.SIDE_AWAY }, 10, -1);
C.poseOf(tegen, 10.8, C.SIDE_HOME, C.ROLE.fan, 0.3, 0, p);
ok(p.arms <= 0.45 && p.lift <= 0, 'doelpunt tegen: teleurstelling bij de thuisfans');
C.poseOf(tegen, 10.8, C.SIDE_AWAY, C.ROLE.fan, 0.3, 0, p);
ok(p.arms > 0.5, 'doelpunt tegen: het uitvak juicht');
// bijna-doelpunt
const mis = C.makeReaction(); C.reactTo(mis, { type: 'miss' }, 50);
C.poseOf(mis, 50.8, C.SIDE_HOME, C.ROLE.fan, 0.1, 0, p);
ok(p.arms > 0.2 && p.arms <= 0.55, 'bijna-doelpunt: een oooh met halve armen');
// de golf
const w = C.makeReaction();
C.reactTo(w, { type: 'goal', side: C.SIDE_HOME }, 0, 1);
ok(!C.waveActive(w, 5), 'bij 1 voorsprong geen golf');
C.reactTo(w, { type: 'goal', side: C.SIDE_HOME }, 20, 2);
ok(w.waveAt === 20 + C.REACT.waveDelayS, 'bij 2 voorsprong start de golf na de viering');
ok(!C.waveActive(w, 21) && C.waveActive(w, w.waveAt + 1) && C.waveActive(w, w.waveAt + C.waveDuration() - 0.1), 'de golf start, loopt en duurt ' + C.waveDuration() + ' s');
ok(!C.waveActive(w, w.waveAt + C.waveDuration() + 0.1), 'de golf eindigt');
const seen = new Float32Array(48);
for (let t = w.waveAt; t < w.waveAt + C.waveDuration(); t += 0.1) for (let k = 0; k < 48; k++) { C.poseOf(w, t, C.SIDE_HOME, C.ROLE.fan, 0, (k / 48) * Math.PI * 2, p); seen[k] = Math.max(seen[k], p.arms); }
ok(Array.from(seen).every((a) => a > 0.7), 'de golf komt langs elke plek van de kom');
C.poseOf(w, w.waveAt + C.waveDuration() + 1, C.SIDE_HOME, C.ROLE.fan, 0, 1, p);
ok(p.arms < 0.05, 'na de golf zakken de armen');
const w2 = C.makeReaction(); C.reactTo(w2, { type: 'goal', side: C.SIDE_HOME }, 0, 3); const first = w2.waveAt; C.reactTo(w2, { type: 'goal', side: C.SIDE_HOME }, 30, 3);
ok(w2.waveAt === first, 'een tweede golf binnen een minuut wordt overgeslagen');
C.reactTo(w2, { type: 'goal', side: C.SIDE_HOME }, 100, 3);
ok(w2.waveAt === 100 + C.REACT.waveDelayS, 'na een minuut kan er weer een golf komen');
// rollen
const dr = C.makeReaction(); dr.chant = true;
C.poseOf(dr, 3, C.SIDE_HOME, C.ROLE.drummer, 0.2, 0, p); ok(p.arms >= 0.4, 'de trommelaar slaat (armen bewegen)');
C.poseOf(dr, 3, C.SIDE_HOME, C.ROLE.steward, 0.2, 0, p); ok(p.arms === 0 && p.lift === 0, 'een steward blijft staan');
const calm = C.makeReaction(); C.poseOf(calm, 7, C.SIDE_HOME, C.ROLE.fan, 0.4, 0, p);
ok(Math.abs(p.lean) < 0.03 && p.arms === 0, 'zachte idle-beweging zonder gebeurtenis');
// rekentijd: 9000 houdingen in een tel
const t0 = Date.now(); for (let k = 0; k < 20; k++) for (let i = 0; i < 9000; i++) C.poseOf(w, w.waveAt + 2, i & 1, 0, (i % 97) / 97, i * 0.01, p);
ok(Date.now() - t0 < 1500, `20 beelden van 9000 houdingen blijven snel (${Date.now() - t0} ms)`);

// ---- scorebord ----
const sim = { score: [2, 1], teams: [{ kort: 'Noorderlichters' }, { kort: 'Kaasdragers' }], fase: 'spel', klok: 22.5, duurHelft: 45, helft: 2 };
const bl = C.boardLines(wed, sim);
ok(bl.kind === 'stand' && bl.mid === '2 - 1' && /Noorderlichters/.test(bl.top), 'scorebord toont stand en clubs');
ok(C.matchMinute(sim) === 68, `minuut 68 in de tweede helft (${C.matchMinute(sim)})`);
ok(C.boardLines(wed, { ...sim, fase: 'rust' }).bottom === 'RUST' && C.boardLines(wed, { ...sim, fase: 'eind' }).bottom === 'EINDE', 'rust en einde op het bord');
ok(/NOORDERLICHTERS/.test(C.boardLines(dagdeel(2, 18.5), null).top) && C.boardLines(dagdeel(2, 18.5), null).mid === 'WEDSTRIJDDAG', 'zonder wedstrijd een tekst, de verzonnen clubnaam');
ok(!/[Gg]roningen|FC|vv/i.test(JSON.stringify(C.boardLines(dagdeel(2, 18.5), null))), 'geen echte clubnaam op het bord');

// ---- vuurwerk en rook ----
const pt = {};
for (const q of Q) {
  const cap = C.fireworkCapFor(q); let alive = 0, bad2 = 0;
  for (let i = 0; i < cap; i++) { C.particleAt(i, cap, 1.8, 7002, pt); if (pt.alive) { alive++; if (![pt.x, pt.y, pt.z, pt.size, pt.a].every(Number.isFinite) || pt.a < 0 || pt.a > 1) bad2++; } }
  ok(alive > 0 && alive <= cap && bad2 === 0, `${q}: ${alive} van ${cap} deeltjes in beeld, waarden netjes`);
}
let anyLate = 0; for (let i = 0; i < 100; i++) { C.particleAt(i, 100, C.FX_LIFE.smoke + 3, 7002, pt); if (pt.alive) anyLate++; }
ok(anyLate === 0, 'na het einde zijn alle deeltjes weg');
C.particleAt(0, 100, 0, 7002, pt); const a1 = pt.alive; C.particleAt(0, 100, 0, 7002, { }); ok(a1 === pt.alive, 'deeltjes zijn deterministisch');

// ---- lopers en kraampjes ----
ok(C.walkersFor(3, 17, 'ultra').n === 0, 'op een gewone dag loopt niemand naar het stadion');
const voor = C.walkersFor(2, 16.4, 'ultra'), na = C.walkersFor(2, 20.4, 'ultra');
ok(voor.n > 0 && voor.dir === 1 && voor.n <= C.WALKERS.ultra, `voor de aftrap lopen er ${voor.n} naar binnen`);
ok(na.dir === -1 && na.n > 0 && na.n <= C.WALKERS.ultra, `na afloop lopen er ${na.n} naar buiten`);
ok(C.walkersFor(2, 16.4, 'laag').n === 0, 'op Laag geen lopers');
ok(C.walkersFor(2, 18.7, 'ultra').n === 0, 'tijdens het spel zijn de lopers binnen');
const wk = {}; C.walkerAt(3, 5, 7002, 1, wk); ok([wk.x, wk.y, wk.yaw].every(Number.isFinite) && Math.hypot(wk.x, wk.y) <= 200, 'een loper loopt binnen 200 m');
ok(C.stallsOpen(dagdeel(2, 18.5)) && !C.stallsOpen(dagdeel(3, 12)), 'kraampjes alleen open op een wedstrijddag');
ok(C.STALLS.laag === 0 && C.STALLS.ultra > C.STALLS.middel, 'kraampjes per kwaliteit');
ok(C.seedForDay(5) === C.seedForDay(5) && C.seedForDay(5) !== C.seedForDay(6), 'zaad volgt de speldag');
ok(C.NEAR_M > C.ACTIVE_M, 'LOD: stil tot NEAR_M, in beweging binnen ACTIVE_M');

console.log(failed ? `stadium_crowd_test: ${failed} van ${n} gefaald` : `stadium_crowd_test: alles goed (${n} controles)`);
process.exit(failed ? 1 : 0);
