// Haalt de echte posities van verkeersborden en straatmeubilair uit Mapillary (map_features) en schrijft de afgeleide bestanden
//   godot/data-src/scenery/mapillary_borden.json.gz en game/data/mapillary_meubilair.json.gz   (alleen ONTWIKKELING; docs/ECHTE-DATA-STRAATBEELD.md)
// Het token komt alleen uit scripts/lib/mapillary_token.mjs en staat nooit in uitvoer.
//   node scripts/data/mapillary_borden.mjs --gebied=stad|kommen|provincie|<w,s,e,n> (het resultaat bevat alle vakken in de cache) [--stap=0.01] [--max=<vakken>] [--cache=data/cache/mapillary]
//        [--jaren=5] [--rapport] [--bouw-alleen]
// Hervatbaar: elk vak komt in <cache>/mf/<w>_<s>.json; een vak dat er al staat wordt overgeslagen. --bouw-alleen leest alleen de cache.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createClient, readToken, tileBbox, mapFeaturesIn, mask } from '../lib/mapillary_api.mjs';
import { parseFeature, dedupe, recent, MAPPING } from './mapillary_lib.mjs';
import { packTable } from '../../game/js/mapillarysigns.js';

const arg = (k, d = null) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const flag = (k) => process.argv.includes('--' + k);
export const GEBIEDEN = {
  stad: [6.48, 53.17, 6.66, 53.26],          // de stad Groningen binnen de Ring en de wijken er direct om heen
  kommen: [6.40, 53.10, 6.75, 53.32],        // stad en omgeving
  provincie: [6.15, 52.90, 7.25, 53.50],
};
export const OBJECT_VALUES = 'regulatory--*,warning--*,information--*,complementary--*,object--street-light,object--support--utility-pole,object--support--pole,object--bench,object--trash-can,object--bike-rack,object--fire-hydrant,object--mailbox,object--traffic-light--*,object--parking-meter,object--bollard,object--traffic-mirror,object--bus-stop,object--sign--store,object--catch-basin,object--manhole,object--banner,object--junction-box,object--water-valve,marking--discrete--*';

export function buildOutputs(raw, { nowMonths, years = 5, validIds = null } = {}) {
  const bord = [], meubel = [], tally = {}, onbekend = {};
  for (const f of raw) {
    const base = String(f.object_value || '').replace(/--g\d+$/i, '');
    tally[base] = (tally[base] || 0) + 1;
    const r = parseFeature(f, validIds);
    if (!r) { onbekend[base] = (onbekend[base] || 0) + 1; continue; }
    if (!recent(r, nowMonths, years)) continue;
    (r.cls.cat === 'bord' ? bord : meubel).push(r);
  }
  const b = dedupe(bord, 3), m = dedupe(meubel, 1.5);
  return { bord: b, meubel: m, tally, onbekend };
}
const gzJson = (file, obj) => { const buf = zlib.gzipSync(Buffer.from(JSON.stringify(obj)), { level: 9 }); fs.writeFileSync(file, buf); return buf.length; };

export function writeOutputs(out, dir, meta, bordenDir = dir) {
  const bordKinds = [...new Set(out.bord.map((r) => r.id))].sort(), meubelKinds = [...new Set(out.meubel.map((r) => r.id))].sort();
  const head = { bron: 'Mapillary-bijdragers (CC BY-SA 4.0)', datum: meta.datum, gebied: meta.gebied, jaren: meta.years };
  const tb = { ...head, ...packTable(out.bord, bordKinds) }, tm = { ...head, ...packTable(out.meubel, meubelKinds) };
  // (de borden zijn ook bouwinvoer en staan daarom niet in game/: --borden-map voor een andere plek)
  return { borden: gzJson(path.join(bordenDir, 'mapillary_borden.json.gz'), tb), meubilair: gzJson(path.join(dir, 'mapillary_meubilair.json.gz'), tm) };
}

async function main() {
  const cache = arg('cache', 'data/cache/mapillary'), dirMf = path.join(cache, 'mf');
  fs.mkdirSync(dirMf, { recursive: true });
  const gebied = arg('gebied', 'stad');
  const bbox = GEBIEDEN[gebied] || gebied.split(',').map(Number);
  if (bbox.length !== 4 || bbox.some((v) => !Number.isFinite(v))) throw new Error('--gebied moet stad, kommen, provincie of w,s,e,n zijn');
  const cells = tileBbox(bbox, Number(arg('stap', 0.01))).slice(0, Number(arg('max', 1e9)));
  let client = null;
  if (!flag('bouw-alleen')) {
    const token = readToken();
    if (!token) { console.error('Geen Mapillary-token (token gevonden: nee); alleen --bouw-alleen werkt.'); process.exit(2); }
    client = createClient({ token });
  }
  let done = 0, skipped = 0;
  if (client) for (const c of cells) {
    const f = path.join(dirMf, c[0] + '_' + c[1] + '.json');
    if (fs.existsSync(f)) { skipped++; continue; }
    try {
      const data = await mapFeaturesIn(client, c, { objectValues: OBJECT_VALUES });
      // alleen wat we nodig hebben (geen bijdrager- of beeldgegevens)
      fs.writeFileSync(f, JSON.stringify(data.map((d) => ({ object_value: d.object_value, geometry: d.geometry, first_seen_at: d.first_seen_at, last_seen_at: d.last_seen_at, aligned_direction: d.aligned_direction }))));
      done++;
      if (done % 20 === 0) console.log(`vakken: ${done + skipped}/${cells.length}`);
    } catch (e) { console.error('vak ' + c.join(',') + ': ' + mask(e.message)); }
  }
  if (client) console.log(`verzoeken gedaan: ${client.requests} (vaste limiet 2 per seconde; x-app-usage ${client.usage})`);
  const raw = [];
  // alle vakken in de cache (ook die van eerdere gebieden): het resultaat groeit mee met elke ronde
  for (const fn of fs.readdirSync(dirMf).sort()) if (fn.endsWith('.json')) raw.push(...JSON.parse(fs.readFileSync(path.join(dirMf, fn), 'utf8')));
  const now = new Date(), nowMonths = (now.getUTCFullYear() - 2000) * 12 + now.getUTCMonth();
  const out = buildOutputs(raw, { nowMonths, years: Number(arg('jaren', 5)) });
  if (flag('rapport')) {
    const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 80).map(([k, v]) => v + '\t' + k).join('\n');
    console.log('--- onbekende klassen (top 80) ---\n' + top(out.onbekend));
  }
  const sizes = writeOutputs(out, 'game/data', { datum: now.toISOString().slice(0, 10), gebied, years: Number(arg('jaren', 5)) });
  console.log(`ruw ${raw.length}; borden ${out.bord.length} (${sizes.borden} B gz); meubilair ${out.meubel.length} (${sizes.meubilair} B gz); mapping: ${Object.keys(MAPPING.borden).length} klassen`);
}
if (process.argv[1] && process.argv[1].endsWith('mapillary_borden.mjs')) main().catch((e) => { console.error(mask(e.message)); process.exit(1); });
