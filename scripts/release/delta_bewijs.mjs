// Fasen overslaan op bewijs (ADR 0072): een groene uitslag op een eerdere commit mag worden overgenomen als het verschil
// tussen die commit en HEAD geen bestand bevat dat de fase of de beeldeenheid raakt. Alles hier is puur of krijgt zijn I/O
// ingespoten (git, bestandssysteem), zodat de afhankelijkheidslogica zonder Electron, wereld of netwerk te testen is.
//
// De regels, in volgorde van strengheid:
//   1. Het bewijs is een PASS die de gate zelf maakte (map `fase-bewijs`, buiten git), op een voorouder van HEAD.
//   2. Het verschil basis..HEAD bevat geen bestand dat de fase raakt. Wat niet als neutraal of eigen staat in
//      scripts/release/fase-afhankelijkheid.json geldt als "raakt alles": een onbekend bestand maakt de gate trager, nooit losser.
//   3. De omgeving klopt: dezelfde wereld (vingerafdruk van het gebouwde bestandsnet, want die staat niet in git), voor perf en
//      beeld dezelfde machine, voor perf bovendien een meting op een stille machine (ADR 0072, perf_preflight) en niet te oud.
//   4. Het rapport noemt de basis (`bewijs: {soort: 'delta', commit}`); `--verify` rekent het verschil opnieuw na.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { FASE_PATRONEN } from './stages.mjs';
import { isVolledigeSha } from './ci_evidence.mjs';

