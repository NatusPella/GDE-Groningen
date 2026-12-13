// Remgeluid dat de rem volgt (#1528): een remtik van 0,2 s geeft een geluid van kort daarna uit, geen clip die helemaal
// uitspeelt. Pure regels (geen WebAudio); audio.js past ze toe op de opnames remmen_grind en handrem_bocht.
//   node scripts/remgeluid_test.mjs

export const BRAKE_ATTACK_S = 0.03;   // in: snel, zodat de tik hoorbaar is
export const BRAKE_RELEASE_S = 0.1;   // uit: ca. 0,1 s nadat de rem los is of het voertuig bijna stilstaat
export const BRAKE_MIN_SPEED = 1.5;   // m/s: onder deze snelheid is er niets meer om te piepen

// Hoort het remgeluid nu aan te staan? brake: de rem of handrem (of schuren op gras) is actief.
export function brakeSoundOn(brake, speed) {
  return !!brake && Math.abs(Number.isFinite(speed) ? speed : 0) >= BRAKE_MIN_SPEED;
}

// Het niveau (0..1) na dt seconden: lineair omhoog binnen BRAKE_ATTACK_S, lineair omlaag binnen BRAKE_RELEASE_S.
export function brakeEnvelope(level, on, dt) {
  const d = Number.isFinite(dt) && dt > 0 ? dt : 0;
  return on ? Math.min(1, level + d / BRAKE_ATTACK_S) : Math.max(0, level - d / BRAKE_RELEASE_S);
}

// Een lopende opname volgen: state = { on: bool } van de vorige tik. Geeft 'start' bij het begin van de remtik,
// 'release' zodra de rem los is (de opname moet dan binnen BRAKE_RELEASE_S zwijgen) en anders null.
export function brakeFollow(state, on) {
  const was = !!state.on;
  state.on = !!on;
  if (on && !was) return 'start';
  if (!on && was) return 'release';
  return null;
}

// Tijden voor de gain-ramp en het stoppen van de bron, vanaf nu.
export function brakeReleaseTimes(now) {
  return { rampEnd: now + BRAKE_RELEASE_S, stopAt: now + BRAKE_RELEASE_S + 0.02 };
}

// Bandenpiep onder het remmen (#1528): ook de synth en de opname van de slip houden zich aan ca. 0,1 s na de rem.
export const SQUEAL_HOLD_S = 0.05;       // een slip die even wegvalt (één tot drie frames) breekt de piep nog niet af
export const SQUEAL_FADE_TAU = 0.025;    // tijdconstante van het uitfaden van de opname
export const SQUEAL_STOP_AFTER_S = 0.15; // daarna stopt de bron echt
export const SQUEAL_MAX_LEVEL = 0.4;     // boven het hoogste synthniveau (0,34)

// Het niveau van de synthpiep na dt seconden: omhoog zacht (exponentieel, snelheid 12 per s), omlaag lineair zodat het
// ook vanaf het hoogste niveau binnen BRAKE_RELEASE_S stil is (voorheen een staart van meer dan een halve seconde).
export function squealLevelStep(level, target, dt) {
  const d = Number.isFinite(dt) && dt > 0 ? dt : 0;
  if (target > level) return level + (target - level) * Math.min(1, d * 12);
  return Math.max(target, level - d * SQUEAL_MAX_LEVEL / BRAKE_RELEASE_S);
}
