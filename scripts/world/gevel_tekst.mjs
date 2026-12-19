// Terugval zonder foto: het materiaal uit de Nederlandse Wikipedia-tekst van het Wikidata-item (ontwikkeling, buiten git).
// Hoogstens 1 verzoek per seconde, 'GDE-Groningen-dev/1.0'. Hervatbaar via <cache>/tekst.json.
//   node scripts/world/gevel_tekst.mjs --cache=<map>
// De classificatie (classifyText) is puur en wordt ook door de test gebruikt.
import fs from 'fs';
import path from 'path';

export function classifyText(t) {
  const s = ' ' + String(t || '').toLowerCase().replace(/\s+/g, ' ') + ' ';
  const has = (re) => re.test(s);
  if (has(/gele baksteen|gele bakstenen|gele steen|geel gemetseld|gele klinker/)) return { mat: 'baksteen-geel', sure: 2 };
  if (has(/rode baksteen|rode bakstenen|rood gemetseld|rode steen|rode klinker|roodbruine baksteen|rode pannen en baksteen/)) return { mat: 'baksteen-rood', sure: 2 };
  if (has(/bruine baksteen|bruine bakstenen|donkere baksteen|donkere bakstenen|bruinrode|paarse baksteen/)) return { mat: 'baksteen-bruin', sure: 2 };
  if (has(/crème gepleisterd|crèmekleurig|okergeel|gepleisterd en crème/)) return { mat: 'pleister-creme', sure: 2 };
  if (has(/wit gepleisterd|witgepleisterd|wit geschilderd|wit gepleisterde|witte gevel|witgeschilderd|wit gestuct/)) return { mat: 'pleister-wit', sure: 2 };
  if (has(/gepleisterd|pleisterwerk|stucwerk|gestuukt|gestuct|stuc /)) return { mat: 'pleister-wit', sure: 1 };
  if (has(/bentheimer|zandsteen|natuursteen|hardsteen|kalksteen|tufsteen|graniet|ernstig natuursteen|natuurstenen/)) return { mat: 'natuursteen', sure: 2 };
  if (has(/betonnen|beton |gewapend beton|prefab/)) return { mat: 'beton', sure: 2 };
  if (has(/glazen gevel|glasgevel|glas en staal|stalen frame|glazen/)) return { mat: 'glas', sure: 1 };
  if (has(/houten |geteerd|in hout|beschot|rietgedekt en hout/)) return { mat: 'hout', sure: 1 };
  if (has(/baksteen|bakstenen|gemetseld|metselwerk|bakstenen|steen/)) return { mat: 'baksteen-rood', sure: 1 };
  return null;
}

if (process.argv[1] && process.argv[1].endsWith('gevel_tekst.mjs')) {
  const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  const CACHE = arg('cache', 'data/cache/gevelkleur');
  const UA = 'GDE-Groningen-dev/1.0';
  const top = JSON.parse(fs.readFileSync(path.join(CACHE, 'top1000.json'), 'utf8'));
  const foto = fs.existsSync(path.join(CACHE, 'kleur_foto.json')) ? JSON.parse(fs.readFileSync(path.join(CACHE, 'kleur_foto.json'), 'utf8')) : {};
  const over = fs.existsSync('game/data/gevelkleuren_overrides.json') ? JSON.parse(fs.readFileSync('game/data/gevelkleuren_overrides.json', 'utf8')) : {};
  const file = path.join(CACHE, 'tekst.json');
  const out = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let last = 0;
  const get = async (url) => {
    for (let t = 0; t < 4; t++) {
      const w = 1100 - (Date.now() - last); if (w > 0) await sleep(w);
      last = Date.now();
      const r = await fetch(url, { headers: { 'User-Agent': UA } });
      if (r.status === 429 || r.status >= 500) { await sleep(4000 * (t + 1)); continue; }
      return r.ok ? r.json() : null;
    }
    return null;
  };
  // wie heeft (nog) geen bruikbare fotokleur (conf >= 2) en wel een Wikidata-item
  const need = top.filter((c) => c.q && (!(foto[c.id] && foto[c.id].conf >= 2) || (over[c.id] && over[c.id].verwerp)) && !out[c.id]);
  console.log('zonder fotokleur met item:', need.length);
  const titleOf = {};
  for (let i = 0; i < need.length; i += 50) {
    const part = need.slice(i, i + 50);
    const j = await get(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${part.map((c) => c.q).join('|')}&props=sitelinks&sitefilter=nlwiki&format=json`);
    for (const c of part) { const e = j && j.entities && j.entities[c.q]; titleOf[c.id] = e && e.sitelinks && e.sitelinks.nlwiki ? e.sitelinks.nlwiki.title : null; }
  }
  const withTitle = need.filter((c) => titleOf[c.id]);
  for (let i = 0; i < withTitle.length; i += 20) {
    const part = withTitle.slice(i, i + 20);
    const j = await get(`https://nl.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exintro=1&exlimit=20&redirects=1&titles=${encodeURIComponent(part.map((c) => titleOf[c.id]).join('|'))}&format=json&formatversion=2`);
    const pages = (j && j.query && j.query.pages) || [];
    const red = new Map(((j && j.query && j.query.redirects) || []).map((r) => [r.from, r.to]));
    const norm = new Map(((j && j.query && j.query.normalized) || []).map((r) => [r.from, r.to]));
    const by = new Map(pages.map((p) => [p.title, p]));
    for (const c of part) {
      let t = titleOf[c.id]; t = norm.get(t) || t; t = red.get(t) || t;
      const p = by.get(t);
      const cl = p && p.extract ? classifyText(p.extract) : null;
      out[c.id] = cl ? { ...cl, bron: 'nl.wikipedia', titel: t } : { mat: null, titel: t };
    }
    fs.writeFileSync(file, JSON.stringify(out));
    console.log('tekst', Math.min(i + 20, withTitle.length), '/', withTitle.length);
  }
  for (const c of need) if (!out[c.id]) out[c.id] = { mat: null };
  // het Rijksmonumentenregister (RCE): de omschrijving van het monument met dit nummer, waar Wikipedia geen materiaal noemde (<= 1 verzoek per seconde)
  const reg = top.filter((c) => c.rm && (!(foto[c.id] && foto[c.id].conf >= 2) || (over[c.id] && over[c.id].verwerp)) && !(out[c.id] && out[c.id].mat) && !(out[c.id] && out[c.id].reg));
  console.log('register:', reg.length);
  for (const c of reg) {
    const w = 1100 - (Date.now() - last); if (w > 0) await sleep(w);
    last = Date.now();
    let html = '';
    try { const r = await fetch(`https://monumentenregister.cultureelerfgoed.nl/monumenten/${encodeURIComponent(c.rm)}`, { headers: { 'User-Agent': UA } }); if (r.ok) html = await r.text(); } catch (e) { /* volgende */ }
    const txt = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
    const m = /Omschrijving (.{0,1500}?)(Waardering|Redengevende|$)/.exec(txt);
    const cl = m ? classifyText(m[1]) : null;
    out[c.id] = cl ? { ...cl, bron: 'rijksmonumentenregister', reg: true } : { ...(out[c.id] || {}), mat: null, reg: true };
  }
  fs.writeFileSync(file, JSON.stringify(out));
  console.log('klaar', Object.values(out).filter((x) => x.mat).length, 'met materiaal van', Object.keys(out).length);
}