export const FASE_BEWIJS_SCHEMA = 1;
const norm = (f) => String(f).replace(/\\/g, '/').replace(/^\.\//, '');
const rx = (l) => (Array.isArray(l) ? l : []).map((s) => new RegExp(s));
const sha1 = (s) => crypto.createHash('sha1').update(s).digest('hex');

// ---------------------------------------------------------------- afhankelijkheidsdata

/** Maak van de JSON (fase-afhankelijkheid.json) bruikbare reguliere expressies. */
export function compileerAfh(j) {
  const f = (j && j.fasen) || {};
  const v = (j && j.visueel) || {};
  const fase = (n) => ({ extra: rx(f[n] && f[n].extra), maxLeeftijdDagen: Number(f[n] && f[n].maxLeeftijdDagen) || 30, machine: Boolean(f[n] && f[n].machine) });
  return {
    gate: rx(j && j.gate),
    neutraal: rx(j && j.neutraal),
    fasen: { world: fase('world'), perf: fase('perf') },
    visueel: {
      maxLeeftijdDagen: Number(v.maxLeeftijdDagen) || 30,
      machine: v.machine !== false,
      basis: Array.isArray(v.basis) ? v.basis.slice() : [],
      neutraal: rx(v.neutraal),
      kern: rx(v.kern),
      eenheden: Object.fromEntries(Object.entries(v.eenheden || {}).map(([k, e]) => [k, { set: e.set, groep: e.groep || null, eigen: rx(e.eigen) }])),
    },
  };
}

/** Welke van de bestanden raken de fase (world of perf)? De patronen van het planstelsel plus de aanvullingen en de gate zelf. */
export function raaktFase(afh, fase, bestanden) {
  const pats = [...(FASE_PATRONEN[fase] || []), ...(afh.fasen[fase] ? afh.fasen[fase].extra : []), ...afh.gate];
  return [...new Set((bestanden || []).map(norm))].filter((f) => pats.some((re) => re.test(f)));
}

/**
 * Welke beeldeenheden raakt een lijst bestanden? Voorrang: neutraal (docs, tests) > de gate zelf (alles) > neutraal voor beeld
 * (audio) > eigen aan een eenheid > kern (alles) > niet visueel (genegeerd).
 * @returns {{perEenheid: Record<string,string[]>, algemeen: string[], genegeerd: number}}
 */
export function raaktBeeld(afh, bestanden) {
  const v = afh.visueel;
  const perEenheid = Object.fromEntries(Object.keys(v.eenheden).map((k) => [k, []]));
  const algemeen = [];
  let genegeerd = 0;
  for (const f of new Set((bestanden || []).map(norm))) {
    if (afh.neutraal.some((re) => re.test(f))) { genegeerd++; continue; }
    if (afh.gate.some((re) => re.test(f))) { algemeen.push(f); continue; }
    if (v.neutraal.some((re) => re.test(f))) { genegeerd++; continue; }
    const eigen = Object.entries(v.eenheden).filter(([, e]) => e.eigen.some((re) => re.test(f))).map(([k]) => k);
    if (eigen.length) { for (const k of eigen) perEenheid[k].push(f); continue; }
    if (v.kern.some((re) => re.test(f))) { algemeen.push(f); continue; }
    genegeerd++;
  }
  return { perEenheid, algemeen, genegeerd };
}

/** De beeldeenheden voor de sets die de gate draait; een set zonder eenheid in de data wordt een eigen eenheid die altijd bij "alles" hoort. */
export function beeldEenheden(afh, setNamen) {
  const sets = new Set(setNamen);
  const uit = Object.entries(afh.visueel.eenheden).filter(([, e]) => sets.has(e.set)).map(([k, e]) => ({ key: k, set: e.set, groep: e.groep }));
  const gedekt = new Set(uit.map((e) => e.set));
  for (const s of setNamen) if (!gedekt.has(s)) uit.push({ key: `visual/${s}`, set: s, groep: null, impliciet: true });
  return uit;
}

// ---------------------------------------------------------------- bewijs kiezen

/**
 * Zoek bewijs voor één eenheid. `bewijzen` zijn de records uit de map fase-bewijs (nieuwste eerst wordt hier zelf gekozen).
 * @param {object} o
 * @returns {{ok: boolean, basis?: string, uitslag?: object, bestanden?: number, reden: string, afgewezen: string[]}}
 */
export function zoekHergebruik({ eenheid, bewijzen, head, isVoorouder, bestandenTussen, raakt, nu = Date.now(), maxLeeftijdDagen = 30, machine = null, wereld = null, machineEis = false, wereldEis = true, eisRust = false }) {
  const afgewezen = [];
  const lijst = (Array.isArray(bewijzen) ? bewijzen : [])
    .filter((b) => b && b.eenheden && b.eenheden[eenheid] && b.eenheden[eenheid].status === 'PASS' && b.eenheden[eenheid].code === 0)
    .sort((a, b) => String(b.gestart || '').localeCompare(String(a.gestart || '')))
    .slice(0, 15);
  if (!lijst.length) return { ok: false, reden: 'geen groen bewijs van een eerdere commit', afgewezen };
  for (const b of lijst) {
    const kort = String(b.commit).slice(0, 10);
    const u = b.eenheden[eenheid];
    if (!isVolledigeSha(b.commit)) { afgewezen.push(`${kort}: geen volledige SHA`); continue; }
    const leeftijd = (nu - Date.parse(b.gestart)) / 864e5;
    if (!(leeftijd <= maxLeeftijdDagen)) { afgewezen.push(`${kort}: ${Number.isFinite(leeftijd) ? Math.floor(leeftijd) : '?'} dagen oud (max ${maxLeeftijdDagen})`); continue; }
    if (wereldEis && (!wereld || !b.omgeving || b.omgeving.wereld !== wereld)) { afgewezen.push(`${kort}: andere of onbekende wereld`); continue; }
    if (machineEis && (!machine || !b.omgeving || b.omgeving.machine !== machine)) { afgewezen.push(`${kort}: gemeten op een andere machine`); continue; }
    if (eisRust && u.rust !== true) { afgewezen.push(`${kort}: niet gemeten met de stille-machine-controle`); continue; }
    let bestanden = [];
    if (b.commit !== head) {
      if (!isVoorouder(b.commit, head)) { afgewezen.push(`${kort}: geen voorouder van HEAD`); continue; }
      const files = bestandenTussen(b.commit, head);
      if (!files) { afgewezen.push(`${kort}: verschil met HEAD niet te bepalen`); continue; }
      const geraakt = raakt(files);
      if (geraakt.length) { afgewezen.push(`${kort}: ${geraakt.length} geraakt bestand(en) sinds toen, o.a. ${geraakt.slice(0, 2).join(', ')}`); continue; }
      bestanden = files;
    }
    return { ok: true, basis: b.commit, uitslag: u, bestanden: bestanden.length, reden: `bewijs van ${kort} (${b.gestart || '?'}), ${bestanden.length} bestand(en) verschil, geen ervan raakt de fase`, afgewezen };
  }
  return { ok: false, reden: afgewezen.slice(0, 3).join('; '), afgewezen };
}

/** De stage-uitslag van een hergebruikte eenheid, met de basis erin zodat `--verify` hem kan narekenen. */
export function deltaStage(uitslag, { basis, head, bestanden, fase, eenheid }) {
  return {
    ...uitslag,
    secs: 0,
    detail: `hergebruikt van ${String(basis).slice(0, 10)}: ${uitslag.detail || 'groen'}`,
    bewijs: { soort: 'delta', commit: basis, gecontroleerdOp: head, bestanden, fase, eenheid },
  };
}

/**
 * Het plan van wat draait en wat wordt hergebruikt, per fase en per beeldeenheid.
 * @param {object} o
 * @param {object} o.afh compileerAfh(...)
 * @param {string[]} o.teDraaien fasen die het planstelsel nodig vindt
 * @param {string} o.head
 * @param {object[]} o.bewijzen records van fase-bewijs
 * @param {(a:string,b:string)=>boolean} o.isVoorouder
 * @param {(a:string,b:string)=>string[]|null} o.bestandenTussen
 * @param {{machine?: string, wereld?: string}} o.omgeving
 * @param {string[]} [o.beeldSets] de sets uit visual-sets.json
 * @param {string[]} [o.geforceerd] fasen of eenheden die hoe dan ook draaien ('alles' voor alles)
 * @param {boolean} [o.uit] hergebruik uitgezet (--geen-delta)
 */
export function planDelta({ afh, teDraaien, head, bewijzen, isVoorouder, bestandenTussen, omgeving = {}, beeldSets = [], geforceerd = [], uit = false, nu = Date.now() }) {
  const force = new Set(geforceerd);
  const kies = (forceNamen, eenheid, raakt, opts) => {
    if (uit) return { actie: 'draai', reden: 'hergebruik staat uit (--geen-delta)' };
    if (force.has('alles') || forceNamen.some((n) => force.has(n))) return { actie: 'draai', reden: 'geforceerd' };
    const r = zoekHergebruik({ eenheid, bewijzen, head, isVoorouder, bestandenTussen, raakt, nu, machine: omgeving.machine, wereld: omgeving.wereld, ...opts });
    return r.ok ? { actie: 'hergebruik', reden: r.reden, basis: r.basis, uitslag: r.uitslag, bestanden: r.bestanden } : { actie: 'draai', reden: r.reden };
  };
  const fasen = {};
  for (const fase of ['world', 'perf']) {
    if (!teDraaien.includes(fase)) continue;
    const cfg = afh.fasen[fase];
    fasen[fase] = kies([fase], fase, (files) => raaktFase(afh, fase, files), { maxLeeftijdDagen: cfg.maxLeeftijdDagen, machineEis: cfg.machine, wereldEis: true, eisRust: fase === 'perf' });
  }
  if (teDraaien.includes('visual')) {
    const eenheden = {};
    const v = afh.visueel;
    for (const e of beeldEenheden(afh, beeldSets)) {
      if (force.has('alles') || force.has('visual') || force.has(e.key)) { eenheden[e.key] = { actie: 'draai', reden: 'geforceerd' }; continue; }
      if (v.basis.includes(e.key)) { eenheden[e.key] = { actie: 'draai', reden: 'vaste basisset' }; continue; }
      if (e.impliciet) { eenheden[e.key] = { actie: 'draai', reden: 'set zonder afhankelijkheidsdata: draait altijd' }; continue; }
      eenheden[e.key] = kies([], e.key, (files) => { const r = raaktBeeld(afh, files); return [...r.algemeen, ...(r.perEenheid[e.key] || [])]; }, { maxLeeftijdDagen: v.maxLeeftijdDagen, machineEis: v.machine, wereldEis: true });
    }
    fasen.visual = { eenheden, draai: Object.keys(eenheden).filter((k) => eenheden[k].actie === 'draai'), hergebruik: Object.keys(eenheden).filter((k) => eenheden[k].actie === 'hergebruik') };
    fasen.visual.actie = fasen.visual.draai.length ? 'draai' : 'hergebruik';
  }
  return { fasen };
}

// ---------------------------------------------------------------- narekenen bij --verify

/**
 * Keur de delta-bewijzen in een gate-rapport: elk moet verwijzen naar een voorouder van de rapportcommit, met een verschil dat de fase of eenheid niet raakt.
 * @returns {string[]} problemen (leeg = in orde)
 */
export function controleerDeltaBewijzen(gate, { afh, isVoorouder, bestandenTussen }) {
  const problemen = [];
  const commit = gate && gate.commit;
  for (const [fase, u] of Object.entries((gate && gate.stages) || {})) {
    if (!u) continue;
    const lijst = [];
    if (u.bewijs && u.bewijs.soort === 'delta') lijst.push({ key: fase, b: u.bewijs });
    for (const [key, e] of Object.entries(u.eenheden || {})) if (e && e.bewijs && e.bewijs.soort === 'delta') lijst.push({ key, b: e.bewijs });
    for (const { key, b } of lijst) {
      const naam = `fase ${fase}${key !== fase ? ` (${key})` : ''}`;
      if (!isVolledigeSha(b.commit)) { problemen.push(`${naam}: het delta-bewijs noemt geen volledige SHA`); continue; }
      if (b.commit !== commit && !isVoorouder(b.commit, commit)) { problemen.push(`${naam}: het bewijs (${b.commit.slice(0, 10)}) is geen voorouder van de gatecommit`); continue; }
      const files = b.commit === commit ? [] : bestandenTussen(b.commit, commit);
      if (!files) { problemen.push(`${naam}: het verschil ${b.commit.slice(0, 10)}..${String(commit).slice(0, 10)} is niet na te rekenen (geen volledige geschiedenis?)`); continue; }
      let geraakt;
      if (fase === 'visual') { const r = raaktBeeld(afh, files); geraakt = [...r.algemeen, ...(r.perEenheid[key] || [])]; }
      else geraakt = raaktFase(afh, fase, files);
      if (geraakt.length) problemen.push(`${naam}: het bewijs van ${b.commit.slice(0, 10)} is niet geldig, ${geraakt.length} geraakt bestand(en) sindsdien (${geraakt.slice(0, 3).join(', ')})`);
    }
  }
  return problemen;
}

// ---------------------------------------------------------------- bewijs bewaren (map fase-bewijs, buiten git)

export const faseBewijsPad = (map, sha) => path.join(map, `${sha}.json`);

/** Voeg uitslagen toe aan het bewijs van deze commit (lezen, samenvoegen, schrijven). Alleen PASS-uitslagen horen erin. */
export function schrijfFaseBewijs(map, { commit, from, omgeving, eenheden, gestart = new Date().toISOString() }) {
  if (!isVolledigeSha(commit)) throw new Error('fase-bewijs zonder volledige SHA');
  const pad = faseBewijsPad(map, commit);
  let rec = leesFaseBewijs(map, commit);
  if (!rec) rec = { schema: FASE_BEWIJS_SCHEMA, soort: 'fase-bewijs', commit, gestart, from: from || null, omgeving: omgeving || {}, eenheden: {} };
  // De omgeving is van de meting: een andere wereld of machine dan het bestaande record krijgt een nieuw record niet; die eenheden worden dan afgewezen.
  const schoon = {};
  for (const [k, u] of Object.entries(eenheden || {})) {
    if (!u || u.status !== 'PASS' || u.code !== 0) continue;
    schoon[k] = JSON.parse(JSON.stringify(u, (key, v) => (key === 'log' || key === 'gate' || key === 'bewijs' ? undefined : v)));
    schoon[k].gemeten = gestart;
  }
  if (!Object.keys(schoon).length) return null;
  if (rec.omgeving && omgeving && (rec.omgeving.wereld !== omgeving.wereld || rec.omgeving.machine !== omgeving.machine)) {
    rec = { schema: FASE_BEWIJS_SCHEMA, soort: 'fase-bewijs', commit, gestart, from: from || null, omgeving: omgeving || {}, eenheden: {} };
  }
  rec.eenheden = { ...rec.eenheden, ...schoon };
  rec.gestart = gestart;
  fs.mkdirSync(map, { recursive: true });
  fs.writeFileSync(pad, JSON.stringify(rec, null, 1) + '\n');
  return pad;
}

export function leesFaseBewijs(map, sha) {
  if (!isVolledigeSha(sha)) return null;
  try {
    const rec = JSON.parse(fs.readFileSync(faseBewijsPad(map, sha), 'utf8'));
    return rec && rec.schema === FASE_BEWIJS_SCHEMA && rec.soort === 'fase-bewijs' && rec.commit === sha ? rec : null;
  } catch { return null; }
}

/** Alle bewijsrecords in de map, nieuwste eerst (maximaal `max`). */
export function leesAlleFaseBewijzen(map, max = 200) {
  let namen = [];
  try { namen = fs.readdirSync(map).filter((n) => /^[0-9a-f]{40}\.json$/.test(n)); } catch { return []; }
  const recs = namen.map((n) => leesFaseBewijs(map, n.slice(0, 40))).filter(Boolean);
  return recs.sort((a, b) => String(b.gestart || '').localeCompare(String(a.gestart || ''))).slice(0, max);
}

// ---------------------------------------------------------------- hervatten (--resume)

export const checkpointPad = (outDir, fase) => path.join(outDir, 'fasen', `${fase}.json`);

/** Schrijf een fase weg zodra hij klaar is, zodat een crash of onderbreking geen groene fase kost. */
export function schrijfCheckpoint(outDir, { fase, commit, from, stage }) {
  fs.mkdirSync(path.join(outDir, 'fasen'), { recursive: true });
  const schoon = JSON.parse(JSON.stringify(stage, (k, v) => (k === 'log' || k === 'gate' ? undefined : v)));
  fs.writeFileSync(checkpointPad(outDir, fase), JSON.stringify({ schema: 1, fase, commit, from: from || null, voltooid: new Date().toISOString(), stage: schoon }, null, 1) + '\n');
}

/**
 * Welke fasen uit de checkpoints van een eerdere run mogen worden overgenomen? Alleen een PASS op dezelfde commit en dezelfde
 * `--from`; de review is nooit te hervatten (die hoort bij de uiteindelijke commit en het reviewverslag).
 * @param {string} outDir
 * @param {{commit: string, from?: string, fasen: string[]}} o
 * @returns {{stages: Record<string,object>, afgewezen: string[]}}
 */
export function kiesResume(outDir, { commit, from, fasen }) {
  const stages = {};
  const afgewezen = [];
  for (const fase of fasen) {
    if (fase === 'review') continue;
    let c;
    try { c = JSON.parse(fs.readFileSync(checkpointPad(outDir, fase), 'utf8')); } catch { continue; }
    if (!c || c.fase !== fase || !c.stage) { afgewezen.push(`${fase}: onleesbaar checkpoint`); continue; }
    if (c.commit !== commit) { afgewezen.push(`${fase}: checkpoint is van ${String(c.commit).slice(0, 10)}`); continue; }
    if ((c.from || '') !== (from || '')) { afgewezen.push(`${fase}: checkpoint is sinds ${c.from || '(geen)'}, nu ${from || '(geen)'}`); continue; }
    if (c.stage.status !== 'PASS' || c.stage.code !== 0) { afgewezen.push(`${fase}: was ${c.stage.status}`); continue; }
    stages[fase] = { ...c.stage, secs: 0, detail: `hervat: ${c.stage.detail || 'groen'} (gedaan ${c.voltooid})`, bewijs: c.stage.bewijs && c.stage.bewijs.soort === 'delta' ? c.stage.bewijs : { soort: 'resume', commit, voltooid: c.voltooid } };
  }
  return { stages, afgewezen };
}

// ---------------------------------------------------------------- omgeving (machine en wereld)

/** Een stabiele sleutel van deze machine (host, processor, geheugen): perf en beeld gelden alleen op dezelfde machine. */
export function machineSleutel({ host = os.hostname(), cpus = os.cpus(), mem = os.totalmem() } = {}) {
  return sha1([host, cpus[0] ? cpus[0].model : '', cpus.length, Math.round(mem / 2 ** 30)].join('|')).slice(0, 16);
}

/**
 * Een vingerafdruk van de gebouwde wereld: paden en groottes (geen inhoud, geen tijden), zodat een nieuwe bouw of een
 * ander tegelbestand een andere sleutel geeft. null als de map ontbreekt of te groot is om snel te lezen.
 */
export function wereldVingerafdruk(dir, { maxBestanden = 400000 } = {}) {
  if (!dir) return null;
  const h = crypto.createHash('sha1');
  let n = 0;
  const loop = (d, rel) => {
    let items;
    try { items = fs.readdirSync(d, { withFileTypes: true }); } catch { return false; }
    items.sort((a, b) => (a.name < b.name ? -1 : 1));
    for (const e of items) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) { if (loop(path.join(d, e.name), r) === false) return false; continue; }
      if (++n > maxBestanden) return false;
      let size = 0;
      try { size = fs.statSync(path.join(d, e.name)).size; } catch { /* verdwenen tijdens het lezen */ }
      h.update(`${r}:${size}\n`);
    }
    return true;
  };
  if (!fs.existsSync(dir) || loop(dir, '') === false || n === 0) return null;
  return `${n}-${h.digest('hex').slice(0, 20)}`;
}

