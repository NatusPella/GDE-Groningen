// De opzet van de spelbotdoorloop per fase (#1392, deel 2 van docs/SPEELDUUR-29-11.md): het verhaal in stukken (de hoofdstukken van de live
// volgorde) waarvan elk een eigen bot-run is, met een begin- en eindstap, het verwachte aantal minuten uit de speelduurtabel, een tijdbudget
// voor de run en het commando. Zo is een doorloop van 40 uur te doen in stappen van een kwartier tot twee uur, en zegt een run per fase
// of de bot er doorheen komt en hoe lang het echt duurt (tegenover de tabel, de ijking van `playtime_build.mjs`).
// Puur: geen Electron, geen wereld; het plan wordt uit de stappen en de duurtabel afgeleid, dus een nieuwe stap schuift mee.
//   node scripts/bot/doorloop_plan.mjs                 het plan als tabel
//   node scripts/bot/doorloop_plan.mjs --json          het plan als JSON
//   node scripts/bot/doorloop_plan.mjs --fase=H3       alleen deze fase, met het commando en de Samen-variant
//   node scripts/bot/doorloop_plan.mjs --uitslag=<events.jsonl> --fase=H3    vergelijk een echte run met de tabel (zie vergelijk())
// Samen spelen: de Samen-variant per fase zegt welke testbank-suite (scripts/coop/testbank.mjs) de fase met een gast kan lopen en wat er per speler
// geldt (een gast loopt zijn eigen stap, voortgang en beloning zijn per speler, #429); de suites dekken nog niet het hele verhaal.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');

export const SNELHEID = 4;            // --speed van de bot (1 tot 8): de spelklok loopt zo veel sneller dan de muur
export const MARGE_GAME = 1.5;        // het speelbudget van een run is de typische tijd uit de tabel keer dit (de bot is geen trage speler)
export const BLOK_MIN = 80;           // een run speelt hooguit zo veel typische minuten: een lange fase splitst in blokken (H3 = H3.1, H3.2, ...)
export const MIN_BUDGET_S = 600;      // geen run korter dan tien minuten speeltijd
export const MAX_BUDGET_S = 7200;     // en geen run langer dan twee uur speeltijd: dan splitst de fase
export const VERHAAL_SUITE = ['M01', 'M02', 'M03', 'M04', 'M05', 'M06', 'M07', 'M08'];   // de testbank-suite 'verhaal' speelt deze missies met gasten

let cache = null;
async function laad() {
  if (cache) return cache;
  if (!globalThis.document) await import(pathToFileURL(path.join(ROOT, 'scripts', 'node3d.mjs')).href);
  const A = await import(pathToFileURL(path.join(ROOT, 'game', 'js', 'storyarc.js')).href);
  const S = await import(pathToFileURL(path.join(ROOT, 'game', 'js', 'storysteps.js')).href);
  const M = await import(pathToFileURL(path.join(ROOT, 'game', 'js', 'chaptermilestones.js')).href);
  const table = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'lib', 'playtime_table.json'), 'utf8')).rows;
  cache = { A, S, M, table };
  return cache;
}

// De fasen: opeenvolgende stappen van hetzelfde hoofdstuk in de live volgorde. Een stap zonder hoofdstuk hoort bij de vorige; een los stuk van
// één stap (een verplaatste stap) hoort bij de fase ervoor, zodat elke fase een echt stuk is dat één run kan spelen.
export function segmenten(STEPS, chapterOf) {
  const segs = [];
  let cur = null;
  for (const s of STEPS) {
    const ch = chapterOf(s.id) ?? (cur ? cur.ch : 1);
    if (!cur || cur.ch !== ch) { cur = { ch, ids: [] }; segs.push(cur); }
    cur.ids.push(s.id);
  }
  const out = [];
  for (const g of segs) {
    if (g.ids.length === 1 && out.length) out[out.length - 1].ids.push(...g.ids);
    else out.push({ ch: g.ch, ids: [...g.ids] });
  }
  return out;
}

