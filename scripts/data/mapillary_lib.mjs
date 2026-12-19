// Parsers en mappers voor de Mapillary-map_features (docs/ECHTE-DATA-STRAATBEELD.md). Puur: geen netwerk, geen token.
import fs from 'node:fs';
import { wgsToRd } from '../../game/js/rdnew.js';

// de snelheden die de bordcatalogus (roadsigns/catalog.js) kent
const SPEEDS = new Set([5, 10, 15, 20, 30, 40, 50, 60, 70, 80, 90, 100, 120, 130]);
export const MAPPING = JSON.parse(fs.readFileSync(new URL('./mapillary_mapping.json', import.meta.url), 'utf8'));
const PATTERNS = MAPPING.patronen.map((p) => ({ re: new RegExp(p.re), id: p.id }));
const FPATTERNS = MAPPING.meubilairPatronen.map((p) => ({ re: new RegExp(p.re), kind: p.kind }));

// 'regulatory--stop--g1' -> 'regulatory--stop'
export const baseClass = (v) => String(v || '').replace(/--g\d+$/i, '');

// -> { cat: 'bord', id } | { cat: 'meubel', kind } | null (niet bekend)
export function classify(value, validIds = null) {
  const base = baseClass(value);
  if (!base) return null;
  if (Object.hasOwn(MAPPING.borden, base)) { const id = MAPPING.borden[base]; return id && (!validIds || validIds.has(id)) ? { cat: 'bord', id } : null; }
  for (const p of PATTERNS) {
    const m = p.re.exec(base);
    if (m) { const id = p.id.replace(/\$(\d)/g, (_, i) => m[+i]); const sp = /^A[124]-(\d+)/.exec(id); if (sp && !SPEEDS.has(+sp[1])) return null; return !validIds || validIds.has(id) ? { cat: 'bord', id } : null; }
  }
  if (Object.hasOwn(MAPPING.meubilair, base)) { const k = MAPPING.meubilair[base]; return k ? { cat: 'meubel', kind: k } : null; }
  for (const p of FPATTERNS) if (p.re.test(base)) return { cat: 'meubel', kind: p.kind };
  return null;
}

// maanden sinds 2000-01 uit een ISO-tekst ('2021-12-23T03:24:54+0000') of een tijdstempel in ms
export function monthsSince2000(v) {
  const d = typeof v === 'number' ? new Date(v) : new Date(String(v).replace(/\+0000$/, 'Z'));
  if (Number.isNaN(d.getTime())) return null;
  return (d.getUTCFullYear() - 2000) * 12 + d.getUTCMonth();
}

// Een ruwe map_feature -> { id, rx, ry (RD m), hdg, first, last, cls } of null; geen bijdrager, geen foto.
export function parseFeature(f, validIds = null) {
  if (!f || !f.geometry || !Array.isArray(f.geometry.coordinates)) return null;
  const [lon, lat] = f.geometry.coordinates;
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || lat < 52 || lat > 54 || lon < 5.5 || lon > 8) return null;
  const cls = classify(f.object_value, validIds);
  if (!cls) return null;
  const [rx, ry] = wgsToRd(lat, lon);
  const first = f.first_seen_at ? monthsSince2000(f.first_seen_at) : null, last = f.last_seen_at ? monthsSince2000(f.last_seen_at) : null;
  const hdg = Number.isFinite(f.aligned_direction) ? ((f.aligned_direction % 360) + 360) % 360 : null;
  return { cls, id: cls.cat === 'bord' ? cls.id : cls.kind, rx: Math.round(rx * 10) / 10, ry: Math.round(ry * 10) / 10, hdg, first: first === null ? last : first, last: last === null ? first : last };
}

// recent: laatst gezien binnen `years` jaar voor `nowMonths`
export const recent = (r, nowMonths, years = 5) => r.last !== null && nowMonths - r.last <= years * 12;

// Dubbelen: dezelfde soort binnen `r` m is een stuk (de nieuwste waarnemingen winnen, eerste zien = vroegste). Deterministisch.
export function dedupe(rows, r = 3) {
  const sorted = rows.slice().sort((a, b) => a.id.localeCompare(b.id) || a.rx - b.rx || a.ry - b.ry);
  const grid = new Map();
  const out = [];
  const key = (id, cx, cy) => id + '|' + cx + '|' + cy;
  for (const row of sorted) {
    const cx = Math.floor(row.rx / (r * 2)), cy = Math.floor(row.ry / (r * 2));
    let hit = null;
    for (let dx = -1; dx <= 1 && !hit; dx++) for (let dy = -1; dy <= 1 && !hit; dy++) {
      const g = grid.get(key(row.id, cx + dx, cy + dy));
      if (g) for (const o of g) if (Math.hypot(o.rx - row.rx, o.ry - row.ry) <= r) { hit = o; break; }
    }
    if (hit) {
      hit.first = Math.min(hit.first, row.first);
      if (row.last > hit.last) { hit.last = row.last; if (row.hdg !== null) hit.hdg = row.hdg; }
      if (hit.hdg === null && row.hdg !== null) hit.hdg = row.hdg;
    } else {
      const o = { ...row };
      out.push(o);
      const k = key(row.id, cx, cy);
      (grid.get(k) || grid.set(k, []).get(k)).push(o);
    }
  }
  return out;
}
