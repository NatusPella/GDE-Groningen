// Audit 13-12 (veiligheid 5) en #1602: het volle Content-Security-Policy wordt afgedwongen op de desktop (serve()) en in de spelpagina van de web-build (meta).
// node scripts/csp_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { CSP_AFGEDWONGEN, POLICY, cspHeaders, inlineHashes, volBeleid, metVolleMeta } = require('../desktop/csp.cjs');
const { createHash } = require('node:crypto');

const dir = Object.fromEntries(POLICY.split(';').map((x) => x.trim().split(/\s+/)).map(([k, ...v]) => [k, v]));
assert.deepEqual(dir['object-src'], ["'none'"]); assert.deepEqual(dir['base-uri'], ["'none'"]);
assert.ok(dir['script-src'].includes("'self'") && !dir['script-src'].includes("'unsafe-inline'") && !dir['script-src'].includes("'unsafe-eval'"), 'geen inline of eval-scripts');
assert.ok(!dir['media-src'].some((x) => /^https?:/.test(x) || x === '*'), 'geen vreemde herkomst voor geluid');
assert.ok(!/(^|[\s;])\*([\s;]|$)/.test(POLICY), 'nergens een jokerteken');
assert.deepEqual(Object.keys(cspHeaders('text/html; charset=utf-8')), ['content-security-policy'], 'documenten krijgen de kop');
// de meta in game/index.html draagt alleen de regels die niets van het spel raken; het volle beleid komt van de kop of de webbouw (#1602)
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
// standaard wordt het volle beleid afgedwongen, zonder report-only en zonder schakelaar
assert.deepEqual(cspHeaders('text/html', html), { 'content-security-policy': vol });
assert.deepEqual(cspHeaders('text/html', Buffer.from(html)), { 'content-security-policy': vol });
// de webversie: dezelfde regels in de meta van de spelpagina; een pagina zonder de meta blijft ongemoeid
assert.ok(metVolleMeta(html).includes(`http-equiv="Content-Security-Policy" content="${vol}"`));
assert.equal(metVolleMeta('<p>x</p>'), '<p>x</p>');
assert.ok(!/\beval\(|new Function\(/.test(js), 'geen eval in de spelcode');
for (const t of ['application/javascript', 'audio/mpeg', 'image/png', '', undefined]) assert.deepEqual(cspHeaders(t), {}, 'geen kop voor ' + t);
// de desktop stuurt hem echt mee en verpakt het bestand
const main = fs.readFileSync(new URL('../desktop/main.js', import.meta.url), 'utf8'), pkg = JSON.parse(fs.readFileSync(new URL('../desktop/package.json', import.meta.url), 'utf8'));
assert.match(main, /\.\.\.cspHeaders\(type, payload\)/, 'serve() zet de kop');
assert.ok(pkg.build.files.includes('csp.cjs'), 'csp.cjs zit in de verpakking');
// de web-build zet de volle meta in de spelpagina, vóór de cachehash
const bouw = fs.readFileSync(new URL('../web/build.mjs', import.meta.url), 'utf8');
assert.ok(bouw.indexOf('metVolleMeta(fs') > 0 && bouw.indexOf('metVolleMeta(fs') < bouw.indexOf('const cacheName'));
// #1834: de beeldscenes (eval-acties) zetten het beleid alleen opzij in de testharnas, en alleen voor een --perf-script-run
const harnas = fs.readFileSync(new URL('../desktop/devtools.js', import.meta.url), 'utf8');
assert.match(harnas, /if \(argValue\('--perf-script'\)\) omzeilCsp\(win\);/);
for (const f of ['main.js', 'csp.cjs', 'preload.js']) assert.ok(!fs.readFileSync(new URL(`../desktop/${f}`, import.meta.url), 'utf8').includes('setBypassCSP'), `${f} laat het beleid staan`);
console.log('csp_test: ok');