// Een fase in blokken van hooguit BLOK_MIN typische minuten (een stap is nooit gesplitst); een korte fase blijft één blok.
export function blokken(ids, table, blokMin = BLOK_MIN) {
  const out = []; let cur = [], som = 0;
  for (const id of ids) {
    const m = table[id] ? table[id].typ : 0;
    if (cur.length && som + m > blokMin) { out.push(cur); cur = []; som = 0; }
    cur.push(id); som += m;
  }
  if (cur.length) out.push(cur);
  return out;
}

export async function maakPlan({ snelheid = SNELHEID, blokMin = BLOK_MIN } = {}) {
  const { A, S, M, table } = await laad();
  const segs = segmenten(A.STEPS, S.chapterOf);
  const gezien = new Map();
  const fasen = [];
  for (const g of segs) {
    const k = (gezien.get(g.ch) || 0) + 1; gezien.set(g.ch, k);
    const basis = (g.ch === 'nazomer' ? 'Nazomer' : `H${g.ch}`) + (k > 1 ? String.fromCharCode(96 + k) : '');
    const delen = blokken(g.ids, table, blokMin);
    delen.forEach((ids, di) => {
      const naam = delen.length > 1 ? `${basis}.${di + 1}` : basis;
      const min = { typ: 0, max: 0, snel: 0 }; const zonder = [];
      for (const id of ids) { const r = table[id]; if (!r) { zonder.push(id); continue; } min.typ += r.typ; min.max += r.max; min.snel += r.min; }
      const maxGameS = Math.min(MAX_BUDGET_S, Math.max(MIN_BUDGET_S, Math.ceil(min.typ * MARGE_GAME) * 60));
      const maxWallS = Math.ceil(maxGameS / snelheid) + 900;   // de speeltijd door de versnelling plus een kwartier voor laden en wachten
      const mijlpaal = typeof g.ch === 'number' ? M.milestoneOf(g.ch) : null;
      const missies = ids.filter((id) => (A.STEPS.find((q) => q.id === id) || {}).kind === 'mission');
      const verhaalSuite = missies.length > 0 && missies.every((id) => VERHAAL_SUITE.includes(id));
      fasen.push({
        fase: naam, hoofdstuk: g.ch, blok: di + 1, blokken: delen.length, eerste: ids[0], laatste: ids.at(-1), stappen: ids.length, missies,
        minuten: { snel: Math.round(min.snel), typisch: Math.round(min.typ), traag: Math.round(min.max) }, zonderDuur: zonder,
        mijlpaal: mijlpaal && ids.includes(mijlpaal.step) ? { stap: mijlpaal.step, tekst: mijlpaal.text } : null,
        budget: { maxGameS, maxWallS, begrensd: min.typ * MARGE_GAME * 60 > MAX_BUDGET_S },
        samen: {
          suite: verhaalSuite ? 'verhaal' : null, gasten: 1,
          dekking: verhaalSuite ? `de testbank-suite 'verhaal' (host + 1 gast) speelt ${VERHAAL_SUITE[0]} tot en met ${VERHAAL_SUITE.at(-1)}` : 'nog geen testbank-suite voor dit blok: de Samen-variant is een opzet (zie controle)',
          controle: ['de gast loopt zijn eigen stap, zonder de host (voortgang per speler, #429)', 'de beloning van een stap gaat naar elke speler apart, nooit dubbel', 'valt de gast weg en sluit hij later aan, dan staat hij op zijn eigen stap en niet op die van de host'],
        },
      });
    });
  }
  return fasen;
}

