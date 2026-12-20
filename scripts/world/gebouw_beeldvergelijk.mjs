// Goedkope beeldvergelijking van elk custom gebouw (heroes, kerken, provinciekits) met een referentiebeeld: Mapillary-straatbeeld
// en/of een vrije Commons-foto. Er komen geen beelden in git; alleen scores, paletten en profielen.
//   node scripts/world/gebouw_beeldvergelijk.mjs --gebouw=alle [--bron=mapillary|commons|beide] [--max=4] [--uit=<map>] [--alleen-nieuw] [--droog] [--kijk]
//   --gebouw   een slug (martinitoren), een naam, 'alle', of een soort: heroes, kerken (steekproef van 27), kits (100 andere provinciekits); komma's geven meer
//   --alleen-nieuw   sla gebouwen over die met hetzelfde model al een score hebben (voor de merge-agent: alleen wat nieuw of gewijzigd is)
//   --droog    zonder netwerk: synthetische referenties (zelfde model en een bewust vervormd model) voor de test
//   --kijk     schrijf per beeld een PNG (foto | render) naar --uit (standaard data/cache/gebouwvergelijk/uit); buiten git
// Uitvoer: data/cache/gebouwvergelijk/score.json (buiten git), docs/gebouw-beeldvergelijk.html en docs/gebouw-beeldvergelijk-samenvatting.json.
// Budget: <= ~10 s per gebouw met netwerk, 256 px breed, alles in node zonder GPU. Zie docs/GEBOUW-BEELDVERGELIJK-19-12.md.
import fs from 'node:fs';
import path from 'node:path';
import { allBuildings, modelHash } from '../lib/gebouw_bronnen.mjs';
import { fetchMapillary, fetchCommons, fetchCommonsGeo, CACHE } from '../lib/beeld_bronnen.mjs';
import { compareMapillary, compareCommons, loadPhoto, summarize } from '../lib/gebouw_vergelijk_kern.mjs';
import { renderModel, cameraFromLookAt } from '../lib/model_render.mjs';
import { compareImages } from '../lib/beeld_metrics.mjs';
import { encodePng } from '../lib/jpeg_decode_beeld.mjs';
import { writeReport } from '../lib/gebouw_rapport.mjs';

const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const flag = (n) => process.argv.includes('--' + n);
const which = arg('gebouw', 'alle').split(','), bron = arg('bron', 'beide'), max = Number(arg('max', 4)), uit = arg('uit', path.join(CACHE, 'uit'));
const nieuw = flag('alleen-nieuw'), droog = flag('droog'), kijk = flag('kijk');
const scoreFile = path.join(CACHE, 'score.json');
fs.mkdirSync(CACHE, { recursive: true });
let store = {};
try { store = JSON.parse(fs.readFileSync(scoreFile, 'utf8')); } catch { /* eerste run */ }

const sbs = (a, b) => { // twee beelden naast elkaar
  const h = Math.max(a.h, b.h), w = a.w + b.w, rgb = new Uint8Array(w * h * 3).fill(30);
  for (const [im, ox] of [[a, 0], [b, a.w]]) for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) for (let c = 0; c < 3; c++) rgb[(y * w + ox + x) * 3 + c] = im.rgb[(y * im.w + x) * 3 + c];
  return { w, h, rgb };
};

