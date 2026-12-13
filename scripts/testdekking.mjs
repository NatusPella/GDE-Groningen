// Testdekking per systeem (QA 13-12): welke modules van game/js hebben een test die ze laadt, en welke niet.
//   node scripts/testdekking.mjs                          tabel per systeem en de modules zonder test
//   node scripts/testdekking.mjs --md=<bestand> --json=<bestand>   het hele rapport als bestand
//   node scripts/testdekking.mjs --raakt=game/js/busy.js,game/js/x.js [--max=40]   welke tests dekken deze bestanden
//   node scripts/testdekking.mjs --diff=<basis> [--max=40]           idem voor wat sinds <basis> is gewijzigd (git diff)
//   node scripts/testdekking.mjs --check                  de ratel: een module zonder gedragstest die niet in de basislijn staat is rood
//   node scripts/testdekking.mjs --write                  schrijf de basislijn opnieuw (alleen als de lijst korter wordt of na overleg)
// Soorten: direct (een test laadt de module), indirect (alleen via een andere module die een test laadt), tekst (een test leest
// alleen de brontekst: hij blijft groen als het gedrag breekt) en geen. "Geladen" is niet hetzelfde als "elk pad getoetst":
// dit rapport zegt waar zeker niets is, niet waar alles goed is. De graaf komt uit scripts/lib/testgraaf.mjs (regex, geen parser).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { bouwGraaf, dekking, testsVoor } from './lib/testgraaf.mjs';

const HIER = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HIER, '..');
export const BASIS = path.join(HIER, 'testdekking_basis.json');
const SYSTEMEN = path.join(HIER, 'testdekking_systemen.json');