// Het commando van één fase (puur: een lijst argumenten voor run.mjs, geen start). De eerste fase begint bij M00 zonder --from.
export function commando(f, { out = null, snelheid = SNELHEID, mens = false } = {}) {
  const dir = out || `.tmp-qa/doorloop/${f.fase.toLowerCase()}`;
  const a = ['node', 'scripts/bot/run.mjs', '--part=all', `--until=${f.laatste}`, `--max-game=${f.budget.maxGameS}`, `--max-wall=${f.budget.maxWallS}`, `--speed=${snelheid}`, '--seed=1', '--shots=60', `--out=${dir}`];
  if (f.eerste !== 'M00') a.splice(3, 0, `--from=${f.eerste}`);
  if (mens) a.push('--mens');
  return a;
}

// Een echte run naast de tabel: de speeltijd per stap uit events.jsonl (regels met { t, stap }) tegenover de typische minuten. Geeft per stap
// { id, tabel, gemeten, factor } en een totaal; de eerste vergelijking van de tabel met een echte doorloop (gat 9 van de speelduurmeting).
export function vergelijk(fase, events, table) {
  const eerste = new Map();
  let laatste = 0;
  for (const e of events) { if (typeof e.t !== 'number') continue; laatste = Math.max(laatste, e.t); const id = e.stap || e.step; if (id && !eerste.has(id)) eerste.set(id, e.t); }
  const ids = [...eerste.keys()];
  const rijen = ids.map((id, i) => {
    const van = eerste.get(id), tot = i + 1 < ids.length ? eerste.get(ids[i + 1]) : laatste;
    const gemeten = Math.max(0, (tot - van) / 60);
    const r = table[id];
    return { id, tabel: r ? r.typ : null, gemeten: Math.round(gemeten * 10) / 10, factor: r && r.typ ? Math.round((gemeten / r.typ) * 100) / 100 : null };
  });
  const tabel = rijen.reduce((s, r) => s + (r.tabel || 0), 0), gemeten = rijen.reduce((s, r) => s + r.gemeten, 0);
  return { fase: fase.fase, rijen, totaal: { tabel: Math.round(tabel), gemeten: Math.round(gemeten), factor: tabel ? Math.round((gemeten / tabel) * 100) / 100 : null } };
}

// De vlaggen die run.mjs in zijn kop noemt (--naam of --naam=waarde), om het commando tegen te toetsen.
export function bekendeVlaggen() {
  const kop = fs.readFileSync(path.join(HERE, 'run.mjs'), 'utf8').split('\n').slice(0, 60).join('\n');
  return new Set([...kop.matchAll(/--([a-z][a-z-]*)/g)].map((m) => m[1]));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (k) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
  const plan = await maakPlan();
  const kies = arg('fase') ? plan.filter((f) => f.fase.toLowerCase() === arg('fase').toLowerCase()) : plan;
  if (process.argv.includes('--json')) console.log(JSON.stringify(kies, null, 1));
  else if (arg('uitslag') && kies.length === 1) {
    const { table } = await laad();
    const ev = fs.readFileSync(arg('uitslag'), 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (e) { return {}; } });
    console.log(JSON.stringify(vergelijk(kies[0], ev, table), null, 1));
  } else {
    console.log('| Fase | Van | Tot | Stappen | Minuten (snel / typisch / traag) | Budget (speel / muur) | Samen |');
    console.log('|---|---|---|---|---|---|---|');
    for (const f of kies) console.log(`| ${f.fase} | ${f.eerste} | ${f.laatste} | ${f.stappen} | ${f.minuten.snel} / ${f.minuten.typisch} / ${f.minuten.traag} | ${f.budget.maxGameS} s / ${f.budget.maxWallS} s | ${f.samen.suite || 'geen suite'} |`);
    if (kies.length === 1) { console.log(''); console.log(commando(kies[0]).join(' ')); console.log(kies[0].samen.dekking); }
    else console.log(`\n${plan.length} fasen, typisch ${Math.round(plan.reduce((s, f) => s + f.minuten.typisch, 0) / 60)} uur in totaal (de tabel); commando per fase: --fase=<naam>`);
  }
}
