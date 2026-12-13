// Camerahouder (#1595, P28 B3): wie world.cameraOverride zet, doet dat via claimCamera (camerahouder.js) met een bron. Een bronscan met
// een baseline die alleen kan krimpen: een nieuwe kale `cameraOverride = {...}` in een bestand dat hem nog niet had laat de test falen.
//   node scripts/camerahouder_ratchet_test.mjs            (controleren)
//   node scripts/camerahouder_ratchet_test.mjs --write    (baseline verkleinen na het omzetten van een bestand)
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
const hier = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(hier, '..', 'game', 'js');
const TOEGESTAAN = new Set(['camerahouder.js', 'safety.js']); // de houder zelf en het vangnet dat een hangende stand opruimt
const RE = /\bcameraOverride\s*=(?!=)\s*(?!null\b|undefined\b)/g; // een stand zetten; loslaten (= null) telt niet
function tel() {
  const out = {};
  const loop = (dir, rel = '') => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) { loop(path.join(dir, e.name), rel + e.name + '/'); continue; }
      if (!e.name.endsWith('.js') || TOEGESTAAN.has(rel + e.name)) continue;
      let c = 0;
      for (const l of readFileSync(path.join(dir, e.name), 'utf8').split('\n')) { if (/^\s*(\/\/|\*|\/\*)/.test(l)) continue; const m = l.match(RE); if (m) c += m.length; }
      if (c) out[rel + e.name] = c;
    }
  };
  loop(root);
  return out;
}
const basisPad = path.resolve(hier, 'camerahouder_baseline.json');
const nu = tel();
if (process.argv.includes('--write') || !existsSync(basisPad)) { writeFileSync(basisPad, JSON.stringify(Object.fromEntries(Object.entries(nu).sort()), null, 1) + '\n'); console.log('baseline geschreven: ' + Object.keys(nu).length + ' bestanden'); }
const basis = JSON.parse(readFileSync(basisPad, 'utf8'));
for (const [f, c] of Object.entries(nu)) ok((basis[f] || 0) >= c, `${f}: kale cameraOverride erbij (${c} > baseline ${basis[f] || 0}); gebruik claimCamera (camerahouder.js)`);
for (const [f, c] of Object.entries(basis)) ok((nu[f] || 0) >= c, `${f}: de baseline is te ruim (${nu[f] || 0} < ${c}); draai met --write zodat hij kleiner wordt`);
ok(/claimCamera\(/.test(readFileSync(path.join(root, 'padel.js'), 'utf8')), 'padel.js: de eerste gebruiker van de camerahouder');
console.log(fails ? `${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
