// Eigen euro-opmaakfuncties (#1654): game/js/geldtekst.js is de enige plek voor bedragen in tekst. Dit telt per bestand de lokale
// definities (const euro/eur/euroXxx = ... of function euro...) die niet gewoon een alias van de geïmporteerde euro zijn; de telling mag niet groeien.
// Een plek die je opruimt (naar geldtekst.js) zet je lager met `node scripts/euro_functies_audit_test.mjs --schrijf`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASIS = path.join(root, 'scripts', 'euro_functies_basis.json');
const lijst = (dir, uit = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) lijst(p, uit); else if (e.name.endsWith('.js')) uit.push(p);
  }
  return uit;
};
const DEF = /^\s*(?:export\s+)?(?:const|function)\s+(euro[A-Za-z]*|eur)\s*(?:=\s*(?:\([^)]*\)|[A-Za-z_]\w*)\s*=>|\()/;
const ALIAS = /^\s*(?:export\s+)?const\s+\w+\s*=\s*euro\s*;/;
function telEuroDefinities(tekst) {
  const regels = tekst.split('\n');
  let n = 0;
  regels.forEach((regel, i) => {
    if (ALIAS.test(regel) || !DEF.test(regel)) return;
    if (/€/.test(regel + (regels[i + 1] || ''))) n++; // alleen definities die zelf een bedrag opmaken
  });
  return n;
}
const gevonden = {};
for (const f of lijst(path.join(root, 'game', 'js'))) {
  const rel = path.relative(root, f).split(path.sep).join('/');
  if (rel.endsWith('/geldtekst.js')) continue;
  const n = telEuroDefinities(fs.readFileSync(f, 'utf8'));
  if (n) gevonden[rel] = n;
}
// eigen controle van de teller
assert.equal(telEuroDefinities("const euro = (n) => '€' + n;"), 1);
assert.equal(telEuroDefinities('const euroTxt = euro;'), 0);
assert.equal(telEuroDefinities('const x = 1;'), 0);
if (process.argv.includes('--schrijf')) {
  fs.writeFileSync(BASIS, JSON.stringify(gevonden, null, 1) + '\n');
  console.log('euro_functies_audit_test: basis geschreven (' + Object.keys(gevonden).length + ' bestanden)');
} else {
  const basis = JSON.parse(fs.readFileSync(BASIS, 'utf8'));
  for (const [f, n] of Object.entries(gevonden)) {
    assert.ok(n <= (basis[f] || 0), `${f}: ${n} eigen euro-functie(s), basis ${basis[f] || 0}; gebruik euro uit geldtekst.js`);
  }
  for (const [f, n] of Object.entries(basis)) {
    assert.ok((gevonden[f] || 0) >= n, `${f}: minder eigen euro-functies dan de basis (${gevonden[f] || 0} < ${n}); zet de basis lager met --schrijf`);
  }
  const totaal = Object.values(gevonden).reduce((s, n) => s + n, 0);
  console.log(`euro_functies_audit_test: ok (${totaal} eigen euro-functies in ${Object.keys(gevonden).length} bestanden; doel 0)`);
}
