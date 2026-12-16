// CPU-meting van het voetbalpubliek en de wedstrijd zonder beeld (#1115): wat zonder Electron kan, kan hier. Meet in node, met de echte three.js (node3d.mjs):
//   - de wedstrijd: tikWedstrijd met 22 spelers (formaat groot) per stap, gemiddeld en p99
//   - het publiek: tik tijdens de viering (15 Hz herschrijven van de instanties) en in rust, bij het maximum aantal figuren
//   - de trainende ploegen: sync en tik met het maximum aantal ploegen binnen 150 m
// Dit is CPU-tijd van onze code, geen fps en geen GPU-tijd: de echte fps met 22 spelers plus publiek blijft een exclusieve meting in Electron (fpslaad.mjs, fase
// voetbal-wedstrijd). Budget uit docs/VOETBAL-CARRIERE-21-11.md hoofdstuk 13: publiek minder dan 0,3 ms.
//   node scripts/perf/voetbal_cpu_meet.mjs [--n=600] [--json]
import '../node3d.mjs';
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';

export const BUDGET_MS = { publiekViering: 0.3, publiekRust: 0.05, trainers: 0.3, wedstrijdStap: 1.5 };

const stats = (xs) => { const s = [...xs].sort((a, b) => a - b); const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))]; return { gem: xs.reduce((a, b) => a + b, 0) / xs.length, p50: q(0.5), p99: q(0.99), max: s[s.length - 1] }; };
const tijd = (n, f) => { const out = []; for (let i = 0; i < n; i++) { const t = performance.now(); f(i); out.push(performance.now() - t); } return stats(out); };

export async function meet({ n = 600 } = {}) {
  const THREE = await import('three');
  const P = await import('../../game/js/voetbalpubliek.js');
  const M = await import('../../game/js/voetbalmatch.js');
  const out = {};
  const toLocal = (x, y) => ({ x, y });
  // publiek: het maximum van de tribune (voetbalworld.parkCrowdSeats begrenst op 140)
  const root = new THREE.Group();
  const c = P.buildCrowd(root, { count: 140, seed: 7, B: 40, L: 60, toLocal });
  for (let i = 0; i < 50; i++) c.tik(1 / 60, 1 + (i % 30) / 10, true);   // opwarmen
  out.figuren = c.seats.length;
  out.publiekViering = tijd(n, (i) => c.tik(1 / 15, 0.2 + ((i / 15) % 3.5), true));   // dt = 1/15: elke aanroep herschrijft alle instanties (het slechtste geval per beeld)
  out.publiekRust = tijd(n, () => c.tik(1 / 60, -1, true));
  c.dispose();
  // trainende ploegen: 6 ploegen van 10 binnen bereik (de bovengrens van het plan)
  const scene = new THREE.Scene();
  const tr = P.makeTrainers(scene);
  const squads = Array.from({ length: 6 }, (_, i) => ({ club: 'c' + i, x: 100 + i * 60, y: 200, r: 14, n: 10, shirt: 0xaa2222 + i * 1000, patroon: i % 2 ? 'streep' : 'effen' }));
  out.syncTrainers = tijd(Math.min(n, 100), () => tr.sync(squads, () => 1.5));
  out.trainers = tijd(n, (i) => tr.tik(i / 60, null));
  // wedstrijd: 22 spelers
  const m = M.makeMatch([], { formaat: 'groot', duur: 'kort', aiBeide: true, seed: 3 });
  for (let i = 0; i < 400; i++) M.tikWedstrijd(m, 1 / 60);                 // voorbij de intro, naar het spel
  out.wedstrijdStap = tijd(n, () => { if (m.fase === 'klaar') return; M.tikWedstrijd(m, 1 / 60); });
  return out;
}

export function oordeel(r) {
  const fouten = [];
  const kijk = (naam, waarde, grens) => { if (!(waarde <= grens)) fouten.push(`${naam}: gemiddeld ${waarde.toFixed(3)} ms boven het budget van ${grens} ms`); };
  kijk('publiek in de viering', r.publiekViering.gem, BUDGET_MS.publiekViering);
  kijk('publiek in rust', r.publiekRust.gem, BUDGET_MS.publiekRust);
  kijk('trainende ploegen', r.trainers.gem, BUDGET_MS.trainers);
  kijk('wedstrijdstap (22 spelers)', r.wedstrijdStap.gem, BUDGET_MS.wedstrijdStap);
  return fouten;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? Number(a.split('=')[1]) : d; };
  const r = await meet({ n: arg('n', 600) });
  if (process.argv.includes('--json')) console.log(JSON.stringify(r, null, 1));
  else {
    const rij = (naam, s) => console.log(`${naam.padEnd(28)} gem ${s.gem.toFixed(3)} ms  p50 ${s.p50.toFixed(3)}  p99 ${s.p99.toFixed(3)}  max ${s.max.toFixed(3)}`);
    console.log(`Figuren in het publiek: ${r.figuren}. CPU-tijd in node (geen fps, geen GPU).`);
    rij('publiek in de viering', r.publiekViering); rij('publiek in rust', r.publiekRust); rij('ploegen sync', r.syncTrainers); rij('ploegen tik', r.trainers); rij('wedstrijdstap', r.wedstrijdStap);
  }
  const f = oordeel(r);
  if (f.length) { for (const x of f) console.log('BUDGET', x); process.exitCode = 1; } else console.log('Binnen het CPU-budget. De fps met beeld blijft een exclusieve meting (fpslaad.mjs, fase voetbal-wedstrijd).');
}
