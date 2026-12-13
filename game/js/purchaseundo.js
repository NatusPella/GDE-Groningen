// Aankoop terugdraaien (golf 3, QoL): een misklik in de werkplaats of de spuitcabine kostte honderden euro's zonder weg terug.
// Een winkelregel die zijn aankoop zuiver kan terugzetten geeft een eigen undo() mee (shops.js); het winkelscherm (shopui.js)
// biedt dan kort "Terugdraaien" aan en geeft precies terug wat er van je saldo af ging. Alleen de laatste aankoop, alleen zolang
// de winkel open is, en alleen waar niets anders aan hangt (geen eten dat al op is, geen spuitbeurt die de politie afschudde).
// Samen spelen: kopen en terugdraaien doet elke speler in zijn eigen spel met zijn eigen geld; er gaat geen bericht over de lijn.
// Puur: geen DOM, geen wereld. Test: scripts/purchaseundo_test.mjs.
import { euro } from './geldtekst.js';

export const UNDO_MS = 20000;

// Wat het scherm na een geslaagde aankoop onthoudt. Geeft null als de regel niet terug te draaien is of als er niets betaald is.
export function createUndo(it, paid, now = Date.now()) {
  if (!it || typeof it.undo !== 'function') return null;
  if (!Number.isFinite(paid) || paid <= 0) return null;
  return { id: it.id, label: String(it.label || ''), paid: Math.round(paid * 100) / 100, undo: it.undo, at: now, until: now + UNDO_MS };
}

export const undoValid = (u, now = Date.now()) => !!u && typeof u.undo === 'function' && Number.isFinite(u.until) && now < u.until;

export const undoSecondsLeft = (u, now = Date.now()) => (undoValid(u, now) ? Math.max(1, Math.ceil((u.until - now) / 1000)) : 0);

// De tekst op de knop: wat je terugkrijgt staat erbij, zodat de knop zelf zegt wat hij doet.
export const undoLabel = (u) => (u ? `Terugdraaien: ${euro(u.paid)} terug` : '');

// De statusregel na het terugdraaien.
export const undoDoneLine = (u) => (u ? `${u.label} teruggedraaid. Je hebt ${euro(u.paid)} terug` : '');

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
