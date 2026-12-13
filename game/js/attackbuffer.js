// Aanvalsbuffer (#1616): een tik op de aanvalsknop vlak voor het wapen weer klaar is, of een tik die korter duurt dan één
// beeld, gaat niet meer verloren. De invoer legt het moment van de neerwaartse tik vast (markPress); combat.js vraagt
// pressWanted() en wist hem na de slag of het schot (clearPress). De knop ingedrukt houden werkt zoals eerst, zonder buffer.
// Lokaal per speler, geen netwerk. Pure functies: scripts/besturing_klein_test.mjs draait ze in node.
export const ATTACK_BUFFER_MS = 160;

export function markPress(mouse, nowMs) { if (mouse) mouse.pressAt = nowMs; }
export function clearPress(mouse) { if (mouse) mouse.pressAt = -Infinity; }
// true als de knop nu ingedrukt is, of als hij hooguit ATTACK_BUFFER_MS geleden is ingedrukt en die tik nog niet is gebruikt
export function pressWanted(mouse, nowMs, windowMs = ATTACK_BUFFER_MS) {
  if (!mouse) return false;
  if (mouse.down) return true;
  const at = mouse.pressAt;
  return typeof at === 'number' && nowMs - at >= 0 && nowMs - at <= windowMs;
}
