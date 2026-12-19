// De galerij van de interieurs (#1150, #1556; opdracht 19-12): per soort een plattegrond als SVG in docs/interieur-galerij.html, met de vloer,
// de wanden, de deuren, de ramen, de meubels (vol: je botst erop; open: plat of aan de wand), de vrije zones gearceerd (deur, raam, bordes)
// en de looproutes van de voordeur naar elke plek van gebruik (de capsule van interioraudit.js). Ook een verdieping met bovenverdieping,
// een flatgang en een appartement. Puur uit de planner: geen GPU, geen wereld; deterministisch (dezelfde galerij bij elke run).
//   node scripts/interieur_galerij.mjs [--out=docs/interieur-galerij.html] [--check]   (--check: faalt als het bestand niet klopt)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const A = await import('../game/js/interioraudit.js');
const { rectOf, facadeWindows } = await import('../game/js/interiorlayout.js');
const { planInterior } = await import('../game/js/interiorrules.js');
const F = await import('../game/js/interiorflat.js');
const { building } = await import('./interior_fixtures.mjs');
const { mulberry32 } = await import('../game/js/rng.js');
const { dressLayout } = await import('../game/js/interiordressing.js');

const outArg = (process.argv.find((a) => a.startsWith('--out=')) || '').split('=')[1];
const OUT = fileURLToPath(new URL('../' + (outArg || 'docs/interieur-galerij.html'), import.meta.url));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const hex = (c) => '#' + ((c >>> 0) & 0xffffff).toString(16).padStart(6, '0');
const f2 = (x) => x.toFixed(2);

// de route van de start naar een plek: kortste pad over het loopraster (vier buren), als lijst van punten
function route(g, walk, from, to) {
  const N = walk.length, prev = new Int32Array(N).fill(-1), q = [from];
  if (from < 0 || !walk[from]) return null;
  prev[from] = from;
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    if (c === to) break;
    const i = c % g.nu, k = (c - i) / g.nu;
    for (const nb of [i > 0 ? c - 1 : -1, i < g.nu - 1 ? c + 1 : -1, k > 0 ? c - g.nu : -1, k < g.nv - 1 ? c + g.nu : -1]) if (nb >= 0 && walk[nb] && prev[nb] < 0) { prev[nb] = c; q.push(nb); }
  }
  if (to < 0 || prev[to] < 0) return null;
  const pts = [];
  for (let c = to; ; c = prev[c]) { const i = c % g.nu, k = (c - i) / g.nu; pts.push([g.H.u0 + (i + 0.5) * g.cell, g.H.v0 + (k + 0.5) * g.cell]); if (c === from) break; }
  return pts.reverse().filter((p, i, a) => i === 0 || i === a.length - 1 || i % 3 === 0);
}
const nearestWalk = (g, walk, u, v, maxD = 1.2) => {
  let best = -1, bd = Infinity;
  for (let c = 0; c < walk.length; c++) {
    if (!walk[c]) continue;
    const i = c % g.nu, k = (c - i) / g.nu, d = Math.hypot(g.H.u0 + (i + 0.5) * g.cell - u, g.H.v0 + (k + 0.5) * g.cell - v);
    if (d < bd && d <= maxD) { bd = d; best = c; }
  }
  return best;
};