// -> (module rel) => systeemnaam
export function systeemKiezer(root = ROOT, tabel = JSON.parse(fs.readFileSync(SYSTEMEN, 'utf8')), leesSpec = (naam) => { try { return fs.readFileSync(path.join(root, '.specs-fire', 'standards', naam + '.md'), 'utf8'); } catch (e) { return ''; } }) {
  const uitSpec = new Map();
  for (const naam of tabel.specs || []) for (const m of leesSpec(naam).matchAll(/[A-Za-z0-9_/]+\.js\b/g)) { const b = m[0].replace(/^.*game\/js\//, ''); if (!uitSpec.has(b)) uitSpec.set(b, naam); }
  const regels = (tabel.regels || []).map(([naam, re]) => [naam, new RegExp(re, 'i')]);
  return (rel) => {
    const kort = rel.replace(/^game\/js\//, '');
    if (uitSpec.has(kort)) return uitSpec.get(kort);
    for (const [naam, re] of regels) if (re.test(kort)) return naam;
    return 'overig';
  };
}

// -> { systemen: [{ naam, modules, direct, indirect, tekst, geen, zonder: [..] }], totaal, zonder: [{ module, soort, systeem }] }
export function rapport(dek, kies) {
  const per = new Map();
  const zonder = [];
  for (const [m, d] of dek) {
    const s = kies(m);
    let e = per.get(s);
    if (!e) per.set(s, e = { naam: s, modules: 0, direct: 0, indirect: 0, tekst: 0, geen: 0, zonder: [] });
    e.modules++; e[d.soort]++;
    if (d.soort === 'geen' || d.soort === 'tekst') { e.zonder.push(m); zonder.push({ module: m, soort: d.soort, systeem: s }); }
  }
  const systemen = [...per.values()].sort((a, b) => (b.geen + b.tekst) / b.modules - (a.geen + a.tekst) / a.modules || b.modules - a.modules);
  const totaal = systemen.reduce((t, s) => ({ modules: t.modules + s.modules, direct: t.direct + s.direct, indirect: t.indirect + s.indirect, tekst: t.tekst + s.tekst, geen: t.geen + s.geen }), { modules: 0, direct: 0, indirect: 0, tekst: 0, geen: 0 });
  return { systemen, totaal, zonder: zonder.sort((a, b) => a.module.localeCompare(b.module)) };
}

const pct = (n, t) => (t ? Math.round((100 * n) / t) : 0) + '%';
export function rapportMarkdown(r) {
  const regels = ['# Testdekking per systeem', '', `${r.totaal.modules} modules in game/js: ${r.totaal.direct} direct door een test geladen (${pct(r.totaal.direct, r.totaal.modules)}), ${r.totaal.indirect} alleen indirect, ${r.totaal.tekst} alleen als tekst gelezen, ${r.totaal.geen} zonder test.`, '',
    '| Systeem | Modules | Direct | Indirect | Alleen tekst | Geen |', '|---|---:|---:|---:|---:|---:|'];
  for (const s of r.systemen) regels.push(`| ${s.naam} | ${s.modules} | ${s.direct} (${pct(s.direct, s.modules)}) | ${s.indirect} | ${s.tekst} | ${s.geen} |`);
  regels.push('', '## Modules zonder gedragstest', '');
  for (const s of r.systemen) if (s.zonder.length) regels.push(`- **${s.naam}** (${s.zonder.length}): ${s.zonder.map((m) => '`' + m.replace('game/js/', '') + '`').join(', ')}`);
  regels.push('', '"Direct" betekent dat een test de module laadt, niet dat elk pad getoetst is. "Indirect" is zwak: de module draait alleen mee omdat een andere module hem importeert.');
  return regels.join('\n') + '\n';
}

// De ratel. basis: { zonder: [module...] }. -> { nieuw: [..], weg: [..] } ; nieuw maakt rood, weg is een uitnodiging om de basislijn in te korten
export function ratel(r, basis) {
  const oud = new Set((basis && basis.zonder) || []), nu = new Set(r.zonder.map((z) => z.module));
  return { nieuw: [...nu].filter((m) => !oud.has(m)).sort(), weg: [...oud].filter((m) => !nu.has(m)).sort() };
}

export function gewijzigdSinds(basis, root = ROOT) {
  // vanaf het punt waar deze branch van de basis aftakte: wat de basis sindsdien zelf veranderde is niet onze wijziging
  const mb = spawnSync('git', ['merge-base', basis, 'HEAD'], { cwd: root, encoding: 'utf8' });
  const vanaf = mb.status === 0 && mb.stdout.trim() ? mb.stdout.trim() : basis;
  const r = spawnSync('git', ['diff', '--name-only', '--diff-filter=ACMR', vanaf, '--'], { cwd: root, encoding: 'utf8' });
  if (r.status !== 0) throw new Error('git diff mislukt: ' + String(r.stderr).trim());
  const u = spawnSync('git', ['ls-files', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' });
  return [...new Set([...r.stdout.split(/\r?\n/), ...String(u.stdout || '').split(/\r?\n/)].filter(Boolean))];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const arg = (k) => { const a = args.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
  const heeft = (k) => args.includes('--' + k);
  const graaf = bouwGraaf(ROOT);
  if (arg('raakt') || arg('diff')) {
    const bestanden = arg('raakt') ? arg('raakt').split(',').map((s) => s.trim()).filter(Boolean) : gewijzigdSinds(arg('diff'));
    const lijst = testsVoor(graaf, bestanden), max = Number(arg('max')) || 40;
    if (heeft('lijst')) { for (const t of lijst.slice(0, max)) console.log(t.test); process.exit(0); }
    console.log(`${lijst.length} tests raken ${bestanden.length} gewijzigde bestanden (afstand 0: de test zelf, 1: laadt het bestand, hoger: via andere modules, 99: leest de tekst)`);
    for (const t of lijst.slice(0, max)) console.log(`  ${String(t.afstand).padStart(2)}  node ${t.test}   (${t.via.replace('game/js/', '')})`);
    if (lijst.length > max) console.log(`  ... en ${lijst.length - max} verder weg (--max=${lijst.length} toont alles)`);
    const zonder = bestanden.filter((b) => /^game\/js\/.*\.js$/.test(b) && !lijst.some((t) => t.via === b));
    if (zonder.length) console.log(`Geen test raakt: ${zonder.join(', ')}`);
    process.exit(0);
  }
  const r = rapport(dekking(graaf), systeemKiezer());
  if (heeft('write')) { fs.writeFileSync(BASIS, JSON.stringify({ _uitleg: 'Modules van game/js zonder gedragstest (geen test, of alleen als tekst gelezen) op het moment van schrijven. scripts/testdekking.mjs --check is rood bij een module die hier niet in staat; deze lijst mag alleen korter worden.', zonder: r.zonder.map((z) => z.module) }, null, 1) + '\n'); console.log(`basislijn geschreven: ${r.zonder.length} modules zonder gedragstest`); process.exit(0); }
  if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify(r, null, 1));
  if (arg('md')) fs.writeFileSync(arg('md'), rapportMarkdown(r));
  if (heeft('check')) {
    let basis = { zonder: [] };
    try { basis = JSON.parse(fs.readFileSync(BASIS, 'utf8')); } catch (e) { /* geen basislijn: alles is nieuw */ }
    const x = ratel(r, basis);
    for (const m of x.nieuw) console.log(`FOUT ${m}: nieuwe module zonder test die hem laadt (schrijf een test, of leg in het issue uit waarom niet en draai --write)`);
    if (x.weg.length) console.log(`${x.weg.length} modules uit de basislijn hebben nu een test of bestaan niet meer: draai node scripts/testdekking.mjs --write om de lijst in te korten`);
    console.log(`testdekking: ${r.totaal.modules} modules, ${r.totaal.direct} direct, ${r.totaal.indirect} indirect, ${r.totaal.tekst} alleen tekst, ${r.totaal.geen} geen; ${x.nieuw.length} nieuw zonder test`);
    process.exit(x.nieuw.length ? 1 : 0);
  }
  process.stdout.write(rapportMarkdown(r));
}
