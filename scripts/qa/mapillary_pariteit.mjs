// Mapillary-wereldcontrole, deel 2: beeld-voor-beeld (docs/MAPILLARY-QA.md). Alleen voor de ONTWIKKELING (constitution 4); het token komt
// alleen uit scripts/lib/mapillary_token.mjs. Mapillary: CC BY-SA 4.0; geen beelden in git, docs of galerijen (alles in data/cache/mapillary-qa en .scr).
//   node scripts/qa/mapillary_pariteit.mjs --stap=punten   [--per-cat=25] [--zaad=7] [--wereld=<map>]  schrijft scripts/qa/mapillary_pariteit_punten.json (netwerk)
//   node scripts/qa/mapillary_pariteit.mjs --stap=cameras  --out=<map>                                  schrijft <out>/camerapunten.json + het Electron-commando (geen Electron)
//   node scripts/qa/mapillary_pariteit.mjs --stap=beelden  [--max=300]                                  haalt de Mapillary-miniaturen (netwerk, cache, hervatbaar)
//   node scripts/qa/mapillary_pariteit.mjs --stap=vergelijk --out=<map> [--spel=<map met nieuw/mly-<id>.png>]   metrieken, rapport, beoordelingspakket (alleen node)
//   --droog: alles op gegenereerde testbeelden en fixtures, zonder netwerk, zonder Electron, zonder token.
// Het Electron-deel zelf is scripts/kwaliteit/beeldregressie.mjs --run --punten=<out>/camerapunten.json (de coordinator draait het in de nachtronde).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient, readToken, tileBbox, qs, mask } from '../lib/mapillary_api.mjs';
import { fixtureBeelden, puntUitBeeld, zomerMaand, kiesSteekproef, camerapunten, naarRaster, metrieken, vergelijkMetrieken, beschrijfAfwijking, schemaSvg, perCategorie } from './lib/pariteit_lib.mjs';
import { jpegNaarPng, leesPng, schrijfPng, maakTestbeeld } from './lib/pariteit_beelden.mjs';
import { pagina, feedback, esc } from './lib/qa_html.mjs';
import { BRON } from './lib/mapillary_objecten_lib.mjs';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HIER, '..', '..');
export const PUNTEN_BESTAND = path.join(HIER, 'mapillary_pariteit_punten.json');
const DEFAULT_WERELD = path.join(ROOT, 'desktop', 'build', 'game', 'world'); // zonder GAME_WORLD of --wereld: de wereld van de eigen werkboom

// De categorieen (WGS84 [w, s, e, n]); 'bruggen' komt uit de wereld zelf (ROADS met bridge).
export const CATEGORIEEN = {
  binnenstad: { nl: 'Binnenstad', bbox: [[6.555, 53.214, 6.572, 53.222]] },
  winkelstraat: { nl: 'Winkelstraten (Herestraat, Oosterstraat)', bbox: [[6.5575, 53.2125, 6.5655, 53.2185]] },
  station: { nl: 'Stations', bbox: [[6.557, 53.208, 6.570, 53.214], [6.600, 53.168, 6.612, 53.176]] },
  woonwijk: { nl: 'Woonwijken', bbox: [[6.540, 53.234, 6.560, 53.246], [6.537, 53.201, 6.560, 53.213]] },
  industrie: { nl: 'Industrie en haven', bbox: [[6.815, 53.435, 6.850, 53.450], [6.930, 53.315, 6.970, 53.335]] },
  dorp: { nl: 'Dorpen', bbox: [[6.505, 53.325, 6.530, 53.337], [6.595, 53.295, 6.612, 53.307]] },
  platteland: { nl: 'Platteland', bbox: [[6.700, 53.300, 6.730, 53.315], [6.380, 53.240, 6.420, 53.260]] },
  ring: { nl: 'Ring en snelweg', bbox: [[6.520, 53.188, 6.580, 53.200], [6.620, 53.150, 6.660, 53.165]] },
  kust: { nl: 'Kust en dijk', bbox: [[6.190, 53.395, 6.215, 53.410], [6.760, 53.425, 6.800, 53.440]] },
  bruggen: { nl: 'Bruggen en viaducten', bbox: [] },
};
const FIELDS = 'id,computed_geometry,geometry,compass_angle,computed_compass_angle,camera_type,camera_parameters,captured_at,is_pano,width,height,sequence';

const arg = (k, d = null) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const flag = (k) => process.argv.includes('--' + k);

