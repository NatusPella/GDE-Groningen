// Haptiekmix van de controller (melding 29-11: 'de controller trilt enorm bij de heli-missie'): de echte haptics.js met een
// gemockte gamepad over een heli-missie, vergeleken met auto, boot en vliegtuig. node scripts/haptics_mix_test.mjs
import { hapticFrame, makeHapticState, hapticScale, makeRumbleDriver, driveRumble, rumbleEvent, stopRumble, stopHaptic, playHaptic, eventProfile, RUMBLE_CAP, RUMBLE_GAP_MS } from '../game/js/haptics.js';

let bad = 0;
const check = (name, ok, info = '') => { if (!ok) { bad++; console.log('FAIL', name, info); } };

// gemockte gamepad met een virtuele klok; een nieuw effect vervangt het vorige
function mockPad(clock) {
  const log = [];
  const pad = {
    vibrationActuator: {
      type: 'dual-rumble',
      playEffect: (t, p) => { log.push({ at: clock.t, s: p.strongMagnitude, w: p.weakMagnitude, ms: p.duration, kind: 'play' }); return Promise.resolve(); },
      reset: () => { log.push({ at: clock.t, kind: 'stop' }); return Promise.resolve(); },
    },
  };
  return { pad, log };
}
function stats(log, totalMs) {
  const plays = log.filter((e) => e.kind === 'play');
  let cur = null, sSum = 0, wSum = 0, sMax = 0, wMax = 0, overlap = 0, i = 0;
  for (let t = 0; t < totalMs; t++) {
    while (i < log.length && log[i].at <= t) {
      if (log[i].kind === 'play') { if (cur && cur.until > log[i].at) overlap++; cur = { s: log[i].s, w: log[i].w, until: log[i].at + log[i].ms }; } else cur = null;
      i++;
    }
    if (cur && cur.until > t) { sSum += cur.s; wSum += cur.w; sMax = Math.max(sMax, cur.s); wMax = Math.max(wMax, cur.w); }
  }
  const gaps = plays.slice(1).map((e, k) => e.at - plays[k].at);
  return { callsPerSec: plays.length / (totalMs / 1000), sAvg: sSum / totalMs, wAvg: wSum / totalMs, sMax, wMax, overlap, minGap: gaps.length ? Math.min(...gaps) : Infinity, plays };
}

const base = { hp: 100, speed: 0, kind: '', ground: '', slip: 0, money: 0, wanted: 0, impact: null, melee: null, kickFov: 0, inVehicle: true, rotor: 1 };

// scenario's van 60 s op 60 fps
const scen = {
  // heli-missie: opstijgen, vliegen, 10 s onder vuur (schade elke 0,25 s), ster 3, geschut, harde landing, turbulentie
  heli: (i, st) => {
    const t = i / 60, sn = { ...base, kind: 'heli', speed: 25 + 8 * Math.sin(t * 0.7) + 3 * Math.sin(t * 9), rotor: Math.min(1, t / 3) };
    sn.hp = 100 - (t > 20 && t < 30 ? Math.floor((t - 20) / 0.25) * 2 : t >= 30 ? 20 : 0);
    sn.wanted = t > 10 ? 3 : 0;
    if (t > 40 && t < 45) sn.kickFov = (i % 6 < 3) ? 1.2 : 0;
    if (t >= 50) sn.impact = st.landing || (st.landing = { strength: 0.8, landing: true });
    return sn;
  },
  car: (i) => ({ ...base, kind: 'car', speed: 18 + 4 * Math.sin(i / 40), ground: 'gras', slip: i % 300 < 90 ? 0.6 : 0 }),
  boat: (i) => ({ ...base, kind: 'boat', speed: 12 + Math.sin(i / 50) }),
  plane: (i) => ({ ...base, kind: 'plane', speed: 45 + 5 * Math.sin(i / 70) }),
};

