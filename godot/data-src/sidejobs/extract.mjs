// Regenerates flavor.json, golden.json and text/sidejobs.flavor.nl.json from the JavaScript game (node 22+, from anywhere).
// The game modules import three.js and the DOM; both are stubbed, only their data and pure rules are used.
import { registerHooks } from 'node:module';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = new URL('.', import.meta.url);
const jsDir = fileURLToPath(new URL('../../../game/js/', here));
const source = (file) => readFileSync(jsDir + file, 'utf8');

const names = new Set();
for (const f of readdirSync(jsDir, { recursive: true }).filter((f) => f.endsWith('.js'))) {
  const text = source(f);
  for (const m of text.matchAll(/\b(?:THREE|three)\.([A-Z]\w*)/g)) names.add(m[1]);
  for (const m of text.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"](?:three|https:)[^'"]*['"]/g))
    for (const n of m[1].split(',')) if (n.trim()) names.add(n.trim().split(/\s+as\s+/)[0]);
}
const stub =
  'const P=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k===Symbol.iterator?function*(){}:k==="then"?undefined:P,apply:()=>P,construct:()=>P,set:()=>true});export default P;' +
  [...names].map((n) => `export const ${n}=P;`).join('');
const stubUrl = 'data:text/javascript,' + encodeURIComponent(stub);
registerHooks({
  resolve: (s, c, next) =>
    s.startsWith('https:') || s === 'three' || s.startsWith('three/')
      ? { url: stubUrl, shortCircuit: true }
      : next(s, c),
});
const P = (await import(stubUrl)).default;
for (const k of [
  'window',
  'document',
  'localStorage',
  'navigator',
  'location',
  'Image',
  'Audio',
  'matchMedia',
  'requestAnimationFrame',
  'addEventListener',
])
  Object.defineProperty(globalThis, k, { value: P, configurable: true, writable: true });
const js = (m) => import(new URL(`../../../game/js/${m}.js`, here));

const texts = {};
const key = (k, value) => {
  if (typeof value !== 'string' || !value) throw new Error(`${k}: no text`);
  if (k in texts && texts[k] !== value) throw new Error(`${k}: two texts`);
  texts[k] = value.replace(/<\/?b>/g, '');
  return k;
};

// every Dutch sentence of a pure rules file, keyed by its own words so the C# code can name it
const slug = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9 ]/g, '')
    .trim()
    .split(/ +/)
    .slice(0, 7)
    .join('_');
