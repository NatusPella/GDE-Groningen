// Referentiebeelden voor de gebouwvergelijking, alleen tijdens de ONTWIKKELING (constitution 4, ADR 0039/0041): het spel haalt hier niets op.
//   Mapillary (CC BY-SA 4.0, Graph API, token uitsluitend via scripts/lib/mapillary_token.mjs; max 4 beelden per gebouw; thumb_1024_url)
//   Wikimedia Commons (alleen CC0, CC BY en CC BY-SA, openbare Commons-API zonder sleutel; alleen de uploader-handle wordt bewaard, nooit een echte naam)
// Alles komt in data/cache/gebouwvergelijk/<slug>/ (buiten git) en wordt niet opnieuw opgehaald. Er komen geen beelden in git, docs of galerij.
import fs from 'node:fs';
import path from 'node:path';
import { createClient, readToken, qs } from './mapillary_api.mjs';

export const CACHE = path.join(process.cwd(), 'data', 'cache', 'gebouwvergelijk');
const rad = (d) => (d * Math.PI) / 180;
export const bearing = (la1, lo1, la2, lo2) => { const y = Math.sin(rad(lo2 - lo1)) * Math.cos(rad(la2)); const x = Math.cos(rad(la1)) * Math.sin(rad(la2)) - Math.sin(rad(la1)) * Math.cos(rad(la2)) * Math.cos(rad(lo2 - lo1)); return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360; };
export const distM = (la1, lo1, la2, lo2) => Math.hypot((la2 - la1) * 111200, (lo2 - lo1) * 111200 * Math.cos(rad(la1)));
export const angDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

// Kandidaatbeelden kiezen (zuiver, getest): rows = Mapillary-beelden { id, geometry, computed_geometry?, compass_angle, computed_compass_angle?, captured_at, is_pano, width }
export function pickMapillary(rows, { lat, lon, big }, max = 4, { radius = 70, maxOff = 28 } = {}) {
  const rr = radius + big, c = [];
  for (const r of rows) {
    if (r.is_pano) continue;
    const g = r.computed_geometry || r.geometry; if (!g) continue;
    const [lo, la] = g.coordinates;
    const hd = r.computed_compass_angle ?? r.compass_angle; if (hd == null) continue;
    const d = distM(lat, lon, la, lo), b = bearing(la, lo, lat, lon), off = angDiff(hd, b);
    if (d < big * 0.6 + 8 || d > rr + 30 || off > maxOff) continue;
    const side = bearing(lat, lon, la, lo);
    c.push({ id: String(r.id), la, lo, hd, d, off, side, at: r.captured_at, score: off + Math.abs(d - (big * 1.4 + 25)) * 0.3 - Math.min(r.width || 0, 4000) / 400 + ((r.captured_at || 0) < Date.UTC(2018, 0) ? 8 : 0) });
  }
  // eerst de beste per kwadrant (voor-, zij- en achterkanten), dan aanvullen met de beste overige, op afstand van minstens 30 graden van gekozen kanten
  c.sort((a, b) => a.score - b.score || (a.id < b.id ? -1 : 1));
  const out = [];
  for (let q = 0; q < 4 && out.length < max; q++) { const x = c.find((v) => Math.floor(((v.side + 45) % 360) / 90) === q); if (x) out.push(x); }
  for (const x of c) { if (out.length >= max) break; if (!out.includes(x) && out.every((o) => angDiff(o.side, x.side) > 30)) out.push(x); }
  return out;
}

let client = null;
const getClient = () => (client ||= createClient({ token: readToken() }));