// ---------------------------------------------------------------- tijdschatting

// Standaardduren in minuten (0.71.0-gate: static 54 zonder en ca. 15 met CI-bewijs, world 90, perf ca. 75, beeld ca. 65).
export const STANDAARD_MIN = Object.freeze({
  static: 54, staticMetCi: 15, world: 90, perf: 75, review: 20,
  'visual/sweep': 25, 'visual/ui': 10, 'visual/readme': 5, 'visual/camerapunten': 10, 'visual/beeldregressie/eerste-set': 10, 'visual/beeldregressie/momenten': 8,
});

/**
 * Schat de duur van de run: static en world lopen tegelijk, perf en beeld één voor één, het reviewpakket loopt mee en de
 * review zelf valt (grotendeels) samen met perf en beeld. `historie` zijn eerder gemeten seconden per eenheid (optioneel).
 */
export function schatTijd({ teDraaien, delta, staticMetCi = false, historie = {} }) {
  const min = (k, d) => (Number.isFinite(historie[k]) && historie[k] > 0 ? Math.max(1, Math.round(historie[k] / 60)) : (STANDAARD_MIN[k] ?? d ?? 10));
  const per = {};
  const heeft = (f) => teDraaien.includes(f);
  if (heeft('static')) per.static = staticMetCi ? min('staticMetCi') : min('static');
  const fd = (delta && delta.fasen) || {};
  if (heeft('world')) per.world = fd.world && fd.world.actie === 'hergebruik' ? 0 : min('world');
  if (heeft('perf')) per.perf = fd.perf && fd.perf.actie === 'hergebruik' ? 0 : min('perf');
  if (heeft('visual')) {
    const e = fd.visual && fd.visual.eenheden;
    per.visual = e ? Object.keys(e).filter((k) => e[k].actie === 'draai').reduce((s, k) => s + min(k, 10), 0) : 65;
  }
  const parallel = Math.max(per.static || 0, per.world || 0);
  const exclusief = (per.perf || 0) + (per.visual || 0);
  const reviewRest = heeft('review') ? Math.max(0, min('review') - exclusief) : 0;
  return { per, parallelMin: parallel, exclusiefMin: exclusief, reviewRestMin: reviewRest, totaalMin: parallel + exclusief + reviewRest };
}
