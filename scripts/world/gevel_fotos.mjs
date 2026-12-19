// Haalt per gebouw van de top 1000 (top_gebouwen.mjs) een miniatuur van Wikimedia Commons (ontwikkeling, buiten git, nooit door het spel).
// Hervatbaar, hoogstens 1 verzoek per seconde, User-Agent 'GDE-Groningen-dev/1.0'. Alleen vrije licenties. Het bronlog (bestandstitel,
// licentie, Commons-gebruikersnaam als handle) komt in <cache>/bronlog.json; geen echte namen, alleen de handle die Commons toont.
//   node scripts/world/gevel_fotos.mjs --cache=<map> [--max=<n>] [--img-only] [--reverse]
import fs from 'fs';
import path from 'path';
import { classifyText } from './gevel_tekst.mjs';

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
// --cat (met --alt): alleen gebouwen met een Wikidata-item met een Commons-categorie (P373, <cache>/wd_cat_map.json) die nog geen zekere kleur hebben
// (game/data/gevelkleuren_landmarks.json, betrouwbaarheid < 2): tot 8 foto's uit de categorie van het gebouw zelf, in plaats van de omgeving.
if (process.argv.includes('--alt')) {
  const CAT = process.argv.includes('--cat');
  const catMap = CAT ? JSON.parse(fs.readFileSync(path.join(CACHE, 'wd_cat_map.json'), 'utf8')) : {};
  const uncovered = CAT ? new Set(JSON.parse(fs.readFileSync('game/data/gevelkleuren_landmarks.json', 'utf8')).g.filter((e) => e[6] < 2).map((e) => e[0])) : null;
  const part = CAT ? [9, 1] : (arg('part', '0/1')).split('/').map(Number);
  const foto = fs.existsSync(path.join(CACHE, 'kleur_foto.json')) ? JSON.parse(fs.readFileSync(path.join(CACHE, 'kleur_foto.json'), 'utf8')) : {};
  const over = fs.existsSync('game/data/gevelkleuren_overrides.json') ? JSON.parse(fs.readFileSync('game/data/gevelkleuren_overrides.json', 'utf8')) : {};
  const bev = new Set(over._bevestigd || []);
  const altFile = path.join(CACHE, `bronlog_alt_${part[0]}.json`);
  const alt = fs.existsSync(altFile) ? JSON.parse(fs.readFileSync(altFile, 'utf8')) : {};
  const ALT = path.join(IMG, 'alt'); fs.mkdirSync(ALT, { recursive: true });
  const need = CAT ? top.filter((c) => c.q && catMap[c.q] && uncovered.has(c.id) && !alt[c.id]) : top.filter((c, i) => i % part[1] === part[0] && !alt[c.id] && (!(foto[c.id] && foto[c.id].conf >= 2) && !bev.has(c.id) || (over[c.id] && over[c.id].verwerp)) && !(over[c.id] && over[c.id].rgb));
  console.log('alt: te doen', need.length);
  let k0 = 0;
  for (const c of need) {
    const rad = Math.min(120, Math.max(50, Math.round(Math.sqrt(c.area || 400) * 1.5)));
    const j = CAT
      ? await get(`${API}?action=query&generator=categorymembers&gcmtitle=${encodeURIComponent('Category:' + catMap[c.q])}&gcmtype=file&gcmlimit=40&${IIP}`)
      : await get(`${API}?action=query&generator=geosearch&ggscoord=${c.blat || c.lat}|${c.blon || c.lon}&ggsradius=${rad}&ggslimit=25&ggsnamespace=6&${IIP}`);
    const pages = ((j && j.query && j.query.pages) || []).slice().sort((a, b) => (a.index || 0) - (b.index || 0));
    const got = [];
    for (const p of pages) {
      if (got.length >= (CAT ? 8 : 5)) break;
      if (BAD_TITLE.test(p.title)) continue;
      const u = p.imageinfo ? usable(p.imageinfo[0], p.title) : null;
      if (u) got.push({ ...u, via: CAT ? 'commons-categorie' : 'commons-geo', afstand: rad });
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

// --wiki: voor gebouwen zonder zekere kleur een Nederlands Wikipedia-artikel binnen 120 m (GeoData) met een artikelafbeelding: die foto en de materiaaltekst
// van het artikel. Alleen als de naam of het soort (kerk, molen, toren, station ...) in het artikel terugkomt. Log: bronlog_alt_8.json (zelfde vorm als --alt), tekst in tekst.json.
if (process.argv.includes('--wiki')) {
  const unc = new Set(JSON.parse(fs.readFileSync('game/data/gevelkleuren_landmarks.json', 'utf8')).g.filter((e) => e[6] < 2).map((e) => e[0]));
  const wp = (arg('wpart', '8/1')).split('/').map(Number); // --wpart=k/n: verdeel over n processen (log bronlog_alt_<k>.json, tekst tekst_wiki_<k>.json)
  const altFile = path.join(CACHE, `bronlog_alt_${wp[0]}.json`);
  const alt = fs.existsSync(altFile) ? JSON.parse(fs.readFileSync(altFile, 'utf8')) : {};
  const tekstFile = path.join(CACHE, `tekst_wiki_${wp[0]}.json`);
  const tekst0 = fs.existsSync(path.join(CACHE, 'tekst.json')) ? JSON.parse(fs.readFileSync(path.join(CACHE, 'tekst.json'), 'utf8')) : {};
  const tekst = fs.existsSync(tekstFile) ? JSON.parse(fs.readFileSync(tekstFile, 'utf8')) : {};
  const ALT = path.join(IMG, 'alt'); fs.mkdirSync(ALT, { recursive: true });
  const KIND_WOORD = { church: /kerk|kapel|basiliek|kathedraal/i, chapel: /kerk|kapel/i, cathedral: /kathedraal|kerk/i, molen: /molen/i, windmill: /molen/i, train_station: /station/i, university: /universiteit|faculteit|academie/i, hospital: /ziekenhuis|kliniek/i, school: /school|college/i, civic: /raadhuis|gemeentehuis|stadhuis|provinciehuis/i };
  const need = top.filter((c, i) => i % wp[1] === (wp[1] > 1 ? wp[0] - 10 : 0) && unc.has(c.id) && !alt[c.id]);
  console.log('wiki: te doen', need.length);
  let k0 = 0;
  for (const c of need) {
    const j = await get(`https://nl.wikipedia.org/w/api.php?action=query&generator=geosearch&ggscoord=${c.blat || c.lat}|${c.blon || c.lon}&ggsradius=120&ggslimit=6&prop=pageimages|extracts&piprop=name&exintro=1&explaintext=1&exchars=1200&exlimit=6&format=json&formatversion=2`);
    const pages = ((j && j.query && j.query.pages) || []).slice().sort((a, b) => (a.index || 0) - (b.index || 0));
    const toks = String(c.name || '').toLowerCase().split(/[^a-zà-ÿ]+/).filter((w) => w.length >= 4 && !/^(kerk|molen|hervormde|gereformeerde|protestantse|rooms|katholieke)$/.test(w));
    const kw = KIND_WOORD[c.kind];
    let hit = null;
    for (const p of pages) {
      const hay = (p.title + ' ' + (p.extract || '')).toLowerCase();
      const nameOk = toks.some((w) => hay.includes(w));
      const kindOk = kw && kw.test(p.title);
      if (nameOk || kindOk) { hit = p; break; }
    }
    alt[c.id] = [];
    if (hit) {
      const cl = hit.extract ? classifyText(hit.extract) : null;
      if (cl && !(tekst0[c.id] && tekst0[c.id].mat)) tekst[c.id] = { ...cl, bron: 'nl.wikipedia-geo', titel: hit.title };
      if (hit.pageimage) {
        const ij = await get(`${API}?action=query&titles=${encodeURIComponent('File:' + hit.pageimage)}&${IIP}`);
        const ip = ij && ij.query && (ij.query.pages || [])[0];
        const u = ip && ip.imageinfo ? usable(ip.imageinfo[0], ip.title) : null;
        if (u && !BAD_TITLE.test(u.title)) {
          const buf = await get(u.thumb, true);
          if (buf && buf[0] === 0xff && buf[1] === 0xd8) { fs.writeFileSync(path.join(ALT, `${c.id}_0.jpg`), buf); alt[c.id].push({ ...u, via: 'wikipedia', wiki: hit.title }); }
        }
      }
    }
    if (++k0 % 10 === 0) { fs.writeFileSync(altFile, JSON.stringify(alt)); fs.writeFileSync(tekstFile, JSON.stringify(tekst)); console.log('wiki', k0, '/', need.length); }
  }
  fs.writeFileSync(altFile, JSON.stringify(alt)); fs.writeFileSync(tekstFile, JSON.stringify(tekst));
  console.log('wiki klaar', Object.values(alt).filter((l) => l.length).length, 'met foto');
}

// --naam: voor gebouwen met een OSM-naam zonder zekere kleur: de Commons-zoekopdracht op die naam (bestanden met coordinaten), alleen resultaten binnen 400 m van het gebouw;
// tot 4 kandidaten (bronlog_alt_<k>.json, --npart=k/n). De naam wordt alleen gebruikt om te zoeken, nergens opgeslagen in de uitvoer.
if (process.argv.includes('--naam')) {
  const np = (arg('npart', '20/1')).split('/').map(Number);
  const unc = new Set(JSON.parse(fs.readFileSync('game/data/gevelkleuren_landmarks.json', 'utf8')).g.filter((e) => e[6] < 2).map((e) => e[0]));
  const altFile = path.join(CACHE, `bronlog_alt_${np[0]}.json`);
  const alt = fs.existsSync(altFile) ? JSON.parse(fs.readFileSync(altFile, 'utf8')) : {};
  const ALT = path.join(IMG, 'alt'); fs.mkdirSync(ALT, { recursive: true });
  const need = top.filter((c, i) => c.name && unc.has(c.id) && i % np[1] === (np[1] > 1 ? np[0] - 20 : 0) && !alt[c.id]);
  console.log('naam: te doen', need.length);
  let k0 = 0;
  for (const c of need) {
    const j = await get(`${API}?action=query&generator=search&gsrsearch=${encodeURIComponent(c.name)}&gsrnamespace=6&gsrlimit=30&prop=coordinates|imageinfo&coprop=&iiprop=url|extmetadata|size|mime&iiurlwidth=500&format=json&formatversion=2`);
    const pages = ((j && j.query && j.query.pages) || []);
    const got = [];
    for (const p of pages) {
      if (got.length >= 4) break;
      const co = p.coordinates && p.coordinates[0];
      if (!co || BAD_TITLE.test(p.title)) continue;
      const d = Math.hypot((co.lat - (c.blat || c.lat)) * 111320, (co.lon - (c.blon || c.lon)) * 111320 * Math.cos(c.lat * Math.PI / 180));
      if (d > 400) continue;
      const u = p.imageinfo ? usable(p.imageinfo[0], p.title) : null;
      if (u) got.push({ ...u, via: 'commons-naam', afstand: Math.round(d) });
    }
    alt[c.id] = [];
    for (let k = 0; k < got.length; k++) {
      const buf = await get(got[k].thumb, true);
      if (buf && buf[0] === 0xff && buf[1] === 0xd8) { fs.writeFileSync(path.join(ALT, `${c.id}_${k}.jpg`), buf); alt[c.id].push(got[k]); }
    }
    if (++k0 % 10 === 0) { fs.writeFileSync(altFile, JSON.stringify(alt)); console.log('naam', k0, '/', need.length); }
  }
  fs.writeFileSync(altFile, JSON.stringify(alt));
  console.log('naam klaar', Object.values(alt).filter((l) => l.length).length, 'met foto');
}
