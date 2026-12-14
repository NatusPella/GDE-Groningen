// De kans- en prijstabellen van de kiosk (shops.js, sectie Geluk): [kans, prijs] per rij, gekozen in volgorde van de rijen.
// Pure data: scripts/gok_norm_test.mjs houdt elke tabel onder een verwachting van 1,0 (#1648): gokken is plezier, geen geldkraan.
export const SCRATCH = [[0.002, 500], [0.018, 50], [0.08, 15], [0.2, 5]];
export const LOTTERY = [[0.004, 2500], [0.05, 200]];
export const SCRATCH_SMALL = [[0.005, 150], [0.05, 10], [0.15, 2]];
// Inleg per soort, zoals de winkel hem vraagt.
export const GOK_INLEG = { scratch: 5, lot: 25, duif: 2 };
// Verwachte uitbetaling per euro inleg (de rijen sluiten elkaar uit).
export const gokVerwachting = (tabel, inleg) => tabel.reduce((s, [p, w]) => s + p * w, 0) / inleg;
