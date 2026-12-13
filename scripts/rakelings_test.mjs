// Rakelings (#502): de detectie uit game/js/rakelings.js, de echte regels (tot 13-12 een nabootsing van
// achievementtracker.js; de regels staan nu in een pure module die de tracker en multiplayerfeel.js delen).
//   node scripts/rakelings_test.mjs
//
// De test bewijst dat een echte inhaalactie op een stadsweg precies één keer telt en dat een auto die
// blijft hangen, een botsing of stilstand nooit telt; en dat botsing, bonus, reeks en sprong per
// bestuurder los van elkaar lopen (een gast en de gastheer delen geen afkoeling of reeks).
import fs from 'node:fs';
import { NEAR_MISS_GAP as GAP, NEAR_MISS_SPEED as SPEED, NEAR_MISS_PASS as PASS, NEAR_MISS_CLEAR as CLEAR, makeDriveFeel, driveFeelHit, driveFeelJump, driveFeelNear, nearText, jumpText } from '../game/js/rakelings.js';

const SRC = fs.readFileSync(new URL('../game/js/rakelings.js', import.meta.url), 'utf8');
const TRACKER = fs.readFileSync(new URL('../game/js/achievementtracker.js', import.meta.url), 'utf8');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name} ${info}`); } };

function makeDetectie() {
  const st = makeDriveFeel();
  let geteld = 0, bonus = 0, reeks = 0;
  const on = { near() { geteld++; }, bonus(b, k) { bonus += b; reeks = k; } };
  return {
    st,
    get geteld() { return geteld; },
    get bonus() { return bonus; },
    get reeks() { return reeks; },
    get kandidaten() { return st.cand.size; },
    step(w, pv) { driveFeelNear(st, w.time, pv, w.vehicles, on); },
  };
}

const car = (id, x, y, speed, extra = {}) => ({
  id, x, y, angle: 0, speed, halfLen: 4.4, halfWid: 0.9, isBoat: false, wrecked: false, ...extra,
});

// Rijdt beide auto's langs een place()-functie; elke stap is een frame van 1/60 s.
function drive(d, w, pv, o, seconds, place) {
  const dt = 1 / 60;
  for (let i = 1; i <= Math.round(seconds / dt); i++) {
    w.time = i * dt;
    place(w.time, pv, o);
    d.step(w, pv);
  }
}

// --- 0. de drempels staan zoals bedoeld ----------------------------------------------------
ok(GAP >= 1.8 && GAP <= 2.0, 'drempel past bij een stadsweg', GAP);
ok(SPEED <= 13.9, '50 km/u valt binnen de snelheidsdrempel', SPEED);
ok(PASS > 0 && PASS < GAP, 'kleine marge op de toename', PASS);
ok(CLEAR >= 10, 'opruimafstand ligt buiten het kandidatenbereik', CLEAR);
ok(SRC.includes('dist > cand.dist + NEAR_MISS_PASS'), 'bron telt op afstandstoename');
ok(!/const far = Math\.hypot/.test(SRC) && !/w\.time - cand\.t < 3/.test(SRC), 'geen 12 m-binnen-3 s-regel meer');
ok(/gap > 0 && gap < NEAR_MISS_GAP/.test(SRC), 'botsing (gap <= 0) valt af');

// --- 1. een gewone stadsweg: langs elkaar op 3,4 m hart op hart ------------------------------
// Rijstrookmiddens 3,4 m, auto's 1,8 m breed -> 1,6 m vrije ruimte: met de oude 0,9 m nooit een
// kandidaat, met 1,9 m wel. De een haalt de ander in met 50 tegen 40 km/u.
{
  const d = makeDetectie();
  const pv = car('pv', 0, 0, 50 / 3.6);
  const o = car('o', 9, 3.4, 40 / 3.6);
  const w = { time: 0, vehicles: [pv, o] };
  drive(d, w, pv, o, 14, (t, a, b) => { a.x = (50 / 3.6) * t; b.x = 9 + (40 / 3.6) * t; });
  ok(d.geteld === 1, 'inhalen op de stadsweg telt precies één keer', d.geteld);
}

// --- 2. blijven hangen: zelfde snelheid, geen toename ---------------------------------------
for (const ruis of [0, 0.08]) {
  const d = makeDetectie();
  const pv = car('pv', 0, 0, 50 / 3.6);
  const o = car('o', 0, 3.4, 50 / 3.6);
  const w = { time: 0, vehicles: [pv, o] };
  drive(d, w, pv, o, 20, (t, a, b) => {
    a.x = (50 / 3.6) * t;
    b.x = a.x;
    b.y = 3.4 + (ruis ? ruis * Math.sin(t * 17) : 0); // frame-ruis op de zijdelingse positie
  });
  ok(d.geteld === 0, `blijft naast je rijden telt niet${ruis ? ' (met ruis)' : ''}`, d.geteld);
}

// --- 3. een botsing telt niet ---------------------------------------------------------------
{
  const d = makeDetectie();
  const pv = car('pv', 0, 0, 50 / 3.6);
  const o = car('o', 4, 1.0, 50 / 3.6); // 1,0 m hart op hart bij 1,8 m breed: gap = -0,8
  const w = { time: 0, vehicles: [pv, o] };
  drive(d, w, pv, o, 4, (t, a, b) => { a.x = (50 / 3.6) * t; b.x = 4 + (50 / 3.6) * t; });
  ok(d.geteld === 0, 'botsing (gap <= 0) telt niet', d.geteld);
  ok(d.kandidaten === 0, 'een botsing wordt niet eens een kandidaat', d.kandidaten);
}

// --- 4. stilstand telt niet, ook niet als de ander wegrijdt ---------------------------------
{
  const d = makeDetectie();
  const pv = car('pv', 0, 0, 0);
  const o = car('o', 0, 3.4, 30 / 3.6);
  const w = { time: 0, vehicles: [pv, o] };
  drive(d, w, pv, o, 6, (t, a, b) => { b.x = (30 / 3.6) * t; });
  ok(d.geteld === 0, 'stilstand telt niet', d.geteld);
}

// --- 5. 30 km/u is te langzaam, ook op dezelfde afstand -------------------------------------
{
  const d = makeDetectie();
  const pv = car('pv', 0, 0, 30 / 3.6);
  const o = car('o', 9, 3.4, 20 / 3.6);
  const w = { time: 0, vehicles: [pv, o] };
  drive(d, w, pv, o, 14, (t, a, b) => { a.x = (30 / 3.6) * t; b.x = 9 + (20 / 3.6) * t; });
  ok(d.geteld === 0, '30 km/u telt niet', d.geteld);
}

// --- 6. later, echt uit elkaar geweest: dan telt een nieuwe pass weer ------------------------
{
  const d = makeDetectie();
  const pv = car('pv', 0, 0, 50 / 3.6);
  const o = car('o', 9, 3.4, 40 / 3.6);
  const w = { time: 0, vehicles: [pv, o] };
  drive(d, w, pv, o, 14, (t, a, b) => { a.x = (50 / 3.6) * t; b.x = 9 + (40 / 3.6) * t; });
  ok(d.geteld === 1, 'eerste pass', d.geteld);
  // dezelfde auto's, opnieuw van achteren benaderd: eerst een frame of wat ruim buiten bereik
  const start = w.time;
  drive(d, w, pv, o, 1, (t, a, b) => { a.x = 100 + (50 / 3.6) * t; b.x = 100 + 40 * t; });
  ok(d.kandidaten === 0, 'ver uit elkaar: kandidaat opgeruimd', d.kandidaten);
  drive(d, w, pv, o, 14, (t, a, b) => {
    const lt = t - start - 1;
    a.x = 100 + (50 / 3.6) * lt;
    b.x = 109 + (40 / 3.6) * lt;
  });
  ok(d.geteld === 2, 'tweede pass telt er weer één bij', d.geteld);
}

// --- 7. geparkeerde en stilstaande auto's tellen niet (#1347) ---------------------------------
for (const [naam, extra, v] of [
  ['geparkeerde auto (parked)', { parked: true }, 0],
  ['geparkeerde auto (parkSlot)', { parkSlot: { x: 1, y: 2 } }, 0],
  ['stilstaande auto', {}, 0],
  ['geparkeerde auto met rolsnelheid', { parked: true }, 0.3],
]) {
  const d = makeDetectie();
  const pv = car('pv', 0, 0, 50 / 3.6);
  const o = car('o', 30, 3.4, v, extra);
  const w = { time: 0, vehicles: [pv, o] };
  drive(d, w, pv, o, 4, (t, a) => { a.x = (50 / 3.6) * t; });
  ok(d.geteld === 0 && d.kandidaten === 0, `${naam} geeft geen rakelings`, d.geteld);
}
{
  // een rijdende auto op dezelfde plek telt wel
  const d = makeDetectie();
  const pv = car('pv', 0, 0, 50 / 3.6);
  const o = car('o', 9, 3.4, 40 / 3.6);
  const w = { time: 0, vehicles: [pv, o] };
  drive(d, w, pv, o, 14, (t, a, b) => { a.x = (50 / 3.6) * t; b.x = 9 + (40 / 3.6) * t; });
  ok(d.geteld === 1, 'een rijdende auto geeft wel rakelings', d.geteld);
}
ok(/countsForNearMiss\(o\)/.test(SRC), 'de regels filteren met countsForNearMiss');
ok(/driveFeelNear\(driveFeel/.test(TRACKER) && !/const nearCand/.test(TRACKER), 'de tracker gebruikt de gedeelde regels, geen eigen kopie');
ok(/pv\.coopBestuurder > 0/.test(TRACKER), 'wie meerijdt bij een gast krijgt diens bonus niet');

// --- 8. bonus, botsing en reeks -------------------------------------------------------------
{
  const d = makeDetectie();
  const pv = car('pv', 0, 0, 50 / 3.6);
  const o = car('o', 9, 2.9, 40 / 3.6); // 1,1 m vrije ruimte: binnen de 1,2 m van de bonus
  const w = { time: 0, vehicles: [pv, o] };
  drive(d, w, pv, o, 14, (t, a, b) => { a.x = (50 / 3.6) * t; b.x = 9 + (40 / 3.6) * t; });
  ok(d.bonus >= 5 && d.bonus <= 15 && d.reeks === 1, 'een rakelings in de rijrichting betaalt €5 tot €15', d.bonus);
  ok(nearText(7, 1) === '+€7 Rakelings' && nearText(14, 2) === '+€14 Rakelings x2', 'de chiptekst');
}
{
  // een botsing met dezelfde auto vlak na de kandidaat: geen rakelings
  const d = makeDetectie();
  const pv = car('pv', 0, 0, 50 / 3.6);
  const o = car('o', 9, 3.4, 40 / 3.6);
  const w = { time: 0, vehicles: [pv, o] };
  let geraakt = false;
  drive(d, w, pv, o, 14, (t, a, b) => {
    a.x = (50 / 3.6) * t; b.x = 9 + (40 / 3.6) * t;
    if (!geraakt && d.kandidaten === 1) { geraakt = true; driveFeelHit(d.st, 'o', t); }
  });
  ok(geraakt && d.geteld === 0, 'na een botsing met die auto telt de pass niet', d.geteld);
}
{
  // twee bestuurders (de gastheer en een gast) langs dezelfde auto: elk zijn eigen telling en afkoeling
  const a = makeDetectie(), b = makeDetectie();
  const pa = car('pa', 0, 0, 50 / 3.6), pb = car('pb', -30, 0, 50 / 3.6);
  const o = car('o', 9, 2.9, 40 / 3.6);
  const w = { time: 0, vehicles: [pa, pb, o] };
  const dt = 1 / 60;
  for (let i = 1; i <= 30 * 60; i++) {
    w.time = i * dt;
    pa.x = (50 / 3.6) * w.time; pb.x = -30 + (50 / 3.6) * w.time; o.x = 9 + (40 / 3.6) * w.time;
    a.step(w, pa); b.step(w, pb);
  }
  ok(a.geteld === 1 && b.geteld === 1 && a.bonus > 0 && b.bonus > 0, 'twee bestuurders krijgen elk hun eigen rakelings', `${a.geteld}/${b.geteld}`);
}

// --- 9. de sprongbonus -----------------------------------------------------------------------
{
  const st = makeDriveFeel();
  const pv = car('pv', 0, 0, 20, { airborne: false });
  ok(driveFeelJump(st, 0, pv) === null, 'op de grond: niets');
  pv.airborne = true; driveFeelJump(st, 1, pv);
  pv.x = 24; pv.airborne = false;
  const j = driveFeelJump(st, 2.2, pv);
  ok(j && j.bonus === 13 && Math.round(j.dist) === 24, 'een sprong van 24 m in 1,2 s betaalt €13', JSON.stringify(j));
  ok(jumpText(13, 24.2) === '+€13 Sprong van 24 m', 'de chiptekst van de sprong');
  pv.airborne = true; driveFeelJump(st, 3, pv); pv.x = 60; pv.airborne = false;
  ok(driveFeelJump(st, 4, pv) === null, 'stuiteren binnen de afkoeling betaalt niet');
  ok(driveFeelJump(st, 5, null) === null, 'uitgestapt: niets');
}

console.log(`rakelings_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
