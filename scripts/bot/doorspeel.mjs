// Doorspeelrapport (28-11): maakt uit de events.jsonl van een Spelbot-run (run.mjs --mode=story --part=all) een tabel per
// verhaalstap: bereikt ja/nee, tijd, vastlopers, onbereikbare doelen, scenes, NaN-waarschuwingen en consolefouten, plus
// één HTML-pagina met screenshots op de sleutelmomenten.
//   node scripts/bot/doorspeel.mjs --run=<map> [--run=<map2>] [--out=<map>] [--label=<naam>]
// De pure kern (analyseer, sleutelmomenten) is los te testen (scripts/doorspeel_test.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

export function leesEvents(file) {
  return fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}

const NAN_RE = /\bNaN\b|non-finite|not finite/i;
const FOUT_RE = /TypeError|ReferenceError|RangeError|SyntaxError|is not a function|Cannot read|Uncaught|Failed to (load|fetch)|404/i;

// De events in vakjes per stap. Een stap begint bij step:begin en loopt tot step:end of het volgende begin.
export function analyseer(events, { plan = [], hoofdstuk = () => null } = {}) {
  const stappen = new Map();
  let huidig = null;
  const nieuw = (id, e) => ({ id, ch: hoofdstuk(id), label: e.label || '', beginT: e.t, eindT: null, uitkomst: null, wall: null, dist: null,
    cheats: [], vast: [], opgegeven: [], timeouts: [], scenes: 0, sceneS: 0, doelen: 0, onbereikbaar: [], ontbreekt: [], nan: [], fouten: [], overig: [] });
  for (const e of events) {
    if (e.type === 'step' && e.event === 'begin') {
      if (huidig && huidig.eindT == null) { huidig.eindT = e.t; huidig.uitkomst = huidig.uitkomst || 'afgebroken-door-volgende'; }
      huidig = stappen.get(e.id) || nieuw(e.id, e);
      if (stappen.has(e.id)) huidig.herstart = (huidig.herstart || 0) + 1;
      stappen.set(e.id, huidig);
      continue;
    }
    if (e.type === 'step' && e.event === 'end') {
      const s = stappen.get(e.id) || nieuw(e.id, e);
      stappen.set(e.id, s);
      s.eindT = e.t; s.uitkomst = e.outcome; s.wall = e.wall; s.dist = e.dist; s.scenes = Math.max(s.scenes, e.cineN || 0);
      s.maxQuiet = e.maxQuiet;
      if (huidig === s) huidig = null;
      continue;
    }
    const s = huidig;
    if (e.type === 'console') {
      const msg = String(e.msg || e.text || '');
      const rec = { t: e.t, level: e.level, msg: msg.slice(0, 240) };
      if (NAN_RE.test(msg)) (s ? s.nan : (stappen.__los = stappen.__los || { nan: [], fouten: [] }).nan).push(rec);
      else if (e.level === 'error' || e.level === 3 || FOUT_RE.test(msg)) (s ? s.fouten : (stappen.__los = stappen.__los || { nan: [], fouten: [] }).fouten).push(rec);
      continue;
    }
    if (!s) continue;
    if (e.type === 'cheat') s.cheats.push({ t: e.t, rung: e.rung, ok: e.ok, why: e.why });
    else if (e.type === 'stuck') {
      s.vast.push({ t: e.t, x: e.x, y: e.y, idleFor: e.idleFor, goalDist: e.goalDist, rung: e.rung, doel: e.doel });
      if (e.goalDist != null && e.goalDist > 8 && e.idleFor > 20) s.onbereikbaar.push({ t: e.t, x: Math.round(e.x), y: Math.round(e.y), goalDist: Math.round(e.goalDist), doel: e.doel && { x: Math.round(e.doel.x), y: Math.round(e.doel.y) } });
    } else if (e.type === 'opgegeven') s.opgegeven.push({ t: e.t, reden: e.reden });
    else if (e.type === 'timeout') s.timeouts.push({ t: e.t, what: e.what, goalDist: e.goalDist });
    else if (e.type === 'cine') { s.sceneS += e.dur || 0; }
    else if (e.type === 'doel') s.doelen++;
    else if (e.type === 'routefout' || e.type === 'lusfout' || e.type === 'oog-fout') s.fouten.push({ t: e.t, msg: `${e.type}: ${e.msg || ''}`.slice(0, 240) });
    else if (e.type === 'gezocht' || e.type === 'keuze-onzichtbaar') s.ontbreekt.push({ t: e.t, type: e.type, ...e });
  }
  const einde = events.filter((e) => e.type === 'einde').slice(-1)[0] || null;
  const rijen = [];
  const ids = plan.length ? plan : [...stappen.keys()].filter((k) => k !== '__los');
  for (const id of ids) {
    const s = stappen.get(id);
    if (!s) { rijen.push({ id, ch: hoofdstuk(id), bereikt: false, status: 'niet bereikt' }); continue; }
    const klaar = s.uitkomst === 'klaar';
    const cheat = s.cheats.length;
    const status = !klaar ? (s.uitkomst === 'afgebroken-door-volgende' ? 'verlaten' : s.uitkomst || 'open') : cheat ? 'klaar met cheat' : s.vast.length ? 'klaar na vastlopen' : 'klaar';
    rijen.push({ ...s, bereikt: true, klaar, status, speltijdS: s.eindT != null ? Math.round(s.eindT - s.beginT) : null });
  }
  return { rijen, einde, los: stappen.__los || { nan: [], fouten: [] } };
}

