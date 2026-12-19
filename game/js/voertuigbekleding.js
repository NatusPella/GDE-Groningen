// De bekleding en wat er rondslingert in een voertuig, deterministisch per voertuig (#1460). Pure getallen en kleuren, zonder three.js:
// cabin3d.js (de cabine van buiten: NPC's, andere spelers) en carinterior.js (de eigen auto, eerste persoon) gebruiken dezelfde keuze, zodat
// instappen geen sprong in kleur geeft. De keuze komt alleen uit de voertuig-id (die ook de gast al heeft: geen nieuw bericht bij Samen spelen),
// dus iedere speler ziet dezelfde bekleding en dezelfde tas.
// Alleen de klassen zonder eigen bekleding (carinteriorlayout.js klasseStijl: auto, bestel, vrachtwagen); een taxi, politieauto, sportauto en
// ambulance houden hun eigen stof.

export const BEKLEDING = Object.freeze([
  { naam: 'zwart', kleur: 0x2b2d31 },
  { naam: 'grijs', kleur: 0x5b6069 },
  { naam: 'beige', kleur: 0xb3a68c },
  { naam: 'roodbruin', kleur: 0x7a3d30 },
]);
// 0 = niets; de rest staat op de bijrijdersstoel of de achterbank (cabin3d.js)
export const ROMMEL = Object.freeze(['niets', 'tas', 'jas', 'kratje']);
export const BEKLEDING_KLASSEN = Object.freeze(['auto', 'bestel', 'vrachtwagen']);

// FNV-1a over de tekst van de id: stabiel tussen sessies en tussen spelers
export function bekledingHash(id) {
  const s = String(id);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// { stijl: 0..3, rommel: 0..3 } voor dit voertuig; rommel 0 (niets) in twee van de vijf gevallen
export function bekledingVoor(id) {
  const h = bekledingHash(id);
  const stijl = h % BEKLEDING.length;
  const r = Math.floor(h / 4) % 5;
  return { stijl, rommel: r >= ROMMEL.length ? 0 : r };
}
export const bekledingKleur = (stijl) => BEKLEDING[((stijl % BEKLEDING.length) + BEKLEDING.length) % BEKLEDING.length].kleur;
export const wilBekleding = (klasse) => BEKLEDING_KLASSEN.includes(klasse);
