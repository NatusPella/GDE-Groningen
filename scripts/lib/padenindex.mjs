// De wegen op maaiveld als zoekindex, voor de watergaten van het vaarnet (F3y, #1460): een stuk water dat het vaarnet toevoegt
// (vaarnet.mjs closeGaps, clusterGaps, autoLinks) mag geen pad op maaiveld onder water zetten waar de kaart zelf droog is. Daar ligt
// een dam of een duiker: de weg gaat eroverheen, het water eronderdoor (de Langelaan in Delfzijl: de auto van de spelbot viel van het
// fietspad in een gat dat de kaart niet heeft). Een brug, een tunnel en een weg met een dek (z boven maaiveld) tellen niet: daar hoort
// het water onder.
//   const paden = padenIndex(roads, water) of await laadPaden(dir);   paden.droog(veelhoek) -> { pad, auto, namen }   paden.raakt(veelhoek)
// roads en water: de tegelrijen (tegelrijen.mjs leesTegelRijen) of de rijen van de kaart.
import { leesTegelRijen, heeftTegels } from './tegelrijen.mjs';

const BLOK = 50;
const STAP = 1; // m tussen de proefpunten op de middenlijn
const HOOG_MAAIVELD = 0.5; // zelfde grens als tegelrijen.mjs wegRaster: tot hier ligt een weg nog op maaiveld
export const PAD_CATS = new Set(['foot', 'cycle']);
const CAR_CATS = new Set(['major', 'normal', 'minor', 'service']);

function binnen(x, y, P) {
  let ins = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const xi = P[i][0], yi = P[i][1], xj = P[j][0], yj = P[j][1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}
const bbox = (P) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of P) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
  return [x0, y0, x1, y1];
};
function grid(items, boxOf) {
  const g = new Map();
  for (const it of items) {
    const [x0, y0, x1, y1] = boxOf(it);
    for (let i = Math.floor(x0 / BLOK); i <= Math.floor(x1 / BLOK); i++) for (let j = Math.floor(y0 / BLOK); j <= Math.floor(y1 / BLOK); j++) {
      const k = i * 100003 + j;
      (g.get(k) || g.set(k, []).get(k)).push(it);
    }
  }
  return g;
}
function near(g, [x0, y0, x1, y1]) {
  const out = new Set();
  for (let i = Math.floor(x0 / BLOK); i <= Math.floor(x1 / BLOK); i++) for (let j = Math.floor(y0 / BLOK); j <= Math.floor(y1 / BLOK); j++) for (const it of g.get(i * 100003 + j) || []) out.add(it);
  return out;
}

export function padenIndex(roads, water) {
  // de proefpunten van elke weg op maaiveld: om de STAP m op de middenlijn, zonder brug, tunnel of dek
  const punten = [];
  for (const r of roads || []) {
    if (!r || !r.pts || r.pts.length < 2 || r.bridge || r.tunnel || r.layer < 0) continue;
    const pad = PAD_CATS.has(r.cat), auto = CAR_CATS.has(r.cat);
    if (!pad && !auto) continue;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, ay] = r.pts[i], [bx, by] = r.pts[i + 1], L = Math.hypot(bx - ax, by - ay);
      const n = Math.max(1, Math.ceil(L / STAP));
      for (let s = 0; s <= n; s++) {
        const t = s / n;
        const z = r.z && r.z.length > i + 1 ? r.z[i] + (r.z[i + 1] - r.z[i]) * t : 0;
        if (Math.abs(z) > HOOG_MAAIVELD) continue;
        punten.push({ x: ax + (bx - ax) * t, y: ay + (by - ay) * t, pad, naam: r.name || r.type || r.cat });
      }
    }
  }
  const pg = grid(punten, (p) => [p.x, p.y, p.x, p.y]);
  const ws = (water || []).filter((w) => w && w.pts && w.pts.length > 2).map((w) => ({ pts: w.pts, b: bbox(w.pts) }));
  const wg = grid(ws, (w) => w.b);
  const nat = (x, y) => { for (const w of near(wg, [x, y, x, y])) if (x >= w.b[0] && x <= w.b[2] && y >= w.b[1] && y <= w.b[3] && binnen(x, y, w.pts)) return true; return false; };
  // de meters pad en autoweg op maaiveld in de veelhoek op een plek waar de kaart geen water heeft
  function droog(P) {
    let pad = 0, auto = 0;
    const namen = new Set();
    for (const p of near(pg, bbox(P))) {
      if (!binnen(p.x, p.y, P) || nat(p.x, p.y)) continue;
      if (p.pad) { pad += STAP; namen.add(p.naam); } else auto += STAP;
    }
    return { pad: Math.round(pad), auto: Math.round(auto), namen: [...namen] };
  }
  // ligt er minstens één punt pad op maaiveld in de veelhoek waar de kaart droog is (stopt bij het eerste)
  function raakt(P) {
    for (const p of near(pg, bbox(P))) if (p.pad && binnen(p.x, p.y, P) && !nat(p.x, p.y)) return true;
    return false;
  }
  return { aantalPunten: punten.length, droog, raakt };
}

// De paden van een gebouwde wereld (index.json en index-provincie.json); null zonder tegels.
export async function laadPaden(dir) {
  if (!dir || !heeftTegels(dir)) return null;
  const rows = await leesTegelRijen(dir);
  return padenIndex(rows.roads, rows.water);
}
