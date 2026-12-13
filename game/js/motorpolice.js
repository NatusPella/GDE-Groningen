// A tuned ("opgevoerde") AI brommer that rides past a police unit gets noticed:
// a short remark in the message feed, once per rider, no star and no fine for
// the player (#17). Pure logic apart from reading world.vehicles;
// scripts/motorpolice_test.mjs checks it.
import { MOPED_LEGAL_SPEED } from './motomodels.js';
import { makeTick } from './tickbudget.js';
import { SMOKE_HEALTH } from './vehicledamage.js';

const NOTICE_M = 35;
export const NOTICE_COOLDOWN_S = 40;
const TEXTS = [
  'Agent ziet een opgevoerde brommer voorbijscheuren',
  'Over de radio: een brommer die veel te hard gaat voor zijn papieren',
  'De politie kijkt een opgevoerde brommer na',
];

// Is this AI vehicle a tuned brommer riding faster than the legal speed?
export function isTunedSpeeder(v) {
  return !!(v && v.isMotor && v.tunedMoped && !v.wrecked && v.driver !== 'player' && Math.abs(v.speed || 0) > MOPED_LEGAL_SPEED * 1.04);
}

// The first tuned speeder within NOTICE_M of a working police unit, or null.
export function spottedTunedMoped(vehicles, radius = NOTICE_M) {
  const r2 = radius * radius;
  for (const c of vehicles || []) {
    if (!c.isPolice || c.wrecked || c.disabled || c.hijacked || c.driver === 'player') continue;
    for (const v of vehicles) {
      if (v._copNoticed || !isTunedSpeeder(v)) continue;
      if ((v.x - c.x) ** 2 + (v.y - c.y) ** 2 <= r2) return v;
    }
  }
  return null;
}

// #1628 (B17): de politie let ook op een rokende auto van de speler: een preek, geen ster en geen boete (satire, geen straf die frustreert).
// Een agent binnen PREEK_M van een auto die de speler zelf bestuurt en rookt (gezondheid onder SMOKE_HEALTH), een keer per auto en per
// PREEK_COOLDOWN_S; per speler (elke speler die zelf rijdt, ook een gast, telt voor zijn eigen auto). Puur: leest world.vehicles.
const PREEK_M = 22;
export const PREEK_COOLDOWN_S = 90;
const PREEK = [
  'Agent wijst naar je motorkap: "Meneer, uw auto rookt. Naar de garage ermee."',
  'Agent: "Uw motor laat een rookgordijn achter. Even laten nakijken, hè."',
  'Agent zwaait de rook weg: "Dit is geen stoomlocomotief. Repareren, graag."',
];
export function isSmokingPlayerCar(v) {
  return !!(v && (v.driver === 'player' || v.coopBestuurder > 0) && !v.wrecked && !v.isBike && !v.isScooter && !v.isBoat && !v.isHeli && !v.isPlane && !v.isTrain
    && Number.isFinite(v.health) && v.health <= SMOKE_HEALTH && v.health > 0 && Math.abs(v.speed || 0) < 40);
}
// Gerepareerd (niet meer rokend): de vlag gaat eraf, bij de volgende rookpluim komt er weer een preek.
export function wisPreekVlag(vehicles) { for (const v of vehicles || []) if (v._preekT !== undefined && !(v.health <= SMOKE_HEALTH)) v._preekT = undefined; }
export function spottedSmokingCar(vehicles, radius = PREEK_M) {
  const r2 = radius * radius;
  for (const c of vehicles || []) {
    if (!c.isPolice || c.wrecked || c.disabled || c.hijacked || c.driver === 'player') continue;
    for (const v of vehicles) {
      if (v === c || v._preekT !== undefined || !isSmokingPlayerCar(v)) continue;
      if ((v.x - c.x) ** 2 + (v.y - c.y) ** 2 <= r2) return v;
    }
  }
  return null;
}

let cool = 0;
let n = 0;
let preekCool = 0;
export function resetMotorPolice() { cool = 0; n = 0; preekCool = 0; scanT = MOTOR_SCAN_S; }

// Call once per frame; returns the text said (or '').
// #653: de dubbele scan hoeft niet elke frame; 1x per 1,5 s is ruim genoeg
const MOTOR_SCAN_S = 1.5;
let scanT = MOTOR_SCAN_S; // de eerste scan meteen
export function updateMotorPolice(dt, world) {
  if (preekCool > 0) preekCool -= dt;
  if (cool > 0) { cool -= dt; if (cool <= 0) scanT = MOTOR_SCAN_S; return ''; }
  scanT += dt;
  if (scanT < MOTOR_SCAN_S) return '';
  scanT = 0;
  wisPreekVlag(world.vehicles);
  if (preekCool <= 0) {
    const rook = spottedSmokingCar(world.vehicles);
    if (rook) {
      rook._preekT = world.time || 0; // een keer per rookpluim (gerepareerd en weer kapot geeft een nieuwe preek)
      preekCool = PREEK_COOLDOWN_S;
      const tekst = PREEK[n++ % PREEK.length];
      if (rook.coopBestuurder > 0 && world.coopMeld) world.coopMeld(rook.coopBestuurder, tekst); // een gast achter het stuur hoort het zelf
      else if (world.addMessage) world.addMessage(tekst, 4.5, { kind: 'politie', key: 'rook-preek' });
      return tekst;
    }
  }
  const v = spottedTunedMoped(world.vehicles);
  if (!v) return '';
  v._copNoticed = true;
  cool = NOTICE_COOLDOWN_S;
  const text = TEXTS[n++ % TEXTS.length];
  if (world.addMessage) world.addMessage(text, 4, { kind: 'politie', key: 'moped-notice' });
  return text;
}
