// Bewijs per SHA voor de releasegate (ADR 0071): een groene CI-run op dezelfde commit en de uitslag van
// `release_gate.mjs --stage=ci`, bewaard per commit. Alles hier is puur of krijgt zijn I/O ingespoten
// (`gh`, bestandslezer), zodat de logica zonder netwerk, git of Electron te testen is.
//
// De regel die alles bepaalt: bewijs geldt voor precies één commit. Een andere SHA, een voorvoegsel van een SHA,
// een andere workflow of een run die nog loopt of rood is, levert geen bewijs; de gate valt dan terug op de
// lokale suite en meldt dat.
import fs from 'node:fs';
import path from 'node:path';

export const CI_WORKFLOW = 'Tests'; // `name:` van .github/workflows/test.yml
export const CI_BEWIJS_SCHEMA = 1;
export const SHA_RE = /^[0-9a-f]{40}$/;
const SHARDS = 4; // de matrix van test.yml (shard: [1, 2, 3, 4])

/** Een volledige, kleine-letter SHA van 40 tekens; alles anders (ook een afkorting) is geen sleutel voor bewijs. */
export const isVolledigeSha = (s) => typeof s === 'string' && SHA_RE.test(s);

// ---------------------------------------------------------------- CI-run kiezen

/**
 * Kies uit `gh run list --json databaseId,headSha,workflowName,status,conclusion,event,createdAt` de runs die
 * bewijs kunnen zijn voor `sha`: dezelfde headSha (exact), workflow "Tests", afgerond en geslaagd. Nieuwste eerst.
 * @returns {{kandidaten: object[], problemen: string[]}}
 */
export function kiesCiRuns(runs, sha, { workflow = CI_WORKFLOW } = {}) {
  const problemen = [];
  if (!isVolledigeSha(sha)) return { kandidaten: [], problemen: [`geen volledige SHA van 40 tekens: "${sha}"`] };
  const lijst = Array.isArray(runs) ? runs.filter((r) => r && typeof r === 'object') : [];
  const opSha = lijst.filter((r) => r.headSha === sha);
  const vreemd = lijst.length - opSha.length;
  if (vreemd) problemen.push(`${vreemd} CI-run(s) op een andere commit genegeerd`);
  const opNaam = opSha.filter((r) => r.workflowName === workflow);
  if (opSha.length > opNaam.length) problemen.push(`${opSha.length - opNaam.length} run(s) van een andere workflow dan "${workflow}" genegeerd`);
  if (!opNaam.length) { problemen.push(`geen "${workflow}"-run op ${sha.slice(0, 10)}`); return { kandidaten: [], problemen }; }
  const nieuwsteEerst = [...opNaam].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')) || (Number(b.databaseId) - Number(a.databaseId)));
  const afgerond = nieuwsteEerst.filter((r) => r.status === 'completed');
  if (!afgerond.length) { problemen.push(`de "${workflow}"-run op ${sha.slice(0, 10)} loopt nog (${nieuwsteEerst[0].status})`); return { kandidaten: [], problemen }; }
  const groen = afgerond.filter((r) => r.conclusion === 'success');
  if (!groen.length) problemen.push(`de "${workflow}"-run op ${sha.slice(0, 10)} is ${afgerond[0].conclusion || 'niet groen'}`);
  return { kandidaten: groen, problemen };
}

/**
 * Beoordeel de jobs van een run (`gh run view <id> --json jobs`). De matrix heet "<os> deel i/4"; alle vier delen van
 * Linux moeten groen zijn. Windows draait alleen op main: met `eisWindows` moeten ook die vier groen zijn.
 * @returns {{ok: boolean, windows: boolean, problemen: string[]}}
 */
export function beoordeelJobs(jobs, { eisWindows = false } = {}) {
  const problemen = [];
  const rijen = (Array.isArray(jobs) ? jobs : []).map((j) => {
    const m = /^(ubuntu|windows)-latest deel (\d+)\/(\d+)$/.exec(String((j && j.name) || ''));
    return m ? { os: m[1], deel: Number(m[2]), van: Number(m[3]), conclusion: j.conclusion, status: j.status } : null;
  }).filter(Boolean);
  const perOs = (os) => {
    const r = rijen.filter((x) => x.os === os);
    const goed = new Set(r.filter((x) => x.van === SHARDS && x.status === 'completed' && x.conclusion === 'success').map((x) => x.deel));
    const rood = r.filter((x) => x.conclusion && x.conclusion !== 'success' && x.conclusion !== 'skipped');
    return { aanwezig: r.length > 0, compleet: [...Array(SHARDS).keys()].every((i) => goed.has(i + 1)), rood };
  };
  const linux = perOs('ubuntu');
  const win = perOs('windows');
  if (!linux.compleet) problemen.push(linux.rood.length ? `Linux-deel ${linux.rood.map((x) => `${x.deel}/${x.van}`).join(', ')} is rood` : `niet alle ${SHARDS} Linux-delen zijn groen`);
  if (win.aanwezig && !win.compleet) problemen.push(win.rood.length ? `Windows-deel ${win.rood.map((x) => `${x.deel}/${x.van}`).join(', ')} is rood` : `niet alle ${SHARDS} Windows-delen zijn groen`);
  if (eisWindows && !win.aanwezig) problemen.push('de run heeft geen Windows-delen (die draaien alleen op main, bij een fork-PR of met de hand)');
  return { ok: problemen.length === 0, windows: win.aanwezig && win.compleet, problemen };
}

