// Bezit in de interieurs (epic Bezit #1095, #1102; epic Interieurs): vult de haken van interiors.js `assignInteriorHooks({ owned, manage, homeStyle })` met het beheer-in-het-pand van bezitbeheer.js.
//   owned(b)        -> true voor een pand van de speler (de deur gaat altijd open; een pand is ALTIJD OPEN, eigenaar 21-11)
//   manage(b, plan) -> { label, sub, run(w), osm, customers, ownerLabel } of null: de toonbank van een eigen pand is het beheer (E), geen winkel
//   customers(b)    -> aantal klantfiguranten (hoogstens 6): interiors.js leest de haak en zet ze erbij (interiorcustomers.js)
//   homeStyle(b)    -> { wall, floor, fabric } voor een eigen pand of een woning die je huurt of kocht via het woningbord (een eigen woning of kantoor krijgt een eigen kleurenstel); assignInteriorHooks combineert met Homebase, het overschrijft niets
// Samen spelen: het beheer is van de eigenaar, host of gast (canManage: het bezit is per speler, #429); een medespeler ziet "Van <naam>" (ownerLabel) en geen beheerknop.
// Het pand van een gebouw uit de wereld: b.osm, anders het dichtstbijzijnde pand van de index binnen 12 m van het midden van de omtrek. Puur op de THREE-loze delen (scripts/bezitinterior_test.mjs).
import * as L from './bezitlive.js';
import { ownerOf, manageView, manageAction, customersAt, canManage, MAX_CUSTOMERS } from './bezitbeheer.js';
import { euro } from './geldtekst.js';
import { sponsorNameOf, hasSponsorPanden } from './sponsorpanden.js';
import { getMarkt, heeftWoning } from './woningmarkt.js';
import { woningVersie } from './bezitwoningen.js';

export const MATCH_R = 12;
export { MAX_CUSTOMERS };

export function osmOfBuilding(b, index = L.getIndexNow()) {
  if (!b) return null;
  if (Number.isFinite(b.osm) && b.osm > 0) return b.osm;
  if (!index || !index.buildings || !Array.isArray(b.pts) || !b.pts.length) return null;
  let sx = 0, sy = 0, k = 0;
  for (const p of b.pts) { if (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) { sx += p[0]; sy += p[1]; k++; } }
  if (!k) return null;
  const cx = sx / k, cy = sy / k;
  let best = null, bd = MATCH_R;
  for (const c of index.buildings.near(cx, cy, MATCH_R)) { const d = Math.hypot(c.x - cx, c.y - cy); if (d <= bd) { bd = d; best = c; } }
  return best ? best.osm : null;
}

// De naam op de gevel: de verzonnen sponsornaam van het voetbal als dit pand een sponsorpand is, anders de gewone naam (shopsigns3d.js).
export function facadeName(b, fallback) {
  const osm = osmOfBuilding(b);
  return (osm != null && sponsorNameOf(osm)) || fallback;
}

// Het bord voor een pand: een winkelpand houdt zijn eigen pui (b.shopFront), een sponsorpand zonder winkelpui (een zuivelhoeve, een kantoor) krijgt een bord boven de voordeur uit b.entrance.
// Geeft { front, name, hex } voor signLayout/signColors of null; alleen verzonnen sponsornamen komen zo op een pand zonder winkelpui.
export const SPONSOR_SIGN_HEX = 0x1f3a5f;
export function signSpecFor(b) {
  if (!b) return null;
  const f = b.shopFront;
  if (f && f.name) return { front: f, name: facadeName(b, f.name), hex: f.sign };
  if (!hasSponsorPanden()) return null;
  const osm = osmOfBuilding(b), name = osm != null ? sponsorNameOf(osm) : null, e = b.entrance;
  if (!name || !e || !(e.len > 1.2) || !Number.isFinite(e.c) || !Number.isFinite(e.h)) return null;
  const half = Math.max(0.5, (e.w || 1) / 2) + 0.8;
  const s0 = Math.max(0.15, e.c - half), s1 = Math.min(e.len - 0.15, e.c + half);
  if (s1 - s0 < 0.9) return null;
  const top = Math.min(e.h + 0.1, Math.max(e.h, (e.floorH || 3) - 0.5));
  return { front: { ax: e.ax, ay: e.ay, tx: e.tx, ty: e.ty, nx: e.nx, ny: e.ny, s0, s1, top }, name, hex: SPONSOR_SIGN_HEX };
}

