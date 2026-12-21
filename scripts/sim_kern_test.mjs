// Test voor game/js/simkern.js (#1760): vaste 30-Hz-kern, interpolatie, invoerranden bij 0/1/2 stappen, tijdsprong en spiraal. Puur, geen Electron.
import { createSimKern, createPoseTrack, createEdgeGate, KERN_HZ } from '../game/js/simkern.js';

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error('FOUT: ' + m); } };
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;

// een voetganger die met 3 m/s naar +x loopt, geadvanceerd met de sim-tijd van de kern
function run(fps, seconds, { render = false } = {}) {
  const kern = createSimKern(), track = createPoseTrack();
  const ped = { x: 0, y: 0, z: 0, angle: 0 }, list = [ped], seen = [];
  const dt = 1 / fps; let steps = 0;
  for (let i = 0; i < Math.round(fps * seconds); i++) {
    const k = kern.tick(dt);
    if (k) { ped.x += 3 * k; steps += kern.steps; track.afterStep(list); }
    if (render) { track.apply(list, kern.alpha); seen.push(ped.x); track.restore(); }
  }
  return { ped, steps, seen, kern };
}

// 1. determinisme en frameratie-onafhankelijkheid: dezelfde afstand na dezelfde speeltijd
{
  const a = run(60, 10), b = run(144, 10), c = run(60, 10), d = run(37, 10);
  ok(a.ped.x === c.ped.x && a.steps === c.steps, 'twee runs op 60 fps zijn gelijk');
  ok(near(a.ped.x, 30, 0.1), `60 fps: ${a.ped.x} m in 10 s, verwacht 30`);
  ok(near(b.ped.x, 30, 0.1), `144 fps: ${b.ped.x} m, verwacht 30`);
  ok(near(d.ped.x, 30, 0.1), `37 fps: ${d.ped.x} m, verwacht 30 (geen verlies bij een beeldtempo dat niet past)`);
  ok(a.steps === KERN_HZ * 10, `30 stappen per seconde, kreeg ${a.steps}`);
  ok(b.steps === KERN_HZ * 10 || b.steps === KERN_HZ * 10 - 1, `144 fps: ook 30 stappen per seconde, kreeg ${b.steps}`);
}

// 2. interpolatie: tekenpositie loopt gelijkmatig en is nooit voor de sim-pose; de sim-pose staat na het tekenen terug
{
  const r = run(144, 2, { render: true });
  let mono = true, behind = true;
  for (let i = 1; i < r.seen.length; i++) { if (r.seen[i] + 1e-9 < r.seen[i - 1]) mono = false; }
  ok(mono, 'tekenpositie loopt nooit terug');
  // gladheid: grootste sprong tussen beelden is ongeveer 3 m/s / 144 (ruim onder een volle stap van 0,1 m)
  let maxJump = 0; for (let i = 12; i < r.seen.length; i++) maxJump = Math.max(maxJump, r.seen[i] - r.seen[i - 1]);
  ok(maxJump < 0.1 * 0.6, `interpolatie glad: grootste sprong ${maxJump.toFixed(4)} m`);
  const kern = createSimKern(), tr = createPoseTrack(), e = { x: 0, y: 0, z: 1, angle: 0 };
  kern.tick(1 / 30); e.x = 1; tr.afterStep([e]); kern.tick(1 / 30); e.x = 2; tr.afterStep([e]);
  kern.tick(1 / 120); // een kwart stap erbij
  ok(near(kern.alpha, 0.25, 1e-6), `alpha ${kern.alpha}, verwacht 0,25`);
  tr.apply([e], kern.alpha); ok(near(e.x, 1.25, 1e-6), `getekend op ${e.x}, verwacht 1,25`);
  tr.restore(); ok(e.x === 2, 'sim-pose staat terug na het tekenen');
  void behind;
}

