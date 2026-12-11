// Wanneer Tammo en Tessa onderweg vrij praten (G41, besluit eigenaar 11-12): af en toe tijdens vrij rijden over plekken waar je langs
// rijdt (de plek- en wijkpraat en de situaties uit banterlines.js), eens per paar minuten, niet tijdens actie, en alleen met
// bestaande opnames (geen nieuwe TTS). De nabespreking na een missie en de praat bij een verhaalstap houden hun eigen tempo in
// banter.js; dit gaat alleen over de vrije praat. Puur: banter.js geeft de tijd, de snelheid en de stemopzoeker.
// Samen spelen: lokaal per speler; alleen wie samen met zijn metgezel in een voertuig zit, hoort ze. Test: scripts/banterpacing_test.mjs.

export const FREE_TALK_GAP_S = 150; // eens per tweeënhalve minuut vrije praat (de oude 75 s was bijna elke straat)

// De triggers van de vrije praat: plek, wijk, situatie en kletspraat. 'after:' (nabespreking) en 'story:' (verhaalstap) niet.
export const freeTalkKind = (trigger) => /^(place|wijk|situation):/.test(String(trigger || '')) || trigger === 'idle';

// Mag de vrije praat nu beginnen? since: seconden sinds het laatste gesprek; fast: harder dan freeplayphone.js FAST_MS (actie).
export const freeTalkOk = ({ since, fast }) => !fast && Number(since) >= FREE_TALK_GAP_S;

// Heeft elke regel van een gesprek een opname? voiceOf(line) -> { src } of null (storytext.js banterLineVoice).
export function fullyVoiced(ex, voiceOf) {
  if (!ex || !Array.isArray(ex.lines) || !ex.lines.length || typeof voiceOf !== 'function') return false;
  return ex.lines.every((l) => { try { return !!voiceOf(l); } catch (e) { return false; } });
}
