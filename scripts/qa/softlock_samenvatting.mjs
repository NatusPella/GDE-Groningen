// Voegt de batchresultaten van softlock_sweep.sh samen: per stap live ok of niet, en de scenario's.   node scripts/qa/softlock_samenvatting.mjs desktop/build/<naam>
import fs from 'node:fs';
import path from 'node:path';
const base = path.resolve(process.argv[2]);
const dir = path.dirname(base), name = path.basename(base);
const per = [], scen = {};
for (const d of fs.readdirSync(dir).filter((x) => x.startsWith(name + '-') && x.endsWith('-out')).sort()) {
  const f = path.join(dir, d, 'result.json');
  if (!fs.existsSync(f)) { console.log('geen resultaat in', d); continue; }
  const r = JSON.parse(fs.readFileSync(f, 'utf8')).results.softlock;
  per.push(...r.perStap);
  Object.assign(scen, r.scenario);
}
const ok = per.filter((p) => p.ok), slecht = per.filter((p) => !p.ok);
const out = { stappen: per.length, ok: ok.length, nietOk: slecht.map((p) => p.id), scenario: Object.fromEntries(Object.entries(scen).map(([k, v]) => [k, v.ok])), perStap: per.map((p) => ({ id: p.id, goal: p.goal, ok: p.ok, terminal: p.terminal })) };
fs.writeFileSync(path.join(dir, name + '-samenvatting.json'), JSON.stringify(out, null, 1));
console.log(`stappen ${out.stappen}, live ok ${out.ok}, niet ok: ${out.nietOk.join(', ') || '-'}`);
console.log('scenario:', JSON.stringify(out.scenario));
