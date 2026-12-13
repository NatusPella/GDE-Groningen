// Zomerse kleurpaletten voor een woning (#1424, afgestemd met golf1-p08 Startwoning, #1409). startwoning.js kent vier sfeerids (warm, hout, koel,
// licht); de interieurbouwer (interiors.js opts.style, homeRecipe in interiorlayout.js) leest { wall, floor, accent, fabric } als hex-getallen.
// Alles zomers (constitution 3): geen donkere of winterse tinten. Puur, zonder DOM. scripts/woonpalet_test.mjs.

export const WOON_PALETTEN = {
  warm: { wall: 0xf4d9a8, floor: 0xd9a05a, accent: 0xd0652a, fabric: 0xc8472f },
  hout: { wall: 0xf1e2b8, floor: 0xe0b070, accent: 0x4f9a52, fabric: 0x3f8a4c },
  koel: { wall: 0xd2e6f0, floor: 0xb8d4dc, accent: 0x2f74b8, fabric: 0x2a8fa0 },
  licht: { wall: 0xfaf0d0, floor: 0xe8cf9a, accent: 0xe0a23a, fabric: 0xee8a58 },
};

// Onbekend of leeg id: de eerste (warm), zodat een oude save of een nieuw id nooit een grijze kamer geeft.
export function woonPalet(id) {
  return { ...(WOON_PALETTEN[id] || WOON_PALETTEN.warm) };
}
