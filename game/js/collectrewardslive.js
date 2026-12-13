// De beloningen van verzamelen (collectrewards.js, G38) in het spel: tellen wat deze speler vond, de kleding in de kast leggen en een
// kaartje tonen bij een nieuwe beloning. De winkels en de flat vragen het via collectHook (latehooks.js), zodat ze deze module niet
// importeren. Niets wordt apart bewaard: de verzamelingen zelf staan in de save of op het apparaat, en wat daaruit volgt komt na het laden
// stil terug (een nieuwe save krijgt de kleding die het apparaat al verdiende). Samen spelen: lokaal per speler (#429).
import { getSaveSet, uniqueCount } from './achievements.js';
import { devWarn } from './devwarn.js';
import { givePiece } from './clothing.js';
import { setBewegingsBonus, getBewegingsBonus } from './bewegingsbonus.js';
import { bewegingsBonus, bewegingsTekst, earnedRewards, newlyEarned, rewardText, lookLock, paintLock, souvenirsOf, rewardSummary } from './collectrewards.js';
import { collectHook } from './latehooks.js';
import { wijkenVol } from './cityfinds.js';
import { getOverzicht as gebiedenOverzicht } from './gebiedenlive.js';

export function collectHave() {
  return {
    geheimen: new Set(getSaveSet('geheimen')),
    eierballen: getSaveSet('eierballen').size,
    eierbalwijken: wijkenVol(getSaveSet('eierballen')), // G49: de wijken die al hun eierballen kwijt zijn
    dorpseierballen: uniqueCount('dorpseierballen'),
    streekverzamel: uniqueCount('streekverzamel'),
    streekgeheimen: uniqueCount('streekgeheimen'),
    wereldeinden: uniqueCount('wereldeinden'),
    herkenningspunten: uniqueCount('herkenningspunten'),
    gebieden: veroverdeGebieden(),
  };
}
// #1482: het aantal gebieden dat deze speler helemaal veroverde (eigen profiel, per speler); 0 zolang de indeling er nog niet is
function veroverdeGebieden() {
  try { const o = gebiedenOverzicht(); return o ? o.overzicht.reduce((a, nv) => a + (nv.voltooid || 0), 0) : 0; } catch (e) { return 0; }
}
const signature = (h) => JSON.stringify([[...h.geheimen].sort(), h.eierballen, h.eierbalwijken, h.dorpseierballen, h.streekverzamel, h.streekgeheimen, h.wereldeinden, h.herkenningspunten, h.gebieden]);

let seen = null;        // de beloningen die deze sessie al kende (null: na het laden stil opnieuw tellen)
let lastSig = '';
let souvenirSig = '';
// Na het laden van een save (of een nieuw spel): de volgende telling is stil.
export function resetCollectRewards() { seen = null; lastSig = ''; }

// Tel en geef. Geeft de nieuwe beloningen (leeg bij een stille telling of als er niets bij kwam).
export function syncCollectRewards(w, { force = false } = {}) {
  const have = collectHave();
  const sig = signature(have);
  if (!force && sig === lastSig) return [];
  lastSig = sig;
  const bb = bewegingsBonus(have); // #1641: een trede ademt langer en loopt een tikje sneller
  const vorige = getBewegingsBonus().trede;
  setBewegingsBonus(bb);
  if (bb.trede > vorige && vorige >= 0 && seen !== null && w && typeof w.addMessage === 'function') w.addMessage(bewegingsTekst(bb), 6, { kind: 'prestatie', kicker: 'Beloning', key: 'beweging-' + bb.trede });
  for (const r of earnedRewards(have)) if (r.kind === 'kleding') { givePiece('tammo', r.piece); givePiece('anita', r.piece); }
  const souv = souvenirsOf(have).join(',');
  const souvChanged = souv !== souvenirSig;
  souvenirSig = souv;
  if (souvChanged && collectHook.souvenirsChanged) { try { collectHook.souvenirsChanged(); } catch (e) { devWarn('g38', e); /* de plank volgt bij de volgende keer binnen */ } }
  if (seen === null) { seen = new Set(earnedRewards(have).map((r) => r.id)); return []; }
  const fresh = newlyEarned(have, seen);
  for (const r of fresh) {
    seen.add(r.id);
    if (w && typeof w.addMessage === 'function') w.addMessage(rewardText(r), 6, { kind: 'prestatie', kicker: 'Beloning', key: 'beloning-' + r.id });
  }
  return fresh;
}

// De haken voor de winkels, de werkplaats en de flat (latehooks.js), met de stand van nu.
collectHook.lookLock = (field, value) => lookLock(field, value, collectHave());
collectHook.paintLock = (id) => paintLock(id, collectHave());
collectHook.souvenirs = () => souvenirsOf(collectHave());
collectHook.summary = () => rewardSummary(collectHave());
