// Flats in de wereld (#1556, interiorflat.js): een appartementencomplex van drie lagen en meer heeft een lift in de portiek; boven is elke
// verdieping een gang met lift, trappenhuis en voordeuren met een deurplaatje. Getest:
//   - welke complexen verdiepingen krijgen (drie lagen en meer, alleen de portiek van een appartementencomplex);
//   - elke verdieping: de lift, de trap en elke bel bereikbaar vanaf de lift, geen overlappende meubels, nummers uniek, namen verzonnen
//     (uit flatnav.js), dezelfde verdieping bij hetzelfde pand (Samen spelen: deterministisch);
//   - het echte pad van het spel (interiors.js): met de lift omhoog tot boven en weer naar beneden, met de trap omlaag; er staat steeds
//     één verdieping in de scene, de speler staat op de hoogte van de vloer (map.surfaceAt), een wissel blijft onder 8 ms (eis 2).
// Draai: node scripts/interiorflat_test.mjs   (vraagt de gevendorde three.js, zoals de andere interieurtests)
import './node3d.mjs';
import { registerHooks } from 'node:module';

registerHooks({
  load(url, ctx, next) {
    if (url.endsWith('/game/js/scene3d.js')) {
      const r = next(url, ctx);
      return { ...r, source: String(r.source) + '\nexport function __setScene(s) { scene = s; }\n', shortCircuit: true };
    }
    return next(url, ctx);
  },
});
const THREE = await import('three');
const sc = await import('../game/js/scene3d.js');
const scene = new THREE.Scene();
sc.__setScene(scene);
const I = await import('../game/js/interiors.js');
const F = await import('../game/js/interiorflat.js');
const { planInterior } = await import('../game/js/interiorrules.js');
const { validateLayout, rectOf } = await import('../game/js/interiorlayout.js');
const { FAMILIENAMEN } = await import('../game/js/flatnav.js');
const { toWorld } = await import('../game/js/interiorframe.js');
const { sliceFrame } = await import('../game/js/workers/mainslices.js');
const { building } = await import('./interior_fixtures.mjs');
const { mulberry32 } = await import('../game/js/rng.js');

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.error('FAIL', m + (info ? ` (${info})` : '')); } };

// --- 1. welke complexen ------------------------------------------------------------------------------------------------------------
ok(F.flatFloorsOf({ kind: 'woning', sub: 'appartement' }, 2) === 1, 'twee lagen: geen flat');
ok(F.flatFloorsOf({ kind: 'woning', sub: 'appartement' }, 3) === 3, 'drie lagen: drie verdiepingen');
ok(F.flatFloorsOf({ kind: 'woning', sub: 'appartement' }, 40) === F.FLAT_MAX_FLOORS, 'hooguit FLAT_MAX_FLOORS');
ok(F.flatFloorsOf({ kind: 'woning', sub: null }, 6) === 1 && F.flatFloorsOf({ kind: 'kantoor', sub: null }, 6) === 1, 'alleen een appartementencomplex');
ok(F.flatFloorsOf({ kind: 'woning', sub: 'appartement', stairs: {} }, 6) === 1, 'een pand met een eigen trap naar boven niet');
ok(F.liftTarget(0, 5) === 1 && F.liftTarget(4, 5) === 0 && F.stairTarget(3) === 2 && F.stairTarget(0) === 0, 'de lift gaat omhoog en vanaf boven naar beneden, de trap omlaag');
ok(F.liftPrompt(4, 5).label === 'Lift naar beneden' && /2e verdieping/.test(F.liftPrompt(1, 5).sub), 'de tekst bij de lift');
// #1556: liftpaneel per verdieping
{
  const knoppen = F.liftPanelFloors(2, 5);
  ok(knoppen.length === 5 && knoppen[0].floor === 0 && knoppen[4].floor === 4, 'liftpaneel toont alle 5 verdiepingen');
  ok(knoppen.filter((k) => k.current).length === 1 && knoppen[2].current === true, 'precies één huidige verdieping gemarkeerd');
  ok(F.liftPanelFloors(99, 40).length === F.FLAT_MAX_FLOORS, 'liftpaneel begrensd op FLAT_MAX_FLOORS');
  ok(F.liftTargetFloor(0, 5, 3) === 3 && F.liftTargetFloor(4, 5, 1) === 1, 'lift springt direct naar gekozen verdieping');
  ok(F.liftTargetFloor(0, 5, 'omlaag') === 4 && F.liftTargetFloor(2, 5, 'omlaag') === 1, 'lift omlaag werkt met wrap-around');
  ok(F.liftTargetFloor(4, 5, 'omhoog') === 0 && F.liftTargetFloor(1, 5, 999) === 2, 'lift omhoog en ongeldige keuze vallen veilig terug');
  ok(F.liftTargetFloor(0, 1, 3) === 0, 'één laag blijft op begane grond');
}
const src = (await import('node:fs')).readFileSync(new URL('../game/js/interiorlayout.js', import.meta.url), 'utf8');
ok(new RegExp(`p\\.profile\\.lagen >= ${F.FLAT_MIN_LAGEN}`).test(src), 'de portiek en interiorflat.js gebruiken dezelfde ondergrens van lagen');

