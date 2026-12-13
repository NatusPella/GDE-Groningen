// P28 (B21, B22): een tijdelijke leesfout is een 503 (opnieuw proberen), alleen "bestaat niet" een 404; het venster en het hoofdproces melden zich.
//   node scripts/servefout_test.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { serveStatusVoor, serveLogRegel, LAADFOUT_TEKST } = createRequire(import.meta.url)('../desktop/servefout.cjs');
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
for (const c of ['ENOENT', 'ENOTDIR', 'EISDIR']) ok(serveStatusVoor({ code: c }) === 404, c + ' is een 404');
for (const c of ['EMFILE', 'EBUSY', 'EIO', 'EPERM']) ok(serveStatusVoor({ code: c }) === 503, c + ' is een 503');
ok(serveStatusVoor(new Error('x')) === 404, 'een fout zonder code blijft een 404 (geen onnodige herhaling)');
ok(/EBUSY/.test(serveLogRegel('a.pak', { code: 'EBUSY' })) && /a\.pak/.test(serveLogRegel('a.pak', { code: 'EBUSY' })), 'de logregel noemt code en bestand');
ok(/Installeer het spel opnieuw/.test(LAADFOUT_TEKST), 'Nederlandse tekst met vervolgstap');
const m = readFileSync(new URL('../desktop/main.js', import.meta.url), 'utf8');
ok(/serveStatusVoor\(e\)/.test(m) && /did-fail-load/.test(m) && /process\.on\('uncaughtException'/.test(m), 'main.js gebruikt de status, did-fail-load en uncaughtException');
ok(/servefout\.cjs/.test(readFileSync(new URL('../desktop/package.json', import.meta.url), 'utf8')), 'servefout.cjs zit in de verpakking');
console.log(fails ? `${fails} van ${n} mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