export async function fetchMapillary(b, { max = 4, dir, fetchImpl, radius = 70, maxOff = 28 } = {}) {
  const d = path.join(dir, 'mapillary'); fs.mkdirSync(d, { recursive: true });
  const metaFile = path.join(d, 'meta.json');
  let meta = null;
  try { meta = JSON.parse(fs.readFileSync(metaFile, 'utf8')); } catch { /* nog niet gehaald */ }
  if (!meta || meta.max < max) {
    const rad2 = radius + b.big, dLat = rad2 / 111200, dLon = rad2 / (111200 * Math.cos(rad(b.lat)));
    const bbox = [b.lon - dLon, b.lat - dLat, b.lon + dLon, b.lat + dLat].map((v) => +v.toFixed(6));
    const fields = 'id,captured_at,compass_angle,computed_compass_angle,geometry,computed_geometry,thumb_1024_url,is_pano,width';
    const cl = getClient();
    const rows = ((await cl.getJson('/images?' + qs({ bbox: bbox.join(','), fields, limit: 2000 }))).data) || [];
    const picks = pickMapillary(rows, b, max, { radius, maxOff });
    const urls = new Map(rows.map((r) => [String(r.id), r.thumb_1024_url]));
    meta = { max, bron: 'Mapillary (CC BY-SA 4.0)', beelden: picks.map((p) => ({ id: p.id, la: +p.la.toFixed(6), lo: +p.lo.toFixed(6), hd: +p.hd.toFixed(1), d: +p.d.toFixed(1), side: +p.side.toFixed(0), at: p.at ? new Date(p.at).toISOString().slice(0, 10) : null, url: urls.get(p.id) })) };
    for (const p of meta.beelden) {
      const f = path.join(d, p.id + '.jpg');
      if (!fs.existsSync(f) && p.url) { try { fs.writeFileSync(f, await cl.getBinary(p.url)); } catch (e) { p.fout = String(e.message).slice(0, 80); } }
      delete p.url;
    }
    fs.writeFileSync(metaFile, JSON.stringify(meta));
  }
  return meta.beelden.filter((p) => !p.fout && fs.existsSync(path.join(d, p.id + '.jpg'))).map((p) => ({ ...p, file: path.join(d, p.id + '.jpg') }));
}

// ---- Wikimedia Commons -----------------------------------------------------------------------------------------------------
const UA = 'GDE-Groningen-dev/1.0 (ontwikkeltool; geen spelergegevens)';
const CAT_NO = /interior|interieur|organ|orgel|historical|panorama|vault|gravestone|stained|windows|plan|map|drawing|painting|night/i;
const FILE_NO = /interior|interieur|orgel|organ|binnen|plattegrond|map|kaart|drawing|tekening|schilder|painting|sketch|detail|logo/i;
export const licenseOk = (s) => /^(CC0|CC[- ]BY(?![- ](NC|ND))([- ]SA)?\b|Public domain|PD)/i.test(String(s || '').trim()) && !/\b(NC|ND)\b/i.test(String(s || ''));

// zoekt foto's op de naam; alleen vrije licenties; bewaart licentie en uploader-handle (geen echte naam)
export async function fetchCommons(b, { max = 3, dir, fetchImpl = globalThis.fetch } = {}) {
  const d = path.join(dir, 'commons'); fs.mkdirSync(d, { recursive: true });
  const metaFile = path.join(d, 'meta.json');
  let meta = null;
  try { meta = JSON.parse(fs.readFileSync(metaFile, 'utf8')); } catch { /* nog niet gehaald */ }
  if (!meta) {
    const api = async (params) => {
      for (let t = 0; t < 5; t++) {
        await new Promise((r) => setTimeout(r, 900));
        const res = await fetchImpl('https://commons.wikimedia.org/w/api.php?' + qs({ format: 'json', origin: '*', ...params }), { headers: { 'User-Agent': UA } });
        if (res.status === 429 || res.status === 503) { await new Promise((r) => setTimeout(r, 6000 * (t + 1))); continue; }
        if (!res.ok) throw new Error('Commons HTTP ' + res.status);
        return res.json();
      }
      throw new Error('Commons HTTP 429 (blijft)');
    };
    // 1. de categorie van het gebouw (zoek op de naam, geen interieur, orgel of historische beelden)
    const q = b.commonsQuery || b.name;
    let cat = b.commonsCategory || null;
    if (!cat) {
      const cj = await api({ action: 'query', list: 'search', srnamespace: 14, srlimit: 8, srsearch: q });
      const key = q.split(/\s+/)[0].toLowerCase();
      const hit = ((cj.query && cj.query.search) || []).map((x) => x.title).find((t) => t.toLowerCase().includes(key) && !CAT_NO.test(t) && /groningen/i.test(t));
      cat = hit || null;
    }
    meta = { bron: 'Wikimedia Commons', categorie: cat, beelden: [] };
    if (cat) {
      const j = await api({ action: 'query', generator: 'categorymembers', gcmtitle: cat, gcmtype: 'file', gcmlimit: 50, prop: 'imageinfo', iiprop: 'url|user|extmetadata|size|mime', iiurlwidth: 1024 });
      const pages = Object.values((j.query && j.query.pages) || {}).sort((x, y) => (x.title < y.title ? -1 : 1));
      for (const p of pages) {
        const ii = p.imageinfo && p.imageinfo[0]; if (!ii || !/jpeg/.test(ii.mime || '') || !ii.thumburl) continue;
        if (FILE_NO.test(p.title)) continue;
        const lic = ii.extmetadata && ii.extmetadata.LicenseShortName && ii.extmetadata.LicenseShortName.value;
        if (!licenseOk(lic) || (ii.width || 0) < 800 || (ii.width || 0) < (ii.height || 0) * 0.7) continue;
        const n = meta.beelden.length; if (n >= max) break;
        const file = path.join(d, `${n}.jpg`);
        try { await new Promise((r) => setTimeout(r, 900)); const r2 = await fetchImpl(ii.thumburl, { headers: { 'User-Agent': UA } }); if (!r2.ok) continue; fs.writeFileSync(file, Buffer.from(await r2.arrayBuffer())); } catch { continue; }
        meta.beelden.push({ n, titel: p.title, licentie: lic, handle: ii.user, pagina: ii.descriptionurl });
      }
    }
    fs.writeFileSync(metaFile, JSON.stringify(meta));
  }
  return meta.beelden.map((p) => ({ ...p, file: path.join(d, `${p.n}.jpg`) })).filter((p) => fs.existsSync(p.file));
}

