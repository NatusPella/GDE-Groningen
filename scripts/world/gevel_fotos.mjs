// Haalt per gebouw van de top 1000 (top_gebouwen.mjs) een miniatuur van Wikimedia Commons (ontwikkeling, buiten git, nooit door het spel).
// Hervatbaar, hoogstens 1 verzoek per seconde, User-Agent 'GDE-Groningen-dev/1.0'. Alleen vrije licenties. Het bronlog (bestandstitel,
// licentie, Commons-gebruikersnaam als handle) komt in <cache>/bronlog.json; geen echte namen, alleen de handle die Commons toont.
//   node scripts/world/gevel_fotos.mjs --cache=<map> [--max=<n>] [--img-only] [--reverse]
import fs from 'fs';
import path from 'path';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const CACHE = arg('cache', 'data/cache/gevelkleur');
const MAX = Number(arg('max', 100000));
const IMG_ONLY = process.argv.includes('--img-only'); // alleen de miniaturen halen van wat al in het log staat (log wordt niet herschreven)
const UA = 'GDE-Groningen-dev/1.0';
const API = 'https://commons.wikimedia.org/w/api.php';
const IMG = path.join(CACHE, 'img');
fs.mkdirSync(IMG, { recursive: true });
const top = JSON.parse(fs.readFileSync(path.join(CACHE, 'top1000.json'), 'utf8'));
const logFile = path.join(CACHE, 'bronlog.json');
const log = fs.existsSync(logFile) ? JSON.parse(fs.readFileSync(logFile, 'utf8')) : {};
const save = () => { if (!IMG_ONLY) fs.writeFileSync(logFile, JSON.stringify(log)); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;
async function get(url, bin) {
  for (let t = 0; t < 5; t++) {
    const w = 1100 - (Date.now() - last); if (w > 0) await sleep(w);
    last = Date.now();
    const r = await fetch(url, { headers: { 'User-Agent': UA } });
    if (r.status === 429 || r.status >= 500) { await sleep(5000 * (t + 1)); continue; }
    if (!r.ok) return null;
    return bin ? Buffer.from(await r.arrayBuffer()) : r.json();
  }
  return null;
}
const FREE = /^(CC0|CC BY|CC-BY|Public domain|PD|CC BY-SA|Attribution)/i;
const BAD_TITLE = /(interieur|interior|orgel|organ|preekstoel|plattegrond|\bmap\b|kaart|grafzerk|poster|logo|schilderij|painting|tekening|drawing|luchtfoto|aerial|panorama|kerstmarkt|carnaval|\bstamp\b|postzegel|ansichtkaart|postcard|vitrine|tentoonstelling|exhibit|baptistery|doopvont|kroonluchter|raam\b|glas-in-lood|stained|detail|klok\b)/i;
function handleOf(artistHtml) {
  const m = /User:([^"&?#<]+)/.exec(artistHtml || '');
  return m ? decodeURIComponent(m[1]).replace(/_/g, ' ').trim() : null;
}
function usable(ii, title) {
  if (!ii || !ii.thumburl) return null;
  if (!/image\/jpeg/.test(ii.mime || '')) return null;
  const em = ii.extmetadata || {};
  const lic = (em.LicenseShortName && em.LicenseShortName.value) || '';
  if (!FREE.test(lic) || /\b(NC|ND)\b/i.test(lic)) return null;
  if ((ii.width || 0) < 500) return null;
  return { title, thumb: ii.thumburl, licence: lic, handle: handleOf(em.Artist && em.Artist.value), page: ii.descriptionurl, w: ii.thumbwidth, h: ii.thumbheight };
}
const IIP = 'prop=imageinfo&iiprop=url|extmetadata|size|mime&iiurlwidth=500&format=json&formatversion=2';

// fase 1: de hoofdafbeelding (P18) van Wikidata, 50 titels per verzoek
const todo = IMG_ONLY ? [] : top.filter((c) => c.img && !log[c.id]);
for (let i = 0; i < todo.length; i += 40) {
  const part = todo.slice(i, i + 40);
  const titles = part.map((c) => 'File:' + c.img.replace(/_/g, ' '));
  const j = await get(`${API}?action=query&titles=${encodeURIComponent(titles.join('|'))}&${IIP}`);
  const byTitle = new Map();
  if (j && j.query) {
    const norm = new Map((j.query.normalized || []).map((n) => [n.from, n.to]));
    for (const p of j.query.pages || []) byTitle.set(p.title, p);
    for (const c of part) {
      const t = 'File:' + c.img.replace(/_/g, ' ');
      const p = byTitle.get(norm.get(t) || t);
      const u = p && p.imageinfo ? usable(p.imageinfo[0], p.title) : null;
      if (u) log[c.id] = { ...u, via: 'wikidata-p18' };
    }
  }
  save();
  console.log('p18', Math.min(i + 40, todo.length), '/', todo.length);
}
// fase 2: geosearch voor wat nog geen foto heeft (dichtstbijzijnde buitenopname)
const geo = IMG_ONLY ? [] : top.filter((c) => !log[c.id] && !log[c.id + '!']);
let n = 0;
for (const c of geo) {
  if (n++ >= MAX) break;
  const rad = Math.min(90, Math.max(35, Math.round(Math.sqrt(c.area || 400) * 1.2)));
  const j = await get(`${API}?action=query&generator=geosearch&ggscoord=${c.lat}|${c.lon}&ggsradius=${rad}&ggslimit=12&ggsnamespace=6&${IIP}`);
  const pages = ((j && j.query && j.query.pages) || []).slice().sort((a, b) => (a.index || 0) - (b.index || 0));
  let got = null;
  for (const p of pages) {
    if (BAD_TITLE.test(p.title)) continue;
    const u = p.imageinfo ? usable(p.imageinfo[0], p.title) : null;
    if (u) { got = { ...u, via: 'commons-geo', afstand: rad }; break; }
  }
  if (got) log[c.id] = got; else log[c.id + '!'] = 1;
  if (n % 20 === 0) { save(); console.log('geo', n, '/', geo.length); }
}
save();
// fase 3: de miniaturen
let dl = 0;
for (const c of process.argv.includes('--reverse') ? top.slice().reverse() : top) {
  const l = log[c.id];
  const f = path.join(IMG, c.id + '.jpg');
  if (!l || fs.existsSync(f)) continue;
  const buf = await get(l.thumb, true);
  if (buf && buf[0] === 0xff && buf[1] === 0xd8) { fs.writeFileSync(f, buf); dl++; if (dl % 25 === 0) console.log('img', dl); } else l.fout = true;
}
save();
console.log('klaar: logregels', Object.keys(log).filter((k) => !k.endsWith('!')).length, 'miniaturen', fs.readdirSync(IMG).length);

// --alt: voor gebouwen zonder zekere fotokleur (kleur_foto.json: geen foto of betrouwbaarheid < 2, of een afgekeurde foto) tot 5 kandidaatfoto's
// uit Commons rond de plaats; de beste kiest gevel_kleur.mjs --alt op betrouwbaarheid en afstand. --part=k/n verdeelt het werk over n processen
// (elk met een eigen log bronlog_alt_<k>.json; samen blijft het onder het verzoekbudget van 1 per seconde per proces).
if (process.argv.includes('--alt')) {
  const part = (arg('part', '0/1')).split('/').map(Number);
  const foto = fs.existsSync(path.join(CACHE, 'kleur_foto.json')) ? JSON.parse(fs.readFileSync(path.join(CACHE, 'kleur_foto.json'), 'utf8')) : {};
  const over = fs.existsSync('game/data/gevelkleuren_overrides.json') ? JSON.parse(fs.readFileSync('game/data/gevelkleuren_overrides.json', 'utf8')) : {};
  const bev = new Set(over._bevestigd || []);
  const altFile = path.join(CACHE, `bronlog_alt_${part[0]}.json`);
  const alt = fs.existsSync(altFile) ? JSON.parse(fs.readFileSync(altFile, 'utf8')) : {};
  const ALT = path.join(IMG, 'alt'); fs.mkdirSync(ALT, { recursive: true });
  const need = top.filter((c, i) => i % part[1] === part[0] && !alt[c.id] && (!(foto[c.id] && foto[c.id].conf >= 2) && !bev.has(c.id) || (over[c.id] && over[c.id].verwerp)) && !(over[c.id] && over[c.id].rgb));
  console.log('alt: te doen', need.length);
  let k0 = 0;
  for (const c of need) {
    const rad = Math.min(120, Math.max(50, Math.round(Math.sqrt(c.area || 400) * 1.5)));
    const j = await get(`${API}?action=query&generator=geosearch&ggscoord=${c.blat || c.lat}|${c.blon || c.lon}&ggsradius=${rad}&ggslimit=25&ggsnamespace=6&${IIP}`);
    const pages = ((j && j.query && j.query.pages) || []).slice().sort((a, b) => (a.index || 0) - (b.index || 0));
    const got = [];
    for (const p of pages) {
      if (got.length >= 5) break;
      if (BAD_TITLE.test(p.title)) continue;
      const u = p.imageinfo ? usable(p.imageinfo[0], p.title) : null;
      if (u) got.push({ ...u, via: 'commons-geo', afstand: rad });
    }
    alt[c.id] = [];
    for (let k = 0; k < got.length; k++) {
      const buf = await get(got[k].thumb, true);
      if (buf && buf[0] === 0xff && buf[1] === 0xd8) { fs.writeFileSync(path.join(ALT, `${c.id}_${k}.jpg`), buf); alt[c.id].push(got[k]); }
    }
    if (++k0 % 10 === 0) { fs.writeFileSync(altFile, JSON.stringify(alt)); console.log('alt', k0, '/', need.length); }
  }
  fs.writeFileSync(altFile, JSON.stringify(alt));
  console.log('alt klaar');
}
