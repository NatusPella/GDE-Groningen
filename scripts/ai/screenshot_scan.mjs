// Scan a folder of game screenshots for visual bugs with Claude vision (ADR 0054).
//
//   node scripts/ai/screenshot_scan.mjs .scr/doorspeeltest --dry     number of images and estimated cost, no call
//   node scripts/ai/screenshot_scan.mjs .scr/doorspeeltest           scan (Batch API) and write an HTML report
//
// Options: --model=claude-haiku-5-5 (cheapest with vision) --per-request=8 --max-images=<n> --max-dim=1280
//   --direct (no batch) --concurrency=4 --cap=<usd> (default 120) --out=<report.html> --date=<jjjj-mm-dd>
// Images are shrunk with sharp when it is installed; without sharp the originals are sent and files over
// 3.5 MB are skipped (and listed). Report: only suspicious images, each with the reason; images the model
// did not answer for are listed separately, so silence never counts as "fine".
// A model looks at pixels only: the report is a to-do list for a human, not a verdict.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DEFAULT_CAP, IMAGE_TOKENS, estimateRun, openClient, parseArgs } from './run.mjs';
import { formatUsd } from './pricing.mjs';
import { scrub } from './keys.mjs';
import { extractJson } from './diffsplit.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SCAN_MODEL = 'claude-haiku-5-5';
export const MAX_IMAGE_BYTES = 3.5 * 1024 * 1024;
const MAX_REQUEST_BYTES = 18 * 1024 * 1024; // of base64 data; the API limit is 32 MB per request
const IMAGE_RE = /\.(png|webp|jpe?g)$/i;

export const KINDS = ['zwart-vlak', 'camera-in-muur', 'tekst-afgesneden', 'tekst-overlap', 'personage', 'textuur', 'taal', 'hud', 'anders'];

export const SCAN_ROLE = `Je controleert screenshots van een low-poly open-wereldspel (Grunn: Groningen) op visuele fouten. Het spel is in het Nederlands.
Noem alleen echte fouten die je zelf ziet; een rustige, normale scene is "verdacht": false. Zoek naar:
- zwart-vlak: grote zwarte of lege vlakken waar wereld hoort te zijn, ontbrekende geometrie, flikkerende gaten;
- camera-in-muur: de camera zit in of achter een muur, gebouw of voorwerp, of kijkt van binnenuit door de wanden;
- tekst-afgesneden: tekst die buiten het kader of de knop valt of halverwege wordt afgekapt;
- tekst-overlap: tekst die over andere tekst of beeld heen schrijft zodat je het niet leest;
- personage: een personage dat zweeft, doorzichtig is, zonder hoofd of ledematen, in een voorwerp staat of in een vreemde houding;
- textuur: kapotte of ontbrekende texturen (roze, zwart-wit schaakbord, uitgerekte of vervormde vlakken);
- taal: zichtbare tekst in een andere taal dan Nederlands (Engels of ontbrekende vertaalsleutels);
- hud: HUD, menu of paneel dat belangrijk beeld afdekt.
Je krijgt per verzoek meerdere beelden, elk voorafgegaan door "Beeld <nr>: <pad>". Antwoord met uitsluitend een JSON-object in een enkel \`\`\`json-blok, met een regel voor ELK beeld:
{"beelden":[{"nr":1,"verdacht":false,"fouten":[]},{"nr":2,"verdacht":true,"zeker":"hoog|midden|laag","fouten":[{"soort":"zwart-vlak|camera-in-muur|tekst-afgesneden|tekst-overlap|personage|textuur|taal|hud|anders","reden":"wat je ziet en waar in het beeld, in het Nederlands, een of twee zinnen"}]}]}`;

// ---------------------------------------------------------------- files

export function listImages(dir) {
  const out = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (IMAGE_RE.test(e.name)) out.push(p);
    }
  };
  walk(dir);
  return out.sort();
}

