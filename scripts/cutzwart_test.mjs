// Het zwart aan het begin van ELKE cutscene, puur doorgerekend met de echte laadwacht (cutsceneready.js ensureCutsceneReady + gateCounts) (#1460, F4b).
//   node scripts/cutzwart_test.mjs [--rapport=<md>]
// Per scène uit de catalogus (cutpreview.js buildCatalog): wat voor scène (buiten, kamerset, echte set), hoeveel gebieden het shotpad heeft en hoeveel
// harde sprongen, en vier toestanden van de wereld bij de start, met de tijdreeksen die de Electron-meting (scripts/qa/cutzwart.mjs) liet zien:
//   voorgeladen        alles staat er (de stap ervoor bereidde de scène voor)
//   ring bezig         voorgeladen, maar de detailring is nog bezig buiten de buurt: 120 gebouwen en 60 zware wegen verderop, 277 gebouwen
//                      vooruit-warm tot 200 m (gemeten bij de keuken en in Bourtange); de buurt zelf staat er
//   set-shaders        een kamerset (of echte set) die NIET voorbereid is: 16 nieuwe programma's (6 per beeld, 300 ms linken)
//   koud               net gesprongen: 3 tegels 1,5 s weg, 20 gebouwen in de buurt 2,5 s
// Telkens: hoe lang de klok stilstaat (stil), hoe lang het beeld zwart is (zwart), en of er een harde zwarte flits is (een duik van 0 ms, of terug
// voordat de duik af was). "Oud" is de poort van vóór F4b (alle gebouwen en wegen van de ring, geen vroege duik, geen minimum zwart).
// Doel (F4b): voorgeladen < 0,3 s stil en nooit zwart, en nergens een harde flits.
import { readFileSync, writeFileSync } from 'node:fs';
import { buildCatalog } from '../game/js/cutpreview.js';
import { ensureCutsceneReady, posesFromScene, gateCounts, START } from '../game/js/cutsceneready.js';
import { shotRegions, emptyCounts } from '../game/js/tileready.js';
import { jumpsFromScene } from '../game/js/cutscenewarm.js';
import { isRealSet } from '../game/js/realsets.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };
const arg = (k) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };

const KAMER = new Set(['keuken', 'kantoor', 'serverkamer', 'loket', 'omakeuken', 'kroeg', 'woonkamer', 'garage', 'kruitkelder']);
const kindOf = (def) => (!def || !def.set ? 'buiten' : isRealSet(def.set) ? 'echte set' : KAMER.has(def.set) ? 'kamerset' : 'buiten');

// de wereld bij de start, als functie van de tijd (ms) en of het beeld zwart is (onder zwart mag het streamen het laadbudget: sneller)
const FRAME = 16;
function scenario(name) {
  if (name === 'voorgeladen') return () => ({ ...emptyCounts(), detail: { buildingsNear: 0, roadsNear: 0, buildings: 0, roads: 0 } });
  if (name === 'ring bezig') {
    // verderop: gebouwen en zware wegen komen langzaam (één zware weg per 250 ms, gemeten in Bourtange), de vooruit-warm 3 per beeld
    return (t) => {
      const b = Math.max(0, 120 - Math.floor(t / 50)), r = Math.max(0, 60 - Math.floor(t / 250)), pw = Math.max(0, 277 - Math.floor(t / FRAME) * 3);
      return { ...emptyCounts(), geometry: b + r + pw, detail: { buildings: b, roads: r, buildingsNear: 0, roadsNear: 0, prewarm: pw } };
    };
  }
  if (name === 'set-shaders') return (t) => ({ ...emptyCounts(), gpu: Math.max(0, 16 - Math.max(0, Math.floor((t - 300) / FRAME)) * 6), detail: {} });
  // koud
  return (t) => {
    const data = t < 1500 ? 3 : 0, near = t < 2500 ? 20 : 0;
    return { ...emptyCounts(), data, geometry: near, detail: { buildingsNear: near, roadsNear: 0, buildings: near + 40, roads: 0 } };
  };
}
// de prewarm binnen de nabije straal (ring bezig: de buurt staat er al; koud: zit in buildingsNear)
const prewarmNearOf = () => 0;

// één start doorrekenen; nieuw = de poort van F4b, oud = de poort van ervoor
async function simulate(scene, kind, scen, { oud = false } = {}) {
  let t = 0; const frames = []; const fades = [];
  const world = scenario(scen);
  const indoor = kind === 'kamerset';
  const env = {
    now: () => t,
    counts: () => {
      const raw = world(t);
      return oud ? { ...raw, geometry: raw.geometry } : gateCounts(raw, { indoor, prewarmNear: prewarmNearOf() });
    },
    warm: () => {}, fade: (k, ms) => fades.push([t, k, ms]), flags: () => {}, schedule: (fn) => frames.push(fn),
  };
  const poses = posesFromScene(scene, { x: 0, y: 0, facing: 0, z: 0 }, Math.min(scene.duration || 20, 60));
  const g = ensureCutsceneReady(poses, { env, ...(oud ? { start: { fadeOutMs: 240, fadeInMs: 260, minBlackMs: 0, earlyBlack: false, finishDip: false } } : {}) });
  let r = null; g.promise.then((x) => { r = x; });
  while (r === null && t < 12000) { t += FRAME; const f = frames.splice(0); for (const fn of f) fn(); await Promise.resolve(); }
  // zwart: van het eind van de uitduik tot het begin van de induik; flits: een duik van 0 ms, of terug voordat de uitduik af was
  let zwart = 0, flits = false;
  for (let i = 0; i < fades.length; i++) {
    const [t0, k, ms] = fades[i];
    if (k === 1) {
      if (!(ms > 0)) flits = true;
      const back = fades.slice(i + 1).find((q) => q[1] === 0);
      const tb = back ? back[0] : t;
      if (tb - t0 < ms) flits = true;
      zwart += Math.max(0, tb - (t0 + ms));
    }
  }
  return { stil: r ? Math.round(r.waitedMs) : null, zwart, flits, regions: g.regions.length };
}

