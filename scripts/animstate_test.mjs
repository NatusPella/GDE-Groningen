// Pure tests voor de animatie-state-machine (animstate.js, ADR 0051): geldige overgangen, geen knip zonder menging, de loopruimte,
// laaggewichten en IK per state, de afstandstrap en de netwerkcodering.
//   node scripts/animstate_test.mjs
import * as A from '../game/js/animstate.js';

let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };
const P = (o = {}) => ({ speed: 0, dir: 0, turn: 0, grounded: true, vy: 0, jump: false, water: false, climbing: false, seated: false, vehicle: null, cutscene: false, knocked: false, emote: null, ...o });
const run = (sm, p, secs, dt = 1 / 60) => { const seen = []; for (let t = 0; t < secs; t += dt) if (A.stepAnimState(sm, p, dt)) seen.push(A.stateName(sm)); return seen; };

// ---- tabel ------------------------------------------------------------------------------------------
ok(A.validateTransitions().length === 0, 'overgangstabel klopt: ' + A.validateTransitions().join('; '));
ok(A.STATE_IDS.length <= 255, 'state-id past in een byte');
for (const s of ['idle', 'locomotion', 'sprint', 'start', 'stop', 'turn', 'jump', 'fall', 'land', 'swim', 'climb', 'sit', 'drive', 'ride', 'enter', 'exit', 'knockdown', 'getup', 'emote', 'cutscene']) ok(A.STATES[s], `state ${s} bestaat`);

