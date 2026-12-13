// Samen spelen: wat kan alleen wie het spel opende (de host), of waar kan een gast niet zelfstandig handelen?
// Besluit eigenaar 13-12: er mag NIETS zijn wat alleen de host kan; het enige wat de host meer mag is spelers kicken (AGENTS.md).
// Dit script maakt de inventaris (twee bronnen) en de test (hostonly_audit_test.mjs) meldt elk NIEUW host-only pad:
//   1. de registers: coopstatus.js (elk onderdeel dat niet 'werkt' is, met de route uit DEELS_KEUZE) en coopgast.js GAST_REGELS (nee en deels);
//   2. de code: per bestand in game/js het aantal rolcontroles (coopRole === 'client' of 'host') en de zinnen "alleen de host / de gastheer / wie het spel opende".
// De uitgangsstand staat in scripts/coop/hostonly_baseline.json; wie een nieuw pad bewust toevoegt, schrijft het met --schrijf in de baseline
// en zet het in docs/COOP-HOSTONLY-AUDIT.md (de test keurt dat blok). Een pad dat verdwijnt wordt zonder gedoe goedgekeurd (--schrijf haalt het weg).
//   node scripts/coop/hostonly_scan.mjs            (rapport)
//   node scripts/coop/hostonly_scan.mjs --schrijf  (baseline en het blok in het document bijwerken)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const BASELINE = path.join(ROOT, 'scripts', 'coop', 'hostonly_baseline.json');
export const DOC = path.join(ROOT, 'docs', 'COOP-HOSTONLY-AUDIT.md');
export const MARK_BEGIN = '<!-- hostonly:begin (gegenereerd door scripts/coop/hostonly_scan.mjs --schrijf) -->';
export const MARK_END = '<!-- hostonly:end -->';

const ROL = /coopRole\s*[!=]==\s*'(?:client|host)'/g;
const ZIN = /alleen\s+(?:de\s+host|de\s+gastheer|wie\s+het\s+spel\s+opende)/gi;
const HOSTONLY = /\b(?:isHost|hostOnly|host-only)\b/g;

function bestanden(dir, uit = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) bestanden(p, uit); else if (e.name.endsWith('.js')) uit.push(p);
  }
  return uit;
}
const tel = (s, re) => (s.match(re) || []).length;

// Per bestand: { rol, zin, host } (alleen bestanden met minstens een treffer)
export function scanCode() {
  const uit = {};
  const dir = path.join(ROOT, 'game', 'js');
  for (const f of bestanden(dir)) {
    const s = fs.readFileSync(f, 'utf8');
    const r = { rol: tel(s, ROL), zin: tel(s, ZIN), host: tel(s, HOSTONLY) };
    if (r.rol || r.zin || r.host) uit[path.relative(dir, f).replace(/\\/g, '/')] = r;
  }
  return uit;
}

// De registers: alles wat niet 'werkt' is, als 'soort/id' met de route (host-only, lokaal, wedstrijd of '-')
export async function scanRegisters() {
  const S = await import('../../game/js/coopstatus.js');
  const G = await import('../../game/js/coopgast.js');
  const uit = {};
  for (const [soort, tabel] of Object.entries(S.REGISTER)) {
    const lijst = tabel && typeof tabel === 'object' ? tabel : {};
    for (const [id, st] of Object.entries(lijst)) {
      if (st === S.WERKT) continue;
      const k = S.DEELS_KEUZE[id];
      uit[`${soort}/${id}`] = `${st}${k ? ' (' + k.route + ')' : ''}`;
    }
  }
  for (const r of G.GAST_REGELS) if (r.mag !== 'ja') uit[`regel/${r.actie}`] = r.mag;
  return Object.fromEntries(Object.entries(uit).sort(([a], [b]) => (a < b ? -1 : 1)));
}

export const leesBaseline = () => JSON.parse(fs.readFileSync(BASELINE, 'utf8'));

// Vergelijk met de baseline: lijst met meldingen (leeg = geen nieuw host-only pad)
export function vergelijk(nu, basis) {
  const m = [];
  for (const [k, st] of Object.entries(nu.registers)) {
    if (!(k in basis.registers)) m.push(`nieuw onderdeel dat niet voor iedereen werkt: ${k} = ${st}`);
    else if (basis.registers[k] !== st && /host-only/.test(st) && !/host-only/.test(basis.registers[k])) m.push(`${k}: nu host-only (was ${basis.registers[k]})`);
  }
  for (const [f, r] of Object.entries(nu.code)) {
    const b = basis.code[f] || { rol: 0, zin: 0, host: 0 };
    for (const veld of ['rol', 'zin', 'host']) if (r[veld] > b[veld]) m.push(`${f}: ${r[veld] - b[veld]} nieuwe ${veld === 'rol' ? 'rolcontrole (coopRole)' : veld === 'zin' ? 'zin "alleen de host"' : 'host-only-markering'} (${b[veld]} -> ${r[veld]})`);
  }
  return m;
}

export function blok(nu) {
  const regels = [MARK_BEGIN, '', '| Register | Onderdeel | Stand |', '|---|---|---|'];
  for (const [k, st] of Object.entries(nu.registers)) { const [soort, ...id] = k.split('/'); regels.push(`| ${soort} | ${id.join('/')} | ${st} |`); }
  const tot = Object.values(nu.code).reduce((a, r) => ({ rol: a.rol + r.rol, zin: a.zin + r.zin, host: a.host + r.host }), { rol: 0, zin: 0, host: 0 });
  regels.push('', `Code: ${Object.keys(nu.code).length} bestanden in game/js met een rolcontrole, een "alleen de host"-zin of een host-only-markering (${tot.rol} rolcontroles, ${tot.zin} zinnen, ${tot.host} markeringen). Per bestand: scripts/coop/hostonly_baseline.json.`, '', MARK_END);
  return regels.join('\n');
}

export async function nuStand() { return { registers: await scanRegisters(), code: scanCode() }; }

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const nu = await nuStand();
  if (process.argv.includes('--schrijf')) {
    fs.writeFileSync(BASELINE, JSON.stringify(nu, null, 1) + '\n');
    if (fs.existsSync(DOC)) {
      let d = fs.readFileSync(DOC, 'utf8').replaceAll(String.fromCharCode(13), '');
      const a = d.indexOf(MARK_BEGIN), b = d.indexOf(MARK_END);
      if (a >= 0 && b > a) d = d.slice(0, a) + blok(nu) + d.slice(b + MARK_END.length);
      else d = d.trimEnd() + '\n\n' + blok(nu) + '\n';
      fs.writeFileSync(DOC, d);
    }
    console.log('baseline en document bijgewerkt: ' + Object.keys(nu.registers).length + ' onderdelen, ' + Object.keys(nu.code).length + ' bestanden');
  } else {
    const m = vergelijk(nu, leesBaseline());
    console.log(blok(nu));
    console.log(m.length ? '\nNIEUW:\n- ' + m.join('\n- ') : '\nGeen nieuwe host-only paden.');
    process.exitCode = m.length ? 1 : 0;
  }
}