// De sleutelmomenten: elke hoofdstukwissel (eerste stap van het hoofdstuk), de slotscène, Oudwoude en de aftiteling.
export function sleutelMomenten(rijen) {
  const uit = [];
  let vorig = null;
  for (const r of rijen) {
    if (!r.bereikt) continue;
    if (r.ch !== vorig) { uit.push({ id: r.id, soort: `Hoofdstuk ${r.ch}`, shot: `shots-${r.id}-begin.png` }); vorig = r.ch; }
  }
  for (const [id, soort] of [['M26', 'Slotscène (Ontzet)'], ['F5', 'Stille scène'], ['h16-oudwoude', 'Oudwoude'], ['E', 'Aftiteling']]) {
    const r = rijen.find((x) => x.id === id);
    if (r && r.bereikt) { uit.push({ id, soort, shot: `shots-${id}-begin.png` }); uit.push({ id, soort: `${soort} (eind)`, shot: `shots-${id}-eind.png`, optioneel: true }); }
  }
  return uit;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mm = (s) => (s == null ? '-' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`);

export function tabelMd(rijen) {
  const kop = '| Stap | Hfst | Status | Speltijd | Vast | Cheat | Scènes | NaN | Fouten | Onbereikbaar |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |';
  const regels = rijen.map((r) => r.bereikt
    ? `| ${r.id} | ${r.ch} | ${r.status} | ${mm(r.speltijdS)} | ${r.vast.length} | ${r.cheats.length} | ${r.scenes} | ${r.nan.length} | ${r.fouten.length} | ${r.onbereikbaar.length} |`
    : `| ${r.id} | ${r.ch} | niet bereikt | - | - | - | - | - | - | - |`);
  return [kop, ...regels].join('\n');
}

export function samenvatting(a) {
  const r = a.rijen;
  const per = {};
  for (const x of r) { const k = x.ch; per[k] = per[k] || { n: 0, klaar: 0, cheat: 0, vast: 0 }; per[k].n++; if (x.klaar) per[k].klaar++; if (x.cheats && x.cheats.length) per[k].cheat++; if (x.vast && x.vast.length) per[k].vast++; }
  return { stappen: r.length, bereikt: r.filter((x) => x.bereikt).length, klaar: r.filter((x) => x.klaar).length, metCheat: r.filter((x) => x.cheats && x.cheats.length).length, perHoofdstuk: per };
}

export function htmlPagina({ titel, runs }) {
  const delen = [`<!doctype html><meta charset="utf-8"><title>${esc(titel)}</title><style>body{font:14px system-ui;margin:20px;background:#111;color:#eee}h1,h2{font-weight:600}table{border-collapse:collapse}td,th{border:1px solid #444;padding:3px 7px}.ok{color:#8f8}.bad{color:#f88}.mid{color:#fd8}figure{display:inline-block;margin:6px;width:420px;vertical-align:top}figure img{width:420px;border:1px solid #555}figcaption{font-size:12px}</style><h1>${esc(titel)}</h1>`];
  for (const run of runs) {
    delen.push(`<h2>${esc(run.label)}</h2><p>${esc(run.kort)}</p><div>`);
    for (const m of run.momenten) delen.push(`<figure><img loading="lazy" src="${esc(m.src)}" alt=""><figcaption>${esc(m.soort)} (${esc(m.id)})</figcaption></figure>`);
    delen.push('</div><table><tr><th>Stap<th>Hfst<th>Status<th>Speltijd<th>Vast<th>Cheat<th>Scènes<th>NaN<th>Fouten<th>Onbereikbaar</tr>');
    for (const r of run.rijen) {
      const k = !r.bereikt ? 'bad' : r.status === 'klaar' ? 'ok' : r.klaar ? 'mid' : 'bad';
      delen.push(r.bereikt ? `<tr><td>${esc(r.id)}<td>${r.ch}<td class="${k}">${esc(r.status)}<td>${mm(r.speltijdS)}<td>${r.vast.length}<td>${r.cheats.length}<td>${r.scenes}<td>${r.nan.length}<td>${r.fouten.length}<td>${r.onbereikbaar.length}</tr>` : `<tr><td>${esc(r.id)}<td>${r.ch}<td class="bad">niet bereikt<td colspan=7></tr>`);
    }
    delen.push('</table>');
  }
  return delen.join('\n');
}

// ---- opdrachtregel
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const argv = process.argv.slice(2);
  const runs = argv.filter((a) => a.startsWith('--run=')).map((a) => path.resolve(a.slice(6)));
  const out = path.resolve((argv.find((a) => a.startsWith('--out=')) || '--out=.scr/doorspeel-28-11').slice(6));
  const ROOT = path.resolve(HERE, '..', '..');
  const SS = await import(pathToFileURL(path.join(ROOT, 'game', 'js', 'storysteps.js')).href);
  const ARC = await import(pathToFileURL(path.join(ROOT, 'game', 'js', 'storyarc_nieuw.js')).href);
  const plan = ARC.STEPS.map((s) => s.id);
  const hoofdstuk = (id) => SS.chapterOf(id);
  fs.mkdirSync(out, { recursive: true });
  const pagina = [];
  for (const dir of runs) {
    const naam = path.basename(dir);
    const a = analyseer(leesEvents(path.join(dir, 'events.jsonl')), { plan, hoofdstuk });
    const sam = samenvatting(a);
    fs.writeFileSync(path.join(out, `${naam}.json`), JSON.stringify({ samenvatting: sam, einde: a.einde, los: a.los, rijen: a.rijen }, null, 1));
    fs.writeFileSync(path.join(out, `${naam}.md`), `# ${naam}\n\n${JSON.stringify(sam)}\n\n${tabelMd(a.rijen)}\n`);
    const momenten = sleutelMomenten(a.rijen).filter((m) => fs.existsSync(path.join(dir, m.shot))).map((m) => ({ ...m, src: `${naam}/${m.shot}` }));
    fs.mkdirSync(path.join(out, naam), { recursive: true });
    for (const m of momenten) fs.copyFileSync(path.join(dir, m.shot), path.join(out, m.src));
    pagina.push({ label: naam, kort: `${sam.klaar}/${sam.stappen} stappen klaar, ${sam.bereikt} bereikt, ${sam.metCheat} met cheat`, momenten, rijen: a.rijen });
    console.log(naam, JSON.stringify(sam));
  }
  fs.writeFileSync(path.join(out, 'index.html'), htmlPagina({ titel: 'Doorspeeltest 28-11: het hele verhaal', runs: pagina }));
  console.log(`geschreven: ${path.join(out, 'index.html')}`);
}
