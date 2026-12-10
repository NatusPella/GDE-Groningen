// Mobiele aanraakbediening (29-11): raakmaat 48 px, veilige randen, contextknoppen per voertuigsoort, trillen en het
// schermtoetsenbord. Pure logica; de echte aanrakingen in een browser staan in touch_browser_test.mjs.
//   node scripts/touch_mobiel_test.mjs
import { PAD_MAPS } from '../game/js/controls.js';
import { touchRects, touchPlan, touchContext, safeUnits, keyboardInset, touchScale, MIN_BTN_PX, phIconFor, iconFor } from '../game/js/touchlogic.js';
import { mobileInputPatch, MOBILE_INPUT_DEFAULTS } from '../game/js/gfxprofile.js';
import { phoneVibration, playPhoneVibration, hapticScale, PHONE_TICK_MS } from '../game/js/haptics.js';

let fail = 0, n = 0;
const ok = (c, name, extra) => { n++; if (!c) { fail++; console.log('FAIL ' + name + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); } };

// --- raakmaat en veilige randen op alle formaten --------------------------------------------------
ok(MIN_BTN_PX === 48, 'de minimale raakmaat is 48 px');
const SCREENS = [[390, 844], [844, 390], [360, 800], [800, 360], [768, 1024], [1024, 768], [568, 320], [412, 915], [915, 412]];
// (568x320 is een oud klein toestel zonder notch: daar alleen zonder rand)
// een notch staat in staand boven en onder, in liggend links en rechts (zo geeft een telefoon ze op)
const SAFES_P = [null, { top: 47, bottom: 34, left: 0, right: 0 }, { top: 24, bottom: 20, left: 0, right: 0 }];
const SAFES_L = [null, { top: 0, bottom: 21, left: 47, right: 47 }, { top: 0, bottom: 0, left: 44, right: 0 }];
const ctxs = Object.keys(PAD_MAPS).filter((c) => c !== 'menu');
let slecht = 0;
for (const [W, H] of SCREENS) for (const safe of (W < 640 ? [null] : H > W ? SAFES_P : SAFES_L)) for (const ctx of [...ctxs, 'bike', 'motorbike', 'cutscene']) {
  const sf = safe || { top: 0, bottom: 0, left: 0, right: 0 };
  const rs = touchRects(ctx, { width: W, height: H, safe });
  for (const r of rs) {
    const fout = Math.min(r.w, r.h) < 47.5 ? 'te klein' : r.x < sf.left - 1 || r.y < sf.top - 1 || r.x + r.w > W - sf.right + 1 || r.y + r.h > H - sf.bottom + 1 ? 'buiten de veilige rand' : '';
    if (fout) { slecht++; if (slecht < 12) console.log(`FAIL ${ctx} ${W}x${H} ${JSON.stringify(safe)}: ${r.name} ${fout}`, Math.round(r.x), Math.round(r.y), Math.round(r.w), Math.round(r.h)); }
  }
  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
    const a = rs[i], b = rs[j];
    if (a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1) { slecht++; if (slecht < 12) console.log(`FAIL ${ctx} ${W}x${H}: ${a.name} en ${b.name} overlappen`); }
  }
}
ok(slecht === 0, `alle knoppen: >= 48 px, binnen de veilige rand en zonder overlap (${SCREENS.length} schermen, staand en liggend met notch)`, slecht);
for (const [W, H] of SCREENS) ok(touchScale({ width: W, height: H }) * 64 >= 47.9, `${W}x${H}: de knopzoom houdt 64 px boven 48`, touchScale({ width: W, height: H }));

// de veilige rand schuift de knoppen op, 0 en onzin doen niets
{
  const kaal = touchRects('foot', { width: 844, height: 390 }).find((r) => r.name === 'Spring');
  const met = touchRects('foot', { width: 844, height: 390, safe: { left: 47, right: 47, bottom: 21, top: 0 } }).find((r) => r.name === 'Spring');
  ok(kaal.x - met.x >= 46 && kaal.y - met.y >= 20, 'een notch rechts en een thuisbalk schuiven de knop weg van de rand', [kaal, met]);
  const onzin = touchRects('foot', { width: 844, height: 390, safe: { left: NaN, right: -5, top: 'x' } }).find((r) => r.name === 'Spring');
  ok(onzin.x === kaal.x && onzin.y === kaal.y, 'een onbekende of negatieve veilige rand telt als 0');
  const u = safeUnits({ left: 47, top: 0 }, 0.9);
  ok(u.left === 53 && u.top === 0 && u.right === 0 && u.bottom === 0, 'safeUnits rekent schermpixels om naar knopeenheden', u);
}

