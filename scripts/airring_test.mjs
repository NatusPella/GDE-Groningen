// De ringen in de lucht staan vast en worden bij de nadering steeds groter (eigenaar 29-11: "rare ringen die ook van je weggaan").
// Pure simulatie in schermruimte voor het vliegtuig (45 m/s) en de heli (30 m/s): de camera vliegt mee, de ring wordt elk beeld opnieuw
// bepaald zoals waymarkers3d.js dat doet. Bewijst: de ring staat vast in de wereld, de diepte neemt af, de beeldgrootte neemt toe, geen
// terugsprong, en de oude bemonstering (vanaf je eigen positie) deed dat niet.
//   node scripts/airring_test.mjs
import assert from 'node:assert/strict';
const R = await import('../game/js/airring.js');
let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };

function fly(speed, label, anchored) {
  const goal = [6000, 0]; // een rechte route van 6 km naar het oosten
  const dt = 1 / 30;
  const seen = []; // de ring die het dichtst voor je ligt, per beeld
  let x = 0, prevWorld = null, prevScale = 0, prevDepth = Infinity, jumps = 0, shrinks = 0, moved = 0;
  for (let t = 0; x < goal[0] - 200; t += dt) {
    x += speed * dt;
    const ahead = [[x, 0], [Math.min(goal[0], x + 260), 0]];
    const remaining = goal[0] - x;
    const s = anchored ? R.anchoredSamples(ahead, remaining) : R.legacySamples(ahead);
    if (!s.length) continue;
    const ring = s[0];
    const cam = { x: x - 25, y: 0, z: 80, heading: 0, fov: 1.0, aspect: 1.6 };
    const pr = R.project(cam, { x: ring.x, y: ring.y, z: 80 }, 7);
    if (!pr) continue;
    if (prevWorld && Math.abs(ring.x - prevWorld) > 1e-6) {
      // een andere ring dan het beeld ervoor: dat mag alleen als de vorige gehaald is (de nieuwe ligt VERDER weg)
      if (ring.x > prevWorld) { /* volgende ring: vast in de wereld */ } else moved++;
      if (pr.depth > prevDepth + 1e-6 && ring.x - prevWorld < R.RING_EVERY_M - 1) jumps++;
    }
    if (prevWorld !== null && Math.abs(ring.x - prevWorld) < 1e-6 && pr.scale + 1e-9 < prevScale) shrinks++;
    seen.push({ x: ring.x, depth: pr.depth, scale: pr.scale });
    prevWorld = ring.x; prevScale = pr.scale; prevDepth = pr.depth;
  }
  // per ring: hoe vaak hij van plek verandert
  const byRing = new Map();
  for (const f of seen) byRing.set(Math.round(f.x * 100), (byRing.get(Math.round(f.x * 100)) || 0) + 1);
  return { label, seen, rings: byRing.size, jumps, shrinks, moved };
}

for (const [speed, who] of [[45, 'vliegtuig'], [30, 'heli']]) {
  const a = fly(speed, who, true);
  ok(a.rings >= 40, `${who}: de ringen staan vast: elke ring blijft op zijn plek (${a.rings} verschillende ringen over de vlucht)`);
  ok(a.shrinks === 0, `${who}: een ring wordt tijdens de nadering nooit kleiner (${a.shrinks})`);
  ok(a.moved === 0, `${who}: geen ring springt terug`);
  ok(a.jumps === 0, `${who}: de diepte tot de volgende ring is niet groter dan tot de vorige (${a.jumps} sprongen)`);
  // elke afzonderlijke ring: diepte strikt kleiner, beeldgrootte groter
  let last = null, runDepthOk = true, runScaleOk = true;
  for (const f of a.seen) {
    if (last && last.x === f.x) { if (!(f.depth < last.depth)) runDepthOk = false; if (!(f.scale > last.scale)) runScaleOk = false; }
    last = f;
  }
  ok(runDepthOk && runScaleOk, `${who}: per ring neemt de diepte steeds af en de beeldgrootte steeds toe`);
  // de eerste ring staat altijd minstens RING_MIN_LEAD_M voor je (niet op je neus)
  ok(a.seen.every((f) => f.depth >= R.RING_MIN_LEAD_M), `${who}: geen ring op je neus`);
  // de oude bemonstering: de ring liep met je mee (altijd ~60 m voor je) en je haalde hem nooit in
  const old = fly(speed, who, false);
  const depths = old.seen.map((f) => f.depth);
  const spread = Math.max(...depths) - Math.min(...depths);
  ok(spread < 130 && old.rings > 400, `${who}: de oude bemonstering liet de ring met je meelopen (${old.rings} 'ringen', diepte ${Math.round(Math.min(...depths))}..${Math.round(Math.max(...depths))} m)`);
}

// de bestemming bepaalt de plek: twee beelden na elkaar met dezelfde rest geven dezelfde ringen, ook als de route 5 m verder begint
const s1 = R.anchoredSamples([[1000, 0], [1260, 0]], 3000);
const s2 = R.anchoredSamples([[1030, 0], [1290, 0]], 2970);
ok(s1.length > 0 && s2.length > 0, 'er zijn ringen');
const xs1 = new Set(s1.map((q) => Math.round(q.x))), xs2 = new Set(s2.map((q) => Math.round(q.x)));
ok([...xs1].filter((v) => v >= 1030 + R.RING_MIN_LEAD_M).every((v) => xs2.has(v)), 'dezelfde ringen na een stuk vliegen');
ok(R.anchoredSamples(null, 100).length === 0 && R.anchoredSamples([[0, 0], [1, 0]], 0).length === 0, 'lege invoer');
// bij het doel zelf (minder dan stap + lead) hangt er hooguit nog een ring en nooit op het doel
const nearEnd = R.anchoredSamples([[0, 0], [100, 0]], 100);
ok(nearEnd.every((q) => q.x < 100 - 1), 'geen ring op het doel zelf');
console.log(`airring_test: ${n} controles gehaald`);