// ---------------------------------------------------------------- stap punten
export async function haalBeelden(client, bbox, { limit = 2000 } = {}) {
  const out = []; // (start_captured_at geeft HTTP 500 bij Mapillary: de datum filteren we zelf)
  for (const c of tileBbox(bbox, 0.005)) {
    const d = await client.getJson('/images?' + qs({ bbox: c.join(','), fields: FIELDS, limit, is_pano: 'false' }));
    out.push(...(d.data || []));
  }
  return out;
}
export function selecteer(ruwPerCat, perCat, zaad) {
  const alle = [];
  for (const [cat, ruw] of Object.entries(ruwPerCat)) {
    const punten = [];
    for (const b of ruw) { const p = puntUitBeeld(b, cat); if (p && zomerMaand(p.maand) && p.jaar >= 2020) { p.reeks = b.sequence || ''; punten.push(p); } }
    for (const p of kiesSteekproef(punten, perCat, { zaad })) { const { reeks, ...rest } = p; alle.push(rest); }
  }
  return alle;
}
async function stapPunten() {
  const perCat = Number(arg('per-cat', 25)), zaad = Number(arg('zaad', 7)), droog = flag('droog');
  let ruw = {};
  if (droog) ruw = fixtureBeelden(Object.keys(CATEGORIEEN));
  else {
    const token = readToken();
    if (!token) { console.error('Geen Mapillary-token gevonden.'); process.exit(2); }
    const client = createClient({ token });
    const cache = path.resolve(arg('cache', path.join(ROOT, 'data', 'cache', 'mapillary-qa')));
    fs.mkdirSync(cache, { recursive: true });
    for (const [cat, def] of Object.entries(CATEGORIEEN)) {
      const f = path.join(cache, 'beelden-' + cat + '.json');
      if (fs.existsSync(f) && !flag('ververs')) { ruw[cat] = JSON.parse(fs.readFileSync(f, 'utf8')); continue; }
      let lijst = [];
      if (cat === 'bruggen') {
        const { bruggenUitWereld } = await import('./lib/wereld_objecten.mjs');
        const { wgsToRd } = await import('../../game/js/rdnew.js');
        const [x0, y0] = wgsToRd(53.17, 6.50), [x1, y1] = wgsToRd(53.27, 6.70);
        const br = bruggenUitWereld(arg('wereld', process.env.GAME_WORLD || DEFAULT_WERELD), [x0, y0, x1, y1]).slice(0, 60);
        const { rdToWgs } = await import('../../game/js/rdnew.js');
        for (const b of br) { const [la, lo] = rdToWgs(b.x, b.y); lijst.push(...await haalBeelden(client, [lo - 0.0012, la - 0.0008, lo + 0.0012, la + 0.0008])); }
      } else for (const bb of def.bbox) lijst.push(...await haalBeelden(client, bb));
      // alleen wat nodig is (geen maker, geen bijdrager)
      ruw[cat] = lijst;
      fs.writeFileSync(f, JSON.stringify(lijst));
      console.log(cat + ': ' + lijst.length + ' beelden');
    }
    console.log('verzoeken: ' + client.requests + ' (x-app-usage ' + client.usage + ')');
  }
  const punten = selecteer(ruw, perCat, zaad);
  const tel = {};
  for (const p of punten) tel[p.cat] = (tel[p.cat] || 0) + 1;
  const uit = { bron: BRON, doel: 'gespreide steekproef van Mapillary-beeldposities voor de pariteitsrun; geen beelden in git (miniaturen via de beeld-id, stap beelden)', zaad, perCat, aantal: punten.length, perCategorie: tel, punten };
  const bestand = arg('uit-bestand', droog ? path.join(arg('out', path.join(ROOT, '.scr', 'pariteit')), 'punten.json') : PUNTEN_BESTAND);
  fs.mkdirSync(path.dirname(bestand), { recursive: true });
  fs.writeFileSync(bestand, JSON.stringify(uit, null, 1) + '\n');
  console.log(punten.length + ' punten -> ' + bestand + ' ' + JSON.stringify(tel));
}

const laadPunten = (f) => JSON.parse(fs.readFileSync(f, 'utf8')).punten;
const puntenBestand = () => arg('punten', flag('droog') ? path.join(arg('out', path.join(ROOT, '.scr', 'pariteit')), 'punten.json') : PUNTEN_BESTAND);

