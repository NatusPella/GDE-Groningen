// The price of having a vehicle of yours delivered grows with the distance (golf4-g1, audit voertuigen B11). It used to be a flat
// EUR 10, so where you parked meant nothing: a car in the next province cost as little as one round the corner. Now EUR 10 up to
// 300 m and then a euro more for every 54 m, to EUR 60 from 3 km. No punishment, but a reason to remember where you left it.
// Per player: the fee is paid from the money of whoever asks. Pure.
export const AFLEVER_MIN = 10;
export const AFLEVER_MAX = 60;
export const AFLEVER_VANAF_M = 300;
export const AFLEVER_VOL_M = 3000;
export function afleverPrijs(afstandM) {
  const d = Number.isFinite(afstandM) ? afstandM : 0;
  if (d <= AFLEVER_VANAF_M) return AFLEVER_MIN;
  if (d >= AFLEVER_VOL_M) return AFLEVER_MAX;
  return AFLEVER_MIN + Math.round(((d - AFLEVER_VANAF_M) / (AFLEVER_VOL_M - AFLEVER_VANAF_M)) * (AFLEVER_MAX - AFLEVER_MIN));
}