const SOORT = { heroes: 'hero', hero: 'hero', kerken: 'kerk', kerk: 'kerk', kits: 'kit', kit: 'kit' };
const soort = [...new Set(which.map((w) => SOORT[w]).filter(Boolean))];
const list = (await allBuildings({ soort: soort.length ? soort : null })).filter((b) => soort.length || which.includes('alle') || which.includes(b.slug) || which.includes(b.name) || which.includes(b.fp.entry));
const t00 = Date.now();
for (const b of list) {
  const t0 = Date.now();
  const groups = b.build(0);
  const hash = modelHash(groups);
  const old = store[b.slug];
  if (nieuw && old && old.hash === hash && old.status !== 'geen beeld gevonden') { console.log(b.slug, 'ongewijzigd, overgeslagen'); continue; }
  const items = [], refs = [];
  try {
    if (droog) {
      // synthetische referentie: dezelfde render (hoort goed te scoren) en een vervormd model (hoort slecht te scoren)
      const cam = cameraFromLookAt([b.fp.x + Math.cos(b.fp.angle + 1.2) * b.big * 3, 2, b.fp.y + Math.sin(b.fp.angle + 1.2) * b.big * 3], [b.fp.x, b.h * 0.4, b.fp.y], 60);
      const r = renderModel(groups, b.fp, cam, 192, 144);
      const squashed = groups.map((g) => ({ c: g.c, p: Float32Array.from(g.p, (v, i) => (i % 3 === 1 ? v * 0.5 : v)) }));
      const ph = renderModel(droog && flag('vervormd') ? squashed : groups, b.fp, cam, 192, 144);
      items.push({ bron: 'droog', res: compareImages({ img: r, mask: r.mask }, { img: ph }) });
      refs.push({ bron: 'droog', id: 'zelfde-model' });
    } else {
      if (bron === 'mapillary' || bron === 'beide') {
        for (const ref of await fetchMapillary(b, { max, dir: path.join(CACHE, b.slug), radius: b.kind === 'hero' ? 70 : 110, maxOff: b.kind === 'hero' ? 28 : 35 })) {
          const photo = loadPhoto(ref.file);
          const { res, render } = compareMapillary(b, groups, ref, photo);
          items.push({ bron: 'mapillary', ref: { id: ref.id, side: ref.side, d: ref.d, at: ref.at }, res });
          refs.push({ bron: 'mapillary', id: ref.id, side: ref.side, d: ref.d, at: ref.at });
          if (kijk) { fs.mkdirSync(uit, { recursive: true }); const p = sbs({ w: photo.w, h: photo.h, rgb: photo.rgb }, render); fs.writeFileSync(path.join(uit, `${b.slug}_m_${ref.id}.png`), encodePng(p.w, p.h, p.rgb)); }
        }
      }
      if (bron === 'commons' || bron === 'beide') {
        for (const ref of await (b.kind === 'hero' ? fetchCommons(b, { max: 3, dir: path.join(CACHE, b.slug) }) : fetchCommonsGeo(b, { max: 2, dir: path.join(CACHE, b.slug), nameRe: b.kind === 'kerk' ? undefined : /molen|mill|borg|boerderij|farm|toren|tower|kasteel|castle/i })).catch((e) => { console.log(b.slug, 'commons:', e.message); return []; })) {
          const photo = loadPhoto(ref.file);
          const { res, render } = compareCommons(b, groups, photo);
          items.push({ bron: 'commons', ref: { titel: ref.titel, licentie: ref.licentie, handle: ref.handle }, res });
          refs.push({ bron: 'commons', titel: ref.titel, licentie: ref.licentie, handle: ref.handle });
          if (kijk) { fs.mkdirSync(uit, { recursive: true }); const p = sbs({ w: photo.w, h: photo.h, rgb: photo.rgb }, render); fs.writeFileSync(path.join(uit, `${b.slug}_c_${ref.n}.png`), encodePng(p.w, p.h, p.rgb)); }
        }
      }
    }
  } catch (e) { console.log(b.slug, 'fout:', String(e.message).slice(0, 120)); }
  const sum = summarize(items);
  store[b.slug] = { name: b.name, kind: b.kind, hash, ...sum, refs, beelden: items.map((i) => ({ bron: i.bron, ref: i.ref, score: +i.res.score.toFixed(3), scores: Object.fromEntries(Object.entries(i.res.scores).map(([k, v]) => [k, +v.toFixed(3)])), suspects: i.res.suspects, palet: i.res.palet, ritme: i.res.ritme, rand: i.res.rand, dak: i.res.dak, dekking: i.res.dekking })), ms: Date.now() - t0, datum: new Date().toISOString().slice(0, 10) };
  console.log(b.slug.padEnd(22), sum.status.padEnd(20), sum.score == null ? '-' : sum.score.toFixed(2), sum.suspects.join('; '), `(${sum.n} beelden, ${Date.now() - t0} ms)`);
}
fs.writeFileSync(scoreFile, JSON.stringify(store));
if (!droog) writeReport(store, { out: path.join(process.cwd(), 'docs') });
console.log('klaar in', Date.now() - t00, 'ms');
