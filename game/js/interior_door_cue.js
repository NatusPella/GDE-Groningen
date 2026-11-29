// De deur laat zien dat je naar binnen kunt (wens eigenaar 29-11: "de deur mag wel iets meer laten zien dat je naar binnen kunt").
// Pure regels, geen three.js: welke ingangen krijgen een cue en wat staat erop. De tekening is interior_door_cue3d.js.
//   - alleen een betreedbare deur (interiorrules.js doorState: een bedrijf is open, een woning alleen als hij open is en van jou is);
//   - een bedrijf krijgt een bordje OPEN (of GESLOTEN zodra doorState dat zegt: zonder gloed, mat of prompt); een woning geen bord;
//   - de gloed, de mat en de prompt ('Naar binnen: naam') staan alleen op een deur die open kan; de uitstraling (spill) van een glazen
//     pui volgt de zonnetijd: 's nachts valt er meer licht naar buiten.
// Samen spelen: puur beeld, lokaal per speler. De wereld is voor iedereen gelijk (zelfde zaad, zelfde klok), er gaat niets over het net.
// scripts/interior_door_cue_test.mjs.
import { doorState } from './interiorrules.js';

export const CUE_R = 14;        // m: binnen zoveel meter van de deur staat de prompt
export const NIGHT_FROM = 19;   // uur: vanaf dan valt het licht van een glazen pui naar buiten
export const NIGHT_TO = 6;

const hourOk = (h) => (Number.isFinite(h) ? ((h % 24) + 24) % 24 : 12);
export const isNight = (hour) => { const h = hourOk(hour); return h >= NIGHT_FROM || h < NIGHT_TO; };

// -> null (niets te tonen: geen betreedbare deur en ook geen bord) of
//    { enterable, sign: 'OPEN'|'GESLOTEN'|null, glow, mat, prompt: {label, sub}|null, spill: 0..1, glass }
// owned: het pand is van de speler (Bezit). hour: de zonnetijd (world.clock).
export function doorCue(plan, { hour = 12, owned = false, name = '' } = {}) {
  if (!plan || plan.ok === false || !plan.door || !plan.frame) return null;
  const st = doorState(plan, hourOk(hour), !!owned);
  const home = plan.kind === 'woning';
  const enterable = !!st.open && (!home || !!owned);
  const sign = home ? null : st.open ? 'OPEN' : 'GESLOTEN';
  if (!enterable && !sign) return null;
  const glass = !!plan.shop;
  const label = String(name || plan.label || '').trim();
  return {
    enterable,
    sign,
    glow: enterable,
    mat: enterable,
    prompt: enterable ? { label: 'Naar binnen', sub: label } : null,
    glass,
    // de pui van een winkel laat licht naar buiten (sterkte tot 0,55; zie spillAt); een gesloten of niet-glazen deur niet
    spill: enterable && glass ? 0.55 : 0,
  };
}

// De sterkte van de lichtvlek op dit uur: overdag een derde, 's nachts vol.
export const spillAt = (cue, hour) => (cue && cue.spill ? cue.spill * (isNight(hour) ? 1 : 0.33) : 0);
