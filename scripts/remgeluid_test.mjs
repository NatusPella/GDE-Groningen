// Remgeluid volgt de rem (#1528): een korte remtik geeft een kort geluid (release ca. 0,1 s), geen langspelende clip.
//   node scripts/remgeluid_test.mjs
import fs from 'node:fs';
import { BRAKE_ATTACK_S, BRAKE_RELEASE_S, brakeEnvelope, brakeFollow, brakeSoundOn, brakeReleaseTimes } from '../game/js/sfx/remgeluid.js';

let bad = 0;
const check = (name, ok, info = '') => { if (!ok) { bad++; console.log('FAIL', name, info); } };

// Remtik van 0,2 s op 60 Hz: hoorbaar zolang het niveau boven 1 % ligt.
const dt = 1 / 60;
let level = 0, audible = 0, t = 0;
for (; t < 1.5; t += dt) {
  const on = t < 0.2;
  level = brakeEnvelope(level, on, dt);
  if (level > 0.01) audible += dt;
}
check('remtik van 0,2 s klinkt hooguit 0,2 + release', audible <= 0.2 + BRAKE_RELEASE_S + 2 * dt, audible.toFixed(3));
check('de tik is hoorbaar (niveau stijgt tot 1)', brakeEnvelope(0, true, BRAKE_ATTACK_S) === 1);
check('release is ca. 0,1 s', BRAKE_RELEASE_S <= 0.12 && brakeEnvelope(1, false, BRAKE_RELEASE_S) === 0);
check('envelop verdraagt een NaN-dt', brakeEnvelope(0.5, false, NaN) === 0.5);

// Volgen: start bij het begin, release zodra de rem los is, anders niets.
{
  const st = { on: false };
  const seq = [true, true, false, false].map((o) => brakeFollow(st, o));
  check('brakeFollow start/release', JSON.stringify(seq) === JSON.stringify(['start', null, 'release', null]), JSON.stringify(seq));
}

// Bijna stilstaan zet het geluid uit, ook als de rem nog is ingedrukt.
check('stilstaand geen remgeluid', !brakeSoundOn(true, 0.5) && !brakeSoundOn(false, 20) && brakeSoundOn(true, 10) && brakeSoundOn(true, -10));
const r = brakeReleaseTimes(10);
check('stoptijd direct na de release-ramp', r.rampEnd - 10 <= 0.1 + 1e-9 && r.stopAt > r.rampEnd && r.stopAt - 10 < 0.2);

// audio.js gebruikt de regels voor de opnames remmen_grind en handrem_bocht.
const src = fs.readFileSync(new URL('../game/js/audio.js', import.meta.url), 'utf8');
check('audio.js laat remmen_grind de rem volgen', /playSample\('remmen_grind'[^)]*onVoice/.test(src) && /releaseBrakeVoice\(v\._grindVoice\)/.test(src));
check('audio.js laat handrem_bocht de rem volgen', /playSample\('handrem_bocht'[^)]*onVoice/.test(src) && /releaseBrakeVoice\(v\._hbVoice\)/.test(src));

console.log(bad ? `${bad} mislukt` : 'remgeluid_test: alles goed');
process.exit(bad ? 1 : 0);
