// Stuntpunten: de regels en de telling van een stuntavond, puur (geen THREE, geen DOM; scripts/stuntscore_test.mjs).
// stuntavond.js leest hier alle getallen: één bron voor het getal en voor de simulatie in de test.
//
// Twee profielen:
//   legacy  H3 "Iets met de Grote Markt" (de Escapade): precies de oude telling (sloop wat je kunt, een reeks van x5).
//   m01     M01 "Nul krassen, vijftienhonderd punten" (Berends bakkie): precies rijden. Parasols en kliko's zijn zachte
//           rekwisieten: er langs scheren (slalom) levert het meest op, er licht doorheen rijden ook, en geen van beide
//           kost een kras. Een harde klap (muur, auto, paal) of een mens raken kost punten en de reeks, geen missie.
// De moeilijkheid (ontspannen/standaard/uitdagend) komt bovenop het profiel via byLevel, het doel via difficulty.js.

const LEGACY = Object.freeze({
  name: 'legacy',
  comboWindowS: 4,
  comboMax: 5,
  reachShare: 0.55,       // het doel vraagt nooit meer dan dit deel van wat het plein bevat
  counts: null,           // aantal per soort: de standaard van stuntavond.js
  breakPts: null,         // punten per soort bij omverrijden: de standaard van stuntavond.js
  slalom: null,
  drift: { pts: 40, everyS: 0.5, cap: Infinity, combo: true },
  nearMiss: { pts: 50, cap: Infinity, combo: true },
  flock: 150,
  spray: 400,
  cityScale: 1,
  scratch: null,
  person: null,
  byLevel: {},
  brief: null,
});

const M01 = Object.freeze({
  name: 'm01',
  comboWindowS: 2.5,
  comboMax: 3,
  reachShare: 0.7,
  counts: { parasol: 14, kliko: 14, stoepbord: 10, chair: 16, table: 10 },
  // licht doorrijden: de rekwisiet valt om, kost geen kras, levert de helft van een schone slalom
  breakPts: { parasol: 40, kliko: 30, stoepbord: 20, chair: 14, table: 24 },
  // schoon langs scheren: tussen min en max meter van het midden, zonder aan te raken
  slalom: { minM: 1.5, maxM: 2.7, minSpeed: 4, pts: { parasol: 80, kliko: 60, stoepbord: 40, chair: 28, table: 48 } },
  drift: { pts: 15, everyS: 0.75, cap: 240, combo: false },
  nearMiss: { pts: 25, cap: 100, combo: false },
  flock: 100,
  spray: 250,
  cityScale: 0.4,
  // een kras: de bakkie verliest minstens minHp aan gezondheid; een glijdende klap telt als één kras
  scratch: { minHp: 1, cooldownS: 1.5, penalty: 75, loseCombo: true },
  // een mens raken (zelfde plaats als in het verhaal: "mensen kosten je punten"); nooit meer dan cap per avond
  person: { penalty: 75, cooldownS: 1.5, cap: 225, loseCombo: true },
  byLevel: {
    ontspannen: { penaltyScale: 0.5, comboWindowS: 3.5 },
    standaard: {},
    uitdagend: { penaltyScale: 1.25 },
  },
  brief: {
    kop: 'Zonder krassen',
    tekst: 'Scheer langs parasols en kliko\'s: dat levert het meest op. Er licht doorheen mag ook.',
    voet: 'Een klap of een mens kost punten en je reeks. Berend telt mee.',
  },
});

export const STUNT_PROFILES = Object.freeze({ legacy: LEGACY, m01: M01 });

// De regels voor dit profiel en niveau: byLevel legt er alleen overheen wat afwijkt (penaltyScale, comboWindowS).
export function rulesFor(profile = 'legacy', level = 'standaard') {
  const base = STUNT_PROFILES[profile] || LEGACY;
  const over = (base.byLevel && base.byLevel[level]) || {};
  return { ...base, comboWindowS: over.comboWindowS ?? base.comboWindowS, penaltyScale: over.penaltyScale ?? 1 };
}

export const newStuntScore = () => ({
  score: 0, combo: 1, lastAt: -99, events: 0,
  drift: 0, driftTotal: 0, nearTotal: 0,
  scratches: 0, personHits: 0, lost: 0, lostPersons: 0, lastPen: {},
});

// Punten erbij. combo:false is een vast bedrag zonder reeks (drift, rakelings); anders telt de reeks mee en loopt hij op.
export function addScore(S, rules, now, pts, { combo = true } = {}) {
  let got;
  if (combo) {
    S.combo = now - S.lastAt < rules.comboWindowS ? Math.min(rules.comboMax, S.combo + 1) : 1;
    S.lastAt = now;
    got = Math.round(pts * S.combo);
  } else got = Math.round(pts);
  S.score += got;
  S.events++;
  return got;
}

