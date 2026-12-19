// Een stabiel id uit de positie (#1184): winkels, garages, horeca, kits en koe-plekken krijgen een id dat alleen van de plek afhangt
// (soort + de plek op 0,5 m afgerond), niet van de volgorde waarin tegels binnenkomen. Dan kan de plaatsing per cluster of gebakken
// in de wereld en verspringt een opgeslagen id niet als de wereld anders wordt opgebouwd. Een oud (volgorde)id uit een save wordt
// via de opgeslagen positie omgezet (migreerId); zonder positie blijft het oude id gelden.
// Puur (geen THREE, geen DOM, geen opslag): scripts/positieid_test.mjs. Samen spelen: de wereld is van wie het spel opende, maar het id
// hangt alleen van de plek af, dus host en gast komen op hetzelfde id uit zonder iets te sturen.
export const POS_GRID = 0.5; // meter
const KIND = { shop: 's', garage: 'g', cafe: 'c', kit: 'k', koe: 'o', building: 'b', brug: 'r' }; // brug: een wegrij van bridge_fixes.json (bridgefixes.js, #1712)
export const idKinds = () => Object.keys(KIND);
const q = (v) => Math.round(v / POS_GRID);
const b36 = (n) => (n < 0 ? '-' : '') + Math.abs(n).toString(36);

// 'sx1a_-3f' voor een winkel op (x, y); hetzelfde voor dezelfde plek, altijd
export function positieId(kind, x, y) {
  const k = KIND[kind];
  if (!k || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  return `${k}${b36(q(x))}_${b36(q(y))}`;
}
// de plek terug uit een positieId (op de rasterafronding nauwkeurig) of null
export function positieVanId(id) {
  const m = /^([a-z])(-?[0-9a-z]+)_(-?[0-9a-z]+)$/.exec(String(id || ''));
  if (!m) return null;
  const f = (s) => (s[0] === '-' ? -parseInt(s.slice(1), 36) : parseInt(s, 36)) * POS_GRID;
  return { kind: Object.keys(KIND).find((n) => KIND[n] === m[1]) || null, x: f(m[2]), y: f(m[3]) };
}
// Ids voor een lijst plekken [{ x, y, ... }]: de eigen positieId, en bij twee op dezelfde plek (zelfde afronding) een vaste volgnummer-
// toevoeging op de volgorde van een tweede sleutel (naam), zodat de uitkomst niet van de invoervolgorde afhangt.
export function wijsIdsToe(kind, items, sleutel = (it) => String(it.name || it.naam || '')) {
  const groepen = new Map();
  for (const it of items) {
    const id = positieId(kind, it.x, it.y);
    if (!id) continue;
    if (!groepen.has(id)) groepen.set(id, []);
    groepen.get(id).push(it);
  }
  const uit = new Map();
  for (const [id, lijst] of groepen) {
    lijst.sort((a, b) => (sleutel(a) < sleutel(b) ? -1 : sleutel(a) > sleutel(b) ? 1 : 0));
    lijst.forEach((it, i) => uit.set(it, i === 0 ? id : `${id}.${i}`));
  }
  return uit;
}
// Een opgeslagen verwijzing { id, x?, y?, kind? } naar het huidige id. Heeft de save al een positieId (herkenbaar) dan blijft hij; een
// oud id met opgeslagen positie wordt omgezet; zonder positie blijft het oude id (de aanroeper zoekt het dan op de oude manier).
export function migreerId(ref, kind) {
  if (!ref) return null;
  if (typeof ref.id === 'string' && positieVanId(ref.id)) return { id: ref.id, gemigreerd: false };
  if (Number.isFinite(ref.x) && Number.isFinite(ref.y)) {
    const id = positieId(ref.kind || kind, ref.x, ref.y);
    if (id) return { id, gemigreerd: true, oud: ref.id };
  }
  return { id: ref.id, gemigreerd: false, onbekend: true };
}
// Een lijst opgeslagen verwijzingen in een keer; geeft ook terug hoeveel er zijn omgezet (voor het logboek van de migratie).
export function migreerLijst(refs, kind) {
  const uit = [];
  let omgezet = 0, onbekend = 0;
  for (const r of refs || []) {
    const m = migreerId(r, kind);
    if (!m) continue;
    if (m.gemigreerd) omgezet++;
    if (m.onbekend) onbekend++;
    uit.push({ ...r, id: m.id });
  }
  return { refs: uit, omgezet, onbekend };
}
