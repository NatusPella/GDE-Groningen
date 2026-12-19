// Kleine client voor de Mapillary Graph API v4 (https://graph.mapillary.com), alleen voor de ONTWIKKELING (constitution 4: het
// spel haalt niets op). Het token is een geheim (constitution 5):
//   - het komt ALLEEN uit scripts/lib/mapillary_token.mjs (omgeving, MAPILLARY*-regels van de .env, ~/.gde/mapillary.token);
//   - het gaat alleen als `Authorization: OAuth ...`-header mee naar graph.mapillary.com (HTTPS), nooit in de URL;
//   - het komt nooit in een log, foutmelding of bestand: elke tekst die we tonen gaat eerst door mask().
// Verzoeken: hoogstens 2 per seconde, exponentiele backoff bij 429/5xx, User-Agent 'GDE-Groningen-dev/1.0'.

export const HOST = 'graph.mapillary.com';
export const UA = 'GDE-Groningen-dev/1.0';
import { findToken, mask } from './mapillary_token.mjs';
export { findToken, mask };

// null als er (nog) geen token is; geeft alleen de waarde terug (de bron en naam via findToken)
export const readToken = (opts) => { const t = findToken(opts); return t ? t.value : null; };

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Een client. opts.fetch en opts.sleep zijn te vervangen (tests); opts.rps (standaard 2) is het maximum aan verzoeken per seconde.
export function createClient({ token, fetch: f = globalThis.fetch, sleep: sl = sleep, now = () => Date.now(), rps = 2, retries = 3, base = 'https://' + HOST } = {}) {
  if (!token) throw new Error('geen Mapillary-token (zie docs/ECHTE-DATA-STRAATBEELD.md)');
  let last = 0, requests = 0, lastUsage = null;
  const gap = 1000 / rps;
  async function request(pathAndQuery, { binary = false, absolute = false } = {}) {
    for (let t = 0; t <= retries; t++) {
      const wait = gap - (now() - last);
      if (wait > 0) await sl(wait);
      last = now();
      requests++;
      let res;
      try {
        let url;
        if (absolute) { if (!/^https:\/\//.test(pathAndQuery)) throw new Error('alleen https'); url = pathAndQuery; } // een miniatuur-URL (CDN van Mapillary): geen token nodig
        else url = base + pathAndQuery;
        // het token gaat in de header (niet in de URL, zodat het in geen enkele URL-logregel kan komen); alleen naar graph.mapillary.com
        const headers = { 'User-Agent': UA, Accept: binary ? '*/*' : 'application/json' };
        if (!absolute) headers.Authorization = 'OAuth ' + token;
        res = await f(url, { headers });
        const usage = res.headers && res.headers.get && res.headers.get('x-app-usage');
        if (usage) lastUsage = usage.slice(0, 120);
      } catch (e) {
        if (t === retries) throw new Error('netwerkfout: ' + mask(e && e.message, token));
        await sl(Math.min(60000, 1000 * 2 ** t));
        continue;
      }
      if (res.status === 429 || res.status >= 500) {
        if (t === retries) throw new Error('HTTP ' + res.status + ' na ' + (retries + 1) + ' pogingen');
        await sl(Math.min(60000, 2000 * 2 ** t));
        continue;
      }
      if (res.status === 400) {
        // Graph API: code 4 ("Application request limit reached") komt soms als 400
        const txt = await res.text();
        if (/"code"\s*:\s*(4|17|32|613)\b/.test(txt) && t < retries) { await sl(Math.min(60000, 5000 * 2 ** t)); continue; }
        throw new Error('HTTP 400: ' + mask(txt.slice(0, 300), token));
      }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return binary ? Buffer.from(await res.arrayBuffer()) : res.json();
    }
    throw new Error('onbereikbaar');
  }
  return { request, getJson: (p) => request(p), getBinary: (u) => request(u, { binary: true, absolute: true }), get requests() { return requests; }, get usage() { return lastUsage; } };
}

export const qs = (o) => Object.entries(o).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');

// vakken van hoogstens `step` graden (links, onder, rechts, boven) die een bbox [w, s, e, n] dekken
export function tileBbox([w, s, e, n], step = 0.01) {
  const out = [];
  const r = (v) => Math.round(v * 1e6) / 1e6;
  for (let y = s; y < n - 1e-9; y += step) for (let x = w; x < e - 1e-9; x += step) out.push([r(x), r(y), r(Math.min(x + step, e)), r(Math.min(y + step, n))]);
  return out;
}
export const quarter = ([w, s, e, n]) => { const mx = (w + e) / 2, my = (s + n) / 2; return [[w, s, mx, my], [mx, s, e, my], [w, my, mx, n], [mx, my, e, n]]; };

// Alle map_features in een vak: raakt een vak het limiet (5000), dan splitst het in vieren (tot minSide graden).
export async function mapFeaturesIn(client, bbox, { objectValues, fields = 'id,object_value,object_type,geometry,first_seen_at,last_seen_at,aligned_direction', limit = 5000, minSide = 0.0005 } = {}) {
  const p = '/map_features?' + qs({ bbox: bbox.join(','), object_values: objectValues, fields, limit });
  let data;
  try { data = ((await client.getJson(p)) || {}).data || []; }
  // een te zwaar vak (HTTP 500, of 400 met foutcode 100) wordt ook in vieren gesplitst
  catch (e) { if (/HTTP (5\d\d|400)/.test(e.message) && bbox[2] - bbox[0] > minSide) data = new Array(limit); else throw e; }
  if (data.length >= limit && bbox[2] - bbox[0] > minSide) {
    const out = [];
    for (const q of quarter(bbox)) out.push(...await mapFeaturesIn(client, q, { objectValues, fields, limit, minSide }));
    return out;
  }
  return data;
}