function run(name, { scale = 1, ms = 60000, legacy = false } = {}) {
  const clock = { t: 0 }, { pad, log } = mockPad(clock), st = makeHapticState(), d = makeRumbleDriver();
  const io = { play: (s, w, dur) => playHaptic(pad, s, w, dur), stop: () => stopHaptic(pad) };
  let legacyUntil = 0;
  for (let i = 0; i < ms * 0.06; i++) {
    clock.t = Math.round(i * 1000 / 60);
    const sn = scen[name](i, st);
    const o = hapticFrame(st, sn, 1 / 60, 1);
    if (!legacy) { driveRumble(d, o, 1 / 60, clock.t, scale, io); continue; }
    // oud gedrag: een winnaar per frame, de motor van de heli op vaste sterkte, en de poort 'nu < tot - ms/2'
    let s = o.strong, w = o.weak, dur = o.ms;
    if (!o.ev && o.name === 'motor' && sn.kind === 'heli') { s = 0.10; w = 0.16; dur = 110; }
    if (dur > 0 && !(clock.t < legacyUntil - dur * 0.5)) { playHaptic(pad, s * scale, w * scale, dur); legacyUntil = clock.t + dur; }
  }
  return stats(log, ms);
}

const fmt = (n) => n.toFixed(2);
const rows = {};
for (const k of ['heli', 'car', 'boat', 'plane']) {
  rows[k] = { nieuw: run(k), oud: run(k, { legacy: true }) };
  const { nieuw: n, oud: o } = rows[k];
  console.log(`${k.padEnd(6)} oud: ${fmt(o.callsPerSec)}/s sterk gem ${fmt(o.sAvg)} piek ${fmt(o.sMax)} zwak gem ${fmt(o.wAvg)} piek ${fmt(o.wMax)} overlap ${o.overlap}  |  nieuw: ${fmt(n.callsPerSec)}/s sterk gem ${fmt(n.sAvg)} piek ${fmt(n.sMax)} zwak gem ${fmt(n.wAvg)} piek ${fmt(n.wMax)} overlap ${n.overlap}`);
}
const H = rows.heli.nieuw, Ho = rows.heli.oud;
check('heli: hoogstens 1 effect per 100 ms', H.minGap >= RUMBLE_GAP_MS, H.minGap);
check('heli: hoogstens 10 aanroepen per seconde', H.callsPerSec <= 10.01, H.callsPerSec);
check('heli: piek onder de grens', H.sMax <= RUMBLE_CAP + 1e-9 && H.wMax <= RUMBLE_CAP + 1e-9, `${H.sMax}/${H.wMax}`);
check('heli: gemiddelde laag (zachte basis)', H.sAvg < 0.15 && H.wAvg < 0.2, `${H.sAvg}/${H.wAvg}`);
check('heli: minder aanroepen dan het oude gedrag', H.callsPerSec < Ho.callsPerSec, `${H.callsPerSec} vs ${Ho.callsPerSec}`);
check('heli: gemiddeld zachter dan het oude gedrag', H.sAvg + H.wAvg < Ho.sAvg + Ho.wAvg, `${H.sAvg + H.wAvg} vs ${Ho.sAvg + Ho.wAvg}`);
check('heli: minder gelijktijdige effecten', H.overlap < Ho.overlap, `${H.overlap} vs ${Ho.overlap}`);
for (const k of ['car', 'boat', 'plane']) check(`${k}: hoogstens 1 effect per 100 ms`, rows[k].nieuw.minGap >= RUMBLE_GAP_MS, rows[k].nieuw.minGap);

// de basis van een heli volgt de rotortoeren: weak tussen 0,05 en 0,15, ongeacht de snelheid
{
  const frame = (rotor, speed) => { const st = makeHapticState(); hapticFrame(st, { ...base, kind: 'heli', rotor, speed }, 1 / 60, 1); return { ...hapticFrame(st, { ...base, kind: 'heli', rotor, speed }, 1 / 60, 1) }; };
  const hi = frame(1, 0), lo = frame(0, 0);
  check('heli-basis: weak tussen 0,05 en 0,15', lo.weak >= 0.049 && hi.weak <= 0.151 && hi.weak > lo.weak, `${lo.weak} ${hi.weak}`);
  check('heli-basis: snelheid maakt niet uit', frame(1, 3).weak === hi.weak);
}