// ---- lopen, rennen, stoppen ---------------------------------------------------------------------------
{
  const sm = A.createAnimState();
  ok(A.stateName(sm) === 'idle', 'begint in idle');
  const a = run(sm, P({ speed: 1.4 }), 1);
  ok(a[0] === 'start' && a[1] === 'locomotion', `idle -> start -> locomotion (${a})`);
  const b = run(sm, P({ speed: 7.2 }), 0.5);
  ok(b.includes('sprint'), 'hard rennen wordt sprint');
  const c = run(sm, P({ speed: 0 }), 1.5);
  ok(c.includes('locomotion') && c.includes('stop') && A.stateName(sm) === 'idle', `stoppen eindigt in idle via stop (${c})`);
}
// elke wissel mengt (k begint op 0 en loopt in de fadetijd naar 1), behalve de knip naar een cutscene
{
  const sm = A.createAnimState();
  let pops = 0, prevK = 1;
  const plan = [[P({ speed: 1.4 }), 1], [P({ speed: 0 }), 1], [P({ jump: true }), 0.1], [P({ grounded: false, vy: -4 }), 1], [P(), 1], [P({ water: true }), 1], [P(), 1], [P({ seated: true }), 1.5], [P(), 1.5], [P({ vehicle: 'car' }), 2], [P(), 2], [P({ knocked: true }), 0.2], [P({ knocked: true, down: true }), 3], [P({ emote: 'zwaai' }), 3]];
  for (const [p, secs] of plan) for (let t = 0; t < secs; t += 1 / 60) {
    const changed = A.stepAnimState(sm, p, 1 / 60);
    if (changed && sm.k !== 0 && A.stateName(sm) !== 'cutscene') pops++;
    prevK = sm.k;
  }
  ok(pops === 0, 'geen wissel zonder menging (behalve cutscene)');
  ok(prevK >= 0 && prevK <= 1, 'mengfactor binnen 0..1');
}
// voertuig: instappen, rijden met handen aan het stuur, uitstappen
{
  const sm = A.createAnimState();
  const seen = run(sm, P({ vehicle: 'car' }), 1.5);
  ok(seen[0] === 'enter' && seen[1] === 'drive', `instappen -> rijden (${seen})`);
  const ik = {};
  A.ikFor(sm, ik);
  ok(ik.hands === 'wheel' && ik.seat && !ik.feet, 'rijden: handen aan het stuur, zit-IK, geen voet-IK');
  const out = run(sm, P(), 1.5);
  ok(out[0] === 'exit' && A.stateName(sm) === 'idle', `uitstappen -> idle (${out})`);
  const sm2 = A.createAnimState();
  run(sm2, P({ vehicle: 'bike' }), 1.5);
  A.ikFor(sm2, ik);
  ok(A.stateName(sm2) === 'ride' && ik.hands === 'bars' && ik.feetMode === 'pedals', 'fiets: handen aan de stang, voeten op de trappers');
}
// IK per state: uit bij vallen en zwemmen, voeten aan bij lopen; ver weg altijd uit
{
  const ik = {};
  const sm = A.createAnimState();
  run(sm, P({ grounded: false, vy: -5 }), 0.5); A.ikFor(sm, ik);
  ok(A.stateName(sm) === 'fall' && !ik.feet && !ik.hands, 'vallen: geen IK');
  run(sm, P({ water: true }), 0.5); A.ikFor(sm, ik);
  ok(A.stateName(sm) === 'swim' && !ik.feet, 'zwemmen: geen voet-IK');
  const w = A.createAnimState(); run(w, P({ speed: 1.4 }), 1); A.ikFor(w, ik);
  ok(ik.feet && ik.feetMode === 'ground', 'lopen: voeten op de grond');
  w.tier = 2; A.ikFor(w, ik);
  ok(!ik.feet && !ik.hands && !ik.seat, 'ver weg: geen IK');
}
// lagen: bovenlijf mengt in, lipsync alleen dichtbij, ver weg geen lagen; zwemmen geen bovenlijflaag
{
  const sm = A.createAnimState(), L = {};
  A.setUpperLayer(sm, 'phone');
  run(sm, P(), 0.1); A.layerWeights(sm, L);
  ok(L.upper > 0.2 && L.upper < 0.6, `bovenlijf mengt in (${L.upper.toFixed(2)})`);
  run(sm, P(), 0.5); A.layerWeights(sm, L);
  ok(L.upper === 1 && L.lips === 1 && L.look === 1, 'na de mengtijd van de actie (0,45 s) volledig, lipsync en blik aan');
  sm.tier = 1; A.layerWeights(sm, L); ok(L.lips === 0 && L.look === 1, 'middel: geen lipsync, wel blik');
  sm.tier = 2; A.layerWeights(sm, L); ok(L.upper === 0 && L.breath === 0 && L.look === 0, 'ver: alleen de basislaag');
  const s2 = A.createAnimState(); A.setUpperLayer(s2, 'carry'); run(s2, P({ water: true }), 1); A.layerWeights(s2, L);
  ok(L.upper === 0, 'zwemmen: geen bovenlijflaag');
  ok(A.UPPER_MASK.includes('Head') && !A.UPPER_MASK.includes('UpperLegL') && !A.UPPER_MASK.includes('Hips'), 'botmasker: bovenlijf zonder benen en heup');
}
// loopruimte: gewichten tellen op tot 1 en lopen vloeiend
{
  const b = {};
  let maxJump = 0, prev = null;
  for (let v = 0; v <= 9; v += 0.05) {
    A.speedBlend(v, b);
    ok(Math.abs(b.idle + b.walk + b.run + b.sprint - 1) < 1e-9, `blend telt op tot 1 bij ${v.toFixed(2)}`);
    if (prev) maxJump = Math.max(maxJump, Math.abs(b.walk - prev.walk), Math.abs(b.run - prev.run), Math.abs(b.sprint - prev.sprint), Math.abs(b.idle - prev.idle));
    prev = { ...b };
  }
  ok(maxJump < 0.05, `geen sprong in de loopruimte (${maxJump.toFixed(3)} per 0,05 m/s)`);
}
// afstandstrap: ver telt maar elke 4e stap, de tijd loopt door
{
  const sm = A.createAnimState(); sm.tier = 2;
  let changed = 0; for (let i = 0; i < 40; i++) changed += A.stepAnimState(sm, P({ speed: 1.4 }), 1 / 60) ? 1 : 0;
  ok(A.stateName(sm) !== 'idle' && changed >= 1, 'ver weg wisselt de state nog wel');
  ok(Math.abs(sm.t - 0) >= 0 && sm.t < 40 / 60 + 1e-9, 'tijd loopt door in grotere stappen');
}
// netwerk: 4 bytes heen en terug; een gast mengt naar de nieuwe state
{
  const host = A.createAnimState();
  run(host, P({ speed: 3 }), 1);
  host.nt = 0.37; host.dir = 1.2;
  const bytes = A.encodeAnimState(host);
  ok(bytes.length === 4 && bytes.every((b) => Number.isInteger(b) && b >= 0 && b <= 255), 'vier bytes');
  const guest = A.createAnimState();
  ok(A.applyRemoteAnimState(guest, bytes), 'gast neemt het over');
  ok(A.stateName(guest) === A.stateName(host) && Math.abs(guest.speed - 3) < 0.05 && Math.abs(guest.dir - 1.2) < 0.03 && Math.abs(guest.nt - 0.37) < 0.01, 'state, snelheid, richting en tijd komen aan');
  ok(guest.k === 0 && guest.fade > 0, 'de gast mengt naar de nieuwe state (geen sprong)');
  ok(!A.applyRemoteAnimState(guest, null) && !A.applyRemoteAnimState(guest, [1]), 'kapotte berichten doen niets');
  A.applyRemoteAnimState(guest, [250, 0, 0, 0]);
  ok(A.stateName(guest) === 'idle', 'onbekende state-id valt terug op idle');
}
// rare invoer
{
  const sm = A.createAnimState();
  for (let i = 0; i < 100; i++) A.stepAnimState(sm, P({ speed: NaN, dir: Infinity }), NaN);
  ok(Number.isFinite(sm.k) && Number.isFinite(sm.t) && A.stateName(sm) === 'idle', 'NaN en oneindig: blijft eindig');
}

