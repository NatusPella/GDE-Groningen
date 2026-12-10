import { spawnSync } from 'node:child_process';
const list = process.argv.slice(2);
for (const t of list) {
  const r = spawnSync('node', [t], { encoding: 'utf8', timeout: 240000 });
  const out = (r.stdout + r.stderr).split('\n').filter((l) => l.trim() && !/ExperimentalWarning|trace-warnings/.test(l)).slice(-4).join('\n');
  console.log(`== ${t} (exit ${r.status})\n${out}`);
}
