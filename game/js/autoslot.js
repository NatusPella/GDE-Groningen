// A parked car is locked, and may have an alarm (golf4-g1, audit voertuigen B9). Before, every car along the kerb was one tap on E
// away (a bike on a rack took 0.7 s of jiggling), so stealing had no moment of tension. Now a parked car that is not yours takes
// a second press of E after 1.2 s of jiggling (E again once the time is over), with a chance of an alarm: the horn and the hazard
// lights for 8 s, a neighbour shouting from a window, and the existing noise rule of a break-in (crime.js inbraakLawaai: seen by
// nobody, so the police only notice when you pile up noise). A dear, fast car has an alarm more often than a rust bucket.
// Pure apart from the alarm tick, which works on the vehicles of a world. Host and every guest use the same functions: a guest has
// his own jiggle state per slot and the same time.
export const KRAAK_S = 1.2;       // the jiggling before a car opens
export const KRAAK_GELDIG_S = 6;  // after this long without the second press the jiggling starts over
export const ALARM_S = 8;
export const ALARM_TEKST = {
  morrel: 'Je morrelt aan het slot. Nog een keer {E}.',
  bezig: 'Nog even morrelen aan het slot...',
  open: 'Het slot geeft mee.',
  alarm: 'Het alarm gaat af!',
  buurman: 'Een buurman roept uit het raam: Zet dat ding uit!',
};

// A car that is locked: parked, empty, not yours (own: the hero car, a car you bought, a mission car), not a bike, a boat or a farm machine.
export function slotNodig(v, own = false) {
  return !!v && !own && !!v.parked && !v.driver && !v.isBike && !v.isScooter && !v.isBoat && !v.isHeli && !v.isPlane && !v.farm && !v.coopBezit &&
    !v.raceCar && !Number.isInteger(v.jobOwner) && !v.wrecked;
}
// Chance of an alarm: 10% for a slow old car up to 50% for a fast one
export function alarmKans(v) {
  const top = (v && v.model && v.model.maxSpeed) || 25;
  return Math.max(0.1, Math.min(0.5, 0.1 + (top - 25) / 70));
}
// One press of E at a locked car. st is the driver's own state ({} kept by the caller). Returns 'morrel' (started), 'bezig' (too early) or 'open'.
export function slotStap(st, v, now) {
  if (!st || !v) return 'open';
  if (st.id !== v.id || now - st.t > KRAAK_GELDIG_S) { st.id = v.id; st.t = now; return 'morrel'; }
  if (now - st.t < KRAAK_S) return 'bezig';
  st.id = null;
  return 'open';
}
// After it opened: does the alarm go off? Returns true and sets the alarm on the car. rnd: Math.random in the game.
export function rolAlarm(v, now, rnd = Math.random) {
  if (!v || v.alarmUntil > now || rnd() >= alarmKans(v)) return false;
  v.alarmUntil = now + ALARM_S;
  return true;
}
// Every frame: an alarming car honks in pulses and flashes its hazard lights; afterwards it is quiet again
export function updateCarAlarms(world) {
  const now = world.time || 0;
  for (const v of world.vehicles || []) {
    if (!v.alarmUntil) continue;
    if (now < v.alarmUntil && !v.wrecked) { v.horn = Math.floor(now * 2.5) % 2 === 0; v.indicator = 'hazard'; v.alarmOn = true; }
    else { v.alarmUntil = 0; if (v.alarmOn) { v.alarmOn = false; v.horn = false; if (v.indicator === 'hazard') v.indicator = null; } }
  }
}