// De omzetregel in het interieur: wat het pand vandaag doet, in gewone woorden (altijd Nederlands, nooit een leeg veld).
export function revenueLine(view) {
  if (!view) return '';
  const r = view.report;
  if (!r) return `${view.name}: nog geen cijfers.`;
  const kl = view.customers === 1 ? '1 klant' : `${view.customers} klanten`;
  return `${view.name}: omzet ${euro(r.revenue)}, netto ${euro(r.net)}, ${kl}, kwaliteit ${view.quality}%.`;
}

// Wat de toonbank toont voor een pand: de eigenaar de beheerregel, een medespeler (of een claim) "Van <naam>", een vreemd pand niets.
export function counterFor(osm, w = null) {
  const own = ownerOf(osm, claimName(osm));
  if (!own.mine) return own.label ? { mine: false, label: own.label, sub: 'Het pand van een medespeler' } : null;
  const view = manageView(osm, w);
  if (!view) return null;
  return { mine: true, label: 'Beheer', sub: revenueLine(view), view };
}
function claimName(osm) { try { const c = L.claimOfKey(osm); return c && c.name ? c.name : null; } catch (e) { return null; } }

// De haken. opts.openMenu(w, osm) (optioneel) opent het volledige Bezit-menu op dit pand; zonder dat meldt de beheerknop de omzetregel en doet E bij een lage kwaliteit niets duurs.
// Een eigen pand krijgt een vast kleurenstel naar zijn OSM-id: hetzelfde in elke sessie, en een ander dan het stel dat de ruit liet zien.
export const OWN_STYLES = [
  { wall: 0xe8dcc4, floor: 0x8a6a45, fabric: 0x4f7a6a },
  { wall: 0xdfe6ea, floor: 0x9c8466, fabric: 0x3f6ea8 },
  { wall: 0xefe2d0, floor: 0x6f5a45, fabric: 0xa8553f },
  { wall: 0xe3e8d8, floor: 0xa89678, fabric: 0x7a5f8f },
];
export const ownStyleOf = (osm) => (Number.isFinite(osm) ? OWN_STYLES[Math.abs(osm) % OWN_STYLES.length] : null);

export function makeInteriorHooks({ index = null, openMenu = null, now = () => Date.now() } = {}) {
  const ix = () => index || L.getIndexNow();
  const osmOf = (b) => osmOfBuilding(b, ix());
  // de toonbank wordt elk beeld gevraagd en manageView rekent een dag door: een seconde in het geheugen
  let cached = null;
  const counter = (osm) => { const t = now(); if (!cached || cached.osm !== osm || t - cached.t > 1000) cached = { osm, t, c: counterFor(osm) }; return cached.c; };
  return {
    owned(b) { const osm = osmOf(b); return osm != null && ownerOf(osm).mine; },
    manage(b) {
      const osm = osmOf(b);
      if (osm == null) return null;
      const c = counter(osm);
      if (!c || !c.mine) return null;
      return {
        osm, label: c.label, sub: c.sub, customers: c.view.customers,
        run(w) {
          if (!canManage(w, osm)) { say(w, 'Dit pand beheer je niet.'); return; }
          const v = manageView(osm, w);
          say(w, revenueLine(v));
          if (typeof openMenu === 'function') openMenu(w, osm);
        },
        act: (w, act, value) => manageAction(w, osm, act, value),
      };
    },
    // Een woning uit het woningbord (golf 13, #1409) krijgt hetzelfde vaste kleurenstel als een eigen pand: gehuurd of gekocht, uit de EIGEN markt van de speler (per speler, geen hostrecht).
    homeStyle(b) { const osm = osmOf(b); return osm != null && (ownerOf(osm).mine || heeftWoning(getMarkt(), osm)) ? ownStyleOf(osm) : null; },
    epoch: () => (L.bezitVersion() * 1000003 + woningVersie(getMarkt())) | 0,
    customers(b) { const osm = osmOf(b); return osm != null ? Math.min(MAX_CUSTOMERS, customersAt(osm)) : 0; },
  };
}
function say(w, text) { if (w && w.addMessage) w.addMessage(text, 3.6, { kind: 'tip' }); }

// Aanroepen vanuit main.js: assignInteriorHooks(makeInteriorHooks({ openMenu }))  (een regel).
export function installBezitInterior(assignInteriorHooks, opts = {}) { assignInteriorHooks(makeInteriorHooks(opts)); }
