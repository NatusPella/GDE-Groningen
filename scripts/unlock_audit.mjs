// Ontgrendelaudit (#1537, epic #1542): per verhaalstap, vak, bijbaan en activiteit de ontgrendelvoorwaarde uitlezen en tonen wat bij een
// nieuw spel (stap 1) speelbaar is. De regel (game/js/unlockrule.js): alles via verhaalvoortgang, behalve de lijst FREE_FROM_START met reden.
//   node scripts/unlock_audit.mjs            toont het rapport
//   node scripts/unlock_audit.mjs --json     geeft de rijen als JSON
// scripts/unlock_audit_test.mjs faalt op elk 'probleem'. Zuiver: leest alleen de data van het spel, schrijft niets.
import './node3d.mjs';
import { fileURLToPath } from 'node:url';

const { STEPS, MISSION_IDS, nextStoryStep } = await import('../game/js/storyarc.js');
const U = await import('../game/js/unlockgate.js');
const { vakVanBaan } = await import('../game/js/loopbaan.js');
const { SIDE_JOBS } = await import('../game/js/sidejobs.js');
const { ACTIVITEIT_IDS } = await import('../game/js/activities.js');
const R = await import('../game/js/featurereveal.js');
const { ACTIVITY_WORLD, FREE_FROM_START } = await import('../game/js/unlockrule.js');

const stepIx = (id) => STEPS.findIndex((s) => s.id === id);

