// Taal dicht (#1657): J en N in speltekst staan als toets-token ({J}, {N}), zodat ze de herbinding en de controller volgen.
// Bronscan: een tekenreeks met een losse "J = ..." of "J of N." faalt. Commentaar telt niet.
//   node scripts/jn_tokens_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'game', 'js');
let failed = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { failed++; console.log('FAIL ' + m); } };
const LOS = /(^|[^{A-Za-z\[])[JN] = [a-z]|[ (]J of N[.?!)]/;
const strip = (l) => l.replace(/\s\/\/.*$/, '').replace(/\/\*.*?\*\//g, '');
function walk(d, out = []) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== 'models') walk(p, out); } else if (e.name.endsWith('.js')) out.push(p); } return out; }
for (const f of walk(root)) {
  const regels = fs.readFileSync(f, 'utf8').split(/\r?\n/);
  regels.forEach((l, i) => {
    const t = l.trim();
    if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) return;
    const s = strip(l);
    if (!/['"`]/.test(s)) return;
    if (/regel: '/.test(s) && f.endsWith('coopgast.js')) return; // helpregels van de gastenlijst, geen toetsprompt
    ok(!LOS.test(s), `${path.relative(root, f)}:${i + 1} losse J/N in speltekst: ${s.trim().slice(0, 100)}`);
  });
}
// de bekende plekken (wedstrijduitslag, handel, gedeeld doel, konvooi) gebruiken tokens
const src = (p) => fs.readFileSync(path.join(root, p), 'utf8');
ok(/\{J\} = nog een keer/.test(src('coopwedstrijd3d.js')), 'uitslag: {J} = nog een keer');
ok(/\{J\} = kopen, \{N\} = laten/.test(src('loopbaanhandelnet.js')), 'handel: tokens');
ok(/\{J\} = volgen, \{N\} = negeren/.test(src('multiplayergoal.js')), 'doel: tokens');
ok(/\{J\} = ja, \{N\} = nee/.test(src('vrachtkonvooinet.js')), 'konvooi: tokens');
console.log(failed ? `${failed} van ${n} gefaald` : `OK: ${n} controles`);
process.exit(failed ? 1 : 0);
