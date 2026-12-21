// Hertest-stand (#1595, #1668): sorteert de gesloten hertest-bugs en de niet afgevinkte checklistpunten in gesloten issues op wat er al
// door een test, een beeldscene of een commit gedekt is. Maakt docs/HERTEST-STAND-<datum>.md. Leest alleen (gh-uitvoer als JSON, git log,
// de repo); wijzigt geen issue, maakt geen issue, draait geen spel.
//   gh issue list --label hertest --state all --limit 800 --json number,title,state,labels > hertest.json
//   gh issue list --state closed --limit 2500 --json number,title,body,labels > gesloten.json
//   node scripts/hertest_stand.mjs --hertest=hertest.json --gesloten=gesloten.json [--out=docs/HERTEST-STAND-21-12.md] [--datum=21-12]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VISUEEL = /overlap|camera|doorzicht|hud|geluid|beeld|zicht|kleur|textuur|clip|zweef|flikker|knipper|animatie|model|schaduw|licht|stoel|voetgang|poppetje|kaart/i;

/** Welke issuenummers noemt een tekst (#123, niet #1234 als deel van een langer getal)? */
export const nummersIn = (tekst) => { const s = new Set(); for (const m of String(tekst).matchAll(/#(\d{1,5})(?!\d)/g)) s.add(Number(m[1])); return s; };

/** Commitregels naar { sluit:Set, noemt:Set }: een commit met Closes/Fixes/Resolves telt als fix, een los Refs alleen als genoemd. */
export function commitIndex(log) {
  const sluit = new Set(), noemt = new Set();
  for (const msg of String(log).split('\u0001')) {
    for (const m of msg.matchAll(/(closes|fixes|resolves|closed|fixed)\s+#(\d{1,5})(?!\d)/gi)) sluit.add(Number(m[2]));
    for (const n of nummersIn(msg)) noemt.add(n);
  }
  return { sluit, noemt };
}

/** Dekking van één issue: 'test' (een test noemt het), 'beeld' (een scene of beelddoc), 'fix' (Closes-commit), 'genoemd' (alleen Refs), 'niets'. */
export function dekking(n, { testen, beeld, commits }) {
  if (testen.has(n)) return 'test';
  if (beeld.has(n)) return 'beeld';
  if (commits.sluit.has(n)) return 'fix';
  if (commits.noemt.has(n)) return 'genoemd';
  return 'niets';
}

export const ongecheckt = (body) => (String(body || '').match(/^\s*[-*] \[ \]/gm) || []).length;

export function bouwRapport({ hertest, gesloten, testen, beeld, commits, datum }) {
  const rij = (x) => ({ n: x.number, titel: String(x.title).replace(/\|/g, '/').slice(0, 90), visueel: VISUEEL.test(x.title), d: dekking(x.number, { testen, beeld, commits }) });
  const bugs = hertest.filter((x) => x.state === 'CLOSED' && x.labels.some((l) => l.name === 'bug')).map(rij);
  const open = hertest.filter((x) => x.state !== 'CLOSED').length;
  const per = (d) => bugs.filter((b) => b.d === d);
  const lijst = (rows) => rows.map((b) => `#${b.n}`).join(', ') || '-';
  const tabel = (rows) => ['| # | Titel | Soort |', '|---|---|---|', ...rows.map((b) => `| #${b.n} | ${b.titel} | ${b.visueel ? 'beeld nodig' : 'logica'} |`)].join('\n');
  const checks = gesloten.map((x) => ({ n: x.number, titel: String(x.title).replace(/\|/g, '/').slice(0, 80), k: ongecheckt(x.body), d: dekking(x.number, { testen, beeld, commits }) })).filter((x) => x.k > 0);
  const totaalK = checks.reduce((s, c) => s + c.k, 0);
  const kPer = (d) => checks.filter((c) => c.d === d).reduce((s, c) => s + c.k, 0);
  const top = [...checks].filter((c) => c.d === 'niets' || c.d === 'genoemd').sort((a, b) => b.k - a.k).slice(0, 30);
  const uit = [];
  uit.push(`# Hertest-stand ${datum} (#1595, #1668)`, '',
    'Gegenereerd door `node scripts/hertest_stand.mjs` uit gh-uitvoer, `git log --all`, de tests in `scripts/` en de beeldscenes. Niets gesloten, heropend of gemeld; geen issue gemaakt; **niets in beeld bekeken**.',
    'Dekking is een grove sorteerder: een test of commit die het nummer noemt bewijst niet dat het in het spel klopt. De eigenaar of een beeldrun heeft het laatste woord.', '',
    '## Dekking per klasse', '',
    '| Klasse | Betekenis | Gesloten bugs met hertest |', '|---|---|---|',
    `| test | een \`scripts/**/*_test.mjs\` noemt het nummer | ${per('test').length} |`,
    `| beeld | een beeldscene of beelddoc noemt het nummer | ${per('beeld').length} |`,
    `| fix | een commit met Closes/Fixes, geen test | ${per('fix').length} |`,
    `| genoemd | alleen een Refs-commit | ${per('genoemd').length} |`,
    `| niets | geen test, scene of commit | ${per('niets').length} |`,
    `| totaal | gesloten bugs met label hertest (nog ${open} open hertest-issues) | ${bugs.length} |`, '',
    'Beeldscenes noemen zelden een issuenummer: de klasse "beeld" onderschat wat het beeld dekt, en "test" gaat voor "beeld". Een test die een issue noemt dekt een checklistpunt daarin niet zeker; bij de punten betekent "gedekt" dus alleen dat het issue een test heeft.', '',
    'Eerst nakijken: klasse "niets" en "genoemd" (hieronder volledig), dan "fix" met soort "beeld nodig". "test" en "beeld" zijn de laagste prioriteit.', '',
    '## Niets en alleen genoemd', '', tabel([...per('niets'), ...per('genoemd')]), '',
    '## Fix zonder test', '', tabel(per('fix')), '',
    '## Gedekt door een test', '', lijst(per('test')), '',
    '## Gedekt door een beeldscene', '', lijst(per('beeld')), '',
    `## Niet afgevinkte checklistpunten in gesloten issues (${totaalK} punten in ${checks.length} issues)`, '',
    `Gedekt door test of beeld: ${kPer('test') + kPer('beeld')}. Met een fix-commit: ${kPer('fix')}. Alleen genoemd: ${kPer('genoemd')}. Niets: ${kPer('niets')}.`, '',
    'De 30 issues met de meeste open punten zonder test of fix:', '', '| # | Titel | Punten | Klasse |', '|---|---|---|---|',
    ...top.map((c) => `| #${c.n} | ${c.titel} | ${c.k} | ${c.d} |`), '');
  return uit.join('\n');
}

function testIndex() {
  const testen = new Set(), beeld = new Set();
  const loop = (d, f) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name === 'node_modules' || e.name.startsWith('.')) continue; const p = path.join(d, e.name); e.isDirectory() ? loop(p, f) : f(p); } };
  loop(path.join(ROOT, 'scripts'), (p) => {
    if (/_test\.mjs$/.test(p)) for (const n of nummersIn(fs.readFileSync(p, 'utf8'))) testen.add(n);
    else if (/[\\/]beeld[\\/].*\.(json|js)$/.test(p) || /[\\/]kwaliteit[\\/]camerapunten\.json$/.test(p)) for (const n of nummersIn(fs.readFileSync(p, 'utf8'))) beeld.add(n);
  });
  return { testen, beeld };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  const hertest = JSON.parse(fs.readFileSync(arg('hertest'), 'utf8'));
  const gesloten = JSON.parse(fs.readFileSync(arg('gesloten'), 'utf8'));
  const log = spawnSync('git', ['log', '--all', '--format=%s%n%b%x01'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }).stdout;
  const datum = arg('datum', '21-12');
  const { testen, beeld } = testIndex();
  const md = bouwRapport({ hertest, gesloten, testen, beeld, commits: commitIndex(log), datum });
  const out = path.resolve(ROOT, arg('out', `docs/HERTEST-STAND-${datum}.md`));
  fs.writeFileSync(out, md);
  console.log('hertest_stand: ' + path.relative(ROOT, out) + ' geschreven (' + md.split('\n').length + ' regels)');
}