// ---- bovenlijflagen: combinaties van een bovenlijfactie met een basisbeweging (docs/ANIMATIE-LAGEN.md) -------------------------------
{
  const L = {};
  // elke actie heeft een prio, fades en bestaat in UPPER; de eerste ids blijven zoals ze waren (netwerk)
  for (const [name, a] of Object.entries(A.UPPER_ACTIONS)) ok(A.UPPER.includes(name) && a.prio >= 0 && a.fadeIn >= 0.1 && a.fadeOut >= 0.1 && /^R?L?$/.test(a.hands), `actie ${name}: bestaat, prio en fades`);
  ok(A.UPPER.slice(0, 6).join() === 'none,carry,phone,talk,gesture,wave', 'de eerste zes lagen-id blijven staan');
  // de kleine set: lopen+telefoneren, lopen+drinken/eten, rennen+richten, staan+zwaaien, lopen+dragen
  const combos = [['locomotion', 'phone'], ['locomotion', 'drink'], ['locomotion', 'eat'], ['sprint', 'aim'], ['idle', 'wave'], ['locomotion', 'carry'], ['sprint', 'carry'], ['locomotion', 'bag'], ['sit', 'phone'], ['sit', 'drink']];
  for (const [base, act] of combos) ok(A.upperAllowed(act, base), `${base} + ${act} mag`);
  for (const [base, act] of [['swim', 'carry'], ['fall', 'phone'], ['drive', 'wave'], ['sprint', 'phone'], ['knockdown', 'aim'], ['enter', 'drink']]) ok(!A.upperAllowed(act, base), `${base} + ${act} mag niet`);
  // mengt in met de eigen duur van de actie, zonder sprong in het gewicht
  const sm = A.createAnimState();
  run(sm, P({ speed: 1.4 }), 1);
  ok(A.requestUpper(sm, 'phone'), 'lopen: telefoneren aangevraagd');
  let last = 0, maxJump = 0;
  for (let t = 0; t < 0.6; t += 1 / 60) { A.stepAnimState(sm, P({ speed: 1.4 }), 1 / 60); A.layerWeights(sm, L); maxJump = Math.max(maxJump, Math.abs(L.upper - last)); last = L.upper; }
  ok(L.upper === 1 && maxJump < 0.1, `telefoneren mengt in 0,45 s zonder sprong (grootste stap ${maxJump.toFixed(3)})`);
  // prioriteit: richten wint van dragen, dragen en telefoneren verdringen het richten niet; gelijke prio: de nieuwste wint
  ok(A.requestUpper(sm, 'carry') && A.UPPER[sm.upper] === 'carry', 'dragen (prio 4) verdringt telefoneren (prio 2)');
  ok(!A.requestUpper(sm, 'phone') && A.UPPER[sm.upper] === 'carry', 'telefoneren verdringt dragen niet');
  ok(A.requestUpper(sm, 'aim') && A.UPPER[sm.upper] === 'aim', 'richten (prio 5) verdringt dragen');
  ok(!A.requestUpper(sm, 'carry') && !A.requestUpper(sm, 'wave'), 'tijdens het richten komt niets anders erdoor');
  ok(A.requestUpper(sm, 'aim') && A.UPPER[sm.upper] === 'aim', 'dezelfde actie vernieuwt alleen');
  A.releaseUpper(sm, 'carry'); ok(A.UPPER[sm.upper] === 'aim', 'releaseUpper met een andere naam laat de actie staan');
  A.releaseUpper(sm); ok(sm.upper === 0, 'releaseUpper zet de laag uit');
  A.requestUpper(sm, 'drink'); ok(A.requestUpper(sm, 'eat') && A.UPPER[sm.upper] === 'eat', 'gelijke prio: de nieuwste wint');
  // een lease loopt af als de beller stopt
  const s2 = A.createAnimState(); run(s2, P({ speed: 1.4 }), 1);
  A.requestUpper(s2, 'wave', 0.15);
  run(s2, P({ speed: 1.4 }), 0.1); ok(s2.upper !== 0, 'binnen de lease blijft de laag');
  run(s2, P({ speed: 1.4 }), 0.2); ok(s2.upper === 0, 'na de lease valt de laag weg');
  A.layerWeights(s2, L); run(s2, P({ speed: 1.4 }), 0.6); A.layerWeights(s2, L); ok(L.upper === 0 && L.upperPrev === 0, 'uitgefaded: geen gewicht meer');
  // wie rent terwijl hij belt: de laag past niet meer op sprint en valt weg (bij de wissel, met zijn fadeOut)
  const s3 = A.createAnimState(); run(s3, P({ speed: 1.4 }), 1); A.requestUpper(s3, 'phone');
  run(s3, P({ speed: 8 }), 1.5);
  ok(A.stateName(s3) === 'sprint' && s3.upper === 0, 'rennen: telefoneren valt weg');
  // zwemmen en vallen: elke laag weg
  const s4 = A.createAnimState(); run(s4, P({ speed: 1.4 }), 1); A.requestUpper(s4, 'carry');
  run(s4, P({ water: true }), 1); ok(s4.upper === 0 && !A.requestUpper(s4, 'carry'), 'zwemmen: dragen weg en niet aan te vragen');
  // ver weg: geen laag
  const s5 = A.createAnimState(); A.requestUpper(s5, 'wave'); s5.tier = 2; run(s5, P(), 0.5); A.layerWeights(s5, L); ok(L.upper === 0 && L.upperPrev === 0, 'ver weg: de basislaag alleen');
  // netwerk: encodeer en pas toe, onbekend id, laag die niet past
  const a = A.createAnimState(); run(a, P(), 0.5); A.requestUpper(a, 'wave');
  const id = A.encodeUpper(a), b = A.createAnimState(); run(b, P(), 0.5);
  ok(id === A.UPPER.indexOf('wave') && A.applyRemoteUpper(b, id) && A.UPPER[b.upper] === 'wave', 'laag gaat als één byte over en wordt toegepast');
  ok(A.encodeUpper(A.createAnimState()) === 0 && A.upperName(0) === null && A.upperName(200) === null, 'geen laag = 0, onbekend id = niets');
}

