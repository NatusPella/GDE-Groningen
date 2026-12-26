// Ruig gras en riet langs de sloten van de kaart (#1884): op het Groninger land staan de slootkanten tot kniehoogte en hoger vol, en zonder
// die randen is een vlak weiland een biljartlaken. Alleen beeld: geen botsing, geen opslag, alles volgt uit de waterrijen van de tegels en
// de plek zelf. Samen spelen: host en gast rekenen hetzelfde uit, er gaat niets over het net. Puur en Node-safe; de tekenlaag staat in
// bermgroei3d.js.

export const BERM_R = 130; // m: pollen rond de speler
export const BERM_STAP = 1.3; // m: afstand tussen twee pollen langs een oever
export const BERM_UIT = 0.35; // m: zover van de waterlijn op de kant
export const BERM_CAP = 5000;

const ruis = (x, y, k) => {
  const s = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453;
  return s - Math.floor(s);
};

// rijen: waterrijen met { kind, pts: [[x, y], ...] }. vrij(x, y): false op een weg of in een ander water. Geeft [x, y, schaal, draai], de
// dichtstbijzijnde eerst afgekapt op cap.
export function bermPunten(rijen, px, py, { r = BERM_R, stap = BERM_STAP, cap = BERM_CAP, vrij = null } = {}) {
  const uit = [];
  const r2 = r * r;
  for (const w of rijen || []) {
    const P = w && w.kind === 'sloot' ? w.pts : null;
    if (!P || P.length < 3) continue;
    let opp = 0;
    for (let i = 0; i < P.length; i++) {
      const a = P[i],
        b = P[(i + 1) % P.length];
      opp += a[0] * b[1] - b[0] * a[1];
    }
    const kant = opp >= 0 ? 1 : -1; // naar buiten: hangt van de draairichting van de ring af
    for (let i = 0; i < P.length; i++) {
      const a = P[i],
        b = P[(i + 1) % P.length];
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        len = Math.hypot(dx, dy);
      if (!(len > 0.01)) continue;
      const nx = (dy / len) * kant,
        ny = (-dx / len) * kant;
      for (let t = stap / 2; t < len; t += stap) {
        const bx = a[0] + (dx * t) / len,
          by = a[1] + (dy * t) / len;
        const h = ruis(Math.round(bx * 4), Math.round(by * 4), 1);
        const x = bx + nx * (BERM_UIT + h * 0.5) + (ruis(bx, by, 2) - 0.5) * 0.4;
        const y = by + ny * (BERM_UIT + h * 0.5) + (ruis(bx, by, 3) - 0.5) * 0.4;
        const d2 = (x - px) * (x - px) + (y - py) * (y - py);
        if (d2 > r2 || (vrij && !vrij(x, y))) continue;
        uit.push([x, y, 0.65 + ruis(bx, by, 4) * 0.75, ruis(bx, by, 5) * Math.PI * 2, d2]);
      }
    }
  }
  if (uit.length > cap) {
    uit.sort((m, n) => m[4] - n[4]);
    uit.length = cap;
  }
  return uit;
}

export const BERM_WEG = 1.4; // m: zover van de rand van elke weg of pad
export const BERM_HUIS = 18; // m: in een dorp of op een erf is de kant gemaaid

// Waar een pol mag staan: niet op of vlak naast een weg (rijen met { pts, width }), niet bij een gebouw (rijen met { bounds }).
export function bermVrij(wegen, panden) {
  const stukken = [];
  for (const w of wegen || []) {
    const P = w && w.pts;
    if (!P) continue;
    const vrij = (w.width || 5) / 2 + BERM_WEG;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1],
        b = P[i];
      stukken.push([
        a[0],
        a[1],
        b[0] - a[0],
        b[1] - a[1],
        vrij,
        Math.min(a[0], b[0]) - vrij,
        Math.max(a[0], b[0]) + vrij,
        Math.min(a[1], b[1]) - vrij,
        Math.max(a[1], b[1]) + vrij,
      ]);
    }
  }
  const huizen = (panden || []).map((p) => p && p.bounds).filter(Boolean);
  return (x, y) => {
    for (const b of huizen)
      if (x > b[0] - BERM_HUIS && x < b[2] + BERM_HUIS && y > b[1] - BERM_HUIS && y < b[3] + BERM_HUIS) return false;
    for (const [ax, ay, dx, dy, vrij, x0, x1, y0, y1] of stukken) {
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(x - ax - dx * t, y - ay - dy * t) < vrij) return false;
    }
    return true;
  };
}
