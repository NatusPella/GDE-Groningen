// Audit 13-12 (veiligheid 5): de Content-Security-Policy staat als report-only klaar voor de desktop (serve()) en voor de web-build (_headers).
// node scripts/csp_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { CSP_AFGEDWONGEN, CSP_REPORT_ONLY, cspHeaders, inlineHashes, volBeleid } = require('../desktop/csp.cjs');
const { createHash } = require('node:crypto');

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
// inline scripts lopen via een hash; inline handlers kunnen dat niet, dus die mogen er niet zijn
assert.equal(inlineHashes(html).length, 3, 'inline scripts in index.html: --ui, importmap en de laadwachter');
assert.ok(!/<[^>]*\son[a-z]+=["']/.test(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '<script></script>')), 'geen inline handlers in index.html');
// hash over de tekst zoals de browser hem ziet: CRLF telt als LF, src- en uitgecommentarieerde scripts tellen niet
const sha = (t) => `'sha256-${createHash('sha256').update(t).digest('base64')}'`;
assert.deepEqual(inlineHashes('<!-- <script>x</script> --><script src="a.js"></script><script>\r\na();\r\n</script>'), [sha('\na();\n')]);
const vol = volBeleid(html);
for (const h of inlineHashes(html)) assert.ok(vol.includes(h));
assert.ok(vol.includes("frame-src 'none'") && !vol.includes("script-src 'self' 'unsafe-inline'"));
// zonder schakelaar blijft script-src report-only; met GDE_CSP=vol wordt het volle beleid afgedwongen
assert.equal(cspHeaders('text/html', html)['content-security-policy'], CSP_AFGEDWONGEN);
assert.equal(cspHeaders('text/html', html)['content-security-policy-report-only'], vol);
assert.deepEqual(cspHeaders('text/html', Buffer.from(html), { vol: true }), { 'content-security-policy': vol });
assert.ok(!/\beval\(|new Function\(/.test(js), 'geen eval in de spelcode');
for (const t of ['application/javascript', 'audio/mpeg', 'image/png', '', undefined]) assert.deepEqual(cspHeaders(t), {}, 'geen kop voor ' + t);
// de desktop stuurt hem echt mee en verpakt het bestand
const main = fs.readFileSync(new URL('../desktop/main.js', import.meta.url), 'utf8'), pkg = JSON.parse(fs.readFileSync(new URL('../desktop/package.json', import.meta.url), 'utf8'));
assert.match(main, /\.\.\.cspHeaders\(type, payload, \{ vol: process\.env\.GDE_CSP === 'vol' \}\)/, 'serve() zet de kop');
assert.ok(pkg.build.files.includes('csp.cjs'), 'csp.cjs zit in de verpakking');
// de web-build schrijft hetzelfde beleid naar _headers
assert.match(fs.readFileSync(new URL('../web/build.mjs', import.meta.url), 'utf8'), /_headers[\s\S]{0,80}Content-Security-Policy-Report-Only/);
console.log('csp_test: ok');
