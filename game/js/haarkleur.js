// Haarkleuren voor de figuurmakers en de galerij (puur). Het spel kleurt haar en wenkbrauwen uit look.hair (modularpeople.js colorFor: haar x1, wenkbrauw, snor en baard x0,8):
// kies een kleur hier, zet hem als `hair` in de uiterlijkopties (buildModularFromAppearance({ hair })) en het haar op elke stijl en lichaamsvorm heeft precies die tint.
export const HAAR_PALET = Object.freeze({
  zwart: ['Zwart', 0x1b1a1a], donkerbruin: ['Donkerbruin', 0x3b2a1e], bruin: ['Bruin', 0x5a3a22], kastanje: ['Kastanje', 0x7a3b22], blond: ['Blond', 0xc9a45a], platinablond: ['Platinablond', 0xe6dcc0],
  koper: ['Koper', 0xa8481f], grijs: ['Grijs', 0x8a8a8a], wit: ['Wit', 0xe8e8e8], blauw: ['Blauw', 0x2e5fa8], roze: ['Roze', 0xd96aa0], groen: ['Groen', 0x3a9a5a], paars: ['Paars', 0x7a4aa8],
});
export const HAAR_IDS = Object.freeze(Object.keys(HAAR_PALET));
// kleur: een id uit HAAR_PALET of een sRGB-getal; stijl: de haarstijl (alleen voor wie een stijlkeuze toont; de kleur hangt er niet van af). Geeft de tinten die het lichaam toont.
export function kleurVanHaar(stijl, kleur) {
  const hex = typeof kleur === 'number' ? kleur : HAAR_PALET[kleur] ? HAAR_PALET[kleur][1] : null;
  if (hex == null) return null;
  const k = (f) => (Math.round(((hex >> 16) & 255) * f) << 16) | (Math.round(((hex >> 8) & 255) * f) << 8) | Math.round((hex & 255) * f);
  return { stijl: stijl ?? null, hex, haar: hex, wenkbrauw: k(0.8), baard: hex };
}
