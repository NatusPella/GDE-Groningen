// Aankoop terugdraaien (golf 3, QoL): een misklik in de werkplaats of de spuitcabine kostte honderden euro's zonder weg terug.
// Een winkelregel die zijn aankoop zuiver kan terugzetten geeft een eigen undo() mee (shops.js); het winkelscherm (shopui.js)
// biedt dan kort "Terugdraaien" aan en geeft precies terug wat er van je saldo af ging. Alleen de laatste aankoop, alleen zolang
// de winkel open is, en alleen waar niets anders aan hangt (geen eten dat al op is, geen spuitbeurt die de politie afschudde).
// Samen spelen: kopen en terugdraaien doet elke speler in zijn eigen spel met zijn eigen geld; er gaat geen bericht over de lijn.
// Puur: geen DOM, geen wereld. Test: scripts/purchaseundo_test.mjs.
import { devWarn } from './devwarn.js';
import { euro } from './geldtekst.js';

export const UNDO_MS = 20000;
// Besluit 12 en 13 (13-12): kapper, kleding en wapens (munitie telt mee) draaien terug binnen 60 seconden, en tellen in die tijd
// niet in de prestaties: wat een aankoop in de prestaties zet (kapsels, kledingstukken, sets) gaat pas door als het terugdraaien
// niet meer kan (een minuut verder, de winkel dicht of een volgende aankoop). Zo kun je niet alles "kopen" en terugkrijgen.
export const UNDO_MS_LANG = 60000;

// Een uitgestelde boeking: settle() voert hem hooguit één keer uit, cancel() laat hem vervallen (de aankoop is teruggedraaid).
export function uitgesteld(fn) {
  let stand = 'wacht';
  return {
    settle() { if (stand !== 'wacht') return false; stand = 'klaar'; try { fn(); } catch (e) { /* een boeking mag het winkelscherm niet breken */ devWarn('purchaseundo', e); } return true; },
    cancel() { if (stand !== 'wacht') return false; stand = 'terug'; return true; },
    get stand() { return stand; },
  };
}
// De houder bij een winkelregel: onthoudt bij het kopen hoe het terug kan (undoFn) en wat er pas daarna geboekt mag worden (later).
export function terugHouder() {
  let u = null, d = null;
  return {
    zet(undoFn, later) { if (d) d.settle(); u = undoFn; d = later ? uitgesteld(later) : null; },
    undo() { if (typeof u !== 'function') return false; const r = u(); if (r !== false && d) d.cancel(); return r !== false; },
    settle() { if (d) d.settle(); },
  };
}

// Wat het scherm na een geslaagde aankoop onthoudt. Geeft null als de regel niet terug te draaien is of als er niets betaald is.
export function createUndo(it, paid, now = Date.now()) {
  if (!it || typeof it.undo !== 'function') return null;
  if (!Number.isFinite(paid) || paid <= 0) return null;
  const ms = Number.isFinite(it.undoMs) && it.undoMs > 0 ? it.undoMs : UNDO_MS;
  return { id: it.id, label: String(it.label || ''), paid: Math.round(paid * 100) / 100, undo: it.undo, settle: typeof it.settle === 'function' ? it.settle : null, ms, at: now, until: now + ms };
}

export const undoValid = (u, now = Date.now()) => !!u && typeof u.undo === 'function' && Number.isFinite(u.until) && now < u.until;

export const undoSecondsLeft = (u, now = Date.now()) => (undoValid(u, now) ? Math.max(1, Math.ceil((u.until - now) / 1000)) : 0);

// De tekst op de knop: wat je terugkrijgt staat erbij, zodat de knop zelf zegt wat hij doet.
export const undoLabel = (u) => (u ? `Terugdraaien: ${euro(u.paid)} terug` : '');

// De statusregel na het terugdraaien.
export const undoDoneLine = (u) => (u ? `${u.label} teruggedraaid. Je hebt ${euro(u.paid)} terug` : '');

// Zet een wapenaankoop terug (besluit 13): wat je had en het wapen in je hand. false als je de gekochte munitie al hebt gebruikt: dan kan het niet meer.
export function weaponUndo(world, key, prevAmmo, prevWeapon, kocht) {
  if (!world || !world.ammo || (world.ammo[key] || 0) < kocht) return false;
  if (prevAmmo === undefined) delete world.ammo[key]; else world.ammo[key] = prevAmmo;
  if (world.weapon === key && prevWeapon !== key) world.weapon = prevWeapon;
  return true;
}

// Het terugdraaien is voorbij (verlopen, winkel dicht of een volgende aankoop): wat er nog uitgesteld stond, wordt nu geboekt.
export function settleUndo(u) { if (u && typeof u.settle === 'function') { try { u.settle(); } catch (e) { /* zie uitgesteld() */ devWarn('purchaseundo', e); } } }

// Voert het terugdraaien uit. undo() geeft false terug als het niet meer kan (het voertuig is weg); dan blijft het geld waar het is.
// refund(bedrag) zet het geld en de tellers terug (shops.js refundPurchase).
export function runUndo(u, refund, now = Date.now()) {
  if (!undoValid(u, now)) return { ok: false, text: 'Terugdraaien kan niet meer' };
  let res;
  try { res = u.undo(); } catch (e) { res = false; }
  if (res === false) return { ok: false, text: 'Terugdraaien kan niet meer' };
  if (typeof refund === 'function') refund(u.paid);
  return { ok: true, text: undoDoneLine(u) };
}
