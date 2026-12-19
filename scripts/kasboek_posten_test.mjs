// Het kasboek (finance.js) boekt een saldoverschil zonder noteMoney als "Overig". Kwaliteitsronde 0.70 (#1460): deze
// spelbestanden passen world.money aan en zetten er nu een eigen post voor (Vrije tijd, Eten en drinken, Reizen, Beroofd,
// Cadeaus, Vondsten, ...). Deze test houdt dat zo: elke regel die het saldo verandert heeft noteMoney op dezelfde regel of
// op een van de twee regels erboven.
//   node scripts/kasboek_posten_test.mjs
import fs from 'node:fs';

const FILES = ['beleidswinkel', 'beppe_binnen', 'dorpsuitjes', 'geheimen', 'kermis', 'muggings',
  'pg_foodtruck', 'regiolevenrt', 'reisrit', 'reuzenrad', 'snackautomaat', 'snackketen', 'storytravel', 'streetlife'];
// regels die geen boeking zijn: een terugzetting van het saldo of een terugbetaling van een mislukte aankoop
const SKIP = [/computeMoneyTimeline\(\)/];
const CHANGE = /\b(?:w|world)\.money\s*(?:\+=|-=|=\s*\((?:w|world)\.money \|\| 0\) \+)/;

let bad = 0, n = 0;
for (const f of FILES) {
  const lines = fs.readFileSync(new URL(`../game/js/${f}.js`, import.meta.url), 'utf8').split(/\r?\n/);
  let hits = 0;
  lines.forEach((l, i) => {
    if (!CHANGE.test(l) || /^\s*\/\//.test(l) || SKIP.some((re) => re.test(l))) return;
    hits++; n++;
    const ctx = lines.slice(Math.max(0, i - 2), i + 1).join('\n');
    if (!/noteMoney\(/.test(ctx)) { bad++; console.log(`FAIL ${f}.js:${i + 1} verandert het saldo zonder post: ${l.trim().slice(0, 100)}`); }
  });
  if (!hits && f !== 'beleidswinkel') { bad++; console.log(`FAIL ${f}.js: geen saldoregel gevonden (verplaatst? pas de lijst aan)`); }
}
// de beleidswinkel betaalt via economy.betaal: de post staat er vlak voor
const bw = fs.readFileSync(new URL('../game/js/beleidswinkel.js', import.meta.url), 'utf8');
n++; if (!/noteMoney\('Beleid'\);[^\n]*\n\s*if \(!betaal\(world, b\.prijs\)\)/.test(bw)) { bad++; console.log('FAIL beleidswinkel: noteMoney(\'Beleid\') vlak voor betaal'); }
// de rit van een gast in Samen spelen (G4) betaalt bij reisOk via economy.betaal: ook dat is een post Reizen
const mr = fs.readFileSync(new URL('../game/js/multiplayerreis.js', import.meta.url), 'utf8');
n++; if (!/noteMoney\('Reizen'\);[^\n]*\n\s*betaal\(world, prijs\)/.test(mr)) { bad++; console.log('FAIL multiplayerreis: noteMoney(\'Reizen\') vlak voor betaal'); }
// story.js: de beloningen van het verhaal heten Missies
const st = fs.readFileSync(new URL('../game/js/story.js', import.meta.url), 'utf8');
n++; if ((st.match(/noteMoney\('Missies'\)/g) || []).length < 3) { bad++; console.log('FAIL story.js: de verhaalbeloningen boeken als Missies'); }

// #1653: wat via de schrijfpoort (wallet.js) gaat, krijgt zijn post uit de redencode; die moet een eigen post hebben
const { MONEY_REASONS } = await import('../game/js/wallet.js');
for (const [f, reden] of [['coopbus', 'bus'], ['loopbaansamennet', 'teamBonus']]) {
  const src = fs.readFileSync(new URL(`../game/js/${f}.js`, import.meta.url), 'utf8');
  n++; if (!src.includes(`earnMoney(`) || !new RegExp(`earnMoney\\([^\\n]*'${reden}'`).test(src) || !MONEY_REASONS[reden]) { bad++; console.log(`FAIL ${f}.js: earnMoney met de reden ${reden} en een eigen post`); }
}

if (bad) { console.log(`kasboek_posten_test: ${bad} van ${n} FOUT`); process.exit(1); }
console.log(`kasboek_posten_test: ${n} saldoregels met een post`);