// ---------------------------------------------------------------- stap cameras
function stapCameras() {
  const out = path.resolve(arg('out', path.join(ROOT, '.scr', 'pariteit')));
  fs.mkdirSync(out, { recursive: true });
  const punten = laadPunten(puntenBestand());
  const f = path.join(out, 'camerapunten.json');
  fs.writeFileSync(f, JSON.stringify(camerapunten(punten), null, 1));
  const cmd = `node scripts/kwaliteit/beeldregressie.mjs --run --punten=${f} --out=${path.join(out, 'electron')} --game-dir=<stage>\\game --geen-vergelijk --limiet-min=200`;
  console.log(punten.length + ' camerapunten -> ' + f + '\nElectron (nachtronde, niet hier): ' + cmd + '\nspelbeelden daarna in ' + path.join(out, 'electron', 'nieuw') + '\\mly-<id>.png');
  return { f, cmd };
}

// ---------------------------------------------------------------- stap beelden
async function stapBeelden() {
  const cache = path.resolve(arg('cache', path.join(ROOT, 'data', 'cache', 'mapillary-qa')));
  const dir = path.join(cache, 'beelden');
  fs.mkdirSync(dir, { recursive: true });
  const punten = laadPunten(puntenBestand()).slice(0, Number(arg('max', 1000)));
  const nodig = punten.filter((p) => !fs.existsSync(path.join(dir, p.id + '.png')));
  console.log(`${punten.length} punten, ${nodig.length} miniaturen te halen`);
  if (!nodig.length) return dir;
  const token = readToken();
  if (!token) { console.error('Geen Mapillary-token gevonden.'); process.exit(2); }
  const client = createClient({ token });
  const jpgs = [];
  for (let i = 0; i < nodig.length; i += 50) {
    const stuk = nodig.slice(i, i + 50);
    const d = await client.getJson('/images?' + qs({ image_ids: stuk.map((p) => p.id).join(','), fields: 'id,thumb_1024_url' }));
    for (const r of d.data || []) {
      if (!r.thumb_1024_url) continue;
      try { const buf = await client.getBinary(r.thumb_1024_url); const f = path.join(dir, r.id + '.jpg'); fs.writeFileSync(f, buf); jpgs.push(f); } catch (e) { console.error(r.id + ': ' + mask(e.message)); }
    }
  }
  const png = jpegNaarPng(jpgs);
  for (const j of jpgs) fs.rmSync(j, { force: true });
  console.log(`${png.length} miniaturen als PNG in ${dir} (verzoeken ${client.requests})`);
  return dir;
}

