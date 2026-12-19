// Kleding per leeftijdscategorie (besluit eigenaar 19-12, #1460): technisch past ALLE kleding op ELKE categorie (hetzelfde basismodel, schaling naar de leeftijdsmaten);
// per leeftijd is er alleen een ADVIES voor NPC's: `advies: { student, volwassen, bejaard }` per stuk in clothingdata.js (gewichten, de kleding-agent levert ze).
// Het advies is een kans, geen filter: een bejaarde draagt zelden een crop top maar het kan (gewicht laag, niet nul). De speler en de karaktermaker kiezen alles.
import { npcOutfit, outfitToLook } from './clothing.js';
import { ITEM_BY_ID, ROLE_POOLS, parsePiece } from './clothingdata.js';
import { migreerLeeftijd } from './leeftijd.js';

const hashw = (seed, k) => { const x = Math.sin(Number(seed) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
const SLOTS = ['top', 'outer', 'bottom', 'shoes', 'hat'];

// Standaardadvies zolang een stuk geen eigen `advies` heeft (de kleding-agent overschrijft dit per stuk): laag, nooit nul.
function standaardAdvies(item, cat) {
  const id = item.id, kind = item.kind;
  if (cat === 'bejaard') {
    if (kind === 'kitshirt' || kind === 'kitlong' || kind === 'kitshorts' || kind === 'cleat1' || kind === 'cleat2' || kind === 'cleat3' || kind === 'cleat4') return 0.2;
    if (/wielerbroek|wielershirt|opwarm|hardloop|bandshirt|festival/.test(id)) return 0.2;
    return 1;
  }
  return 1;
}
// Het gewicht van een stuk voor een categorie: item.advies[cat] als het er is, anders het standaardadvies. Altijd >= 0,02 (een kans, geen filter).
export function adviesGewicht(item, cat) {
  if (!item) return 1;
  cat = migreerLeeftijd(cat);
  const a = item.advies && Number.isFinite(item.advies[cat]) ? item.advies[cat] : standaardAdvies(item, cat);
  return Math.max(0.02, a);
}

// Een NPC-outfit met het advies: elk stuk dat laag scoort voor deze categorie, wordt met kans (1 - gewicht) vervangen door een ander stuk uit de pool van de rol
// (gewogen met het advies); behoudt de kleur als het nieuwe stuk die kent. Voor een kind daarna de guard (kindWorn).
export function adviesOutfit(seed, role, ctx = {}, cat = 'volwassen') {
  cat = migreerLeeftijd(cat);
  let worn = npcOutfit(seed, role, { ...ctx, old: ctx.old || cat === 'bejaard' });
  const pool = ROLE_POOLS[role] || ROLE_POOLS.voetganger;
  if (!pool.sets) {
    SLOTS.forEach((slot, k) => {
      const x = worn[slot] ? parsePiece(worn[slot]) : null;
      if (!x || worn[slot] == null) return;
      const w = adviesGewicht(x.item, cat);
      if (w >= 1 || hashw(seed, 600 + k) < w) return;
      const lijst = (pool[slot] || []).filter((e) => e[0] && ITEM_BY_ID[e[0]]);
      if (!lijst.length) return;
      const gew = lijst.map((e) => (e[1] || 1) * adviesGewicht(ITEM_BY_ID[e[0]], cat));
      let r = hashw(seed, 620 + k) * gew.reduce((a, b) => a + b, 0), keuze = lijst[lijst.length - 1][0];
      for (let i = 0; i < lijst.length; i++) { r -= gew[i]; if (r < 0) { keuze = lijst[i][0]; break; } }
      const it = ITEM_BY_ID[keuze], kleur = it.colors.includes(x.color) ? x.color : it.colors[Math.floor(hashw(seed, 640 + k) * it.colors.length)];
      worn = { ...worn, [slot]: `${keuze}.${kleur}` };
    });
  }
  return worn;
}
// Zoals npcLook (clothing.js), met het advies van de categorie.
export function npcLookVoorLeeftijd(seed, role, ctx, base, cat) { return outfitToLook(adviesOutfit(seed, role, ctx, cat), base); }

