// De dekkingsmatrix van Samen spelen tegen de tests (22-11): welke scenario's (pings, zinnen, doel delen, bezit-claims, radio, kleding, tuning, interieur,
// berovingen, voetbalcarrière, overgangsscenes) zijn op welke laag bewezen (een sessie zonder Electron, hostwissel, wegvallen, later aansluiten, een testbankstap voor
// de echte run met drie instanties), en welke systemen uit scripts/coop_coverage.json hebben nog geen test over een sessie.
//
// Bron: scripts/coop_matrix.json (de rijen en cellen) naast scripts/coop_coverage.json (de systemen). Wat de check keurt (blokkerend, exit 1):
//   1. Elk scenario verwijst naar een systeem van het manifest en heeft alle kolommen (net, hostwissel, wegvallen, aansluiten, bank); een cel zegt een test,
//      niet van toepassing (met reden) of een gat (met reden).
//   2. Een testcel noemt een testbestand dat bestaat en bewijsregels (stukjes van een testtitel) die echt in dat bestand staan: een test die van naam verandert
//      of verdwijnt, laat de matrix vallen. Een deels-cel noemt zijn reden.
//   3. Een bankcel noemt een stap die in scripts/coop/coop.page.js staat, in het programma van die suite in scripts/coop/testbank.mjs en in de keuring (of een suite
//      die in testbank.mjs bestaat en gekeurd wordt). Zo komt een stap die in de matrix staat ook echt in de run.
//   4. Elk systeem met status gat heeft minstens één test over een sessie (scripts/coop/); een systeem met status OK zonder zo'n test staat in de lijst "alleen puur".
// Niet blokkerend: de gaten en deels-cellen en de systemen zonder sessietest staan in het rapport; --strict maakt de gaten en deels-cellen blokkerend.
//
// Gebruik:
//   node scripts/coop_matrix_check.mjs            keurt en toont de tabel
//   node scripts/coop_matrix_check.mjs --strict   gaten en deels-cellen zijn ook fouten
//   node scripts/coop_matrix_check.mjs --write    schrijft de tabel in docs/COOP-DEKKING-21-11.md (tussen de markeringen SCENARIOS:BEGIN en SCENARIOS:END)
//   node scripts/coop_matrix_check.mjs --json     machineleesbare samenvatting
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MATRIX = path.join(ROOT, 'scripts', 'coop_matrix.json');
export const MANIFEST = path.join(ROOT, 'scripts', 'coop_coverage.json');
export const DOC = path.join(ROOT, 'docs', 'COOP-DEKKING-21-11.md');
const BEGIN = '<!-- SCENARIOS:BEGIN (gegenereerd door scripts/coop_matrix_check.mjs --write; niet met de hand aanpassen) -->';
const END = '<!-- SCENARIOS:END -->';

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const globToRe = (g) => new RegExp('^' + g.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
const esc = (t) => String(t == null ? '' : t).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

// Een cel als soort: 'test' | 'nvt' | 'gat' | 'bank' | null (onzin); deels staat los van de soort.
export function celSoort(c) {
  if (!c || typeof c !== 'object') return null;
  if (typeof c.nvt === 'string') return 'nvt';
  if (typeof c.gat === 'string') return 'gat';
  if (typeof c.test === 'string') return 'test';
  if (typeof c.suite === 'string' || typeof c.stap === 'string') return 'bank';
  return null;
}

// Alle game-modules die een bestand noemt (import of dynamische import), zonder .js en zonder map (vehicle/x telt als x).
export function genoemdeModules(tekst) {
  const out = new Set();
  for (const m of String(tekst).matchAll(/game\/js\/([A-Za-z0-9_\/-]+)\.js/g)) { out.add(m[1]); out.add(m[1].split('/').pop()); }
  return out;
}

// Het programma van een suite uit testbank.mjs: de tekst van `  <suite>: ...` tot de volgende suite (P-sleutels staan op twee spaties).
export function suiteTekst(bank, suite) {
  const re = new RegExp(`^  ${suite}:`, 'm');
  const m = re.exec(bank);
  if (!m) return null;
  const rest = bank.slice(m.index + m[0].length);
  const volgende = /\n  [a-z0-9]+:\s/.exec(rest);
  return bank.slice(m.index, m.index + m[0].length + (volgende ? volgende.index : rest.length));
}

export function check(opt = {}) {
  const matrix = opt.matrix || readJson(MATRIX);
  const manifest = opt.manifest || readJson(MANIFEST);
  const root = opt.root || ROOT;
  const lees = opt.lees || ((p) => fs.readFileSync(path.join(root, p), 'utf8'));
  const bestaat = opt.bestaat || ((p) => fs.existsSync(path.join(root, p)));
  const lijstCoop = opt.lijstCoop || (() => fs.readdirSync(path.join(root, 'scripts', 'coop')).filter((n) => /_test\.mjs$/.test(n)).map((n) => 'scripts/coop/' + n));
  const fouten = [], gaten = [], deels = [], info = [];
  const features = new Map(manifest.features.map((f) => [f.id, f]));
  const kolommen = matrix.kolommen || [];
  const cache = new Map();
  const tekstVan = (p) => { if (!cache.has(p)) cache.set(p, lees(p)); return cache.get(p); };
  const page = bestaat('scripts/coop/coop.page.js') ? tekstVan('scripts/coop/coop.page.js') : '';
  const bank = bestaat('scripts/coop/testbank.mjs') ? tekstVan('scripts/coop/testbank.mjs') : '';
  const ids = new Set();

  for (const s of matrix.scenarios || []) {
    if (ids.has(s.id)) fouten.push(`${s.id}: dubbele id`);
    ids.add(s.id);
    if (!features.has(s.feature)) fouten.push(`${s.id}: systeem ${s.feature} staat niet in scripts/coop_coverage.json`);
    for (const k of kolommen) {
      const c = (s.cellen || {})[k];
      const soort = celSoort(c);
      const wie = `${s.id}/${k}`;
      if (!c) { fouten.push(`${wie}: de cel ontbreekt (een test, nvt met reden of gat met reden)`); continue; }
      if (!soort) { fouten.push(`${wie}: de cel is geen test, nvt of gat`); continue; }
      if (soort === 'nvt') { if (!c.nvt.trim()) fouten.push(`${wie}: nvt zonder reden`); continue; }
      if (soort === 'gat') { if (!c.gat.trim()) fouten.push(`${wie}: gat zonder reden`); else gaten.push({ cel: wie, reden: c.gat, issue: c.issue || null }); continue; }
      if (typeof c.deels === 'string') { if (!c.deels.trim()) fouten.push(`${wie}: deels zonder reden`); else deels.push({ cel: wie, reden: c.deels }); }
      if (soort === 'test') {
        if (k === 'bank') { fouten.push(`${wie}: de kolom bank noemt een stap, geen test`); continue; }
        if (!bestaat(c.test)) { fouten.push(`${wie}: test ${c.test} bestaat niet`); continue; }
        if (!Array.isArray(c.bewijst) || !c.bewijst.length) { fouten.push(`${wie}: een testcel noemt zijn bewijsregels (bewijst)`); continue; }
        const t = tekstVan(c.test);
        for (const b of c.bewijst) if (!t.includes(b)) fouten.push(`${wie}: ${c.test} bevat de bewijsregel "${b}" niet (is de test hernoemd of weg?)`);
      } else {
        if (k !== 'bank') { fouten.push(`${wie}: alleen de kolom bank noemt een stap of suite`); continue; }
        const { suite, stap } = c;
        if (!suite) { fouten.push(`${wie}: een bankcel noemt de suite`); continue; }
        const prog = suiteTekst(bank, suite);
        if (!prog) { fouten.push(`${wie}: suite ${suite} staat niet in scripts/coop/testbank.mjs`); continue; }
        if (stap) {
          if (!new RegExp(`stap === '${stap}'`).test(page) && !new RegExp(`async ${stap}\\(`).test(page)) fouten.push(`${wie}: de stap ${stap} staat niet in scripts/coop/coop.page.js`);
          if (!new RegExp(`stap: '${stap}'`).test(prog) && !new RegExp(`'${stap}'`).test(prog)) fouten.push(`${wie}: de stap ${stap} staat niet in het programma van suite ${suite}`);
          const gekeurd = bank.includes(`alles-${stap}`) || new RegExp(`for \\(const stap of \\[[^\\]]*'${stap}'`).test(bank) || (bestaat('scripts/coop/spelregelstappen_check.mjs') && /SPELREGEL_STAPPEN\b/.test(bank) && new RegExp(`'${stap}'`).test(tekstVan('scripts/coop/spelregelstappen_check.mjs')));
          if (!gekeurd) fouten.push(`${wie}: de stap ${stap} wordt in scripts/coop/testbank.mjs nergens gekeurd`);
        } else if (!new RegExp(`SUITE === '${suite}'`).test(bank)) fouten.push(`${wie}: suite ${suite} wordt in scripts/coop/testbank.mjs niet gekeurd`);
      }
    }
    for (const k of Object.keys(s.cellen || {})) if (!kolommen.includes(k)) fouten.push(`${s.id}: onbekende kolom ${k}`);
  }

  // 4. systemen en hun tests over een sessie: wat het manifest noemt, plus wat een test uit scripts/coop/ aan modules van het systeem raakt
  const coopTests = lijstCoop();
  const raakt = new Map(coopTests.map((p) => [p, genoemdeModules(bestaat(p) ? tekstVan(p) : '')]));
  const alleenPuur = [];
  const perSysteem = [];
  for (const f of manifest.features) {
    if (f.status === 'nvt') continue;
    const res = (f.modules || []).map(globToRe);
    const genoemd = (f.test || []).filter((t) => t.startsWith('scripts/coop/'));
    const geraakt = coopTests.filter((p) => [...raakt.get(p)].some((m) => res.some((r) => r.test(m) || r.test(m.split('/').pop()))));
    const sessie = [...new Set([...genoemd, ...geraakt])];
    perSysteem.push({ id: f.id, status: f.status, sessie });
    if (f.status === 'gat' && !genoemd.length) fouten.push(`${f.id}: een gat heeft minstens één test over een sessie in het manifest (scripts/coop/...)`);
    if (!sessie.length) alleenPuur.push(f.id);
  }
  const geraaktNietGenoemd = [];
  for (const f of manifest.features) {
    if (f.status === 'nvt') continue;
    const genoemd = new Set((f.test || []).filter((t) => t.startsWith('scripts/coop/')));
    const re = (f.modules || []).map(globToRe);
    for (const p of coopTests) if (!genoemd.has(p) && [...raakt.get(p)].some((m) => re.some((r) => r.test(m) || r.test(m.split('/').pop())))) geraaktNietGenoemd.push(`${f.id}: ${p}`);
  }
  info.push(`${alleenPuur.length} van ${perSysteem.length} systemen hebben (nog) geen test over een sessie: ${alleenPuur.join(', ') || '-'}`);
  return { fouten, gaten, deels, info, alleenPuur, perSysteem, geraaktNietGenoemd, scenarios: matrix.scenarios || [], kolommen };
}

const symbool = (c) => {
  const s = celSoort(c);
  if (s === 'nvt') return 'nvt';
  if (s === 'gat') return 'GAT';
  return c && typeof c.deels === 'string' ? 'deels' : 'ok';
};
export function tabel(r) {
  const kop = ['scenario', ...r.kolommen];
  const rijen = r.scenarios.map((s) => [s.id, ...r.kolommen.map((k) => symbool((s.cellen || {})[k]))]);
  return { kop, rijen };
}
export function markdown(r) {
  const t = tabel(r);
  const regels = [`| ${t.kop.join(' | ')} |`, `| ${t.kop.map(() => '---').join(' | ')} |`, ...t.rijen.map((x) => `| ${x.join(' | ')} |`)];
  const lijst = [];
  for (const g of r.gaten) lijst.push(`- **Gat ${esc(g.cel)}**${g.issue ? ` (${g.issue})` : ''}: ${esc(g.reden)}`);
  for (const d of r.deels) lijst.push(`- **Deels ${esc(d.cel)}**: ${esc(d.reden)}`);
  return [BEGIN, '', 'Scenario\'s tegen lagen (ok = bewezen door een test of testbankstap, deels = met een bekende beperking, nvt = niet van toepassing met reden, GAT = nog niet bewezen). Bron: scripts/coop_matrix.json; keuring: `node scripts/coop_matrix_check.mjs`.', '', ...regels, '', ...lijst, '', END].join('\n');
}

function main() {
  const args = process.argv.slice(2);
  const r = check();
  if (args.includes('--json')) { console.log(JSON.stringify({ fouten: r.fouten, gaten: r.gaten, deels: r.deels, alleenPuur: r.alleenPuur }, null, 1)); process.exit(r.fouten.length ? 1 : 0); }
  if (args.includes('--write')) {
    let doc = fs.readFileSync(DOC, 'utf8');
    const md = markdown(r).replace(/\r?\n/g, doc.includes('\r\n') ? '\r\n' : '\n');
    const a = doc.indexOf(BEGIN), b = doc.indexOf(END);
    if (a >= 0 && b > a) doc = doc.slice(0, a) + md + doc.slice(b + END.length);
    else doc = doc.replace(/\s*$/, '') + (doc.includes('\r\n') ? '\r\n\r\n## Scenario\'s tegen lagen (22-11)\r\n\r\n' : '\n\n## Scenario\'s tegen lagen (22-11)\n\n') + md + (doc.includes('\r\n') ? '\r\n' : '\n');
    fs.writeFileSync(DOC, doc);
    console.log('Scenario-matrix geschreven in docs/COOP-DEKKING-21-11.md');
    return;
  }
  const t = tabel(r);
  const breed = t.kop.map((k, i) => Math.max(k.length, ...t.rijen.map((x) => x[i].length)));
  const lijn = (x) => x.map((c, i) => String(c).padEnd(breed[i])).join('  ');
  console.log(lijn(t.kop)); console.log(breed.map((b) => '-'.repeat(b)).join('  '));
  for (const x of t.rijen) console.log(lijn(x));
  console.log(`\ncoop-matrix: ${r.scenarios.length} scenario's, ${r.gaten.length} gat(en), ${r.deels.length} deels, ${r.fouten.length} blokkerend`);
  for (const g of r.gaten) console.log(`GAT   ${g.cel}${g.issue ? ' (' + g.issue + ')' : ''}: ${g.reden}`);
  for (const d of r.deels) console.log(`DEELS ${d.cel}: ${d.reden}`);
  for (const i of r.info) console.log('INFO  ' + i);
  if (r.geraaktNietGenoemd.length) console.log(`INFO  ${r.geraaktNietGenoemd.length} sessietest(s) raken een systeem dat ze niet in het manifest noemt (zie --json niet; draai met GDE_MATRIX_VERBOSE=1)`);
  if (process.env.GDE_MATRIX_VERBOSE) for (const x of r.geraaktNietGenoemd) console.log('      ' + x);
  for (const f of r.fouten) console.log('FOUT  ' + f);
  const streng = args.includes('--strict') && (r.gaten.length || r.deels.length);
  if (streng) console.log(`FOUT  --strict: ${r.gaten.length} gat(en) en ${r.deels.length} deels-cel(len) zijn niet bewezen`);
  process.exit(r.fouten.length || streng ? 1 : 0);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