export function auditUnlocks() {
  const first = STEPS[0].id;
  const startProgress = () => U.progressFrom({ stepId: first, gate: U.newGate() });
  const rows = [], problems = [];
  const freeIds = new Set(FREE_FROM_START.map((f) => f.id));
  const reasonOf = (id) => (FREE_FROM_START.find((f) => f.id === id) || {}).reden || null;

  // 1. verhaalstappen: bij een nieuw spel is precies de eerste stap speelbaar (de rest komt in volgorde)
  const nx = nextStoryStep(() => false, () => false, null, null, {});
  rows.push({ soort: 'verhaalstap', id: nx.id, voorwaarde: 'eerste stap', openBijStart: true, uitzondering: null });
  if (nx.id !== first) problems.push(`een nieuw spel begint niet bij ${first} maar bij ${nx.id}`);

  // 2. werelden (vakken en eigen werelden): elke wereld heeft een voorwaarde, een hint en is bij stap 1 dicht, behalve een uitzondering
  for (const w of U.gateWorlds()) {
    const open = U.worldOpen(w.id, startProgress());
    const voorwaarde = w.atStep ? `stap ${w.atStep} (nr ${stepIx(w.atStep) + 1})` : `akte ${w.part}`;
    rows.push({ soort: 'wereld/' + w.kind, id: w.id, voorwaarde, openBijStart: open, uitzondering: reasonOf(w.id) });
    if (open && !reasonOf(w.id)) problems.push(`wereld ${w.id} (${voorwaarde}) is bij een nieuw spel al speelbaar zonder uitzondering`);
    if (!open && !U.gateHint(w.id, startProgress())) problems.push(`wereld ${w.id} is dicht maar geeft geen hint`);
    if (w.kind === 'loopbaan' && !w.atStep) problems.push(`vak ${w.id} opent op een hele akte in plaats van op een stap`);
  }

  // 3. bijbanen: elke bijbaan hoort bij een vak dat de poort kent (zo niet, dan leest vakVanBaan hem als 'klus')
  for (const j of SIDE_JOBS) {
    const vak = vakVanBaan(j.id);
    const w = U.gateWorld(vak);
    const open = w ? U.worldOpen(vak, startProgress()) : true;
    rows.push({ soort: 'bijbaan', id: j.id, voorwaarde: w ? `vak ${vak}: ${w.atStep ? 'stap ' + w.atStep : 'akte ' + w.part}` : `vak ${vak}: GEEN POORT`, openBijStart: open, uitzondering: reasonOf(j.id) });
    if (!w) problems.push(`bijbaan ${j.id}: vak ${vak} staat niet in de poort`);
    else if (open && !reasonOf(j.id) && !reasonOf(vak)) problems.push(`bijbaan ${j.id} (vak ${vak}) is bij een nieuw spel al speelbaar zonder uitzondering`);
  }

  // 4. activiteiten: of aan een wereld van de poort gekoppeld, of in de lijst van vrije dingen (precies één van de twee)
  R.setRevealSource({ open: (id) => U.worldOpen(id, startProgress()), owns: () => false });
  for (const id of ACTIVITEIT_IDS) {
    const wereld = ACTIVITY_WORLD[id] || null;
    const vrij = freeIds.has(id);
    const zichtbaar = R.activityVisible(id);
    rows.push({ soort: 'activiteit', id, voorwaarde: wereld ? `wereld ${wereld}` : vrij ? 'vrij' : zichtbaar ? 'ONBEPAALD' : 'eigen regel (featurereveal.js)', openBijStart: zichtbaar, uitzondering: reasonOf(id) });
    if (wereld && vrij) problems.push(`activiteit ${id} staat zowel bij een wereld als in de vrije lijst`);
    if (!wereld && !vrij && !/^(voetbaltraining|snackketen)$/.test(id)) problems.push(`activiteit ${id} heeft geen wereld en staat niet in de vrije lijst (unlockrule.js)`);
    if (wereld && !U.gateWorld(wereld)) problems.push(`activiteit ${id}: wereld ${wereld} bestaat niet in de poort`);
    if (wereld && zichtbaar) problems.push(`activiteit ${id} (wereld ${wereld}) is bij een nieuw spel al speelbaar`);
  }
  R.resetRevealSource();
  for (const f of FREE_FROM_START) if (!ACTIVITEIT_IDS.includes(f.id) && !U.gateWorld(f.id)) problems.push(`vrije lijst: ${f.id} bestaat niet meer (verouderde uitzondering)`);
  for (const f of FREE_FROM_START) if (!f.reden || f.reden.length < 10) problems.push(`vrije lijst: ${f.id} mist een reden`);

  // 5. geen softlock: een stap die een bijbaan vraagt (zonder proeverij) heeft zijn vak open op die stap
  for (const [i, s] of STEPS.entries()) {
    const g = s.goal;
    if (!g || (g.type !== 'sideJob' && g.type !== 'dienst') || !g.job || g.proeverij) continue;
    const vak = vakVanBaan(g.job);
    if (!U.worldOpen(vak, U.progressFrom({ stepId: s.id, gate: U.newGate() }))) problems.push(`stap ${s.id} (nr ${i + 1}) vraagt bijbaan ${g.job}, maar vak ${vak} is op die stap nog dicht`);
  }
  return { rows, problems, missies: MISSION_IDS.length };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { rows, problems } = auditUnlocks();
  if (process.argv.includes('--json')) console.log(JSON.stringify({ rows, problems }, null, 1));
  else {
    const start = rows.filter((r) => r.openBijStart);
    console.log(`Ontgrendelaudit: ${rows.length} onderdelen, ${start.length} speelbaar bij stap 1.`);
    for (const r of start) console.log(`  speelbaar: ${r.soort.padEnd(20)} ${String(r.id).padEnd(16)} ${r.voorwaarde}${r.uitzondering ? '  [vrij: ' + r.uitzondering + ']' : ''}`);
    console.log(`Dicht bij stap 1: ${rows.length - start.length}`);
    for (const r of rows.filter((x) => !x.openBijStart && x.soort !== 'bijbaan')) console.log(`  dicht:     ${r.soort.padEnd(20)} ${String(r.id).padEnd(16)} ${r.voorwaarde}`);
    console.log(problems.length ? `PROBLEMEN (${problems.length}):\n  ` + problems.join('\n  ') : 'Geen problemen.');
  }
  process.exit(0);
}