// Een plattegrond. u loopt naar rechts, v (de diepte) naar boven op het scherm: de voorgevel onderaan.
function svgOf(L, opts = {}) {
  const H = L.hall, S = 26, pad = 14, W = (H.u1 - H.u0) * S + 2 * pad, D = (H.v1 - H.v0) * S + 2 * pad;
  const X = (u) => f2(pad + (u - H.u0) * S), Y = (v) => f2(pad + (H.v1 - v) * S);
  const rect = (r, attrs) => `<rect x="${X(r.u0)}" y="${Y(r.v1)}" width="${f2((r.u1 - r.u0) * S)}" height="${f2((r.v1 - r.v0) * S)}" ${attrs}/>`;
  const a = A.auditLayout(L, { wins: opts.wins || [], startAt: opts.startAt || null });
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f2(W)} ${f2(D)}" width="${Math.round(Math.min(W, 560))}" role="img" aria-label="${esc(opts.title || '')}">`];
  out.push('<defs><pattern id="h" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#d0402a" stroke-width="1.6" opacity="0.55"/></pattern>'
    + '<pattern id="hw" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#2a7ad0" stroke-width="1.6" opacity="0.55"/></pattern>'
    + '<pattern id="hl" width="6" height="6" patternUnits="userSpaceOnUse"><line x1="0" y1="3" x2="6" y2="3" stroke="#2a9a5a" stroke-width="1.6" opacity="0.6"/></pattern></defs>');
  out.push(rect(H, `fill="${hex((L.palette && L.palette.floor) || 0xd8c8a8)}" fill-opacity="0.35" stroke="#333" stroke-width="3"`));
  // de vrije zones
  for (const d of a.doors) out.push(rect(d.zone, 'fill="url(#h)" stroke="#d0402a" stroke-width="0.6" stroke-dasharray="3 2"'));
  for (const w of a.wins) out.push(rect(w.zone, 'fill="url(#hw)" stroke="#2a7ad0" stroke-width="0.6" stroke-dasharray="3 2"'));
  for (const l of a.landings) out.push(rect(l.zone, 'fill="url(#hl)" stroke="#2a9a5a" stroke-width="0.6" stroke-dasharray="3 2"'));
  // meubels: plat of aan de wand open, de rest vol
  for (const it of L.items) {
    const r = rectOf(it), solid = it.solid;
    out.push(rect(r, solid ? `fill="${hex(it.color ?? 0x8a6a4a)}" fill-opacity="0.75" stroke="#222" stroke-width="0.7"` : `fill="none" stroke="${hex(it.color ?? 0x777777)}" stroke-width="0.8"`));
  }
  // de aankleding (Middel): kleine stippen
  for (const d of opts.dress || []) out.push(`<circle cx="${X((d.u0 + d.u1) / 2)}" cy="${Y((d.v0 + d.v1) / 2)}" r="1.4" fill="${hex(d.color)}" stroke="#222" stroke-width="0.3"/>`);
  // wanden, de trap
  for (const w of L.walls) out.push(rect(w, 'fill="#333"'));
  if (L.stairs) out.push(rect({ u0: L.stairs.u0, u1: L.stairs.u1, v0: L.stairs.vBot, v1: L.stairs.vTop }, 'fill="#b89a70" fill-opacity="0.6" stroke="#6a4a2e" stroke-width="0.8"'));
  // deuren en ramen in de voorgevel
  if (L.door && L.door.w > 0) out.push(`<line x1="${X(-L.door.w / 2)}" y1="${Y(H.v0)}" x2="${X(L.door.w / 2)}" y2="${Y(H.v0)}" stroke="#fff" stroke-width="5"/><line x1="${X(-L.door.w / 2)}" y1="${Y(H.v0)}" x2="${X(L.door.w / 2)}" y2="${Y(H.v0)}" stroke="#d0402a" stroke-width="2"/>`);
  for (const w of a.wins) out.push(`<line x1="${X(w.u0)}" y1="${Y(H.v0)}" x2="${X(w.u1)}" y2="${Y(H.v0)}" stroke="#7ab8f0" stroke-width="5"/>`);
  for (const o of L.openings) out.push(o.axis === 'u' ? `<line x1="${X(o.u - o.w / 2)}" y1="${Y(o.v)}" x2="${X(o.u + o.w / 2)}" y2="${Y(o.v)}" stroke="#d0402a" stroke-width="2.4"/>` : `<line x1="${X(o.u)}" y1="${Y(o.v - o.w / 2)}" x2="${X(o.u)}" y2="${Y(o.v + o.w / 2)}" stroke="#d0402a" stroke-width="2.4"/>`);
  // looproutes van de start naar elke plek van gebruik
  const g = a.grid, start = opts.startAt ? nearestWalk(g, a.walk, opts.startAt.u, opts.startAt.v) : nearestWalk(g, a.walk, 0, H.v0 + 0.45);
  let routes = 0;
  for (const s of L.use) {
    const pts = route(g, a.walk, start, nearestWalk(g, a.walk, s.u, s.v, Math.max(0.4, s.r || 0.8)));
    if (!pts) continue;
    routes++;
    out.push(`<polyline points="${pts.map(([u, v]) => `${X(u)},${Y(v)}`).join(' ')}" fill="none" stroke="#1a8a4a" stroke-width="1.4" stroke-opacity="0.8"/>`);
    out.push(`<circle cx="${X(s.u)}" cy="${Y(s.v)}" r="3" fill="#1a8a4a"/><text x="${f2(+X(s.u) + 4)}" y="${f2(+Y(s.v) - 3)}" font-size="8" fill="#1a5a2a">${esc(s.id)}</text>`);
  }
  for (const nn of L.npc) out.push(`<circle cx="${X(nn.u)}" cy="${Y(nn.v)}" r="3.2" fill="#e8a030" stroke="#5a3a10" stroke-width="0.6"/>`);
  out.push('</svg>');
  return { svg: out.join(''), bad: a.bad.length, routes, stats: a.stats };
}

