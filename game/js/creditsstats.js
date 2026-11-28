// De cijfers van de speler in de aftiteling (bijbel 28-11, deel 01 §4.8). Puur: geen DOM, geen wereld, geen opslag, geen netwerk.
// De cijfers worden alleen lokaal uit de eigen save gelezen en alleen op het scherm getoond; ze worden nooit verzonden (constitution 4).
// Een regel waarvan de teller ontbreekt of nul is, valt weg: de aftiteling liegt niet en vult niets op.
// scripts/creditsstats_test.mjs

const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
const nl = (n) => Math.round(n).toLocaleString('nl-NL');

// Bijbaan-ids die onder 'geoogst' en onder 'vaarbeurten' vallen (sidejobs.js, sidejob_*.js); een id dat niet bestaat telt als nul.
export const HARVEST_JOBS = ['bietenoogst', 'boerderij', 'suikerbieten'];
export const SAIL_JOBS = ['rondvaart', 'rondvaarttour', 'binnenvaart', 'veerdienst', 'tjalke', 'zeeschipLauwersoog', 'zeeschipEemshaven'];

// Het totaal aantal rondes van een lijst bijbanen: jobs is getSideJobList() ([{ id, rounds }]).
export function roundsOf(jobs, ids) {
  const list = Array.isArray(jobs) ? jobs : [];
  return list.filter((j) => j && ids.includes(j.id)).reduce((n, j) => n + num(j.rounds), 0);
}

// Hoe vaak Tammo "Kon minder." zei, uit de scènes van het script die de speler heeft gespeeld (stap klaar). Het is zijn vaste zin van de
// complimentenladder: geen eigen teller in de save nodig, het volgt uit wat de speler zag. scenes: script.json `scenes`; stepDone(id): bool.
export function konMinderCount(scenes, stepDone) {
  let n = 0;
  for (const s of Array.isArray(scenes) ? scenes : []) {
    if (!s || !s.step || s.kind === 'replay' || (typeof stepDone === 'function' && !stepDone(s.step))) continue;
    for (const l of s.lines || []) if (l && l.speaker === 'Tammo' && /\bkon minder\b/i.test(l.text || '')) n++;
  }
  return n;
}

export function formatPlayTime(sec) {
  const m = Math.floor(num(sec) / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} u ${r} min` : `${h} uur`;
}

// De regels, in volgorde van de aftiteling: [titel groot, kicker klein]. Elke regel heeft een eigen droge toevoeging.
const DEFS = [
  { key: 'playSeconds', row: (v) => [formatPlayTime(v), 'gespeeld. Je hoefde niet te rennen'] },
  { key: 'drivenM', row: (v) => [`${nl(v / 1000)} km`, 'gereden. De rode auto rijdt nauwelijks, zeiden ze'] },
  { key: 'harvest', row: (v) => [`${nl(v)} ${v === 1 ? 'oogstronde' : 'oogstrondes'}`, 'bieten en melk. Op de hoeve vraagt niemand naar je cijfers'] },
  { key: 'sail', row: (v) => [`${nl(v)} ${v === 1 ? 'vaarbeurt' : 'vaarbeurten'}`, 'over het water. Wiebe schreeuwde mee vanaf de wal'] },
  { key: 'matches', row: (v) => [`${nl(v)} ${v === 1 ? 'wedstrijd' : 'wedstrijden'}`, 'gespeeld. Het suikerklontje bleef in de kast'] },
  { key: 'trainTrips', row: (v) => [`${nl(v)} ${v === 1 ? 'treinrit' : 'treinritten'}`, 'op tijd. Meestal'] },
  { key: 'sold', row: (v) => [`${nl(v)} ${v === 1 ? 'portie' : 'porties'}`, 'uitgedeeld aan de wagen. Eén voor Jelle, achteraan de rij'] },
  { key: 'konMinder', row: (v) => [`${nl(v)} keer "Kon minder."`, 'zei Tammo. Het hoogste compliment dat hij kent'] },
];

// stats: { playSeconds, drivenM, harvest, sail, matches, trainTrips, sold, konMinder } (alles optioneel). Geeft [[titel, kicker], ...].
export function creditsStatRows(stats) {
  const s = stats && typeof stats === 'object' ? stats : {};
  const out = [];
  for (const d of DEFS) {
    const v = num(s[d.key]);
    if (v > 0 && !(d.key === 'playSeconds' && v < 60) && !(d.key === 'drivenM' && v < 500)) out.push(d.row(v));
  }
  return out;
}

// De losse bronnen (zoals story.js ze aanlevert) naar het statistiekobject. Alles mag ontbreken of kapot zijn: dan valt die regel weg.
export function gatherCreditsStats({ playSeconds, getStat, jobs, snack, scenes, stepDone } = {}) {
  const stat = (k) => { try { return num(typeof getStat === 'function' ? getStat(k) : 0); } catch (e) { return 0; } };
  let konMinder = 0;
  try { konMinder = konMinderCount(scenes, stepDone); } catch (e) { konMinder = 0; }
  return {
    playSeconds: num(playSeconds),
    drivenM: stat('driven'),
    harvest: roundsOf(jobs, HARVEST_JOBS),
    sail: roundsOf(jobs, SAIL_JOBS),
    matches: stat('footballMatches'),
    trainTrips: stat('trainTrips'),
    sold: num(snack && snack.stats && snack.stats.sold),
    konMinder,
  };
}
