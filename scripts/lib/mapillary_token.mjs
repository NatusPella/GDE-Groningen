// Vindt het Mapillary-token (een geheim, constitution 5) zonder het ooit te tonen; zelfde patroon als scripts/ai/keys.mjs.
// Bronnen, in volgorde: de omgevingsvariabele MAPILLARY_TOKEN, een .env (GDE_ENV, deze checkout, de hoofdmap drie niveaus omhoog),
// en het bestand ~/.gde/mapillary.token (of GDE_MAPILLARY_TOKEN_FILE). Uit een .env worden UITSLUITEND regels gelezen waarvan de NAAM
// met MAPILLARY begint; alle andere sleutels (zoals LITELLM_API_KEY) worden niet geladen en niet bewaard.
// De waarde gaat alleen als `access_token` naar graph.mapillary.com; elke tekst die we tonen gaat eerst door mask().
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const PREFERRED = ['MAPILLARY_TOKEN', 'MAPILLARY_ACCESS_TOKEN', 'MAPILLARY_API_TOKEN', 'MAPILLARY_CLIENT_TOKEN'];
export const SHAPE = /^MLY\|/;

export function envFiles(env = process.env, root = ROOT) {
  return [env.GDE_ENV, path.join(root, '.env'), path.join(root, '..', '..', '..', '.env')].filter(Boolean);
}
const parseValue = (raw) => { let v = String(raw).trim(); if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1); return v.trim(); };

// leest uit een .env-tekst alleen MAPILLARY*-variabelen: { NAAM: waarde }
export function mapillaryVars(text) {
  const out = {};
  for (const line of String(text).split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?(MAPILLARY[A-Za-z0-9_]*)\s*=(.*)$/i);
    if (m) { const v = parseValue(m[2]); if (v) out[m[1].toUpperCase()] = v; }
  }
  return out;
}
// SECRET, APP_ID en CLIENT_ID zijn geen access tokens: nooit gebruiken. Naast de vaste namen telt elke MAPILLARY*-naam met TOKEN erin
// (ook de typfout MAPILLARY_ACCESSS_TOKEN) waarvan de waarde met 'MLY|' begint.
const NOT_TOKEN = /SECRET|APP_?ID|CLIENT_?ID/i;
function pick(vars) {
  for (const n of PREFERRED) if (vars[n]) return { name: n, value: vars[n] };
  for (const [n, v] of Object.entries(vars)) if (!NOT_TOKEN.test(n) && /TOKEN/i.test(n) && SHAPE.test(v)) return { name: n, value: v };
  return null;
}

// -> { name, value, source, shapeOk } of null; `source` is 'omgeving' of alleen een bestandsnaam
export function findToken({ env = process.env, files = envFiles(env), readFile = (p) => fs.readFileSync(p, 'utf8') } = {}) {
  const e = {};
  for (const [k, v] of Object.entries(env)) if (/^MAPILLARY/i.test(k) && v && String(v).trim()) e[k.toUpperCase()] = String(v).trim();
  let hit = pick(e);
  if (hit) return { ...hit, source: 'omgeving', shapeOk: SHAPE.test(hit.value) };
  for (const file of files) {
    let text;
    try { text = readFile(file); } catch { continue; }
    hit = pick(mapillaryVars(text));
    if (hit) return { ...hit, source: path.basename(file), shapeOk: SHAPE.test(hit.value) };
  }
  const tf = env.GDE_MAPILLARY_TOKEN_FILE || path.join(os.homedir(), '.gde', 'mapillary.token');
  try { const t = readFile(tf).trim(); if (t) return { name: 'bestand', value: t, source: path.basename(tf), shapeOk: SHAPE.test(t) }; } catch { /* geen bestand */ }
  return null;
}

// maskeert het token (en alles in de vorm van een Mapillary-token of een access_token-parameter)
export function mask(text, token) {
  let s = String(text == null ? '' : text);
  if (token) s = s.split(token).join('***');
  return s.replace(/access_token=[^&\s"']+/g, 'access_token=***').replace(/MLY\|[^\s"'&]+/g, 'MLY|***');
}
