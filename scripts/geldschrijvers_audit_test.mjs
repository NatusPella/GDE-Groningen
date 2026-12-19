// Geldschrijvers (#1653): waar schrijft game/js direct in `.money` in plaats van via economy.js (betaal)? De telling per bestand mag niet groeien;
// een nieuw bestand met een directe schrijfactie valt op. Een plek die je opruimt (naar betaal of een eigen kraan) zet je lager met
// `node scripts/geldschrijvers_audit_test.mjs --schrijf`. Dit is de eerste stap van "één geldfunctie": eerst het aantal vastzetten, daarna per pakket opruimen.
// Sinds de schrijfpoort (wallet.js: earnMoney, spendMoney, chargeMoney, setMoney met een redencode) is wallet.js de enige plek die
// mag schrijven, en de grens zakt mee: een bestand dat minder schrijfplekken heeft dan de basis laat de test falen tot de basis lager staat.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASIS = path.join(root, 'scripts', 'geldschrijvers_basis.json');
function lijst(dir, uit = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) lijst(p, uit); else if (e.name.endsWith('.js')) uit.push(p);
  }
  return uit;
}
const gameDir = path.join(root, 'game', 'js');
const POORT = 'wallet.js'; // de schrijfpoort zelf (#1653)
const tel = {};
for (const f of lijst(gameDir)) {
  const regels = fs.readFileSync(f, 'utf8').split('\n');
  let n = 0;
  for (const r of regels) {
    const code = r.replace(/\/\/.*$/, '');
    n += (code.match(/\.money\s*(\+=|-=|\*=|\/=|=(?!=))/g) || []).length;
  }
  const rel = path.relative(gameDir, f).split(path.sep).join('/');
  if (n && rel !== POORT) tel[rel] = n;
}
const gesorteerd = Object.fromEntries(Object.keys(tel).sort().map((k) => [k, tel[k]]));

if (process.argv.includes('--schrijf')) {
  fs.writeFileSync(BASIS, JSON.stringify(gesorteerd, null, 1) + '\n');
  console.log(`geldschrijvers_basis.json: ${Object.keys(gesorteerd).length} bestanden, ${Object.values(gesorteerd).reduce((a, b) => a + b, 0)} schrijfplekken`);
  process.exit(0);
}
const basis = JSON.parse(fs.readFileSync(BASIS, 'utf8'));
const fouten = [];
for (const [f, n] of Object.entries(gesorteerd)) {
  if (!(f in basis)) fouten.push(`${f}: ${n} directe geldschrijfplek(ken) in een bestand dat er nog geen had (gebruik betaal/economy.js)`);
  else if (n > basis[f]) fouten.push(`${f}: ${basis[f]} -> ${n} directe geldschrijfplekken (gebruik betaal/economy.js)`);
}
// de grens zakt mee: wat opgeruimd is, komt niet stil terug
for (const [f, n] of Object.entries(basis)) {
  if ((gesorteerd[f] || 0) < n) fouten.push(`${f}: ${n} -> ${gesorteerd[f] || 0} directe geldschrijfplekken opgeruimd; zet de basis lager met node scripts/geldschrijvers_audit_test.mjs --schrijf`);
}
assert.deepEqual(fouten, [], fouten.join('\n'));
const nu = Object.values(gesorteerd).reduce((a, b) => a + b, 0), voor = Object.values(basis).reduce((a, b) => a + b, 0);
console.log(`geldschrijvers_audit_test: ${nu} directe schrijfplekken in ${Object.keys(gesorteerd).length} bestanden (basis ${voor}) ok`);
