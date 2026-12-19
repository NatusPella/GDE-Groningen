// E bij een voetganger die ligt = overeind helpen, en te voet tegen een voetganger opbotsen = duwen (#1679, regels in passanthulp.js).
// Per speler: de naam en het dagplafond zijn van dit apparaat (reputationlive.js recordStraat); de voetganger is van de wereld.
import { hoofdspeler } from './players.js';
import { magAaien } from './aaien.js';
import { helpKans, helpOp, duwTik, passantHaak, DUW } from './passanthulp.js';
import { recordStraat } from './reputationlive.js';
import { devWarn } from './devwarn.js';

export function passantHelpPrompt(w) {
  const p = hoofdspeler(w);
  if (!p || !magAaien(w)) return null;
  const ped = helpKans(w.pedestrians, p, w.time);
  return ped ? { id: 'passanthulp-' + (ped.id ?? ''), x: ped.x, y: ped.y, h: 0.6, key: 'E', label: 'Overeind helpen', sub: 'Help deze voetganger overeind', ring: true } : null;
}

export function tryHelpPassant(w) {
  const input = w && w.input;
  if (!input || !input.wasPressed('e') || !passantHelpPrompt(w)) return false;
  const ped = helpKans(w.pedestrians, hoofdspeler(w), w.time);
  if (!ped || !helpOp(ped, w.time, Math.random())) return false;
  input.consume('e');
  try { recordStraat('helpPassant', w); } catch (e) { devWarn('passanthulp.rep', e); /* de naam is bijzaak */ }
  return true;
}

// player.js resolveBodyContacts roept dit aan bij elke aanraking met een voetganger.
passantHaak.duw = (w, p, ped, speed) => {
  const regel = duwTik(p, speed, ped, w.time, Math.random());
  if (!regel) return;
  ped.speechText = regel;
  ped.speechUntil = w.time + 2.6;
  p.duwtUntil = w.time + DUW.duwS;   // scene3d.js zet dan de duw-animatie (animstate 'push')
  try { recordStraat('passantDuwen', w); } catch (e) { devWarn('passanthulp.duw', e); /* de naam is bijzaak */ }
};