// ---------------------------------------------------------------- welke tests CI niet dekte

/** Namen (`x_test.mjs`) met status SKIP uit de JSON-rapporten van run_tests (`--json=`); " (alleen)" valt weg. */
export function skipsUitRapporten(rapporten) {
  const namen = new Set();
  for (const r of Array.isArray(rapporten) ? rapporten : []) {
    for (const x of (r && Array.isArray(r.resultaten) ? r.resultaten : [])) {
      if (x && x.status === 'SKIP' && typeof x.name === 'string') {
        const naam = x.name.replace(/ \(alleen\)$/, '');
        if (/_test\.mjs$/.test(naam)) namen.add(naam);
      }
    }
  }
  return [...namen].sort();
}

// Wat een test over de wereld verraadt: de zoeker, de omgevingsvariabele of een pad. Een heuristiek: een test die dit
// noemt kan met de gebouwde wereld iets anders doen dan in CI (zonder wereld), dus draait hij ook lokaal.
export const WERELD_VERWIJZING = /GAME_WORLD|game[\\/]world|worldlocator|worldDir|findWorld|lib[\\/]world/;

/**
 * De tests die lokaal moeten draaien naast een groene CI-run: wat CI oversloeg (`ciSkips`), wat volgens
 * scripts/test_behoeften.json de wereld nodig heeft en wat in zijn bron naar de wereld verwijst.
 * @param {string[]} alleTests namen van alle `*_test.mjs`
 * @param {{ciSkips?: string[]|null, behoeften?: object, leesBron?: (naam:string)=>string}} opts
 */
export function lokaleRest(alleTests, { ciSkips = null, behoeften = {}, leesBron = () => '' } = {}) {
  const rest = new Set();
  for (const t of alleTests) {
    const b = behoeften && Object.prototype.hasOwnProperty.call(behoeften, t) ? behoeften[t] : null;
    if (b && (b.wereld || b.data)) { rest.add(t); continue; }
    if (WERELD_VERWIJZING.test(leesBron(t) || '')) rest.add(t);
  }
  const bekend = new Set(alleTests);
  for (const t of ciSkips || []) if (bekend.has(t)) rest.add(t);
  return [...rest].sort();
}

// ---------------------------------------------------------------- CI-bewijs zoeken (I/O ingespoten)

/**
 * Zoek een groene CI-run op `sha` en geef terug wat de gate ervan mag aannemen.
 * @param {{sha: string, gh: (args:string[])=>{code:number,out:string}, eisWindows?: boolean, leesRapporten?: (runId:number)=>object[]|null}} o
 * @returns {{ok: boolean, run?: object, windows?: boolean, ciSkips?: string[]|null, problemen: string[], waarschuwingen: string[]}}
 */
export function zoekCiBewijs({ sha, gh, eisWindows = false, leesRapporten = () => null }) {
  const waarschuwingen = [];
  if (!isVolledigeSha(sha)) return { ok: false, problemen: [`geen volledige SHA van 40 tekens: "${sha}"`], waarschuwingen };
  const lijst = gh(['run', 'list', '--commit', sha, '--limit', '30', '--json', 'databaseId,headSha,workflowName,status,conclusion,event,createdAt']);
  if (lijst.code !== 0) return { ok: false, problemen: ['gh run list mislukt (geen gh, niet ingelogd of geen netwerk)'], waarschuwingen };
  let runs;
  try { runs = JSON.parse(lijst.out); } catch { return { ok: false, problemen: ['gh run list gaf geen JSON'], waarschuwingen }; }
  const { kandidaten, problemen } = kiesCiRuns(runs, sha);
  const afgewezen = [];
  for (const run of kandidaten.slice(0, 5)) {
    const v = gh(['run', 'view', String(run.databaseId), '--json', 'jobs,headSha,workflowName']);
    if (v.code !== 0) { afgewezen.push(`run ${run.databaseId}: jobs niet op te halen`); continue; }
    let info;
    try { info = JSON.parse(v.out); } catch { afgewezen.push(`run ${run.databaseId}: jobs geen JSON`); continue; }
    // Dubbele controle op de detailopvraag: SHA en workflownaam moeten kloppen, ook als de lijst iets anders zei.
    if (info.headSha !== sha || info.workflowName !== CI_WORKFLOW) { afgewezen.push(`run ${run.databaseId}: detail hoort niet bij ${sha.slice(0, 10)} of "${CI_WORKFLOW}"`); continue; }
    const j = beoordeelJobs(info.jobs, { eisWindows });
    if (!j.ok) { afgewezen.push(`run ${run.databaseId}: ${j.problemen.join('; ')}`); continue; }
    const rapporten = leesRapporten(run.databaseId);
    if (!rapporten) waarschuwingen.push('het testrapport (artifact) is niet op te halen: de lokale rest wordt uit scripts/test_behoeften.json en de testbronnen afgeleid');
    return {
      ok: true,
      run: { id: run.databaseId, event: run.event, createdAt: run.createdAt, workflow: CI_WORKFLOW },
      windows: j.windows,
      ciSkips: rapporten ? skipsUitRapporten(rapporten) : null,
      problemen: [],
      waarschuwingen: [...waarschuwingen, ...(j.windows ? [] : ['geen Windows-delen groen in deze run (alleen Linux)'])],
    };
  }
  return { ok: false, problemen: [...problemen, ...afgewezen], waarschuwingen };
}