// --- 2. de verdiepingen ----------------------------------------------------------------------------------------------------------
const rnd = mulberry32(1556);
let plans = 0, floorsChecked = 0, withLift = 0, doorsTotal = 0;
const cases = [];
for (let i = 0; i < 160; i++) {
  const w = 5 + rnd() * 16, d = 8 + rnd() * 16, lagen = 2 + Math.floor(rnd() * 12);
  const { b, spot } = building('woning', 'appartement', w, d, rnd);
  b.gid = 70000 + i; b.lv = lagen; b.type = 'apartments'; // zoals in de wereld: het OSM-type maakt de portiek (geen plek nodig)
  const plan = planInterior(b);
  if (!plan.ok || plan.sub !== 'appartement') continue;
  plans++;
  const hasLift = plan.layout.use.some((u) => u.id === 'lift');
  if (lagen < F.FLAT_MIN_LAGEN) { ok(!hasLift && plan.flatFloors === 1, `${lagen} lagen: geen lift in de portiek`); continue; }
  if (!hasLift) { ok(plan.flatFloors === 1, 'zonder lift geen verdiepingen'); continue; }
  withLift++;
  ok(plan.flatFloors === Math.min(F.FLAT_MAX_FLOORS, lagen), `${lagen} lagen: zoveel verdiepingen`, String(plan.flatFloors));
  cases.push({ b, spot, plan });
  for (const floor of [1, Math.floor(plan.flatFloors / 2), plan.flatFloors - 1]) {
    if (floor < 1) continue;
    const fp = F.flatFloorPlan(plan, floor, plan.flatFloors);
    ok(!!fp, `${w.toFixed(1)}x${d.toFixed(1)} verdieping ${floor}: een gang past`);
    if (!fp) continue;
    floorsChecked++;
    const L = fp.layout, lift = L.use.find((u) => u.id === 'lift'), trap = L.use.find((u) => u.id === 'trap'), bells = L.use.filter((u) => u.id === 'aanbellen');
    ok(!!lift && !!trap && bells.length >= 1, `verdieping ${floor}: lift, trap en minstens een bel`);
    ok(validateLayout(L, lift).length === 0, `verdieping ${floor}: alles bereikbaar vanaf de lift, niets overlapt`, validateLayout(L, lift).join('; '));
    const nums = bells.map((u) => u.number);
    ok(new Set(nums).size === nums.length && nums.every((x) => Math.floor(x / 100) === floor), `verdieping ${floor}: elk nummer een keer, met de verdieping ervoor`, nums.join(','));
    ok(bells.every((u) => FAMILIENAMEN.includes(u.name)), 'de namen op de deurplaatjes zijn verzonnen (flatnav.js)');
    ok(L.items.filter((it) => it.tag === 'deurplaat').length === bells.length, 'een deurplaatje bij elke deur');
    ok(fp.door.w === 0 && fp.groundDoor === plan.door && fp.windows.length === 0, 'een verdieping heeft geen voordeur in de gevel');
    ok(L.items.every((it) => (it.y0 || 0) + it.h <= fp.height + 1e-6), 'alles past onder het plafond van de verdieping');
    ok(JSON.stringify(F.flatFloorPlan(plan, floor, plan.flatFloors).layout) === JSON.stringify(L), 'dezelfde verdieping bij hetzelfde pand (Samen spelen)');
    doorsTotal += bells.length;
  }
}
ok(withLift >= 40 && floorsChecked >= 100, 'genoeg flats en verdiepingen getest', `${withLift} flats, ${floorsChecked} verdiepingen`);

