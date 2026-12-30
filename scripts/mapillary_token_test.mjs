// Het Mapillary-token (geheim): de loader leest alleen MAPILLARY*-sleutels, geeft andere sleutels nooit terug en het token komt nergens in
// uitvoer of foutmeldingen (maskering). Geen echt .env: de loader krijgt een pad naar een tijdelijke map.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findToken, mapillaryVars, mask } from './lib/mapillary_token.mjs';
import { createClient } from './lib/mapillary_api.mjs';

let n = 0;
const ok = (c, m) => { n++; if (!c) { console.error('MISLUKT: ' + m); process.exit(1); } };
const TOKEN = 'MLY|1234567890|abcdefghijklmnopqrstuvwxyz0123456789';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-mly-'));
const envFile = path.join(dir, '.env');
fs.writeFileSync(envFile, `# commentaar\nLITELLM_API_KEY=sk-geheim-litellm-1234567890\nANTHROPIC_API_KEY=sk-ant-nepnepnepnep\nmapillary_access_token="${TOKEN}"\nOVERIG=1\n`);
const NOENV = { GDE_MAPILLARY_TOKEN_FILE: path.join(dir, 'bestaat-niet') };

const v = mapillaryVars(fs.readFileSync(envFile, 'utf8'));
ok(Object.keys(v).length === 1 && v.MAPILLARY_ACCESS_TOKEN === TOKEN, 'alleen MAPILLARY*-variabelen worden gelezen');
ok(!JSON.stringify(v).includes('geheim-litellm') && !JSON.stringify(v).includes('sk-ant'), 'andere sleutels (LITELLM_API_KEY, ANTHROPIC_API_KEY) komen er niet in');

const t = findToken({ env: NOENV, files: [envFile] });
ok(t && t.value === TOKEN && t.shapeOk && t.source === '.env', 'token uit de .env, hoofdletterongevoelig, met aanhalingstekens');
ok(!JSON.stringify(Object.keys(t)).includes('LITELLM'), 'het resultaat bevat geen andere sleutel');

// SECRET, APP_ID en CLIENT_ID zijn geen token; de typfout MAPILLARY_ACCESSS_TOKEN telt wel
fs.writeFileSync(envFile, `MAPILLARY_CLIENT_SECRET=MLY|geheim|clientgeheim\nMAPILLARY_APP_ID=12345\nMAPILLARY_ACCESSS_TOKEN=${TOKEN}\n`);
const tt = findToken({ env: NOENV, files: [envFile] });
ok(tt && tt.value === TOKEN && tt.name === 'MAPILLARY_ACCESSS_TOKEN', 'de typfout-naam met MLY| werkt');
fs.writeFileSync(envFile, `MAPILLARY_CLIENT_SECRET=MLY|geheim|clientgeheim\nMAPILLARY_APP_ID=12345\n`);
ok(findToken({ env: NOENV, files: [envFile] }) === null, 'CLIENT_SECRET en APP_ID worden nooit als token gebruikt');

// voorkeursvolgorde
fs.writeFileSync(envFile, `MAPILLARY_API_TOKEN=MLY|b|2\nMAPILLARY_TOKEN=MLY|a|1\nMAPILLARY_RAAR=MLY|c|3\n`);
ok(findToken({ env: NOENV, files: [envFile] }).value === 'MLY|a|1', 'MAPILLARY_TOKEN gaat voor');
fs.writeFileSync(envFile, `MAPILLARY_RAAR=niets\nMAPILLARY_ANDERS_TOKEN=MLY|z|9\n`);
ok(findToken({ env: NOENV, files: [envFile] }).value === 'MLY|z|9', 'een andere MAPILLARY*-variabele telt als hij met MLY| begint');
fs.writeFileSync(envFile, `LITELLM_API_KEY=sk-x-12345678\nMAPILLARY_RAAR=niets\n`);
ok(findToken({ env: NOENV, files: [envFile] }) === null, 'zonder passend token: null (en LITELLM_API_KEY wordt nooit teruggegeven)');
ok(findToken({ env: { ...NOENV, MAPILLARY_TOKEN: TOKEN }, files: [] }).source === 'omgeving', 'de omgevingsvariabele MAPILLARY_TOKEN werkt');
const tf = path.join(dir, 'm.token'); fs.writeFileSync(tf, TOKEN + '\n');
ok(findToken({ env: { GDE_MAPILLARY_TOKEN_FILE: tf }, files: [] }).value === TOKEN, 'het tokenbestand werkt');

// maskeren
const bak = `fout bij https://graph.mapillary.com/images?bbox=1&access_token=${TOKEN}&x=1 met ${TOKEN}`;
const m = mask(bak, TOKEN);
ok(!m.includes(TOKEN) && !m.includes('abcdefghij') && m.includes('access_token=***'), 'mask() verwijdert het token en de parameter');
ok(!mask('MLY|123|abcdefABC', null).includes('abcdef'), 'mask() herkent de vorm zonder bekend token');

// een mislukt verzoek zet het token niet in de foutmelding, ook niet als de server het terugstuurt
const seen = [];
const bad = async (url) => { seen.push(url); return { status: 400, ok: false, text: async () => `{"error":"bad access_token=${TOKEN}"}` }; };
const c = createClient({ token: TOKEN, fetch: bad, sleep: async () => {} });
let msg = '';
try { await c.getJson('/images?bbox=1,2,3,4'); } catch (e) { msg = e.message; }
ok(msg && !msg.includes(TOKEN) && !msg.includes('abcdefghij'), 'de foutmelding bevat het token niet: ' + msg.slice(0, 60));
ok(seen.every((u) => !u.includes(TOKEN) && u.startsWith('https://graph.mapillary.com/')), 'verzoeken gaan alleen naar graph.mapillary.com');
const boom = async () => { throw new Error('verbinding mislukt voor https://x/?access_token=' + TOKEN); };
const c2 = createClient({ token: TOKEN, fetch: boom, sleep: async () => {}, retries: 1 });
try { await c2.getJson('/x'); } catch (e) { msg = e.message; }
ok(!msg.includes(TOKEN), 'ook een netwerkfout lekt het token niet');
let http = null; try { await createClient({ token: TOKEN, fetch: bad, sleep: async () => {} }).getBinary('http://x/y.jpg'); } catch (e) { http = e; }
ok(http, 'binaire downloads alleen via https');

// de repo bevat het token nergens (afgeleide data en docs, voor zover aanwezig)
const root = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
for (const f of ['godot/data-src/scenery/mapillary_borden.json.gz', 'game/data/mapillary_meubilair.json.gz', 'game/data/gevelkleuren_straatbeeld.json.gz']) {
  const p = path.join(root, f);
  if (!fs.existsSync(p)) continue;
  let b = fs.readFileSync(p); if (f.endsWith('.gz')) b = (await import('node:zlib')).gunzipSync(b);
  ok(!/MLY\|/.test(b.toString('latin1')), f + ' bevat geen tokenvorm');
}
fs.rmSync(dir, { recursive: true, force: true });
console.log(`mapillary_token_test: ${n}/${n} ok`);