// ---------------------------------------------------------------- bewijs per SHA bewaren (stage=ci)

export const bewijsPad = (map, sha) => path.join(map, `${sha}.json`);

/** Schrijf het bewijs van een run van `--stage=ci`; de bestandsnaam is de SHA, dus een andere SHA kan het niet lezen. */
export function schrijfCiBewijs(map, rec) {
  if (!isVolledigeSha(rec && rec.commit)) throw new Error('ci-bewijs zonder volledige SHA');
  fs.mkdirSync(map, { recursive: true });
  const schoon = JSON.parse(JSON.stringify({ ...rec, schema: CI_BEWIJS_SCHEMA, soort: 'ci-bewijs' }, (k, v) => (k === 'log' || k === 'gate' ? undefined : v)));
  fs.writeFileSync(bewijsPad(map, rec.commit), JSON.stringify(schoon, null, 1) + '\n');
  return bewijsPad(map, rec.commit);
}

/** Lees het bewijs van precies deze SHA, of null (geen bestand, kapot, of het bestand beweert een andere commit). */
export function leesCiBewijs(map, sha) {
  if (!isVolledigeSha(sha)) return null;
  try {
    const rec = JSON.parse(fs.readFileSync(bewijsPad(map, sha), 'utf8'));
    if (!rec || rec.schema !== CI_BEWIJS_SCHEMA || rec.soort !== 'ci-bewijs' || rec.commit !== sha) return null;
    return rec;
  } catch { return null; }
}

/**
 * Mag de gate deze fase uit het bewijs van `sha` overnemen? Alleen bij PASS op dezelfde commit; de statische fase
 * bovendien alleen met dezelfde `--from` (de regelsaudit hangt aan de diff sinds die tag) en, voor een release
 * (`eisWindows`), alleen als de CI-run erachter ook Windows groen had.
 * @returns {{stage: object|null, reden: string}}
 */
export function bewijsVoorFase(rec, fase, { sha, from, eisWindows = false } = {}) {
  if (!rec) return { stage: null, reden: 'geen bewijs voor deze commit' };
  if (rec.commit !== sha) return { stage: null, reden: `bewijs is van ${String(rec.commit).slice(0, 10)}, niet van ${String(sha).slice(0, 10)}` };
  const u = rec.stages && rec.stages[fase];
  if (!u) return { stage: null, reden: `fase ${fase} staat niet in het bewijs` };
  if (u.status !== 'PASS' || u.code !== 0) return { stage: null, reden: `fase ${fase} was ${u.status} in het bewijs` };
  if (fase === 'static' && (rec.from || '') !== (from || '')) return { stage: null, reden: `de statische fase is gedaan sinds ${rec.from || '(geen)'}, nu is dat ${from || '(geen)'}` };
  // Steunde de statische fase op een CI-run zonder Windows-delen (ci/integratie draait alleen Linux), dan is dat geen bewijs
  // voor een release, die ook Windows eist; een volledig lokale statische run (bron 'lokaal') heeft die eis niet.
  if (fase === 'static' && eisWindows && u.bron === 'ci-run+lokaal' && !(rec.ciRun && rec.ciRun.windows)) return { stage: null, reden: 'de CI-run achter dit bewijs had geen groene Windows-delen' };
  return {
    stage: { ...u, detail: `bewijs per SHA (${String(rec.commit).slice(0, 10)}, ${rec.gestart || '?'}): ${u.detail || 'groen'}`, bewijs: { soort: 'ci-bewijs', commit: rec.commit, gestart: rec.gestart || null } },
    reden: '',
  };
}