// --- contextknoppen per voertuigsoort ----------------------------------------------------------------
const wereld = (inVehicle) => ({ time: 10, minigameUntil: 0, player: { inVehicle }, noLookBack: false });
const labels = (c) => touchPlan(c).map((b) => b.label);
ok(touchContext(wereld(null)) === 'foot', 'te voet: voetindeling');
ok(touchContext(wereld({ speed: 5 })) === 'vehicle', 'een auto kiest de voertuigindeling');
ok(touchContext(wereld({ isBike: true, speed: 3 })) === 'bike', 'een fiets kiest de fietsindeling');
ok(touchContext(wereld({ isBike: true, model: { motorbike: true }, speed: 3 })) === 'motorbike', 'een motor kiest de motorindeling');
ok(touchContext(wereld({ isBus: true })) === 'bus', 'de bus houdt zijn eigen indeling');
ok(touchContext(wereld({ isHeli: true })) === 'heli' && touchContext(wereld({ isPlane: true })) === 'plane', 'heli en vliegtuig houden hun indeling');
ok(labels('foot').includes('Rennen') && labels('foot').includes('Spring'), 'te voet: Rennen en Spring');
ok(!labels('vehicle').includes('Rennen') && !labels('bus').includes('Rennen'), 'in een auto en bus staat geen Rennen-knop (die doet daar niets)', [labels('vehicle'), labels('bus')]);
ok(labels('bike').includes('Sprint') && !labels('bike').includes('Rennen'), 'op een fiets heet de Shift-knop Sprint', labels('bike'));
ok(labels('motorbike').includes('Wheelie'), 'op een motor heet de Shift-knop Wheelie', labels('motorbike'));
for (const c of ['vehicle', 'bike', 'motorbike', 'bus']) ok(['Gas', 'Rem', 'Toeter'].every((l) => labels(c).includes(l)), `${c}: gas, rem en toeter zijn er`, labels(c));
for (const l of ['Sprint', 'Wheelie']) ok(phIconFor(l) !== '' || iconFor(l) !== '', `${l} heeft een icoon`);
ok(!labels('heli').includes('Gas') && labels('heli').includes('Omhoog') && labels('heli').includes('Omlaag'), 'heli: stijgen en dalen, geen Gas');

// --- trillen -----------------------------------------------------------------------------------------
{
  const aan = hapticScale({ rumble: true, rumbleStrength: 1, reduceMotion: false });
  ok(phoneVibration('tick', 0.5, aan) === PHONE_TICK_MS, 'een knoptik is kort', phoneVibration('tick', 0.5, aan));
  ok(phoneVibration('tick', 0.5, hapticScale({ rumble: false })) === 0, 'Trillen uit: geen tik');
  ok(phoneVibration('impact', 1, hapticScale({ reduceMotion: true })) === 0, 'Beweging beperken: geen trilling');
  const klap = phoneVibration('impact', 1, aan), zacht = phoneVibration('impact', 0, aan);
  ok(klap > zacht && klap <= 260 && zacht >= 20, 'een harde klap trilt langer dan een zachte, begrensd', [zacht, klap]);
  ok(Array.isArray(phoneVibration('pass', 0.5, aan)) && Array.isArray(phoneVibration('fail', 0.5, aan)), 'geslaagd en mislukt zijn een patroon');
  ok(phoneVibration('onbekend', 0.5, aan) === 0, 'een onbekende gebeurtenis geeft niets');
  ok(phoneVibration('tick', 0.5, hapticScale({ rumbleStrength: 0.5 })) < phoneVibration('tick', 0.5, hapticScale({ rumbleStrength: 1.4 })), 'de sterkte-instelling schaalt de tik');
  const calls = [];
  ok(playPhoneVibration(8, { vibrate: (p) => { calls.push(p); return true; } }) === true && calls[0] === 8, 'playPhoneVibration roept navigator.vibrate aan');
  ok(playPhoneVibration(8, {}) === false && playPhoneVibration(8, null) === false && playPhoneVibration(0, { vibrate: () => true }) === false, 'zonder vibrate (iOS, desktop) gebeurt er niets');
  ok(playPhoneVibration(8, { vibrate: () => { throw new Error('x'); } }) === false, 'een fout van vibrate komt niet naar buiten');
  ok(playPhoneVibration(8, { vibrate: () => true, userActivation: { hasBeenActive: false } }) === false && playPhoneVibration(8, { vibrate: () => true, userActivation: { hasBeenActive: true } }) === true, 'voor het eerste tikje trilt er niets (geen consolefout van Chromium)');
}

// --- schermtoetsenbord ---------------------------------------------------------------------------------
ok(keyboardInset({ innerHeight: 800, vvHeight: 500, vvOffsetTop: 0 }) === 300, 'een toetsenbord van 300 px wordt gemeten');
ok(keyboardInset({ innerHeight: 800, vvHeight: 760, vvOffsetTop: 0 }) === 0, 'een kleine afwijking (adresbalk) is geen toetsenbord');
ok(keyboardInset({ innerHeight: 800, vvHeight: 500, vvOffsetTop: 300 }) === 0 && keyboardInset({}) === 0, 'een verschoven of onbekende viewport geeft 0');

// --- mobiele standaard: tikken in plaats van ingedrukt houden --------------------------------------------
ok(MOBILE_INPUT_DEFAULTS.tikStand === 'beide', 'een telefoon start met Tikken in plaats van ingedrukt houden');
ok(mobileInputPatch({ tikStand: 'uit' }).tikStand === 'beide', 'een onaangeraakte instelling wordt Tikken');
ok(Object.keys(mobileInputPatch({ tikStand: 'rennen' })).length === 0 && Object.keys(mobileInputPatch({ tikStand: 'beide' })).length === 0, 'een eigen keuze van de speler blijft staan');

console.log(fail ? `touch_mobiel_test: ${fail} van ${n} controles gefaald` : `touch_mobiel_test: ${n} controles ok`);
process.exit(fail ? 1 : 0);
