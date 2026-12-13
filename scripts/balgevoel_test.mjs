// Golf 4: het gevoel van een slag (game/js/balgevoel.js): toonhoogte, hit-stop, camerastoot en trilling als pure regels, en de
// bedrading naar padel.js, audio.js en haptics.js (bronscan: padel.js laadt three.js van een CDN).
//   node scripts/balgevoel_test.mjs
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { palaToon, hitStop, HITSTOP_Q, cameraStoot, STOOT_S, slagTrilling } from '../game/js/balgevoel.js';
import { HAPTIC_EVENTS } from '../game/js/haptics.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const bron = (f) => readFileSync(path.join(ROOT, f), 'utf8');
let bad = 0, n = 0;
const check = (naam, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', naam, info); } };

// toonhoogte
check('een betere slag klinkt hoger', palaToon(0.95) > palaToon(0.5) && palaToon(0.5) > palaToon(0.05));
check('de toon blijft binnen het bereik dat audio.js toelaat (0.6 tot 1.4)', [0, 0.3, 0.7, 1, 5, -2, NaN, undefined].every((q) => palaToon(q) >= 0.6 && palaToon(q) <= 1.4));
check('een smash klinkt laag en zwaar, ook bij een perfecte slag', palaToon(1, 'smash') < palaToon(0.5) && palaToon(1, 'smash') < 0.9);

// hit-stop
check('een gewone slag stopt het beeld niet', hitStop(0.5) === 0 && hitStop(HITSTOP_Q) === 0);
check('een heel goede slag stopt het beeld 40 tot 60 ms', hitStop(0.9) >= 0.04 && hitStop(1) <= 0.06 && hitStop(1) > hitStop(0.9));
check('een smash stopt het beeld 60 ms, hoe de kwaliteit ook is', hitStop(0.1, 'smash') === 0.06);
check('onzin geeft geen hit-stop', hitStop(NaN) === 0 && hitStop(undefined) === 0 && hitStop(-5) === 0);

// camerastoot
{
  const a = cameraStoot(0, 1, 1).dz;
  check('de stoot begint sterk en dooft in twee beelden uit', a > 0.1 && cameraStoot(STOOT_S * 0.99, 1, 1).dz < a * 0.1 && cameraStoot(STOOT_S, 1, 1).dz === 0);
  check('na de stoot en voor de slag is er geen beweging', cameraStoot(0.5, 1, 1).dz === 0 && cameraStoot(-1, 1, 1).dz === 0 && cameraStoot(9, 1, 1).du === 0);
  check('een harde klap stoot meer dan een zachte', cameraStoot(0.01, 1, 1).dz > cameraStoot(0.01, 0.1, 1).dz);
  check('Beweging beperken (schudfactor 0) zet de stoot uit', cameraStoot(0.01, 1, 0).dz === 0 && cameraStoot(0.01, 1, 0).du === 0);
  check('de stoot is klein genoeg om niet misselijk te maken (onder 0,2 m)', cameraStoot(0, 1, 1.5).dz < 0.3);
}

// trilling
{
  const t = slagTrilling(0.9), s = slagTrilling(0.1, 'smash');
  check('elke slag geeft een trilling met een bestaand profiel', [slagTrilling(0.9), slagTrilling(0.1), slagTrilling(NaN), slagTrilling(1, 'smash')].every((x) => x && HAPTIC_EVENTS[x[0]]));
  check('een goede slag trilt harder dan een slechte, een smash volop', t[1] > slagTrilling(0.1)[1] && s[1] === 1);
  const [lo, hi] = [HAPTIC_EVENTS.racket(0.1), HAPTIC_EVENTS.racket(1)];
  check('het racketprofiel is kort en wordt scherper met de kwaliteit', hi[0] > lo[0] && hi[1] > lo[1] && hi[2] < 200 && lo[2] < 200);
  check('het glasprofiel bestaat en is kort', HAPTIC_EVENTS.glas(1)[2] <= 100);
}

// bedrading
{
  const padel = bron('game/js/padel.js'), audio = bron('game/js/audio.js'), match = bron('game/js/padelmatch.js');
  check('padel.js zet de toonhoogte op de slag (palaToon) en stuurt hem naar audio.js', /pitch: palaToon\(e\.q, e\.soort\)/.test(padel) && /playCritterEvent\(e\.kind, x, y, clamp\(e\.strength \?\? 0\.5, 0, 1\), e\.pitch\)/.test(audio));
  check('audio.js speelt de toon van de pala met het toonhoogtegetal', /kind === 'pala'\) \{ const pt = Number\.isFinite\(pitch\)/.test(audio));
  check('hit-stop alleen in een potje alleen (een gedeelde simulatie gaat nooit trager voor een speler)', /if \(g\.solo\) g\.stopT = Math\.max\(g\.stopT \|\| 0, hitStop\(e\.q, e\.soort\)\)/.test(padel) && /if \(g\.stopT > 0\) g\.stopT -= dt;/.test(padel));
  check('trilling alleen voor de eigen slag', /if \(e\.s !== me\.i \|\| e\.soort === 'serve'\) continue;[\s\S]{0,80}hapticEvent\(tr\[0\], tr\[1\]\)/.test(padel));
  check('de camerastoot volgt de eigen schudinstelling en Minder beweging', /cameraStoot\(g\.kickT, g\.kickK, effectsFor\(\{ reduceMotion: reducedMotion\(\), shake: getSettings\(\)\.screenShake \}\)\.cameraShake\)/.test(padel));
  check('de host en de gast voelen hun slagen via dezelfde functie', (padel.match(/voelSlagen\(w, /g) || []).length >= 3);
  check('de simulatie heeft het geluid niet zelf (geen audio of DOM in padelmatch.js)', !/pushAudioEvent|document\.|window\./.test(match));
}

console.log(bad ? `balgevoel: ${bad} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(bad ? 1 : 0);
