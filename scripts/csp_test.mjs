// Audit 13-12 (veiligheid 5): de Content-Security-Policy staat als report-only klaar voor de desktop (serve()) en voor de web-build (_headers).
// node scripts/csp_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { CSP_REPORT_ONLY, cspHeaders } = require('../desktop/csp.cjs');

const dir = Object.fromEntries(CSP_REPORT_ONLY.split(';').map((x) => x.trim().split(/\s+/)).map(([k, ...v]) => [k, v]));
assert.deepEqual(dir['object-src'], ["'none'"]); assert.deepEqual(dir['base-uri'], ["'none'"]);
assert.ok(dir['script-src'].includes("'self'") && !dir['script-src'].includes("'unsafe-inline'") && !dir['script-src'].includes("'unsafe-eval'"), 'geen inline of eval-scripts');
assert.ok(!dir['media-src'].some((x) => /^https?:/.test(x) || x === '*'), 'geen vreemde herkomst voor geluid');
assert.ok(!/(^|[\s;])\*([\s;]|$)/.test(CSP_REPORT_ONLY), 'nergens een jokerteken');
assert.deepEqual(Object.keys(cspHeaders('text/html; charset=utf-8')), ['content-security-policy-report-only'], 'documenten krijgen de kop, en alleen als report-only');
assert.ok(!('content-security-policy' in cspHeaders('text/html')), 'er wordt nog niets geblokkeerd');
for (const t of ['application/javascript', 'audio/mpeg', 'image/png', '', undefined]) assert.deepEqual(cspHeaders(t), {}, 'geen kop voor ' + t);
// de desktop stuurt hem echt mee en verpakt het bestand
const main = fs.readFileSync(new URL('../desktop/main.js', import.meta.url), 'utf8'), pkg = JSON.parse(fs.readFileSync(new URL('../desktop/package.json', import.meta.url), 'utf8'));
assert.match(main, /\.\.\.cspHeaders\(type\)/, 'serve() zet de kop');
assert.ok(pkg.build.files.includes('csp.cjs'), 'csp.cjs zit in de verpakking');
// de web-build schrijft hetzelfde beleid naar _headers
assert.match(fs.readFileSync(new URL('../web/build.mjs', import.meta.url), 'utf8'), /_headers[\s\S]{0,80}Content-Security-Policy-Report-Only/);
console.log('csp_test: ok');