// Media type from the first bytes (the extension can lie). Returns null for anything else.
export function sniffMediaType(buf) {
  if (buf.length > 8 && buf[0] === 0x89 && buf.toString('latin1', 1, 4) === 'PNG') return 'image/png';
  if (buf.length > 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
  return null;
}

// Loads one image for sending: shrinks with sharp when available, else the original under the limit.
export async function loadImage(file, { maxDim = 1280, sharp = null } = {}) {
  let buf = fs.readFileSync(file);
  let mediaType = sniffMediaType(buf);
  if (!mediaType) return { file, skip: 'geen PNG, WEBP of JPEG' };
  if (sharp) {
    try {
      buf = await sharp(buf).resize({ width: maxDim, height: maxDim, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
      mediaType = 'image/webp';
    } catch (e) {
      return { file, skip: `verkleinen mislukt: ${scrub(e.message)}` };
    }
  }
  if (buf.length > MAX_IMAGE_BYTES) return { file, skip: `${(buf.length / 1048576).toFixed(1)} MB: te groot (installeer sharp om te verkleinen)` };
  return { file, mediaType, data: buf.toString('base64'), bytes: buf.length };
}

// Packs images into requests of at most `perRequest` images and MAX_REQUEST_BYTES of data.
export function packRequests(images, { perRequest = 8, maxBytes = MAX_REQUEST_BYTES } = {}) {
  const groups = [];
  let cur = [];
  let bytes = 0;
  for (const img of images) {
    const size = img.data.length;
    if (cur.length && (cur.length >= perRequest || bytes + size > maxBytes)) { groups.push(cur); cur = []; bytes = 0; }
    cur.push(img);
    bytes += size;
  }
  if (cur.length) groups.push(cur);
  return groups;
}

export function buildScanItems(groups, rel, { model = SCAN_MODEL, maxTokens = 3000 } = {}) {
  return groups.map((group, g) => ({
    id: `s${String(g + 1).padStart(4, '0')}`,
    group,
    params: {
      model,
      max_tokens: maxTokens,
      system: [{ type: 'text', text: SCAN_ROLE, cache_control: { type: 'ephemeral' } }],
      messages: [{
        role: 'user',
        content: group.flatMap((img, i) => [
          { type: 'text', text: `Beeld ${i + 1}: ${rel(img.file)}` },
          { type: 'image', source: { type: 'base64', media_type: img.mediaType, data: img.data } },
        ]),
      }],
    },
  }));
}

// ---------------------------------------------------------------- answers

const str = (v) => (typeof v === 'string' ? v.trim() : '');

// Answer for one request -> Map(nr -> { verdacht, zeker, fouten }). Missing numbers are not in the map.
export function parseScanAnswer(text) {
  const json = extractJson(text);
  const list = json && (Array.isArray(json) ? json : json.beelden);
  const out = new Map();
  if (!Array.isArray(list)) return out;
  for (const b of list) {
    const nr = Number(b && b.nr);
    if (!Number.isInteger(nr) || nr < 1) continue;
    const fouten = (Array.isArray(b.fouten) ? b.fouten : []).map((f) => ({
      soort: KINDS.includes(str(f && f.soort).toLowerCase()) ? str(f.soort).toLowerCase() : 'anders',
      reden: str(f && f.reden),
    })).filter((f) => f.reden);
    const verdacht = b.verdacht === true && fouten.length > 0;
    out.set(nr, { verdacht, zeker: ['hoog', 'midden', 'laag'].includes(str(b.zeker).toLowerCase()) ? str(b.zeker).toLowerCase() : 'midden', fouten });
  }
  return out;
}

export const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function renderHtml({ dir, date, model, suspicious, unanswered, skipped, total, costUsd, relFromReport }) {
  const rank = { hoog: 0, midden: 1, laag: 2 };
  const sorted = suspicious.slice().sort((a, b) => rank[a.zeker] - rank[b.zeker] || a.file.localeCompare(b.file));
  const cards = sorted.map((s) => `<section class="kaart"><a href="${escapeHtml(relFromReport(s.file))}"><img loading="lazy" src="${escapeHtml(relFromReport(s.file))}" alt=""></a>
<div><h3>${escapeHtml(path.basename(s.file))} <small>zekerheid: ${escapeHtml(s.zeker)}</small></h3><p class="pad">${escapeHtml(s.rel)}</p>
<ul>${s.fouten.map((f) => `<li><b>${escapeHtml(f.soort)}</b>: ${escapeHtml(f.reden)}</li>`).join('')}</ul></div></section>`).join('\n');
  const list = (title, items) => (items.length ? `<h2>${title} (${items.length})</h2><ul>${items.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>` : '');
  return `<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><title>Screenshotscan ${escapeHtml(date)}</title>
<style>body{font:15px/1.4 system-ui,sans-serif;margin:24px;max-width:1200px}.kaart{display:flex;gap:16px;margin:16px 0;padding:12px;border:1px solid #ccc;border-radius:8px}
.kaart img{width:420px;max-width:40vw;border-radius:4px}.pad{color:#555;font-size:13px;word-break:break-all}small{font-weight:400;color:#a00}</style></head><body>
<h1>Screenshotscan ${escapeHtml(date)}</h1>
<p>Map: <code>${escapeHtml(dir)}</code>. Model: ${escapeHtml(model)}. ${total} beelden bekeken, ${suspicious.length} verdacht. Kosten van deze run: ${formatUsd(costUsd)}.
Dit is een lijst voor een mens: het model ziet alleen pixels en kan zich vergissen.</p>
<h2>Verdachte beelden (${suspicious.length})</h2>
${cards || '<p>Geen verdachte beelden gevonden.</p>'}
${list('Niet beantwoord (niet als goed te lezen)', unanswered)}
${list('Overgeslagen', skipped)}
</body></html>
`;
}

// ---------------------------------------------------------------- run

// Runs the scan with an object that has runAll() (the real client or a test double).
export async function scanImages(client, images, rel, { model = SCAN_MODEL, perRequest = 8, batch = true, concurrency = 4 } = {}) {
  const groups = packRequests(images, { perRequest });
  const items = buildScanItems(groups, rel, { model });
  const results = await client.runAll(items.map(({ id, params }) => ({ id, params })), { batch, concurrency });
  const suspicious = [];
  const unanswered = [];
  let costUsd = 0;
  for (const it of items) {
    const r = results.get(it.id);
    if (!r || !r.ok) { for (const img of it.group) unanswered.push(`${rel(img.file)}: ${(r && r.error) || 'geen antwoord'}`); continue; }
    costUsd += r.costUsd || 0;
    const answers = parseScanAnswer(r.text);
    it.group.forEach((img, i) => {
      const a = answers.get(i + 1);
      if (!a) unanswered.push(`${rel(img.file)}: model gaf geen oordeel`);
      else if (a.verdacht) suspicious.push({ file: img.file, rel: rel(img.file), zeker: a.zeker, fouten: a.fouten });
    });
  }
  return { suspicious, unanswered, costUsd, requests: items.length };
}

async function loadSharp() {
  try { return (await import('sharp')).default; } catch { return null; }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const dir = args._[0];
  if (!dir || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    console.error('Gebruik: node scripts/ai/screenshot_scan.mjs <map met screenshots> [--dry] [--cap=120] (zie de kop van dit bestand)');
    process.exit(2);
  }
  const root = path.resolve(dir);
  const cap = Number(args.cap) || DEFAULT_CAP;
  const model = String(args.model || SCAN_MODEL);
  const perRequest = Number(args['per-request']) || 8;
  const batch = !args.direct;
  const date = String(args.date || new Date().toISOString().slice(0, 10));
  const rel = (f) => path.relative(root, f).split(path.sep).join('/');
  let files = listImages(root);
  if (args['max-images']) files = files.slice(0, Number(args['max-images']));

  if (args.dry) {
    const perReq = Math.ceil(files.length / perRequest);
    const fake = Array.from({ length: perReq }, (_, g) => ({
      id: `s${g}`,
      params: {
        model,
        max_tokens: 3000,
        system: [{ type: 'text', text: SCAN_ROLE, cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: Array.from({ length: Math.min(perRequest, files.length - g * perRequest) }, () => ({ type: 'image', source: {} })) }],
      },
    }));
    const est = estimateRun(fake, { batch, expectedOutput: 120 * perRequest });
    console.log(`${files.length} beelden in ${perReq} verzoeken (${model}, ${batch ? 'batch' : 'direct'}), ca. ${(est.inputTokens / 1e3).toFixed(0)}k invoertokens (${IMAGE_TOKENS} per beeld, bovengrens).`);
    console.log(`Verwacht ${formatUsd(est.expectedUsd)}; bovengrens ${formatUsd(est.worstUsd)}; grens ${formatUsd(cap)}. Droge run: niets aangeroepen of geschreven.`);
    return;
  }

  const sharp = await loadSharp();
  console.log(sharp ? 'sharp gevonden: beelden worden verkleind.' : 'sharp niet gevonden: originele bestanden onder 3,5 MB worden verstuurd.');
  const loaded = [];
  const skipped = [];
  for (const f of files) {
    const img = await loadImage(f, { maxDim: Number(args['max-dim']) || 1280, sharp });
    if (img.skip) skipped.push(`${rel(f)}: ${img.skip}`);
    else loaded.push(img);
  }
  const client = openClient({ cap, concurrency: Number(args.concurrency) || 4, label: `screenshots ${path.basename(root)}`, log: console.log });
  const res = await scanImages(client, loaded, rel, { model, perRequest, batch, concurrency: Number(args.concurrency) || 4 });
  const out = path.resolve(ROOT, String(args.out || path.join('docs', 'reviews', `AI-SCREENSHOTS-${date}.html`)));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const relFromReport = (f) => path.relative(path.dirname(out), f).split(path.sep).join('/');
  fs.writeFileSync(out, renderHtml({ dir: dir.replace(/\\/g, '/'), date, model, suspicious: res.suspicious, unanswered: res.unanswered, skipped, total: loaded.length, costUsd: res.costUsd, relFromReport }));
  console.log(`Klaar: ${res.suspicious.length} van ${loaded.length} beelden verdacht, ${res.unanswered.length} zonder oordeel, ${skipped.length} overgeslagen. Kosten ${formatUsd(res.costUsd)}, totaal ${formatUsd(client.spent())}.`);
  console.log(`Rapport: ${path.relative(ROOT, out)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(scrub(e.message)); process.exit(1); });
}