// Commons-foto's met een geotag vlak bij het gebouw (voor kerken zonder categorie in onze tabel); zelfde licentieregels en rustige aanroepen als fetchCommons.
export async function fetchCommonsGeo(b, { max = 3, dir, fetchImpl = globalThis.fetch, radius = 120, nameRe = /kerk|church|kirche|toren|tower|kapel|chapel|dom\b/i } = {}) {
  const d = path.join(dir, 'commonsgeo'); fs.mkdirSync(d, { recursive: true });
  const metaFile = path.join(d, 'meta.json');
  let meta = null;
  try { meta = JSON.parse(fs.readFileSync(metaFile, 'utf8')); } catch { /* nog niet gehaald */ }
  if (!meta) {
    const api = async (params) => {
      for (let t = 0; t < 5; t++) {
        await new Promise((r) => setTimeout(r, 900));
        const res = await fetchImpl('https://commons.wikimedia.org/w/api.php?' + qs({ format: 'json', origin: '*', ...params }), { headers: { 'User-Agent': UA } });
        if (res.status === 429 || res.status === 503) { await new Promise((r) => setTimeout(r, 6000 * (t + 1))); continue; }
        if (!res.ok) throw new Error('Commons HTTP ' + res.status);
        return res.json();
      }
      throw new Error('Commons HTTP 429 (blijft)');
    };
    const g = await api({ action: 'query', list: 'geosearch', gscoord: `${b.lat}|${b.lon}`, gsradius: radius, gsnamespace: 6, gslimit: 40 });
    const titles = ((g.query && g.query.geosearch) || []).map((x) => x.title).filter((t) => !FILE_NO.test(t));
    meta = { bron: 'Wikimedia Commons (geotag)', beelden: [] };
    if (titles.length) {
      const j = await api({ action: 'query', titles: titles.slice(0, 40).join('|'), prop: 'imageinfo', iiprop: 'url|user|extmetadata|size|mime', iiurlwidth: 1024 });
      const pages = Object.values((j.query && j.query.pages) || {}).sort((x, y) => (x.title < y.title ? -1 : 1));
      const ranked = [...pages.filter((p) => nameRe.test(p.title)), ...pages.filter((p) => !nameRe.test(p.title))];
      for (const p of ranked) {
        const ii = p.imageinfo && p.imageinfo[0]; if (!ii || !/jpeg/.test(ii.mime || '') || !ii.thumburl) continue;
        const lic = ii.extmetadata && ii.extmetadata.LicenseShortName && ii.extmetadata.LicenseShortName.value;
        if (!licenseOk(lic) || (ii.width || 0) < 800 || (ii.width || 0) < (ii.height || 0) * 0.7) continue;
        const n = meta.beelden.length; if (n >= max) break;
        const file = path.join(d, `${n}.jpg`);
        try { await new Promise((r) => setTimeout(r, 900)); const r2 = await fetchImpl(ii.thumburl, { headers: { 'User-Agent': UA } }); if (!r2.ok) continue; fs.writeFileSync(file, Buffer.from(await r2.arrayBuffer())); } catch { continue; }
        meta.beelden.push({ n, titel: p.title, licentie: lic, handle: ii.user, pagina: ii.descriptionurl });
      }
    }
    fs.writeFileSync(metaFile, JSON.stringify(meta));
  }
  return meta.beelden.map((p) => ({ ...p, file: path.join(d, `${p.n}.jpg`) })).filter((p) => fs.existsSync(p.file));
}
