// Telt de actieve en wachtende jobs in Actions (Free-plan: 20 gelijktijdig, 5 macOS) zodat een push
// alleen gebeurt als er ruimte is. Gebruik: node scripts/ci/actions_slots.mjs [--max=14] [--repo=owner/naam]
import { execFileSync } from 'node:child_process';
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const max = Number(args.max || 14);
const repo = args.repo || 'NatusPella/GDE-Groningen';
const gh = process.env.GH || 'gh';
const api = (p) => JSON.parse(execFileSync(gh, ['api', p], { encoding: 'utf8', maxBuffer: 64 << 20 }));
let teller = 0, wachtend = 0;
const regels = [];
for (const status of ['in_progress', 'queued']) {
  const runs = api(`repos/${repo}/actions/runs?status=${status}&per_page=50`).workflow_runs;
  for (const r of runs) {
    const jobs = api(`repos/${repo}/actions/runs/${r.id}/jobs?per_page=100`).jobs.filter((j) => j.status !== 'completed');
    const lopend = jobs.filter((j) => j.status === 'in_progress').length;
    teller += lopend; wachtend += jobs.length - lopend;
    regels.push(`${r.id} ${r.head_branch} ${r.name}: ${lopend} lopend, ${jobs.length - lopend} wachtend`);
  }
}
console.log(regels.join('\n'));
console.log(`lopend ${teller}, wachtend ${wachtend}, grens ${max}: ${teller + wachtend <= max ? 'RUIMTE' : 'VOL'}`);
process.exit(teller + wachtend <= max ? 0 : 1);
