// Stoplichtsprint (#1155, pakket 2): drag over 400 m recht, tegen één rivaal, op de handbak van gearbox.js. Pure regels, geen DOM,
// geen wereld: de activiteit (route, lichten, camera) hangt hieraan. Een tik per frame met { dt, throttle, s (m vanaf de lijn),
// shiftLight }. Reactietijd telt vanaf groen tot gas; gas voor groen is een valse start (+1 s). Een schakeling met het schakellicht
// aan (gb.shiftLight) is perfect: -0,1 s per perfecte wissel, hoogstens drie. De rivaal rijdt een vaste tijd die met het tuning-
// niveau van de speler meegroeit, zodat opvoeren iets oplevert. Samen spelen: twee spelers rijden naast elkaar elk in de eigen auto
// (wedstrijdlaag, iedereen mag starten, beloning per plek in ieders eigen geld); zonder gast is de rivaal een computerrijder.
// Test: scripts/stoplichtsprint_test.mjs.

export const SPRINT = { length: 400, ambers: 3, amberGap: 0.6, falseStart: 1, perfectBonus: 0.1, perfectMax: 3, rivalBase: 17.4, rivalPerLevel: 0.45, rivalMin: 12.5, giveUp: 40 };

export const rivalTime = (level) => Math.max(SPRINT.rivalMin, SPRINT.rivalBase - SPRINT.rivalPerLevel * Math.max(0, Number(level) || 0));
// Waar de rivaal na t seconden is: constante versnelling over de hele afstand, na zijn eigen reactie van 0,25 s.
export function rivalAt(level, t) {
  const T = rivalTime(level), tt = Math.max(0, t - 0.25);
  return Math.min(SPRINT.length, 0.5 * (2 * SPRINT.length / (T * T)) * tt * tt);
}

export function createSprint(level = 0) {
  return { level, phase: 'lichten', t: 0, lights: 0, tGreen: null, reaction: null, falseStart: false, perfect: 0, shifts: 0, time: null, rival: null, rivalDone: null, result: null };
}

export function sprintShift(d, shiftLight) {
  if (!d || d.phase !== 'bezig') return;
  d.shifts++;
  if (shiftLight && d.perfect < SPRINT.perfectMax) d.perfect++;
}

export function stepSprint(d, { dt = 0, throttle = 0, s = 0 } = {}) {
  if (!d || d.phase === 'klaar') return d;
  d.t += dt;
  if (d.phase === 'lichten') {
    d.lights = Math.min(SPRINT.ambers, Math.floor(d.t / SPRINT.amberGap));
    if (d.lights >= SPRINT.ambers && d.t >= SPRINT.ambers * SPRINT.amberGap + 0.4) { d.phase = 'groen'; d.tGreen = d.t; }
    else if (throttle > 0.5 && s > 1) d.falseStart = true; // te vroeg weg: telt +1 s
    return d;
  }
  const since = d.t - d.tGreen;
  if (d.phase === 'groen') {
    if (throttle > 0.1 || s > 0.5) { d.reaction = Math.max(0, since); d.phase = 'bezig'; } else return d;
  }
  if (d.phase === 'bezig') {
    d.rival = rivalAt(d.level, since);
    if (d.rivalDone == null && d.rival >= SPRINT.length) d.rivalDone = rivalTime(d.level) + 0.25;
    if (s >= SPRINT.length) {
      const raw = since;
      d.time = Math.max(0, raw + (d.falseStart ? SPRINT.falseStart : 0) - d.perfect * SPRINT.perfectBonus);
      d.phase = 'klaar';
      d.result = sprintUitslag(d);
    } else if (since > SPRINT.giveUp) { d.phase = 'klaar'; d.result = { won: false, time: null, reaction: d.reaction, perfect: d.perfect, margin: null, falseStart: d.falseStart }; }
  }
  return d;
}

export function sprintUitslag(d) {
  const rival = d.rivalDone != null ? d.rivalDone : rivalTime(d.level) + 0.25;
  return { won: d.time < rival, time: d.time, rival, margin: rival - d.time, reaction: d.reaction, perfect: d.perfect, falseStart: d.falseStart };
}

// Prijzengeld: een basis per winst, met een bonus voor een scherpe reactie (onder 0,3 s) en voor perfecte wissels; geen valse start.
export function sprintPrijs(res) {
  if (!res || !res.won) return 0;
  const base = 120, reactie = res.reaction != null && res.reaction < 0.3 ? 30 : 0;
  return base + reactie + 15 * (res.perfect || 0) - (res.falseStart ? 40 : 0);
}