// stapeling: schade, klap en schot vlak achter elkaar geven geen rammel; de som blijft begrensd
{
  const clock = { t: 0 }, { pad, log } = mockPad(clock), d = makeRumbleDriver();
  const io = { play: (s, w, ms) => playHaptic(pad, s, w, ms), stop: () => stopHaptic(pad) };
  const hurt = eventProfile('hurt', 1, 1), imp = eventProfile('impact', 1, 1), shot = eventProfile('shot', 1, 1);
  const o = { strong: 0, weak: 0, ms: 0, ev: false, cs: 0.05, cw: 0.15, air: true };
  const fire = (p) => Object.assign(o, { strong: p.strong, weak: p.weak, ms: p.ms, ev: true });
  for (let i = 0; i < 120; i++) {
    clock.t = i * 16;
    o.ev = false;
    if (i === 10) fire(hurt);
    if (i === 12) fire(imp);
    if (i === 14) fire(shot);
    driveRumble(d, o, 0.016, clock.t, 1.5, io);
  }
  const s = stats(log, 1920);
  check('stapeling: som begrensd (ook bij schaal 1,5)', s.sMax <= RUMBLE_CAP * 1.5 + 1e-9 && s.wMax <= RUMBLE_CAP * 1.5 + 1e-9, `${s.sMax}/${s.wMax}`);
  check('stapeling: nooit twee effecten binnen 100 ms', s.minGap >= RUMBLE_GAP_MS, s.minGap);
  const d2 = makeRumbleDriver();
  check('zwakke klap na sterke telt niet', rumbleEvent(d2, 0.8, 0.8, 300, 0) && !rumbleEvent(d2, 0.3, 0.3, 100, 50));
}

// de gebruikersschaal werkt: Uit, Zacht, Normaal, Sterk
{
  const lvl = (sc) => run('heli', { scale: sc, ms: 20000 });
  const uit = lvl(0), zacht = lvl(0.5), norm = lvl(1), sterk = lvl(1.4);
  check('schaal uit: geen enkele aanroep', uit.plays.length === 0);
  check('schaal: zacht < normaal < sterk', zacht.wAvg < norm.wAvg && norm.wAvg < sterk.wAvg, `${zacht.wAvg} ${norm.wAvg} ${sterk.wAvg}`);
  check('Beweging beperken: uit', hapticScale({ rumble: true, reduceMotion: true }) === 0);
}

// stoppen bij pauze, cutscene, uitstappen en focusverlies (de aanroeper zet de schaal op 0 of roept stopRumble)
{
  const clock = { t: 0 }, { pad, log } = mockPad(clock), d = makeRumbleDriver();
  const io = { play: (s, w, ms) => playHaptic(pad, s, w, ms), stop: () => stopHaptic(pad) };
  const o = { strong: 0, weak: 0, ms: 0, ev: false, cs: 0.05, cw: 0.15, air: true };
  for (let i = 0; i < 60; i++) { clock.t = i * 16; driveRumble(d, o, 0.016, clock.t, 1, io); }
  check('loopt eerst', log.some((e) => e.kind === 'play'));
  const n = log.length;
  clock.t += 16; driveRumble(d, o, 0.016, clock.t, 0, io);
  check('pauze: direct een reset', log.length === n + 1 && log[log.length - 1].kind === 'stop');
  for (let i = 0; i < 30; i++) { clock.t += 16; driveRumble(d, o, 0.016, clock.t, 0, io); }
  check('pauze: daarna niets meer', log.length === n + 1);
  for (let i = 0; i < 12 && log[log.length - 1].kind === 'stop'; i++) { clock.t += 16; driveRumble(d, o, 0.016, clock.t, 1, io); }
  const first = log[log.length - 1];
  check('hervatten: begint zacht (attack)', first.kind === 'play' && first.w < 0.08, JSON.stringify(first));
  o.cs = o.cw = 0; let stopped = false;
  for (let i = 0; i < 80; i++) { clock.t += 16; driveRumble(d, o, 0.016, clock.t, 1, io); if (log[log.length - 1].kind === 'stop') { stopped = true; break; } }
  check('uitstappen: stopt binnen 1,3 s', stopped);
  const m = log.length; stopRumble(d, io);
  check('dubbele stop doet niets', log.length === m);
  const calls = [];
  const old = { vibrationActuator: { playEffect: (t, p) => { calls.push(p); return Promise.resolve(); } } };
  check('stop zonder reset: nul-effect', stopHaptic(old) && calls[0].strongMagnitude === 0 && calls[0].weakMagnitude === 0);
  check('stop zonder pad: false', !stopHaptic(null) && !stopHaptic({}));
}

if (bad) { console.log(bad, 'fout(en)'); process.exit(1); }
console.log('haptics_mix_test: ok');