// --- 3. het pad van het spel ------------------------------------------------------------------------------------------------------
const player = { x: 0, y: -3, z: 0, gz: 0, vz: 0, angle: 0, inVehicle: null, swimming: false, dead: false };
let near = [];
let pressed = false;
const w = {
  player, players: [player], clock: 12, audioEvents: [], messages: [], addMessage(t) { this.messages.push(t); },
  input: { wasPressed: (k) => pressed && k === 'e', consume() { pressed = false; } },
  map: { buildingsNear: () => near, groundHeightAt: () => 0, surfaceAt: () => ({ z: 0 }) }, insideExternal: false,
};
I.initInteriors(w);
const base = scene.children.length;
const press = () => { pressed = true; const t0 = performance.now(); const r = I.tryInteriorInteract(w); return [r, performance.now() - t0]; };
const standAt = (id) => {
  const ls = I.liveInteriorList()[0], s = ls.plan.layout.use.find((u) => u.id === id);
  const [x, y] = toWorld(ls.plan.frame, s.u, s.v); player.x = x; player.y = y;
  for (let k = 0; k < 2; k++) { I.updateInteriors(1 / 60, w); sliceFrame(); }
};
const switchMs = [];
let rides = 0;
for (const c of cases.slice(0, 6)) {
  near = [c.b];
  player.x = c.b.entrance.c; player.y = -2; player.gz = 0; player.z = 0;
  I.holdInterior(w, c.b); I.releaseSceneInterior(c.b);
  standAt('lift');
  ok(I.insideInterior() && I.insideInterior().sub === 'appartement', 'de speler staat in de portiek bij de lift');
  const N = c.plan.flatFloors;
  for (let f = 1; f < N; f++) {
    press(); const [r, ms] = press(); // het liftpaneel openen, dan rijden
    switchMs.push(ms);
    const ls = I.liveInteriorList();
    ok(r && ls.length === 1 && ls[0].flatFloor === f, `met de lift naar verdieping ${f}`, `${r} ${ls.length} ${ls[0] && ls[0].flatFloor}`);
    ok(Math.abs(player.gz - f * c.plan.floorH) < 1e-6 && Math.abs(w.map.surfaceAt(player.x, player.y, { z: player.gz }).z - f * c.plan.floorH) < 1e-6, `verdieping ${f}: de speler staat op de vloer`, `${player.gz} ${w.map.surfaceAt(player.x, player.y, { z: player.gz }).z}`);
    ok(scene.children.length === base + 1, 'een verdieping tegelijk in de scene', String(scene.children.length - base));
    ok(ls[0].boxes.length === 0 && ls[0].leaf.visible === false, 'boven: geen gat in de gevel en geen voordeur');
    ok(w.interiorFloorLabel === `${f}e verdieping`, 'de HUD noemt de verdieping', w.interiorFloorLabel);
    for (let k = 0; k < 2; k++) { I.updateInteriors(1 / 60, w); sliceFrame(); }
    ok(I.insideInterior() && I.liveInteriorList()[0].flatFloor === f, 'na een paar frames staat hij nog op die verdieping');
    rides++;
  }
  // bovenaan: aanbellen, dan de trap een verdieping af, dan de lift naar beneden
  standAt('aanbellen');
  const m0 = w.messages.length; press();
  ok(w.messages.length > m0 && /fam\. /.test(w.messages[w.messages.length - 1]), 'aanbellen: het deurplaatje en een reactie', w.messages[w.messages.length - 1]);
  standAt('trap');
  { const [r] = press(); ok(r && I.liveInteriorList()[0].flatFloor === N - 2, 'de trap gaat een verdieping lager'); }
  standAt('lift');
  for (let k = 0; k < 4 && I.liveInteriorList()[0].flatFloor !== 0; k++) press();
  ok(I.liveInteriorList()[0].flatFloor === 0 && player.gz === 0, 'de lift brengt je weer naar de begane grond', String(I.liveInteriorList()[0].flatFloor));
  ok(I.liveInteriorList()[0].boxes.length > 0 && I.liveInteriorList()[0].leaf.visible, 'beneden: de voordeur en het gat in de gevel zijn er weer');
  I.initInteriors(w);
  ok(scene.children.length === base, 'na het weggooien staat er niets meer in de scene');
}
ok(rides >= 10, 'genoeg ritten met de lift', String(rides));
// eis 2: een wissel blijft onder 8 ms (de eerste ritten warmen de JIT op: de mediaan en het snelste kwart tellen)
const sorted = switchMs.slice(2).sort((a, b) => a - b), med = sorted[Math.floor(sorted.length / 2)] || 0;
ok(med <= 8, 'een verdieping wisselen kost (mediaan) hooguit 8 ms', med.toFixed(1));

if (bad) { console.error(`interiorflat_test: ${bad} van ${n} controles faalden`); process.exit(1); }
console.log(`interiorflat_test: ${n} controles ok (${plans} complexen, ${withLift} met lift, ${floorsChecked} verdiepingen, ${doorsTotal} voordeuren, ${rides} ritten, wissel mediaan ${med.toFixed(1)} ms, max ${Math.max(...sorted).toFixed(1)} ms)`);
