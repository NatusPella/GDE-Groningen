// Audit 13-12 (veiligheid 5): de Content-Security-Policy staat als report-only klaar voor de desktop (serve()) en voor de web-build (_headers).
// node scripts/csp_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { CSP_AFGEDWONGEN, CSP_REPORT_ONLY, cspHeaders } = require('../desktop/csp.cjs');

const dir = Object.fromEntries(CSP_REPORT_ONLY.split(';').map((x) => x.trim().split(/\s+/)).map(([k, ...v]) => [k, v]));
assert.deepEqual(dir['object-src'], ["'none'"]); assert.deepEqual(dir['base-uri'], ["'none'"]);
assert.ok(dir['script-src'].includes("'self'") && !dir['script-src'].includes("'unsafe-inline'") && !dir['script-src'].includes("'unsafe-eval'"), 'geen inline of eval-scripts');
assert.ok(!dir['media-src'].some((x) => /^https?:/.test(x) || x === '*'), 'geen vreemde herkomst voor geluid');
assert.ok(!/(^|[\s;])\*([\s;]|$)/.test(CSP_REPORT_ONLY), 'nergens een jokerteken');
assert.deepEqual(Object.keys(cspHeaders('text/html; charset=utf-8')), ['content-security-policy', 'content-security-policy-report-only'], 'documenten krijgen beide koppen');
// afgedwongen: alleen regels die niets van het spel raken; script-, stijl- en netwerkregels blijven report-only tot de console schoon is (#1602)
assert.deepEqual(CSP_AFGEDWONGEN.split(';').map((x) => x.trim().split(' ')[0]), ['object-src', 'base-uri', 'form-action', 'frame-src']);
const html = fs.readFileSync(new URL('../game/index.html', import.meta.url), 'utf8');
assert.ok(html.includes(`http-equiv="Content-Security-Policy" content="${CSP_AFGEDWONGEN}"`), 'de meta in index.html volgt csp.cjs');
const element = /(?<![\w])<(form|iframe|frame|object|embed|base)[\s>/]|createElement\(['"](form|iframe|object|embed|base)['"]\)/i;
assert.ok(!element.test(html), 'geen element dat de afgedwongen regels raakt');
const jsDir = new URL('../game/js/', import.meta.url);
const js = fs.readdirSync(jsDir, { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(new URL(f.replaceAll('\\', '/'), jsDir), 'utf8')).join('\n');
assert.ok(!element.test(js), 'de spelcode maakt zo\'n element ook niet');
// de inline-bronnen die het afdwingen van script-src nog tegenhouden: komt er een bij, dan faalt deze test
assert.equal((html.match(/<script(?![^>]*\bsrc=)[^>]*>/g) || []).length, 3, 'inline scripts in index.html: --ui, importmap en de laadwachter');
assert.equal((html.match(/<[^>]*\son[a-z]+="/g) || []).length, 1, 'inline handlers in index.html: onerror van main.js');
assert.ok(!/\beval\(|new Function\(/.test(js), 'geen eval in de spelcode');
for (const t of ['application/javascript', 'audio/mpeg', 'image/png', '', undefined]) assert.deepEqual(cspHeaders(t), {}, 'geen kop voor ' + t);
// de desktop stuurt hem echt mee en verpakt het bestand
const main = fs.readFileSync(new URL('../desktop/main.js', import.meta.url), 'utf8'), pkg = JSON.parse(fs.readFileSync(new URL('../desktop/package.json', import.meta.url), 'utf8'));
assert.match(main, /\.\.\.cspHeaders\(type\)/, 'serve() zet de kop');
assert.ok(pkg.build.files.includes('csp.cjs'), 'csp.cjs zit in de verpakking');
// de web-build schrijft hetzelfde beleid naar _headers
assert.match(fs.readFileSync(new URL('../web/build.mjs', import.meta.url), 'utf8'), /_headers[\s\S]{0,80}Content-Security-Policy-Report-Only/);
console.log('csp_test: ok');
