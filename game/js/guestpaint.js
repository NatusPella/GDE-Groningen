// Samen spelen (#1560): a guest picks the colour for his own paint job in the bay of a garage. R sprays the chosen colour, Shift+R goes to the
// next colour of the paint shop. The choice is his own and stays on his own screen
// (world.coopLakKeuze, never saved or sent); only the colour he sprays goes to the one running the world, who checks it against the same list
// (multiplayerwanted.js pickPaintColor) and takes the price from the guest's own money. No host right: every guest picks for his own car.
// Pure (scripts/guestpaint_test.mjs).

// the colours a guest can pick: the paint shop list without the ones you only get by collecting
export const guestPaints = (paints) => (paints || []).filter((p) => p && !p.reward && typeof p.color === 'string' && typeof p.label === 'string');

// the chosen colour, or null without a list
export function chosenPaint(world, paints) {
  const list = guestPaints(paints);
  if (!list.length) return null;
  const i = world && world.coopLakKeuze ? world.coopLakKeuze.i | 0 : 0;
  return list[((i % list.length) + list.length) % list.length];
}

// next colour; returns the new choice
export function nextGuestPaint(world, paints) {
  const list = guestPaints(paints);
  if (!world || !list.length) return null;
  const k = world.coopLakKeuze || (world.coopLakKeuze = { i: 0 });
  k.i = ((k.i | 0) + 1) % list.length;
  return list[k.i];
}

export const PAINT_TEXT = {
  kies: (p) => `Kleur: ${p.label}. {R} spuit, {SHIFT}+{R} volgende kleur.`,
  spuit: (p) => `Overspuiten in ${p.label} gevraagd.`,
};

// The R key of a guest in the bay: { spray, kleur, tekst }. With Shift the next colour (no spray); without, a spray request in the chosen colour
// (kleur null without a list: the world then picks the next colour, as before #1560).
export function guestPaintKey(world, paints, shift) {
  if (shift) { const p = nextGuestPaint(world, paints); return { spray: false, kleur: null, tekst: p ? PAINT_TEXT.kies(p) : '' }; }
  const p = chosenPaint(world, paints);
  return { spray: true, kleur: p ? p.color : null, tekst: p ? PAINT_TEXT.spuit(p) : '' };
}