// De reeks loopt na comboWindowS vanzelf af: wat de speler op de teller ziet (0 tot 1).
export const comboLeft = (S, rules, now) => Math.max(0, 1 - (now - S.lastAt) / rules.comboWindowS);
// De reeks zoals de speler hem ziet: na het reeksvenster x1 (S.combo zelf valt pas bij de volgende punten terug). Het stuntpaneel en de
// doelregel lezen allebei deze waarde, zodat er nooit "reeks x3" boven en "reeks x1" ernaast staat (kwaliteitsronde 0.70, M01).
export const shownCombo = (S, rules, now) => (S.combo > 1 && comboLeft(S, rules, now) > 0 ? S.combo : 1);

function penalize(S, rules, now, spec, kind) {
  if (!spec) return 0;
  if (now - (S.lastPen[kind] ?? -99) < spec.cooldownS) return 0;
  S.lastPen[kind] = now;
  let lost = Math.round(spec.penalty * (rules.penaltyScale ?? 1));
  if (spec.cap != null) lost = Math.min(lost, Math.max(0, Math.round(spec.cap * (rules.penaltyScale ?? 1)) - S.lostPersons));
  lost = Math.min(lost, S.score);
  S.score -= lost;
  S.lost += lost;
  if (kind === 'person') S.lostPersons += lost;
  if (spec.loseCombo) { S.combo = 1; S.lastAt = -99; }
  return lost;
}

// Een kras: hpDrop is wat de bakkie sinds vorig beeld aan gezondheid verloor. Geeft de verloren punten, of null als het geen kras is.
export function scratchHit(S, rules, now, hpDrop) {
  if (!rules.scratch || !(hpDrop >= rules.scratch.minHp)) return null;
  const before = S.lastPen.scratch ?? -99;
  const lost = penalize(S, rules, now, rules.scratch, 'scratch');
  if (S.lastPen.scratch === before) return null; // binnen de afkoeltijd: dezelfde klap
  S.scratches++;
  return lost;
}

// Een mens geraakt. Zelfde vorm: de verloren punten, of null binnen de afkoeltijd.
export function personHit(S, rules, now) {
  if (!rules.person) return null;
  const before = S.lastPen.person ?? -99;
  const lost = penalize(S, rules, now, rules.person, 'person');
  if (S.lastPen.person === before) return null;
  S.personHits++;
  return lost;
}

// Drift: een vast bedrag per everyS seconden glijden, hoogstens cap per avond. Geeft de punten (0 als er niets viel).
export function driftTick(S, rules, now, dt, drifting) {
  if (!drifting) { S.drift = 0; return 0; }
  S.drift += dt;
  if (S.drift <= rules.drift.everyS) return 0;
  S.drift = 0;
  if (S.driftTotal >= rules.drift.cap) return 0;
  const pts = Math.min(rules.drift.pts, rules.drift.cap - S.driftTotal);
  S.driftTotal += pts;
  return addScore(S, rules, now, pts, { combo: rules.drift.combo });
}

// Rakelings langs een mens zonder aan te raken.
export function nearMissPoints(S, rules, now) {
  if (S.nearTotal >= rules.nearMiss.cap) return 0;
  const pts = Math.min(rules.nearMiss.pts, rules.nearMiss.cap - S.nearTotal);
  S.nearTotal += pts;
  return addScore(S, rules, now, pts, { combo: rules.nearMiss.combo });
}

// Slalom: punten voor een schone doorgang langs een rekwisiet (afstand tot het midden, de laagste die je haalde).
// De slalomstand per rijder (Samen spelen, #525): wat rijder A al zag of passeerde, sluit de doorgang van rijder B niet af (AI-review 30-11).
// `slalom` is een WeakMap rijder (het voertuig) -> { seen: prop -> kortste afstand, passed: Set }. Geeft de kortste afstand zodra deze rijder de
// doorgang achter zich heeft (verder weg dan seenM nadat hij binnen seenM kwam), anders null.
export function slalomStap(slalom, rijder, prop, d, seenM = 3.4) {
  let s = slalom.get(rijder);
  if (!s) { s = { seen: new Map(), passed: new Set() }; slalom.set(rijder, s); }
  if (s.passed.has(prop)) return null;
  if (d < seenM) { const m = s.seen.get(prop); if (m === undefined || d < m) s.seen.set(prop, d); return null; }
  if (!s.seen.has(prop)) return null;
  const min = s.seen.get(prop);
  s.seen.delete(prop); s.passed.add(prop);
  return min;
}

export function slalomPoints(rules, kind, minDist, speed) {
  const s = rules.slalom;
  if (!s || !s.pts[kind] || speed < s.minSpeed || minDist < s.minM || minDist > s.maxM) return 0;
  return s.pts[kind];
}

// Wat het plein in totaal kan opleveren (per rekwisiet het hoogste van schoon langs of doorheen), voor het doel.
export function availablePoints(rules, counts, kindPts) {
  let n = 0;
  for (const [kind, c] of Object.entries(counts)) {
    const brk = (rules.breakPts && rules.breakPts[kind]) ?? kindPts[kind] ?? 0;
    const sl = (rules.slalom && rules.slalom.pts[kind]) || 0;
    n += c * Math.max(brk, sl);
  }
  return n;
}