// ---------------------------------------------------------------- stap vergelijk
export function vergelijkPunt(mlyImg, spelImg) {
  const m = metrieken(naarRaster(mlyImg)), s = metrieken(naarRaster(spelImg));
  return { m, s, ...vergelijkMetrieken(m, s), tekst: beschrijfAfwijking(m, s) };
}
// Nulmeting (19-12, 304 echte Mapillary-beelden uit de steekproef): twee willekeurige beelden scoren gemiddeld 0,43, hetzelfde beeld 1,0.
export const NULMETING = 0.43;
export function maakPariteitRapport(rijen, { titel = 'Mapillary-pariteit: beeld voor beeld (19-12)', slechtste = 40 } = {}) {
  const cats = perCategorie(rijen);
  const gem = rijen.length ? Math.round((rijen.reduce((s, r) => s + r.score, 0) / rijen.length) * 1000) / 1000 : null;
  const slecht = rijen.slice().sort((a, b) => a.score - b.score || a.id.localeCompare(b.id)).slice(0, slechtste);
  let md = `# ${titel}\n\nBron: ${BRON}. Per punt staat het spel op dezelfde plek en in dezelfde richting als een Mapillary-beeld (dag, helder). Goedkope metrieken (kleurpalet in Lab, bovenrand, helderheidsritme, weg, aandelen groen/grijs/rood-bruin): score 0 (anders) tot 1 (gelijk). Geen foto's in dit rapport.\n\n`;
  md += `Punten vergeleken: ${rijen.length}. Gemiddelde score: ${gem}. Ter vergelijking: twee willekeurige Mapillary-beelden scoren gemiddeld ${NULMETING} (nulmeting op 304 echte beelden), hetzelfde beeld 1. Een spelbeeld rond die waarde lijkt niet op de plek.\n\n## Per categorie\n\n| Categorie | n | Score | Palet | Bovenrand | Ritme | Weg | Aandelen |\n|---|---:|---:|---:|---:|---:|---:|---:|\n`;
  for (const c of cats) md += `| ${c.cat} | ${c.n} | ${c.score} | ${c.delen.palet} | ${c.delen.skyline} | ${c.delen.ritme} | ${c.delen.weg} | ${c.delen.aandelen} |\n`;
  md += `\n## De ${slecht.length} slechtste punten\n\n`;
  for (const r of slecht) md += `- **${r.id}** (${r.cat}, score ${r.score}; RD ${Math.round(r.rx)}, ${Math.round(r.ry)}, kijkrichting ${r.kijk} graden): ${r.tekst.join('; ')}\n`;
  md += `\nBeperkingen: de metrieken zien geen gebouwen, bomen of borden; een lage score is een aanwijzing om te kijken (het beoordelingspakket), geen oordeel. Mapillary-beelden hebben zomerlicht en een lens van de maker; de vergelijking gebruikt het midden van het beeld op 16:9.\n`;
  let b = `<p>Het spel (links in elk schema: oranje) tegenover een Mapillary-beeld (blauw), op dezelfde plek, richting en beeldhoek. Score 0 tot 1. Gemiddeld ${gem}; twee willekeurige foto's scoren ${NULMETING}. Het schema toont de bovenrand van de bebouwing en de breedte van de weg onderin.</p>`;
  b += `<h2>Per categorie</h2>${feedback('categorieen', 'Scores per categorie')}<table><tr><th>Categorie</th><th>n</th><th>Score</th><th>Palet</th><th>Bovenrand</th><th>Ritme</th><th>Weg</th><th>Aandelen</th></tr>`;
  for (const c of cats) b += `<tr><td>${esc(c.cat)}</td><td>${c.n}</td><td class="${c.score < 0.6 ? 'slecht' : 'goed'}">${c.score}</td><td>${c.delen.palet}</td><td>${c.delen.skyline}</td><td>${c.delen.ritme}</td><td>${c.delen.weg}</td><td>${c.delen.aandelen}</td></tr>`;
  b += `</table><h2>De ${slecht.length} slechtste punten</h2><table><tr><th>Punt</th><th>Schema</th><th>Wat wijkt af</th><th>Feedback</th></tr>`;
  for (const r of slecht) b += `<tr><td>${esc(r.id)}<br><small>${esc(r.cat)}<br>score ${r.score}<br>RD ${Math.round(r.rx)}, ${Math.round(r.ry)}<br>kijk ${r.kijk}&deg;</small></td><td>${schemaSvg(r.m, r.s)}</td><td style="text-align:left">${r.tekst.map(esc).join('<br>')}</td><td style="text-align:left">${feedback('punt-' + r.id, `Punt ${r.id} (${r.cat})`)}</td></tr>`;
  b += '</table>';
  return { md, html: pagina({ titel, body: b, bron: BRON }), cats, gem, slecht };
}

