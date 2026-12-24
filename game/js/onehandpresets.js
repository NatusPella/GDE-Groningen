// Voorinstellingen voor spelen met één hand (#1656): twee indelingen voor de herbindlijst (controls.js). Pure functies,
// geen DOM. De rest van de indeling blijft zoals de speler hem had; wat een toets verliest gaat via bindKey naar de
// vrijgekomen toets (nooit twee acties op één toets). Per speler en lokaal (setting keyBinds), niets in de snapshot.
import { BIND_CONTEXTS, bindKey, contextKeyActions, isScopedBinds, migrateKeyBinds, normalizeKeyBinds, physicalKey } from './controls.js';

// [actie, toets]. Spatie, Shift en Control blijven op hun plek: die bedient de duim of pink van dezelfde hand.
export const ONE_HAND_PRESETS = {
  // Toetsenbord rechts van het midden, muis links: lopen op I J K L, de actietoetsen eromheen.
  rechts: {
    label: 'Rechterhand',
    uitleg: 'Alles binnen bereik van de rechterhand: lopen op I J K L, instappen op U, tweede instaptoets op O.',
    keys: [['w', 'i'], ['a', 'j'], ['s', 'k'], ['d', 'l'], ['e', 'u'], ['f', 'o'], ['q', 'y'], ['1', '7'], ['2', '8'], ['3', '9']],
  },
  // Toetsenbord links, muis rechts: lopen blijft op WASD; wat rechts zat (toeteren, sirene, schakelen, kus) komt links.
  links: {
    label: 'Linkerhand',
    uitleg: 'Alles binnen bereik van de linkerhand: toeteren op {R}, sirene op {C}, schakelen op {B} en {V}, kus op {X}.',
    keys: [['h', 'r'], ['l', 'c'], ['.', 'b'], [',', 'v'], ['k', 'x']],
  },
  // #1616: AZERTY-toetsenbord: lopen op Z Q S D (W en A wisselen met Z en Q, zodat de viertoetsenblok-vorm blijft).
  azerty: {
    label: 'AZERTY',
    uitleg: 'Voor een AZERTY-toetsenbord: vooruit op Z en links op Q, zoals de vingers het gewend zijn.',
    keys: [['w', 'z'], ['a', 'q']],
  },
};
export const ONE_HAND_ORDER = ['rechts', 'links', 'azerty'];

// Zet de voorinstelling op een bestaande indeling. Een onbekende naam laat de indeling zoals hij is.
export function applyOneHandPreset(binds, name, ctx) {
  const p = ONE_HAND_PRESETS[name];
  if (ctx !== undefined || isScopedBinds(binds)) {
    let out = migrateKeyBinds(binds);
    if (!p) return out;
    const targets = ctx && ctx !== 'all' ? [ctx] : BIND_CONTEXTS;
    for (const c of targets) {
      const actions = contextKeyActions(c);
      for (const [canon, phys] of p.keys) {
        if (actions.some(([k]) => k === canon)) out = bindKey(out, canon, phys, c).binds;
      }
    }
    return out;
  }
  let out = normalizeKeyBinds(binds);
  if (!p) return out;
  for (const [canon, phys] of p.keys) out = bindKey(out, canon, phys).binds;
  return out;
}

// De toetsen van de voorinstelling die in een indeling echt op hun plek staan (voor de melding na het kiezen).
export function onHandPresetApplied(binds, name, ctx) {
  const p = ONE_HAND_PRESETS[name];
  if (!p) return false;
  if (ctx !== undefined || isScopedBinds(binds)) {
    const targets = ctx && ctx !== 'all' ? [ctx] : BIND_CONTEXTS;
    return targets.every((c) => {
      const actions = contextKeyActions(c);
      return p.keys.every(([canon, phys]) => !actions.some(([k]) => k === canon) || physicalKey(binds, canon, c) === phys);
    });
  }
  return p.keys.every(([canon, phys]) => physicalKey(binds, canon) === phys);
}
