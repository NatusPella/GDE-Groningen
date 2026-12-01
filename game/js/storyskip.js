// Missie of stap overslaan bij een soft lock (29-11): de zuivere regels. Geen DOM, geen wereld, geen THREE:
// scripts/storyskip_test.mjs loopt het in node over de echte stappenlijst. story.js (skipCurrent) voert het uit.
//
// Wanneer mag het: pas als de speler het echt geprobeerd heeft (een mislukte poging, een eis die blijft hangen, of vijf minuten
// in dezelfde stap). In Ontspannen en in de Verhaalmodus (vastgelopen is daar nooit de bedoeling) al na een minuut.
// Wat het doet: de stap telt als overgeslagen (state.skipped, bestaande opslag, geen nieuw veld), de volgende stap komt aan de beurt,
// een missie betaalt de helft van zijn beloning (nooit dubbel: een eerder gewonnen missie betaalt niets) en de vlaggen en kaarten
// van de stap (unlocks, mijlpalen) worden gezet zoals bij een gewonnen stap. Wat de speler zelf haalde (rangmomenten, loopbaanpunten,
// medailles) blijft aan wat hij speelde: een overslag geeft er geen.
// Wat niet kan: een stap met `noSkip` of een doeltype in NO_SKIP_GOALS (de opening zet de wereld op, het afscheid en het slotbeeld
// zijn het einde van het verhaal), en niets tijdens een film of als gast in de missie van de gastheer.
// Samen spelen: de overslag raakt alleen het eigen verhaal van wie het doet (voortgang per speler, #429).

export const SKIP_PAY_SHARE = 0.5;        // een overgeslagen missie betaalt dit deel van zijn beloning
export const SKIP_FAILS = 1;              // een mislukte poging is genoeg
export const SKIP_GATED_S = 90;           // een eis (geld, boot) die zo lang niet gehaald wordt
export const SKIP_STUCK_S = 300;          // vijf minuten in dezelfde stap
export const SKIP_RELAXED_S = 60;         // Ontspannen en Verhaalmodus: na een minuut
export const SKIP_RESCUED_S = 60;         // na een redding en zo lang geen voortgang: overslaan verdiend (softlockvangnet)
export const SKIP_OFFER_S = 30;          // de knop op het scherm blijft zo lang staan nadat hij verdiend is

// doeltypen die nooit overgeslagen worden: de opening zet het spel op, afscheid en slotbeeld zijn het einde
export const NO_SKIP_GOALS = Object.freeze(['opening', 'afscheid', 'epilogue']);

export const stepNoSkip = (step) => !!step && (step.noSkip === true || NO_SKIP_GOALS.includes(step.goal && step.goal.type));

// De uitbetaling van een overgeslagen missie, op 5 euro. Een missie die al gewonnen is (herhaald) betaalt niets.
export const skipPay = (reward, alreadyWon = false) => (alreadyWon ? 0 : Math.round((Math.max(0, reward || 0) * SKIP_PAY_SHARE) / 5) * 5);

// Is de overslag verdiend? ctx: { fails, gatedFor, idleFor (seconden in deze stap, of in de lopende missie), relaxed }
export function skipEarned({ fails = 0, gatedFor = -1, idleFor = 0, relaxed = false, rescuedFor = -1 } = {}) {
  if (fails >= SKIP_FAILS) return true;
  if (rescuedFor >= 0 && rescuedFor > SKIP_RESCUED_S) return true;   // de redding (Vastgelopen, vangnet) hielp niet: dan mag overslaan (01-12)
  if (gatedFor >= 0 && gatedFor > SKIP_GATED_S) return true;
  return idleFor > (relaxed ? SKIP_RELAXED_S : SKIP_STUCK_S);
}

// Elke reden waarom niet (leeg = het mag). ctx: { cinematic, client (gast), clientInHostMission, ended }
export function skipBlockers(step, ctx = {}) {
  const out = [];
  if (!step || step.end || ctx.ended) out.push('geen stap om over te slaan');
  else if (stepNoSkip(step)) out.push('deze stap kan niet worden overgeslagen');
  if (ctx.cinematic) out.push('er loopt een film');
  if (ctx.clientInHostMission) out.push('je doet mee met de missie van wie het spel opende: stap eerst uit');
  return out;
}