function stapVergelijk() {
  const droog = flag('droog');
  const out = path.resolve(arg('out', path.join(ROOT, '.scr', 'pariteit')));
  fs.mkdirSync(out, { recursive: true });
  const cache = path.resolve(arg('cache', path.join(ROOT, 'data', 'cache', 'mapillary-qa')));
  const beeldDir = droog ? path.join(out, 'testbeelden', 'mapillary') : path.join(cache, 'beelden');
  const spelDir = path.resolve(arg('spel', droog ? path.join(out, 'testbeelden', 'spel') : path.join(out, 'electron', 'nieuw')));
  const punten = laadPunten(puntenBestand());
  const rijen = [], mist = [];
  for (const p of punten) {
    const a = path.join(beeldDir, p.id + '.png'), b = path.join(spelDir, 'mly-' + p.id + '.png');
    if (!fs.existsSync(a) || !fs.existsSync(b)) { mist.push(p.id); continue; }
    const r = vergelijkPunt(leesPng(a), leesPng(b));
    rijen.push({ id: p.id, cat: p.cat, rx: p.rx, ry: p.ry, kijk: p.kijk, ...r, mlyPad: a, spelPad: b });
  }
  const rap = maakPariteitRapport(rijen);
  fs.writeFileSync(path.join(out, 'mapillary-pariteit.md'), rap.md + (mist.length ? `\nZonder beeld (Mapillary of spel ontbreekt): ${mist.length} punten.\n` : ''));
  fs.writeFileSync(path.join(out, 'mapillary-pariteit.html'), rap.html);
  // het beoordelingspakket: paden naar beide beelden (buiten git) voor de 20 slechtste punten, zodat een agent ze kan bekijken
  const pak = path.join(out, 'pakket');
  fs.rmSync(pak, { recursive: true, force: true }); fs.mkdirSync(pak, { recursive: true });
  const lijst = rap.slecht.slice(0, 20).map((r, i) => {
    const d = path.join(pak, String(i + 1).padStart(2, '0') + '-' + r.id);
    fs.mkdirSync(d, { recursive: true });
    fs.copyFileSync(r.mlyPad, path.join(d, 'mapillary.png')); fs.copyFileSync(r.spelPad, path.join(d, 'spel.png'));
    const tekst = `Punt ${r.id} (${r.cat}), score ${r.score}, RD ${Math.round(r.rx)}, ${Math.round(r.ry)}, kijkrichting ${r.kijk} graden.\nMetrieken: ${r.tekst.join('; ')}\nVraag aan de beoordelaar: wat is er in het spel anders dan op de foto (gebouwen, bomen, weg, borden, lucht)? Wat is de grootste fout?\nBron foto: ${BRON}\n`;
    fs.writeFileSync(path.join(d, 'beschrijving.txt'), tekst);
    return { nr: i + 1, id: r.id, cat: r.cat, score: r.score, mapillary: path.join(d, 'mapillary.png'), spel: path.join(d, 'spel.png'), beschrijving: path.join(d, 'beschrijving.txt') };
  });
  fs.writeFileSync(path.join(pak, 'index.json'), JSON.stringify({ bron: BRON, let_op: 'Foto\'s staan buiten git; niet committen of in docs zetten.', punten: lijst }, null, 1));
  fs.writeFileSync(path.join(out, 'pariteit-resultaat.json'), JSON.stringify({ gemiddeld: rap.gem, categorieen: rap.cats, rijen: rijen.map(({ m, s, mlyPad, spelPad, ...r }) => r), zonderBeeld: mist }, null, 1));
  if (flag('docs')) { fs.writeFileSync(path.join(ROOT, 'docs', 'mapillary-pariteit.html'), rap.html); }
  console.log(`${rijen.length} punten vergeleken (${mist.length} zonder beeld), gemiddeld ${rap.gem}; rapport ${path.join(out, 'mapillary-pariteit.html')}; pakket ${pak}`);
}

// --droog: gegenereerde beeldparen (Mapillary-achtig en spel-achtig, deterministisch) voor de hele keten zonder netwerk en Electron
function droogBeelden() {
  const out = path.resolve(arg('out', path.join(ROOT, '.scr', 'pariteit')));
  const a = path.join(out, 'testbeelden', 'mapillary'), b = path.join(out, 'testbeelden', 'spel');
  fs.mkdirSync(a, { recursive: true }); fs.mkdirSync(b, { recursive: true });
  laadPunten(puntenBestand()).forEach((p, i) => {
    schrijfPng(path.join(a, p.id + '.png'), maakTestbeeld({ horizon: 0.3 + (i % 5) * 0.03, wegBreed: 0.4, groen: i % 2 === 0 }));
    // elk derde spelbeeld wijkt af: te hoge gebouwen, baksteen en geen groen
    schrijfPng(path.join(b, 'mly-' + p.id + '.png'), i % 3 === 0 ? maakTestbeeld({ horizon: 0.12, wegBreed: 0.15, bakstenen: true, groen: false, helder: 0.7 }) : maakTestbeeld({ horizon: 0.3 + (i % 5) * 0.03, wegBreed: 0.42, groen: i % 2 === 0, helder: 0.97 }));
  });
}

async function main() {
  const stap = arg('stap', 'vergelijk');
  if (stap === 'punten') await stapPunten();
  else if (stap === 'cameras') stapCameras();
  else if (stap === 'beelden') await stapBeelden();
  else if (stap === 'vergelijk') { if (flag('droog')) droogBeelden(); stapVergelijk(); }
  else if (stap === 'alles' && flag('droog')) { await stapPunten(); stapCameras(); droogBeelden(); stapVergelijk(); }
  else { console.error('gebruik: --stap=punten|cameras|beelden|vergelijk (of alles met --droog)'); process.exit(2); }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(mask(e.stack || e.message)); process.exit(1); });