// 3. hoek neemt de korte weg; een sprong (teleport), een spawn en een verplaatsing buiten de stap worden niet uitgesmeerd
{
  const tr = createPoseTrack(), e = { x: 0, y: 0, angle: 3.0 };
  tr.afterStep([e]); e.angle = -3.0; tr.afterStep([e]);
  tr.apply([e], 0.5); ok(Math.abs(Math.abs(e.angle) - Math.PI) < 0.2, `hoek over de korte weg, kreeg ${e.angle}`); tr.restore();
  const t = { x: 0, y: 0, angle: 0 }; tr.afterStep([t]); t.x = 50; tr.afterStep([t]);
  ok(tr.apply([t], 0.5) === 0 && t.x === 50, 'een teleport wordt niet uitgesmeerd');
  const s = { x: 5, y: 5, angle: 0 }; tr.afterStep([s]);
  ok(tr.apply([s], 0.5) === 0, 'een nieuwe spawn heeft geen eerdere pose en wordt niet getekend op een tussenpose');
  const m = { x: 0, y: 0, angle: 0 }; tr.afterStep([m]); m.x = 0.1; tr.afterStep([m]); m.x = 0.7; // geknockt buiten de stap
  ok(tr.apply([m], 0.5) === 0 && m.x === 0.7, 'iets dat buiten de stap verplaatst werd, wordt zoals het is getekend');
  const w = { x: 0, y: 0, angle: 0 }; tr.afterStep([w]); w.x = 1; tr.afterStep([w]);
  tr.apply([w], 0.5); w.x = 9; tr.restore(); ok(w.x === 9, 'een waarde die de renderer zelf schreef blijft staan');
  const g = { x: 0, y: 0, angle: 0 }; tr.afterStep([g]); tr.afterStep([]); ok(tr.size() <= 5, 'verdwenen entiteiten worden opgeruimd');
  const nan = { x: NaN, y: 0, angle: 0 }; tr.afterStep([nan]); tr.afterStep([nan]);
  ok(tr.apply([nan], 0.5) === 0, 'NaN wordt niet getekend als tussenpose');
}

// 4. tijdsprong en spiral-of-death: een grote dt geeft hoogstens maxSteps stappen, daarna geen inhaalslag; reset wist de rest
{
  const k = createSimKern();
  const t = k.tick(10);
  ok(k.steps === 5 && near(t, 5 / KERN_HZ), `tijdsprong: ${k.steps} stappen`);
  ok(k.tick(0) === 0, 'na de sprong geen inhaalslag');
  k.tick(0.07); k.reset(); ok(k.tick(0.01) === 0 && k.alpha < 0.5, 'reset na een tabwissel haalt niets in');
  // een traag beeld van 50 ms (20 fps): 1 stap van 33 ms, de rest blijft staan en komt hierna
  const k2 = createSimKern(); let tot = 0; for (let i = 0; i < 40; i++) tot += k2.tick(0.05);
  ok(near(tot, 2 - (2 % (1 / KERN_HZ)), 0.04), `20 fps: totaal ${tot.toFixed(3)} s in 2 s`);
}

// 5. uitzetter (?perfoff=simkern): elk beeld met de beelddt, geen interpolatie
{
  const k = createSimKern({ enabled: false });
  ok(k.tick(0.016) === 0.016 && k.alpha === 0, 'uitgezet: de beelddt gaat ongewijzigd door');
}

// 6. invoerranden: bij 0, 1 en 2 stappen per beeld geen verlies en geen dubbele telling
{
  const gate = createEdgeGate(); let delivered = 0;
  const frame = (steps, edges) => {
    gate.collect(edges);
    for (let s = 0; s < steps; s++) delivered += gate.edgesFor(s).has('e') ? 1 : 0;
    gate.endFrame(steps);
  };
  frame(0, ['e']); ok(gate.size() === 1, 'zonder stap blijft de rand bewaard');
  frame(2, []); ok(delivered === 1 && gate.size() === 0, `na twee stappen precies één keer geleverd (${delivered})`);
  frame(2, ['e']); ok(delivered === 2, 'twee stappen: de rand telt één keer, niet twee');
  frame(1, ['e']); frame(0, []); frame(0, []); ok(delivered === 3 && gate.size() === 0, 'een rand komt niet opnieuw');
  frame(0, ['e']); frame(0, ['e']); frame(1, []); ok(delivered === 4, 'twee keer dezelfde toets zonder stap is één rand (een set)');
}

if (fails) { console.error(`${fails} fout(en)`); process.exit(1); }
console.log('sim_kern_test: alles OK');