// De tekst van de bevestiging: wat je mist en wat blijft. pay = het geld dat je krijgt.
export function skipExplain(step, { pay = 0 } = {}) {
  const mission = step && step.kind === 'mission';
  const titel = mission ? `Missie overslaan: ${step.title}?` : `Stap overslaan: ${step.title}?`;
  const tekst = mission
    ? 'Het verhaal gaat verder alsof je hem hebt gehaald. Je kunt hem later alsnog spelen via Alle opdrachten.'
    : 'Het verhaal gaat verder met de volgende stap.';
  const mist = mission
    ? [`Geen volle beloning${pay > 0 ? ` (je krijgt €${pay}, de helft)` : ''}`, 'Geen rangmoment en geen medaille voor deze missie']
    : ['Wat deze stap oplevert, krijg je zonder de scène'];
  return { titel, tekst, mist, blijft: ['Je savegame, je geld en alles wat je al haalde', 'Je kunt de missie later herhalen'] };
}

// Wat een stap zet als hij klaar is, voor de overslag en een gewone afronding gelijk (story.js markDone doet hetzelfde):
// de vlaggen. `milestoneFlagsFor(id)` komt van de aanroeper (storymilestones.js).
export function stepFlags(step, milestoneFlagsFor = () => []) {
  const out = [];
  if (step && step.unlocks) out.push(step.unlocks);
  for (const f of milestoneFlagsFor(step.id)) out.push(f);
  return out;
}

// De pure simulatie voor de tests: sla stap `stepId` over in een nieuw spel waarin alles ervoor gewoon gedaan is, en loop de rest.
// i = { steps, nextStep(doneId, passed, cardSeen), missionIndexOf, milestoneFlagsFor }. Geeft { ok, problems, visited, flags }.
export function simulateSkip(i, stepId) {
  const problems = [];
  const k = i.steps.findIndex((s) => s.id === stepId);
  if (k < 0) return { ok: false, problems: [`onbekende stap ${stepId}`], visited: [], flags: [] };
  const done = new Set(), passed = new Set(), skipped = new Set(), flags = new Set();
  const finish = (s, skip) => {
    done.add(s.id);
    if (skip) skipped.add(s.id);
    if (s.kind === 'mission' && i.missionIndexOf(s.mission) >= 0) passed.add(i.missionIndexOf(s.mission));
    for (const f of stepFlags(s, i.milestoneFlagsFor)) flags.add(f);
  };
  for (let j = 0; j < k; j++) finish(i.steps[j], false);
  const target = i.steps[k];
  const nx0 = i.nextStep((id) => done.has(id), (m) => passed.has(m), null);
  if (!nx0 || nx0.id !== target.id) problems.push(`${stepId} is niet aan de beurt met alles ervoor gedaan`);
  if (stepNoSkip(target)) return { ok: true, noSkip: true, problems, visited: [], flags: [] };
  finish(target, true);
  const visited = [];
  for (let guard = 0; guard < i.steps.length + 5; guard++) {
    const nx = i.nextStep((id) => done.has(id), (m) => passed.has(m), null);
    if (!nx || nx.finale || nx.end) { visited.push(nx && nx.finale ? 'FINALE' : 'EINDE'); break; }
    if (nx.id === target.id) { problems.push(`${stepId} komt na de overslag weer aan de beurt`); break; }
    visited.push(nx.id);
    finish(nx, false);
  }
  const expect = i.steps.slice(k + 1).map((s) => s.id);
  if (visited.slice(0, -1).join() !== expect.join()) problems.push(`na ${stepId} loopt het verhaal niet door alle ${expect.length} stappen (${visited.length - 1})`);
  if (visited[visited.length - 1] !== 'FINALE') problems.push(`na ${stepId} eindigt het verhaal niet op de finale`);
  // de vlaggen die de stap normaal zet staan er ook na de overslag
  for (const f of stepFlags(target, i.milestoneFlagsFor)) if (!flags.has(f)) problems.push(`vlag ${f} ontbreekt na de overslag van ${stepId}`);
  return { ok: problems.length === 0, problems, visited, flags: [...flags], skipped: [...skipped] };
}
