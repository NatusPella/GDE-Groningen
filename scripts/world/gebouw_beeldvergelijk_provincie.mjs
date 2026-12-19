// Beeldvergelijking van de hero-modellen van de provincie (docs/LANDMARKS-HERO-PROVINCIE.md, deel G) met Mapillary-straatbeeld, op de
// pijplijn van de tak v077-x-herovergelijk (scripts/world/gebouw_beeldvergelijk.mjs): dit bestand importeert alleen de bibliotheken van die
// pijplijn en leest de plaatsen uit heroprovincie_registry.js; het raakt geen bestand van de basis aan (geen merge-conflict). Er komen geen
// beelden in git; alleen scores, paletten en profielen.
//   node scripts/world/gebouw_beeldvergelijk_provincie.mjs [--plaats=<deel van id>] [--max=3] [--fam=mast,hall] [--uit=<map>] [--kijk]
// Uitvoer: data/cache/gebouwvergelijk/score_provincie.json (buiten git) en docs/gebouw-beeldvergelijk-provincie.json (de samenvatting).
import fs from 'node:fs';
import path from 'node:path';
import '../node3d.mjs';
import { modelHash } from '../lib/gebouw_bronnen.mjs';
import { fetchMapillary, CACHE } from '../lib/beeld_bronnen.mjs';
import { compareMapillary, loadPhoto, summarize } from '../lib/gebouw_vergelijk_kern.mjs';
import { encodePng } from '../lib/jpeg_decode.mjs';

const { worldToWgs } = await import('../../game/js/rdnew.js');
const K = await import('../../game/js/landmarks/herokit.js');
const P = await import('../../game/js/landmarks/heroprovincie_registry.js');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const only = arg('plaats', ''), max = Number(arg('max', 3)), fams = arg('fam', '') ? arg('fam', '').split(',') : null, uit = arg('uit', path.join(CACHE, 'uit_provincie'));
const kijk = process.argv.includes('--kijk');
const scoreFile = path.join(CACHE, 'score_provincie.json');
fs.mkdirSync(CACHE, { recursive: true });
let store = {};
try { store = JSON.parse(fs.readFileSync(scoreFile, 'utf8')); } catch { /* eerste run */ }

export function provinceBuildings() {
  const out = [];
  for (const site of P.PROV_SITES) {
    const entry = P.provEntry(site.model); if (!entry) continue;
    const [lat, lon] = worldToWgs(site.x, site.y);
    const fp = { entry: entry.id, key: site.name, x: site.x, y: site.y, len: site.len, wid: site.wid, angle: site.angle };
    out.push({ slug: site.id, name: site.name, kind: 'hero', fp, entry, lat, lon, commonsCategory: null, big: Math.max(site.len, site.wid) / 2, h: entry.realH, fam: entry.fam,
      build(lod = 0) { const B = new K.HeroBuilder(lod); for (const _ of entry.build(B, { len: site.len, wid: site.wid, h: entry.realH })) void _; return B.groups; } });
  }
  return out;
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const list = provinceBuildings().filter((b) => (!only || b.slug.includes(only)) && (!fams || fams.includes(b.fam)));
  const t00 = Date.now();
  for (const b of list) {
    const t0 = Date.now(), groups = b.build(0), hash = modelHash(groups), old = store[b.slug];
    if (old && old.hash === hash && old.status !== 'geen beeld gevonden' && old.status !== 'fout') { console.log(b.slug, 'ongewijzigd, overgeslagen'); continue; }
    const items = [], refs = [];
    try {
      for (const ref of await fetchMapillary(b, { max, dir: path.join(CACHE, b.slug) })) {
        const photo = loadPhoto(ref.file);
        const { res, render } = compareMapillary(b, groups, ref, photo);
        items.push({ bron: 'mapillary', ref: { id: ref.id, side: ref.side, d: ref.d, at: ref.at }, res });
        refs.push({ bron: 'mapillary', id: ref.id, side: ref.side, d: ref.d, at: ref.at });
        if (kijk) { fs.mkdirSync(uit, { recursive: true }); const w = photo.w + render.w, h = Math.max(photo.h, render.h), rgb = new Uint8Array(w * h * 3).fill(30); for (const [im, ox] of [[photo, 0], [render, photo.w]]) for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) for (let c = 0; c < 3; c++) rgb[(y * w + ox + x) * 3 + c] = im.rgb[(y * im.w + x) * 3 + c]; fs.writeFileSync(path.join(uit, `${b.slug}_${ref.id}.png`), encodePng(w, h, rgb)); }
      }
    } catch (e) { console.log(b.slug, 'fout:', String(e.message).slice(0, 120)); }
    const sum = summarize(items);
    store[b.slug] = { name: b.name, fam: b.fam, hash, ...sum, refs, beelden: items.map((i) => ({ ref: i.ref, score: +i.res.score.toFixed(3), scores: Object.fromEntries(Object.entries(i.res.scores).map(([k, v]) => [k, +v.toFixed(3)])), suspects: i.res.suspects, palet: i.res.palet, ritme: i.res.ritme, rand: i.res.rand })), ms: Date.now() - t0, datum: new Date().toISOString().slice(0, 10) };
    console.log(b.slug.padEnd(36), sum.status.padEnd(20), sum.score == null ? '-' : sum.score.toFixed(2), sum.suspects.join('; '), `(${sum.n} beelden, ${Date.now() - t0} ms)`);
    fs.writeFileSync(scoreFile, JSON.stringify(store));
  }
  const samen = {};
  for (const [slug, v] of Object.entries(store)) samen[slug] = { naam: v.name, fam: v.fam, status: v.status, score: v.score, verdacht: v.suspects, beelden: v.n, datum: v.datum };
  fs.writeFileSync(path.join(process.cwd(), 'docs', 'gebouw-beeldvergelijk-provincie.json'), JSON.stringify(samen, null, 1));
  console.log('klaar in', Date.now() - t00, 'ms');
}