// --- de voorbeelden --------------------------------------------------------------------------------------------------------------
const SHOW = [
  ['woning', null, 9, 11], ['woning', null, 14, 16], ['woning', 'studentenkamer', 8, 10], ['winkel', 'supermarkt', 14, 18], ['winkel', 'bakker', 7, 10], ['winkel', 'kleding', 12, 14],
  ['horeca', 'cafe', 10, 13], ['horeca', 'restaurant', 14, 16], ['horeca', 'kroeg', 9, 12], ['kantoor', null, 16, 18], ['kerk', null, 12, 20], ['station', null, 18, 14],
  ['bibliotheek', null, 14, 16], ['garage', 'werkplaats', 12, 14], ['garage', 'box', 3.2, 6], ['publiek', 'gemeente', 14, 14], ['publiek', 'school', 16, 18], ['publiek', 'apotheek', 9, 12],
];
const cards = [];
let badTotal = 0;
const card = (title, sub, res) => { badTotal += res.bad; cards.push(`<figure><figcaption><b>${esc(title)}</b> <span>${esc(sub)}</span></figcaption>${res.svg}<p class="m">${res.routes} looproutes, ${res.stats.doors} deuren, ${res.stats.windows} ramen, ${res.stats.walkM2.toFixed(0)} m2 loopbaar, ${res.bad ? `<b class="bad">${res.bad} bevindingen</b>` : 'audit in orde'}</p></figure>`); };
for (const [kind, sub, w, d] of SHOW) {
  const c = building(kind, sub, w, d, mulberry32(1219 + w * 7 + d));
  c.b.gid = 880000 + cards.length;
  const plan = planInterior(c.b, { spot: c.spot });
  if (!plan.ok) continue;
  const wins = facadeWindows(plan.hall, plan.door, plan.windows, plan.doorC);
  const dress = dressLayout(plan.layout, { kind: plan.kind, sub: plan.sub, seed: plan.seed, era: plan.era, detail: 'middel', wins });
  card(`${kind}${sub ? ' / ' + sub : ''}`, `${w} x ${d} m, begane grond`, svgOf(plan.layout, { wins, dress, title: `${kind} ${sub || ''}` }));
  if (plan.layout.upper && plan.stairs) card(`${kind}${sub ? ' / ' + sub : ''}`, 'bovenverdieping', svgOf({ ...plan.layout.upper, door: null }, { startAt: { u: (plan.stairs.u0 + plan.stairs.u1) / 2, v: plan.stairs.vRamp + 0.4 }, title: `${kind} boven` }));
}
// een flat: de portiek, een verdieping met de gang, een appartement
{
  const c = building('woning', 'appartement', 14, 18, mulberry32(1556));
  c.b.gid = 889000; c.b.lv = 6; c.b.type = 'apartments';
  const plan = planInterior(c.b);
  if (plan.ok && plan.flatFloors > 1) {
    card('flat', `portiek met lift en trap (${plan.flatFloors - 1} verdiepingen erboven)`, svgOf(plan.layout, { wins: facadeWindows(plan.hall, plan.door, plan.windows, plan.doorC), title: 'flat portiek' }));
    const fp = F.flatFloorPlan(plan, 2, plan.flatFloors), lift = fp.layout.use.find((u) => u.id === 'lift');
    card('flat', '2e verdieping: de gang met voordeuren', svgOf(fp.layout, { startAt: { u: lift.u, v: lift.v }, title: 'flat gang' }));
    const doors = fp.layout.flat.doors;
    for (const dr of doors.slice(0, 2)) {
      const ap = F.apartmentPlan(plan, 2, dr, doors.length);
      if (ap) card(`appartement ${dr.number}`, `fam. ${dr.name}, ${ap.layout.apt.area} m2${ap.layout.apt.empty ? ', leeg' : ''}`, svgOf(ap.layout, { startAt: { u: 0, v: ap.hall.v0 + 0.6 }, dress: dressLayout(ap.layout, { kind: 'woning', seed: ap.seed, era: plan.era, detail: 'middel' }), title: `appartement ${dr.number}` }));
    }
  }
}