function literals(file) {
  const src = source(file);
  const found = [];
  const re =
    /\/\/[^\n]*|\/\*[\s\S]*?\*\/|'((?:\\.|[^'\\\n])*)'|"((?:\\.|[^"\\\n])*)"|`((?:\\.|\$\{(?:[^{}]|\{[^{}]*\})*\}|[^`\\])*)`/g;
  for (const m of src.matchAll(re)) {
    const raw = m[1] ?? m[2] ?? m[3];
    if (raw === undefined) continue;
    let n = 0;
    const text = raw.replace(/\\(['"`])/g, '$1').replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, () => `{${n++}}`);
    if (!/[A-Za-z]{2}.* .*[A-Za-z]{2}|^\{0\} [a-z]{3}/.test(text) || /<|=>|var\(--|^\.|\//.test(text)) continue;
    found.push(text);
  }
  return found;
}
for (const file of [
  'bijbaanregels.js',
  'sidejob_bijbaan.js',
  'machinistrules.js',
  'zomerstoringen.js',
  'machinist.js',
  'sidejob_paneel.js',
  'sidejob_veer.js',
  'snackfryrules.js',
  'afleverstaat.js',
])
  for (const t of literals(file)) {
    const base = 'sidejobs.lit.' + slug(t);
    let k = base,
      i = 2;
    while (k in texts && texts[k] !== t) k = base + '_' + i++;
    // no percent signs in the HUD (DESIGN_SYSTEM.md): the game fills in blocks
    key(k, t.replace('{0}%', '{0}'));
  }

// --- job flavor -------------------------------------------------------------
const jobs = {};
const port = JSON.parse(readFileSync(new URL('jobs.json', here), 'utf8'));
for (const j of port) jobs[j.id] = {};
for (const file of readdirSync(jsDir).filter((f) => f.startsWith('sidejob_') && f.endsWith('.js'))) {
  const mod = await import(new URL(`../../../game/js/${file}`, here));
  for (const def of Object.values(mod).flatMap((v) => (Array.isArray(v) ? v : [v]))) {
    if (!def || typeof def !== 'object' || !jobs[def.id] || !Array.isArray(def.intro)) continue;
    const o = jobs[def.id],
      p = `sidejobs.flavor.${def.id}.`;
    if (def.boss) o.boss = key(p + 'boss', def.boss);
    if (def.blurb) o.blurb = key(p + 'blurb', def.blurb);
    if (def.tagline) o.tagline = key(p + 'tagline', def.tagline);
    o.intro = def.intro.map((t, i) => key(`${p}intro.${i}`, t));
  }
}
{
  const { DIENST_MEDAILLES } = await js('machinistrules');
  DIENST_MEDAILLES.forEach((t, i) => {
    key(`sidejobs.flavor.medal.${i}`, t);
  });
}
const { bijbaanById } = await js('bijbaanregels');
for (const id of Object.keys(jobs)) {
  const rule = bijbaanById(id);
  if (!rule || jobs[id].intro) continue;
  const p = `sidejobs.flavor.${id}.`;
  Object.assign(jobs[id], {
    boss: key(p + 'boss', rule.bedrijf),
    blurb: key(p + 'blurb', rule.blurb),
    intro: rule.intro.map((t, i) => key(`${p}intro.${i}`, t)),
  });
}
const { BIJBAAN_KAARTEN, KAART_DIENSTEN } = await js('bijbaan_aaa');
for (const [id, card] of Object.entries(BIJBAAN_KAARTEN)) {
  if (!jobs[id]) throw new Error('card for unknown job ' + id);
  const p = `sidejobs.flavor.${id}.card.`;
  jobs[id].card = {
    goal: key(p + 'goal', card.doel),
    end: key(p + 'end', card.afloop),
    rules: card.regels.map((r, i) => ({
      label: key(`${p}${i}.label`, r.inv.label),
      steps: (r.inv.stappen ?? []).map((s, n) => key(`${p}${i}.${n}`, s.label)),
      keys: r.inv.toetsen ? [r.inv.toetsen].flat() : [],
      action: r.inv.handeling ? key(`${p}${i}.action`, r.inv.handeling) : null,
      after: r.na ?? 0,
      seconds: r.duur ?? 9,
    })),
  };
}
const beats = await js('sidejobbeats');
for (const [id, b] of Object.entries(beats.BIJBAAN_BEATS)) {
  const p = `sidejobs.flavor.${id}.beat.`;
  jobs[id].beat = {
    open: key(p + 'open', b.open),
    first: key(p + 'first', b.eerst ?? b.open),
    client: b.klant.map((t, i) => key(`${p}client.${i}`, t)),
    good: key(p + 'good', b.eind.goed),
    thin: key(p + 'thin', b.eind.mager),
    missed: key(p + 'missed', b.eind.mis),
  };
}
const { KEUZE_JOBS } = await js('keuzewerk');
for (const [id, j] of Object.entries(KEUZE_JOBS)) {
  const p = `sidejobs.flavor.${id}.`;
  Object.assign(jobs[id], {
    boss: key(p + 'boss', j.boss),
    blurb: key(p + 'blurb', j.blurb),
    tagline: key(p + 'tagline', j.tagline),
    intro: j.intro.map((t, i) => key(`${p}intro.${i}`, t)),
    arrive: key(p + 'arrive', j.say.arrive),
    leave: key(p + 'leave', j.say.quit),
    verdicts: j.verdicts.map((t, i) => key(`${p}verdict.${i}`, t)),
  });
}
const milestones = [];
// no percent signs (DESIGN_SYSTEM.md): the size of the bonus as dots
const bonus = { 3: '●○○○', 5: '●●○○', 8: '●●●○', 10: '●●●●' };
for (let n = 1; n <= 20; n++) {
  const t = beats.reeksMelding(n);
  if (t)
    milestones.push({
      streak: n,
      text: key(`sidejobs.flavor.milestone.${n}`, t.replace(/\d+% extra/, `extra ${bonus[n]}`)),
    });
}
for (const [id, o] of Object.entries(jobs)) if (!Object.keys(o).length) delete jobs[id];
const { CONDUCTEUR_KEUZES } = await js('machinistrules');
const conductor = CONDUCTEUR_KEUZES.map((c) => ({
  id: c.id,
  options: c.opties.map((o) => ({
    tip: o.effect.tip,
    question: key(`sidejobs.flavor.conductor.${c.id}.q`, c.vraag),
    label: key(`sidejobs.flavor.conductor.${c.id}.${o.id}`, o.tekst),
    reply: key(`sidejobs.flavor.conductor.${c.id}.${o.id}.reply`, o.effect.tekst),
  })),
}));
writeFileSync(
  new URL('flavor.json', here),
  JSON.stringify({ cardShifts: KAART_DIENSTEN, milestones, jobs, conductor }) + '\n',
);

// --- golden runs: the C# rules must give the same events and results ---------
// biome-ignore lint/suspicious/noAssignInExpressions: bewust in dit exportscript; herschrijven verandert niets aan de uitvoer
const lcg = (seed) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const rules = await js('bijbaanregels');
const scripts = {
  calm: [{ n: 8, speed: 0.3, dist: 2 }],
  drive: [
    { n: 20, speed: 12, dist: 200 },
    { n: 16, speed: 0.3, dist: 2 },
  ],
  wild: [
    { n: 40, speed: 24, decel: 6, lat: 6, dist: 300, bump: 0.3 },
    { n: 8, speed: 0, dist: 2 },
  ],
  timing: [
    { n: 6, dist: 2 },
    { n: 1, dist: 2, act: true },
    { n: 12, dist: 2 },
  ],
  slow: [{ n: 500, speed: 1, dist: 100 }],
  harbour: [
    { n: 24, speed: 6, dist: 50, harbour: true },
    { n: 8, speed: 0.5, dist: 2 },
  ],
  help: [{ n: 4, dist: 2, help: { speed: 0, doelDist: 2, naast: 2 } }],
};
const golden = { rules: [], machinist: [] };
const loop = { calm: 40, drive: 16, wild: 6, timing: 30, slow: 1, harbour: 8, help: 30 };
for (const rule of rules.BIJBANEN)
  for (const level of [1, 5])
    for (const [name, segments] of Object.entries(scripts)) {
      const r = rules.startRonde(rule.id, level, lcg(level * 1000 + 7));
      const events = [],
        helped = [];
      let steps = 0;
      for (let pass = 0; pass < loop[name] && !r.over; pass++)
        for (const seg of segments)
          for (let k = 0; k < seg.n && !r.over; k++) {
            if (seg.help && k === 0) helped.push(rules.hulpRonde(r, seg.help).ok ? steps : -1);
            steps++;
            for (const e of rules.stapRonde(r, seg, 0.25)) events.push(e.type);
          }
      const res = rules.rondeResultaat(r);
      golden.rules.push({
        id: rule.id,
        level,
        script: name,
        steps,
        events: events.filter((e) => !['knoei', 'harbourSpeed', 'tehard', 'hardremmen'].includes(e)),
        helped,
        ...res,
      });
    }

const m = await js('machinistrules');
const halts = [0, 650, 1900, 2350, 3900, 4600].map((s, i) => ({ name: 'H' + i, s }));
for (const [storingen, zomer, lazy, mode] of [
  [false, false, false, 'standaard'],
  [true, false, false, 'standaard'],
  [true, true, false, 'standaard'],
  [true, true, true, 'standaard'],
]) {
  const svc = m.startService({ stops: halts.slice(1), c: 0, dir: 1, vmax: 39, time: 10, storingen, zomer, mode });
  let c = 0,
    v = 0,
    time = 10,
    frames = 0;
  while (!svc.finished && frames++ < 40000) {
    const a = lazy ? { throttle: v < 30, brake: false } : m.autopilot(svc, v, svc.plan[svc.i].s - c);
    const held = m.doorsOpen(svc, time);
    v = Math.max(
      0,
      Math.min(39, v + (held ? (a.brake ? -m.BRAKE : 0) : a.brake ? -m.BRAKE : a.throttle ? 0.9 : -0.05) * 0.1),
    );
    c += v * 0.1;
    time += 0.1;
    m.stepService(svc, 0.1, { c, v, time, emergency: false, nose: c + 40 });
  }
  golden.machinist.push({
    storingen,
    zomer,
    lazy,
    result: svc.result,
    pay: m.payFor(svc.result),
    scores: svc.plan.map((p) => p.score ?? 0),
  });
}
const fry = await js('snackfryrules');
golden.fryer = [
  [1, 'rustig', 0],
  [3, 'feest', 0],
  [5, 'rustig', 9],
].map(([level, rush, sloppy]) => {
  const s = fry.createShift({ level, rush, rng: lcg(level * 77 + sloppy + 5) });
  const log = [];
  const note = (evs) => {
    for (const e of evs)
      log.push(
        e.type === 'served' ? `served ${e.result.base.toFixed(1)} ${e.result.tip} ${e.result.flawless}` : e.type,
      );
  };
  for (let step = 1; step <= 2400; step++) {
    note(fry.step(s, 0.1));
    if (sloppy && step % (sloppy * 10) === 0) note(fry.press(s, String((step % 5) + 1)));
    if (step % 3) continue;
    const need = fry.missing(s);
    const id = fry.SNACK_IDS.find(
      (k) =>
        need[k] &&
        (fry.SNACKS[k].cook === 0 ||
          !s.fryer.some((b) => b.id === k) ||
          s.fryer.some((b) => b.id === k && b.t >= fry.SNACKS[k].cook)),
    );
    if (id) note(fry.press(s, fry.SNACKS[id].key));
  }
  return { level, feast: rush === 'feest', sloppy, served: s.served, log };
});
golden.medals = [
  [95, 6, 100, 100, 0],
  [60, 6, 50, 60, 2],
  [20, 3, 10, 10, 4],
].map(([g, h, o, v, f]) => ({
  g,
  h,
  o,
  v,
  f,
  ...m.dienstMedaille({ gemiddelde: g, halten: h, opTijd: o, veilig: v, fouten: f }),
}));
// --- snack wagon: catering and ranks ----------------------------------------
const catering = await js('snackcatering');
const { RANGEN, RECIPE_SALES } = await js('snackrang');
const snackTexts = {};
for (const [id, f] of Object.entries(catering.FEESTEN)) snackTexts[`business.catering.${id}`] = f.label;
for (const r of RANGEN) {
  snackTexts[`business.snack.rank.${r.rang}`] = r.titel;
  snackTexts[`business.snack.rank.${r.rang}.goal`] = r.eis;
}
writeFileSync(
  new URL('../business/catering.json', here),
  JSON.stringify({
    maxActive: catering.MAX_ACTIEF,
    recipeSales: RECIPE_SALES,
    feasts: Object.entries(catering.FEESTEN).map(([id, f]) => ({
      id,
      good: { aardappelen: 'aardappelen', graan: 'graan' }[f.goed] ?? f.goed,
      kg: f.kg,
      days: f.dagen,
      perKg: f.perKg,
    })),
  }) + '\n',
);
golden.catering = Array.from({ length: 40 }, (_, day) =>
  catering.aanbod(day).map((a) => `${a.soort} ${a.kg} ${a.dagen} ${a.bedrag}`),
);
writeFileSync(new URL('../../text/business.snack.nl.json', here), JSON.stringify(snackTexts, null, 1) + '\n');
writeFileSync(new URL('golden.json', here), JSON.stringify(golden) + '\n');
writeFileSync(new URL('../../text/sidejobs.flavor.nl.json', here), JSON.stringify(texts, null, 1) + '\n');
console.log(
  Object.keys(jobs).length,
  'jobs,',
  Object.keys(BIJBAAN_KAARTEN).length,
  'cards,',
  Object.keys(texts).length,
  'texts,',
  golden.rules.length,
  'golden rule runs',
);
process.exit(0);