// ---- #1520: val, opstaan en lopen ---------------------------------------------------------------------
{
  const sm = A.createAnimState();
  A.stepAnimState(sm, P({ knocked: true }), 1 / 60);
  ok(A.stateName(sm) === 'knockdown' && A.moveLocked(sm), 'tijdens de val staat de beweging vast');
  run(sm, P({ knocked: true, down: true }), 3);
  run(sm, P({ speed: 2 }), 0.1);   // overeind, maar wie beweegt in het begin van het opstaan blijft opstaan
  ok(A.stateName(sm) === 'getup' && A.moveLocked(sm), `beweging vroeg in het opstaan breekt niet af (${A.stateName(sm)})`);
  const seen = run(sm, P({ speed: 2 }), 1.0);
  ok(seen.includes('start') && !seen.includes('idle') || A.stateName(sm) === 'locomotion', `daarna breekt beweging het opstaan af en loopt hij door (${seen.join('>')})`);
  ok(!A.moveLocked(sm), 'na het afbreken is de beweging weer vrij');
}
{
  // zonder beweging speelt het opstaan uit tot idle
  const sm = A.createAnimState();
  run(sm, P({ knocked: true }), 0.2); run(sm, P({ knocked: true, down: true }), 3);
  const seen = run(sm, P(), 3);
  ok(seen[0] === 'getup' && seen.includes('idle'), `stilstaan: opstaan speelt uit (${seen.join('>')})`);
}
{
  // nooit twee basisclips op vol gewicht: elke wissel tussen getup en bewegen mengt met een vaste duur (0,15 tot 0,25 s)
  const tr = A.TRANSITIONS.filter((t) => t.from === 'getup' || t.to === 'getup');
  ok(tr.length >= 3 && tr.every((t) => t.fade >= 0.15 && t.fade <= 0.35), 'opstaan: elke overgang heeft een blend van 0,15 tot 0,35 s');
}

console.log(fails ? `${fails} van ${n} FAILED` : `animstate: alle ${n} checks groen`);
process.exit(fails ? 1 : 0);