const script = JSON.parse(readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));
const npcSource = readFileSync(new URL('../game/js/missionstory.js', import.meta.url), 'utf8');
const cat = buildCatalog({ script, npcSource }).filter((e) => e.def && e.scene && typeof e.scene.sample === 'function');
ok(cat.length > 150, 'de catalogus heeft scènes', String(cat.length));

const SCEN = ['voorgeladen', 'ring bezig', 'set-shaders', 'koud'];
const rows = [];
for (const e of cat) {
  const kind = kindOf(e.def);
  let hard = 0;
  try { hard = jumpsFromScene(e.scene, { x: 0, y: 0, facing: 0 }, e.duration || 20).filter((j) => j.kind === 'hard').length; } catch (er) { hard = -1; }
  const row = { id: e.id, group: e.group, kind, set: e.def.set || '', hard, res: {} };
  for (const s of SCEN) {
    if (s === 'set-shaders' && kind === 'buiten') continue; // een echte set valt zonder pand terug op de kamerset
    row.res[s] = { nieuw: await simulate(e.scene, kind, s), oud: await simulate(e.scene, kind, s, { oud: true }) };
  }
  rows.push(row);
}

// de doelen van F4b
const vg = rows.map((r) => r.res.voorgeladen.nieuw);
ok(vg.every((q) => q.zwart === 0 && q.stil !== null && q.stil < 300), 'F4b: elke voorgeladen scène begint binnen 0,3 s, zonder zwart', JSON.stringify(rows.filter((r) => !(r.res.voorgeladen.nieuw.zwart === 0 && r.res.voorgeladen.nieuw.stil < 300)).slice(0, 3).map((r) => [r.id, r.res.voorgeladen.nieuw])));
const ring = rows.map((r) => r.res['ring bezig']);
ok(ring.every((q) => q.nieuw.zwart === 0 && q.nieuw.stil < 300), 'F4b: een ring die verderop nog bouwt houdt een voorgeladen scène niet tegen');
ok(ring.some((q) => q.oud.zwart > 1000), 'de oude poort wachtte daar seconden onder zwart (de gemeten fout)');
const all = rows.flatMap((r) => Object.values(r.res).map((q) => q.nieuw));
ok(all.every((q) => !q.flits), 'F4b: nergens een harde zwarte flits (geen duik van 0 ms, nooit terug voordat de duik af was)');
ok(rows.some((r) => r.res['set-shaders'] && r.res['set-shaders'].oud.flits), 'de oude poort keerde een halve duik om (de flits die F4b weghaalt)');
const koud = rows.map((r) => r.res.koud.nieuw);
ok(koud.every((q) => q.zwart > 0 && q.stil < 4000), 'een koude start wacht onder zwart, niet eindeloos');

// het rapport: per soort scène de mediaan en het slechtste geval
const med = (a) => { const s = a.filter((v) => v != null).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
const mx = (a) => Math.max(...a.filter((v) => v != null));
const out = [];
out.push('| soort | scènes | toestand | stil oud (med / max) | zwart oud (med / max) | stil nieuw (med / max) | zwart nieuw (med / max) | flits oud | flits nieuw |', '|---|---|---|---|---|---|---|---|---|');
for (const kind of ['buiten', 'kamerset', 'echte set']) {
  const rs = rows.filter((r) => r.kind === kind);
  if (!rs.length) continue;
  for (const s of SCEN) {
    const q = rs.map((r) => r.res[s]).filter(Boolean);
    if (!q.length) continue;
    const f = (k, v) => `${med(q.map((x) => x[k][v]))} / ${mx(q.map((x) => x[k][v]))}`;
    out.push(`| ${kind} | ${q.length} | ${s} | ${f('oud', 'stil')} | ${f('oud', 'zwart')} | ${f('nieuw', 'stil')} | ${f('nieuw', 'zwart')} | ${q.filter((x) => x.oud.flits).length} | ${q.filter((x) => x.nieuw.flits).length} |`);
  }
}
out.push('', `Harde sprongen binnen een scène (wachtpoort van cutscenewarm.js, niet het begin): ${rows.filter((r) => r.hard > 0).length} van ${rows.length} scènes.`);
const rp = arg('rapport');
if (rp) {
  writeFileSync(rp, out.join('\n') + '\n\n<details><summary>Per scène (stil / zwart in ms, nieuw; voorgeladen, ring bezig, koud)</summary>\n\n| scène | groep | soort | set | voorgeladen | ring bezig | koud |\n|---|---|---|---|---|---|---|\n'
    + rows.map((r) => `| ${r.id} | ${r.group} | ${r.kind} | ${r.set} | ${r.res.voorgeladen.nieuw.stil} / ${r.res.voorgeladen.nieuw.zwart} | ${r.res['ring bezig'].nieuw.stil} / ${r.res['ring bezig'].nieuw.zwart} (oud ${r.res['ring bezig'].oud.stil} / ${r.res['ring bezig'].oud.zwart}) | ${r.res.koud.nieuw.stil} / ${r.res.koud.nieuw.zwart} |`).join('\n') + '\n\n</details>\n');
  console.log('rapport:', rp);
} else console.log(out.join('\n'));

console.log(`${n - fails}/${n} controles in orde (${rows.length} scènes)`);
process.exit(fails ? 1 : 0);
