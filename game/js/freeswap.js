// Free swap (V5f, kwaliteitsronde 0.70): outside missions the player may switch between Tammo and Tessa with {B},
// like the duo games the reference knows. Pure: the rule as data in, a Dutch reason out ('' = allowed). story.js
// does the swap itself (the existing swapCharacter plus the short fade); scripts/freeswap_test.mjs runs the rule in node.
//
// Not allowed:
//   - in Samen spelen: every player picks his own figure there (G48, multiplayerfigure.js: Tammo, Tessa or his own
//     figure, each once in view), in Pauzemenu > Spelers; {B} is "bij de groep komen" in a session (coopnet.js);
//   - during a mission, a side job, a race, a minigame, a scene, the pigeon or anything else playerBusy counts;
//   - during farming or football, which Tessa does (karakterbonus.js activiteitKar);
//   - on a story step that names its own character (step.player): that step is theirs and story.js would swap back.
// {B} is not in controls.js KEY_ACTIONS (like the session's "bij de groep"): B was once a radio key, and a saved bind for it
// must stay dropped (controls_test). The hint comes once per save after M01 (story.js, flag FREE_SWAP_HINT).
// Controller: the action wheel (hold View), item 'wisselen' in controls.js WHEEL_ITEMS, on foot and outside a session only.
export const FREE_SWAP_KEY = 'b';
export const FREE_SWAP_HINT = 'hint:vrijwisselen';

export function freeSwapBlock({ coop = false, busy = false, busyWhy = null, activity = false, stepPlayer = null, current = null, ragdoll = false } = {}) {
  if (coop) return 'In Samen spelen kies je je figuur bij Spelers in het pauzemenu.';
  if (activity) return 'Boeren en voetballen doet Tessa: wisselen kan daarna weer.';
  if (busy) return busyWhy === 'mission' || busyWhy === 'missionPhase' ? 'Wisselen kan niet tijdens een missie.' : 'Wisselen kan nu niet: maak eerst af waar je mee bezig bent.';
  if (ragdoll) return 'Wisselen kan nu niet.';
  if (stepPlayer && stepPlayer !== current) return `Deze stap is van ${stepPlayer === 'anita' ? 'Tessa' : 'Tammo'}.`;
  if (stepPlayer) return `Deze stap doet ${stepPlayer === 'anita' ? 'Tessa' : 'Tammo'} zelf.`;
  return '';
}

// F3g (0.70): is this a real Samen-spelen session? A solo game also runs a hub as host (coopsolo.js: coopRole 'host' with coopSolo),
// so friends can join; with !w.coopRole {B} did nothing in an ordinary game and the hint never came. A session is coopNet without
// coopSolo (controls.js isSamenSessie), or a guest.
export const inSamenSessie = (w) => !!(w && ((w.coopNet && !w.coopSolo) || w.coopRole === 'client'));

// The other one of the duo; an unknown character becomes Tammo.
export const otherOfDuo = (character) => (character === 'tammo' ? 'anita' : 'tammo');
