// De vergelijkpagina gebouwsoort (#1504): per testplek de PDOK-luchtfoto naast het spel (de panden als vlakken, gekleurd naar het soort
// dat het spel kiest), de BAG-klasse en een spelbeeld uit de beeldservice (beeld.yml, scene `gebouwen-<id>`) als dat in docs/gebouwen-vergelijk/beeld/ staat.
//   node scripts/world/gebouwtype_vergelijk.mjs      schrijft docs/gebouwen-vergelijk/index.html en data.json
// De luchtfoto wordt door de browser van wie de pagina opent bij PDOK opgevraagd (Beeldmateriaal Nederland, CC BY); het spel doet dat niet.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { auditPlace } from './gebouwtype_audit.mjs';
import { urbanFromGrid } from './build_province.mjs';
import { SRC_DIR } from './province_src.mjs';
import { loadProvinceBag, bagMatcher, monumentMatcher } from './bag3d.mjs';
import { worldToRd } from '../../game/js/rdnew.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'docs/gebouwen-vergelijk');
const slug = (s) => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const COLOR = { woning: '#d98b4a', flat: '#4a7fc1', winkel: '#c1475b', kantoor: '#7a5cc1', industrie: '#777c80', onderwijs: '#e0c341', zorg: '#3fa98a', publiek: '#b86fb0', bijgebouw: '#bbb6a6', overig: '#e8e4d8', winkelpand: '#c1475b' };

export const klasseVan = (t, classFromType) => classFromType(t);

async function main() {
  const { classFromType, auditClass } = await import('../../game/js/buildingtype.js');
  const places = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/world/gebouwtype_plekken.json'), 'utf8'));
  const prov = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(SRC_DIR, 'province.json.gz'))).toString('utf8'));
  const env = { src: SRC_DIR, urbanAt: urbanFromGrid(prov.urban), bag3d: bagMatcher(loadProvinceBag()), monument: monumentMatcher() };
  const res = [];
  for (const pl of places) res.push(auditPlace(pl, env));
  fs.mkdirSync(path.join(OUT, 'beeld'), { recursive: true });
  const svg = (sample, pick) => {
    const polys = sample.map((b) => {
      const col = COLOR[auditClass(pick(b))] || '#ccc';
      const d = b.pts.map((p) => `${(p[0] + 200).toFixed(1)},${(p[1] + 200).toFixed(1)}`).join(' ');
      return `<polygon points="${d}" fill="${col}" stroke="${b.mon ? '#000' : '#333'}" stroke-width="${b.mon ? 1.6 : 0.3}"/>`;
    }).join('');
    return `<svg viewBox="0 0 400 400" width="400" height="400" xmlns="http://www.w3.org/2000/svg"><rect width="400" height="400" fill="#f4f1e8"/>${polys}</svg>`;
  };
  const wms = (pl) => {
    const [rx, ry] = worldToRd(pl.x, pl.y);
    return `https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0?service=WMS&version=1.3.0&request=GetMap&layers=Actueel_orthoHR&styles=&crs=EPSG:28992&bbox=${Math.round(rx - 200)},${Math.round(ry - 200)},${Math.round(rx + 200)},${Math.round(ry + 200)}&width=400&height=400&format=image/jpeg`;
  };
  const legend = Object.keys(COLOR).filter((k) => k !== 'winkelpand').map((k) => `<span><i style="background:${COLOR[k]}"></i>${k}</span>`).join(' ');
  const sections = res.map((r) => {
    const id = slug(r.name);
    return `<section><h2>${r.name}${r.playtester ? ' (plek van een playtester)' : ''}</h2>
<p>${r.buildings} panden, ${r.bagMatched} met BAG-gegevens. Afwijking van de BAG: <b>${r.before.share} %</b> voor, <b>${r.after.share} %</b> na. Rijksmonumenten: ${r.monuments}.</p>
<div class="rij"><figure><img src="${wms(r)}" alt="luchtfoto" loading="lazy"><figcaption>Luchtfoto (PDOK)</figcaption></figure>
<figure>${svg(r.sample, (b) => classFromType(b.t, 3))}<figcaption>Spel na (soort van het pand)</figcaption></figure>
<figure>${svg(r.sample, (b) => b.bc || 'overig')}<figcaption>BAG (klasse uit het gebruiksdoel)</figcaption></figure>
<figure>${svg(r.sample, (b) => classFromType(b.t0 || 'yes', 3))}<figcaption>Spel voor (oude regel)</figcaption></figure>
<figure><img src="beeld/gebouwen-${id}.png" alt="spelbeeld" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'leeg',textContent:'spelbeeld volgt (beeld.yml, scene gebouwen-${id})'}))" loading="lazy"><figcaption>Spelbeeld</figcaption></figure></div></section>`;
  }).join('\n');
  const tn = res.reduce((n, r) => n + r.after.n, 0), tb = res.reduce((n, r) => n + r.before.off, 0), ta = res.reduce((n, r) => n + r.after.off, 0);
  const html = `<!doctype html><html lang="nl"><meta charset="utf-8"><title>Gebouwen: spel naast luchtfoto en BAG</title>
<style>body{font:14px system-ui;margin:1rem auto;max-width:1500px;padding:0 1rem}.rij{display:flex;flex-wrap:wrap;gap:8px}figure{margin:0}img,svg{width:300px;height:300px;object-fit:cover;border:1px solid #888}.leeg{width:300px;height:300px;border:1px dashed #888;display:grid;place-items:center;color:#777;text-align:center}figcaption{font-size:12px}legend i,.leg i{display:inline-block;width:12px;height:12px;margin:0 4px 0 10px;vertical-align:middle}h2{margin-top:2rem}</style>
<h1>Gebouwen: spel naast luchtfoto en BAG (#1504)</h1>
<p>Gemaakt op ${new Date().toISOString().slice(0, 10)} met <code>node scripts/world/gebouwtype_vergelijk.mjs</code>. Totaal over ${res.length} plekken: ${Math.round(1000 * tb / tn) / 10} % van de panden met BAG-gegevens week voor af van de BAG, ${Math.round(1000 * ta / tn) / 10} % na (${tn} panden). De maat meet de samenhang met de BAG, niet de waarheid.</p>
<p class="leg">${legend}. Een zwarte rand is een rijksmonument.</p>
<p>Luchtfoto: Beeldmateriaal Nederland via PDOK (CC BY 4.0), bij het openen van deze pagina door de browser opgehaald. BAG: Kadaster via PDOK (CC0). Monumenten: RCE via PDOK (CC BY 4.0).</p>
${sections}</html>`;
  fs.writeFileSync(path.join(OUT, 'index.html'), html);
  fs.writeFileSync(path.join(OUT, 'data.json'), JSON.stringify({ made: new Date().toISOString().slice(0, 10), places: res.map(({ sample, ...r }) => r) }, null, 1));
  console.log(`docs/gebouwen-vergelijk/index.html (${res.length} plekken, ${(fs.statSync(path.join(OUT, 'index.html')).size / 1e6).toFixed(2)} MB)`);
}
main().catch((e) => { console.error(e); process.exit(1); });
