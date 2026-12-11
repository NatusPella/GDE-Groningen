// Kamers op het raster (F3t, G5 #1460): wat doet de rastertoets van roomspec.js roomBaseHeight op wereldschaal? Voor de losse kamers (woonkamer,
// garage en de andere ROOM_KINDS behalve de kroeg, die in een pand mag) op de plekken van de missiestappen met een set, en op een steekproef van
// wegpunten in stad en Ommeland: past de kamer met de oude toets (midden en vier hoeken), met de nieuwe (ook een raster binnen de voetafdruk),
// en als hij niet past, vindt binnenset.js findSetSpot een plek eromheen (en hoe ver), of speelt de stap buiten (of in een echt pand).
//   node scripts/world/kamer_raster_meting.mjs [--n=400]   (game/world of GDE_PREBUILT_WORLD; zonder: SKIP)
import '../node3d.mjs';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? +a.slice(k.length + 3) : d; };
const N = arg('n', 400);
const { loadGameWorld, loadArea } = await import('../worldload.mjs');
const { ROOMS, ROOM_KINDS, roomBaseHeight } = await import('../../game/js/roomspec.js');
const { stageSetLayout } = await import('../../game/js/stagesets.js');
const { findSetSpot } = await import('../../game/js/binnenset.js');
const { isInsideBuilding } = await import('../../game/js/pedgeom.js');
const { isInWater } = await import('../../game/js/util.js');
const { buildNieuwDefs, applyNieuw } = await import('../../game/js/missions_nieuw.js');
const { wgsToWorld } = await import('../../game/js/rdnew.js');

const T = await loadGameWorld();
if (!T) { console.log('SKIP kamer_raster_meting: geen game/world'); process.exit(0); }
const m = T.world;
let seed = 1012;
const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);

// de plekken: de missiestappen met een set (doel van de stap, anders het doel van de stap ervoor), en wegpunten in stad en dorpen
const defs = buildNieuwDefs({ map: null, walk: (x) => x, drive: (x) => x, models: {} });
applyNieuw(defs);
const plekken = [];
// een doel is { x, y } of { at: [x, y] } (wereld) of { at: [lat, lon] }
const punt = (t) => {
  if (!t) return null;
  if (Number.isFinite(t.x) && Number.isFinite(t.y)) return { x: t.x, y: t.y };
  const a = t.at;
  if (!Array.isArray(a) || !Number.isFinite(a[0]) || !Number.isFinite(a[1])) return null;
  if (Math.abs(a[0]) <= 90 && a[0] > 50 && a[1] > 3 && a[1] < 9) { const [x, y] = wgsToWorld(a[0], a[1]); return { x, y }; }
  return { x: a[0], y: a[1] };
};
for (const d of defs) {
  let vorig = null;
  for (const s of d.stages || []) {
    const t = punt(s && s.target);
    if (s && s.set && ROOMS[s.set] && s.set !== 'kroeg' && (t || vorig)) plekken.push({ bron: `${d.id || d.label || '?'}`, kind: s.set, x: (t || vorig).x, y: (t || vorig).y });
    if (t) vorig = t;
  }
}
const steden = [[0, 0, 2500], [-3437, -12067, 900], [6853, -21038, 700], [27886, 14421, 900], [-6872, -9479, 900], [21199, 12550, 900]];
for (const [cx, cy, r] of steden) await loadArea(T, [cx - r - 60, cy - r - 60, cx + r + 60, cy + r + 60]);
const kinds = ROOM_KINDS.filter((k) => k !== 'kroeg');
for (let i = 0; i < N; i++) {
  const [cx, cy, r] = steden[i % steden.length];
  const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r;
  const q = m.nearestRoadPoint(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 80, false);
  if (q) plekken.push({ bron: 'weg', kind: kinds[i % kinds.length], x: q.x + (rnd() - 0.5) * 6, y: q.y + (rnd() - 0.5) * 6 });
}
for (const p of plekken.filter((q) => q.bron !== 'weg')) await loadArea(T, [p.x - 80, p.y - 80, p.x + 80, p.y + 80]);

const blocked = (x, y) => isInsideBuilding(m, x, y) || isInWater(m, x, y);
const groundAt = (x, y) => m.groundHeightAt(x, y, 50);
const oud = (kind, lay) => {   // de toets van voor F3t: alleen het midden en de vier hoeken
  const s = ROOMS[kind], hw = s.w / 2, hd = s.d / 2;
  return ![[0, 0], [-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]].some(([u, v]) => blocked(lay.x + u, lay.y + v));
};
const tel = { missie: { n: 0, oud: 0, nieuw: 0, verschoven: 0, buiten: 0, schuif: [] }, weg: { n: 0, oud: 0, nieuw: 0, verschoven: 0, buiten: 0, schuif: [] } };
const regels = [];
for (const p of plekken) {
  const t = tel[p.bron === 'weg' ? 'weg' : 'missie'];
  const lay = stageSetLayout(p.kind, { x: p.x, y: p.y, angle: 0 });
  if (!lay) continue;
  t.n++;
  const fit = (l) => !!roomBaseHeight(p.kind, l, { groundAt, blockedAt: blocked });
  const o = oud(p.kind, lay), nw = fit(lay);
  if (o) t.oud++;
  if (nw) t.nieuw++;
  else {
    const spot = findSetSpot(p.x, p.y, (x, y) => fit(stageSetLayout(p.kind, { x, y, angle: 0 })));
    if (spot) { t.verschoven++; t.schuif.push(spot.moved); } else t.buiten++;
    if (p.bron !== 'weg') regels.push(`  ${p.bron} ${p.kind} (${Math.round(p.x)}, ${Math.round(p.y)}): oud ${o ? 'paste' : 'paste niet'}, nu ${spot ? `${spot.moved} m verschoven` : 'geen plek (buiten of echt pand)'}`);
  }
}
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);
for (const [k, t] of Object.entries(tel)) {
  const s = t.schuif.sort((a, b) => a - b);
  console.log(`${k === 'missie' ? 'missiestappen met een set' : 'wegpunten stad en Ommeland'}: ${t.n} plekken; past ter plekke oud ${t.oud} (${pct(t.oud, t.n)}%), nu ${t.nieuw} (${pct(t.nieuw, t.n)}%); `
    + `past nu niet: ${t.n - t.nieuw}, daarvan verschoven ${t.verschoven} (mediaan ${s.length ? s[s.length >> 1] : 0} m, max ${s.length ? s[s.length - 1] : 0} m), geen plek ${t.buiten}`);
}
for (const r of regels) console.log(r);