// een kantoor van zes lagen: de begane grond en een verdieping met de kern (lift en trappenhuis)
{
  const c = building('kantoor', null, 16, 18, mulberry32(1557));
  c.b.gid = 889500; c.b.lv = 6; c.b.levels = 6;
  const plan = planInterior(c.b, { spot: c.spot });
  if (plan.ok && plan.core && plan.flatFloors > 1) {
    card('kantoor met lift', `begane grond (${plan.flatFloors - 1} verdiepingen erboven)`, svgOf(plan.layout, { wins: facadeWindows(plan.hall, plan.door, plan.windows, plan.doorC), title: 'kantoor begane grond' }));
    const fp = F.flatFloorPlan(plan, 3, plan.flatFloors), lift = fp.layout.use.find((u) => u.id === 'lift');
    card('kantoor met lift', '3e verdieping', svgOf(fp.layout, { startAt: { u: lift.u, v: lift.v }, title: 'kantoor verdieping' }));
  }
}
const html = `<!DOCTYPE html>
<html lang="nl"><head><meta charset="utf-8"><title>Interieurgalerij</title>
<style>body{font:14px/1.4 system-ui,sans-serif;margin:24px;color:#222;background:#faf8f4}h1{font-size:22px}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(380px,1fr));gap:18px}
figure{margin:0;background:#fff;border:1px solid #ddd;border-radius:6px;padding:10px}figcaption{margin-bottom:6px}figcaption span{color:#666}svg{max-width:100%;height:auto}.m{color:#555;font-size:12px;margin:6px 0 0}.bad{color:#b02020}
.leg span{display:inline-block;margin-right:14px}.sw{display:inline-block;width:14px;height:10px;vertical-align:middle;margin-right:4px;border:1px solid #444}</style></head><body>
<h1>Interieurgalerij</h1>
<p>Plattegronden uit de planner (interiorlayout.js, interiorflat.js), gemaakt met <code>node scripts/interieur_galerij.mjs</code>. De voorgevel ligt onderaan; 1 m is 26 px. De audit (interioraudit.js) controleert dezelfde regels voor 1.666 interieurs en 3.880 appartementen in <code>interieur_loopbaar_test</code> en <code>interiorappartement_test</code>.</p>
<p class="leg"><span><i class="sw" style="background:repeating-linear-gradient(45deg,#d0402a 0 2px,#fff 2px 5px)"></i>vrije zone van een deur (0,6 m opzij, 1,2 m diep)</span><span><i class="sw" style="background:repeating-linear-gradient(-45deg,#2a7ad0 0 2px,#fff 2px 5px)"></i>vrije zone van een raam (0,5 m)</span><span><i class="sw" style="background:repeating-linear-gradient(0deg,#2a9a5a 0 2px,#fff 2px 5px)"></i>bordes van trap of lift (1,2 m)</span><span><i class="sw" style="background:#8a6a4a"></i>meubel (je botst erop)</span><span><i class="sw" style="background:#fff"></i>plat of aan de wand</span><span><i class="sw" style="background:#1a8a4a"></i>looproute en plek van gebruik</span><span><i class="sw" style="background:#e8a030;border-radius:50%"></i>figuur</span><span>stippen: aankleding (Middel)</span></p>
<main>
${cards.join('\n')}
</main>
</body></html>
`;
if (process.argv.includes('--check')) {
  const same = existsSync(OUT) && readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') === html; // (git kan het bestand met CRLF uitchecken)
  console.log(same ? `interieur_galerij: ${cards.length} plattegronden, bestand klopt` : 'interieur_galerij: docs/interieur-galerij.html is niet bijgewerkt (draai zonder --check)');
  process.exit(same && !badTotal ? 0 : 1);
}
writeFileSync(OUT, html);
console.log(`interieur_galerij: ${cards.length} plattegronden naar ${OUT}${badTotal ? ` (${badTotal} bevindingen van de audit!)` : ', audit overal in orde'}`);
