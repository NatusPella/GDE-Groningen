// De plaatsing van de kunstwerken op de echte kaart (v077-x-kunst): pure regels, geen three. De kaart komt als argument (roadsNear,
// groundHeightAt, isInsideBuilding, water); dezelfde kaart geeft dezelfde plek en draairichting, dus iedere speler van een sessie ziet
// dezelfde beelden (Samen spelen: statisch en deterministisch, niets over het net).
import { vrij } from '../ambienceplan.js';
import { KUNST_BUDGET, KLEIN_H, hash, ontdekTekst } from './kunstdata.js';

// Beelden die een andere laag al tekent (het Witte Paard van de sfeerlaag, ambience3d.js): wel een ontdekking, geen tweede model.
export const EIGEN_MODEL = new Set(['Q2676704']);

const grond = (map, x, y) => { try { const g = map.groundHeightAt ? map.groundHeightAt(x, y, 50) : 0; return Number.isFinite(g) ? g : null; } catch (e) { return null; } };
export const isKlein = (r) => r.h + (r.sok || 0) < KLEIN_H + 0.2;
export const zichtVan = (r) => (isKlein(r) ? KUNST_BUDGET.zichtKlein : KUNST_BUDGET.zichtGroot);

// Groepeer de kunstwerken in zones van hooguit ~150 m rond het eerste lid, zodat één zone een paar samengevoegde meshes kost.
export function maakZones(rijen, straal = 150) {
  const zones = [];
  for (const r of rijen.slice().sort((a, b) => a.x - b.x || a.y - b.y)) {
    if (EIGEN_MODEL.has(r.wd)) continue;
    let z = zones.find((q) => Math.hypot(q.x - r.x, q.y - r.y) < straal);
    if (!z) { z = { id: 'kz' + zones.length, x: r.x, y: r.y, leden: [] }; zones.push(z); }
    z.leden.push(r);
    z.x = z.leden.reduce((s, l) => s + l.x, 0) / z.leden.length; z.y = z.leden.reduce((s, l) => s + l.y, 0) / z.leden.length;
  }
  for (const z of zones) { z.r = Math.max(...z.leden.map((l) => Math.hypot(l.x - z.x, l.y - z.y))); z.id = 'kz-' + z.leden.map((l) => l.id).sort()[0]; }
  return zones;
}

// De plek van één beeld: het echte punt, zo nodig een eind opzij als daar een gebouw, water of een rijbaan zit; op maaiveld (groundHeightAt);
// de voorkant naar de dichtstbijzijnde weg (het pad of de straat waar je langskomt). Geeft null als de kaart er nog niet is.
export function plaatsBeeld(map, rij) {
  const r0 = Math.max(0.5, Math.min(2.5, rij.b * 0.45));
  let x = rij.x, y = rij.y, verschoven = 0;
  if (rij.soort !== 'muur' && !vrij(map, x, y, r0)) {
    let gevonden = false;
    for (let ring = 1; ring <= 4 && !gevonden; ring++) {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + hash(rij.id) % 7, d = ring * 1.6;
        const px = rij.x + Math.cos(a) * d, py = rij.y + Math.sin(a) * d;
        if (vrij(map, px, py, r0)) { x = px; y = py; verschoven = d; gevonden = true; break; }
      }
    }
  }
  const g = grond(map, x, y);
  if (g === null) return null;
  let hoek = ((hash(rij.id) % 8) * Math.PI) / 4, dichtst = 40;
  try {
    for (const w of map.roadsNear(x, y, 40)) {
      if (!w.pts) continue;
      for (let i = 1; i < w.pts.length; i++) {
        const [ax, ay] = w.pts[i - 1], [bx, by] = w.pts[i];
        const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
        const qx = ax + dx * t, qy = ay + dy * t, d = Math.hypot(qx - x, qy - y);
        if (d < dichtst && d > 0.3) { dichtst = d; hoek = Math.atan2(qy - y, qx - x); }
      }
    }
  } catch (e) { hoek = ((hash(rij.id) % 8) * Math.PI) / 4; } // een kaart zonder wegen: de vaste draai blijft
  return { id: rij.id, x, y, g, hoek, verschoven };
}

// --- ontdekking (verzamelboekje Kunstroute) ---------------------------------------------------------------------------------------------
export const ONTDEK_M = 22;
export const ontdekStraal = (r) => Math.max(14, Math.min(40, ONTDEK_M + r.b * 0.8));
export function dichtbij(rijen, x, y, gevonden = new Set()) {
  const uit = [];
  for (const r of rijen) { if (gevonden.has(r.id)) continue; if (Math.hypot(r.x - x, r.y - y) <= ontdekStraal(r)) uit.push(r); }
  return uit;
}
// De korte, neutrale regel voor het boekje; nooit een persoonsnaam (de naam van het werk is al persoonsvrij).
export const boekRegel = (r) => ({ id: r.id, titel: r.naam, tekst: ontdekTekst(r), plaats: r.plaats });
// De mijlpalen van Kunstkenner (prestaties kunst_25, kunst_50, kunst_100).
export const KUNST_MIJLPALEN = [25, 50, 100];
// De kaartpictogrammen: alleen na een ontdekking (de rest blijft in de mist).
export function kunstPins(rijen, gevonden) {
  const set = gevonden instanceof Set ? gevonden : new Set(gevonden || []);
  return rijen.filter((r) => set.has(r.id)).map((r) => ({ id: r.id, x: r.x, y: r.y, naam: r.naam, kind: 'kunst' }));
}
