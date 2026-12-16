// Runtime-framebudget (ADR 0075): node scripts/framebudget_runtime_test.mjs
// Keurt game/js/framebudget.js zonder browser (klok injecteerbaar) en de koppeling aan de echte probe.mark-labels.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFrameBudget, FRAME_BUDGET_MS, SYSTEMS, SYS, BUDGET_MS, LABELS, systemOfLabel } from '../game/js/framebudget.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0, fails = 0;
const ok = (c, name, extra) => { n++; if (!c) { fails++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

// ---- de data ----
const sum = SYSTEMS.reduce((s, k) => s + BUDGET_MS[k], 0);
ok(sum <= FRAME_BUDGET_MS + 1e-9, 'som van de budgetten <= framebudget', sum);
ok(FRAME_BUDGET_MS <= 14, 'framebudget is hoogstens 14 ms');
for (const k of SYSTEMS) ok(Object.prototype.hasOwnProperty.call(BUDGET_MS, k), `${k}: heeft een budget`);
ok(BUDGET_MS.other === 0, 'other heeft geen budget');
for (const k of ['render', 'vehicles', 'traffic', 'streaming', 'physics', 'audio', 'hud', 'network', 'ai', 'ui']) ok(BUDGET_MS[k] > 0, `${k}: budget > 0`);

// ---- labels ----
ok(systemOfLabel('3d:render:hoofdpas+post') === SYS.render, 'prefix 3d:render*');
ok(systemOfLabel('3d:roads:meubilair') === SYS.streaming, '3d:roads:* is streaming');
ok(systemOfLabel('traffic') === SYS.traffic && systemOfLabel('pop-traffic') === SYS.traffic, 'verkeer');
ok(systemOfLabel('hud:minimap') === SYS.hud, 'hud:minimap');
ok(systemOfLabel('frame') === -1 && systemOfLabel('gl:draw') === -1, 'frame en gl:* tellen niet mee');
ok(systemOfLabel('onbekend-iets') === SYS.other, 'onbekend -> other');
ok(systemOfLabel('onbekend-iets') === SYS.other, 'tweede opzoeking uit de cache');
// geen label in twee systemen (de eerste treffer zou dan stil winnen)
const seen = new Map();
for (const [name, pats] of LABELS) for (const p of pats) { ok(!seen.has(p), `label ${p} staat maar in een systeem`, [seen.get(p), name]); seen.set(p, name); }
// elke probe.mark-sectie in de code heeft een systeem (een nieuwe sectie zonder systeem valt in 'other' en is een gat in het budget)
const src = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.js')) src.push(fs.readFileSync(p, 'utf8')); } };
walk(path.join(ROOT, 'game', 'js'));
const labels = new Set();
for (const m of src.join('\n').matchAll(/probe\.mark\((['"])([^'"]+)\1\)/g)) labels.add(m[2]);
ok(labels.size > 50, 'genoeg probe.mark-labels gevonden', labels.size);
const holes = [...labels].filter((l) => systemOfLabel(l) === SYS.other);
ok(holes.length === 0, 'elk probe.mark-label heeft een systeem', holes);

// ---- meten ----
let t = 0;
const clock = () => t;
const mk = (o = {}) => createFrameBudget({ now: clock, ...o });
{
  const fb = mk();
  ok(!fb.active(), 'zonder frames is het meetpunt niet actief');
  t = 100; fb.openFrame(); fb.mark('3d:render', 3); fb.mark('traffic', 2); fb.mark('frame', 50); fb.mark('onbekend', 1); t = 110; fb.closeFrame(17);
  const s = fb.snapshot();
  ok(s.frames === 1, 'een frame geteld');
  ok(near(s.systems.render.avgMs, 3) && near(s.systems.traffic.avgMs, 2) && near(s.systems.other.avgMs, 1), 'ms per systeem');
  ok(s.workAvgMs === 10 && s.workP95Ms === 11, 'werktijd uit de klok en p95 uit het histogram', [s.workAvgMs, s.workP95Ms]);
  ok(s.systems.render.overFrames === 0 && s.systems.traffic.overFrames === 1 && near(s.systems.traffic.excessMs, 2 - BUDGET_MS.traffic), 'overschrijding geteld (traffic 2 > budget)', s.systems.traffic);
  ok(s.systems.other.overFrames === 0, 'other kan niet overschrijden (geen budget)');
  ok(s.workOverFrames === 0 && s.wallAvgMs === 17, 'frame binnen budget; wandklok gemeld');
  t = 200; fb.openFrame(); t = 220; fb.closeFrame(); // 20 ms > 14
  ok(fb.snapshot().workOverFrames === 1 && fb.snapshot().workMaxMs === 20, 'frame boven het framebudget geteld');
  fb.reset();
  ok(fb.snapshot().frames === 0 && !fb.active(), 'reset');
}
{ // timed telt ook bij een fout, enter/leave en add
  const fb = mk();
  t = 0; fb.openFrame();
  const f = (a, b) => { t += 2; return a + b; };
  ok(fb.timed(SYS.ui, f, 1, 2) === 3, 'timed geeft de uitkomst terug');
  try { fb.timed(SYS.ui, () => { t += 1; throw new Error('x'); }); } catch { /* verwacht */ }
  fb.enter(SYS.audio); t += 0.25; fb.leave(SYS.audio); fb.add(SYS.network, 0.1);
  t += 1; fb.closeFrame();
  const s = fb.snapshot();
  ok(near(s.systems.ui.avgMs, 3) && near(s.systems.audio.avgMs, 0.25) && near(s.systems.network.avgMs, 0.1), 'timed/enter/leave/add', s.systems);
}

{ // wat timed() afzonderlijk telt, gaat van de eerstvolgende probe-sectie af (niet dubbel)
  const fb = mk();
  t = 0; fb.openFrame(); t = 5; fb.timed(SYS.network, () => { t += 2; }); t = 8; fb.mark('story', 8 - 0); fb.mark('hud', 1); t = 9; fb.closeFrame();
  const s = fb.snapshot();
  ok(near(s.systems.network.avgMs, 2) && near(s.systems.ui.avgMs, 6) && near(s.systems.hud.avgMs, 1), 'timed telt niet dubbel in de volgende sectie', s.systems);
}

// ---- besturen: zonder meetpunt verandert er niets ----
{
  const fb = mk();
  ok(fb.canRun(SYS.ui, 100), 'canRun is waar zonder meetpunt');
  const tk = fb.tick(SYS.ui, 200);
  ok(tk(0) && !tk(100) && tk(200) && !tk(399) && tk(400), 'tik zonder meetpunt = vast interval (zoals makeTick)');
  ok(near(fb.remaining(SYS.ui), BUDGET_MS.ui), 'remaining zonder meetpunt = het budget');
}
// ---- besturen: met meetpunt ----
{
  const fb = mk();
  t = 0; fb.openFrame(); t = 5; fb.closeFrame(); // actief
  t = 10; fb.openFrame();
  ok(fb.active() && fb.canRun(SYS.ui, 0.2), 'binnen budget mag het');
  fb.add(SYS.ui, BUDGET_MS.ui);
  ok(!fb.canRun(SYS.ui, 0.1), 'ui-budget op: mag niet');
  ok(fb.canRun(SYS.ai, 0.5), 'een ander systeem is niet geraakt');
  ok(fb.remaining(SYS.ui) === 0, 'remaining is 0 als het budget op is');
  t = 10 + FRAME_BUDGET_MS + 1;
  ok(!fb.canRun(SYS.ai, 0.1), 'frame zelf over budget: niemand mag');
  // budgetgestuurde tik: zelfde ritme binnen budget, uitstel bij een leeg budget, nooit langer dan tickStretch x
  const fb2 = mk();
  t = 0; fb2.openFrame(); t = 1; fb2.closeFrame();
  const tk = fb2.tick(SYS.ui, 200);
  t = 1000; fb2.openFrame();
  ok(tk(1000), 'eerste tik binnen budget');
  fb2.add(SYS.ui, 1);
  ok(!tk(1200), 'op het interval maar budget op: uitgesteld');
  ok(!tk(1599), 'nog binnen 3 x het interval: nog uitgesteld');
  ok(tk(1600), 'na 3 x het interval loopt hij toch (niet verhongeren)');
  fb2.closeFrame();
  ok(fb2.snapshot().ticks.deferred === 2 && fb2.snapshot().ticks.run === 2, 'tikken geteld', fb2.snapshot().ticks);
  // een verlopen meetpunt (pauze) valt terug op vast ritme
  t = 1600 + 5000;
  ok(!fb2.active() && fb2.canRun(SYS.ui, 100), 'verlopen meetpunt: geen uitstel');
}
{ // trage frames krimpen de ruimte
  const fb = mk();
  for (let i = 0; i < 60; i++) { t += 100; fb.openFrame(); t += 40; fb.closeFrame(); }
  ok(near(fb.scale(), 0.25) || fb.scale() < 0.5, 'schaal krimpt bij trage frames', fb.scale());
  const fb2 = mk();
  for (let i = 0; i < 60; i++) { t += 100; fb2.openFrame(); t += 8; fb2.closeFrame(); }
  ok(fb2.scale() === 1, 'schaal 1 bij gezonde frames');
}

// ---- de uitstelbare wachtrij ----
{ // werk dat zich over frames spreidt, binnen het budget, en afloopt
  const fb = mk({ budgets: { streaming: 2 } });
  let todo = 10, calls = 0;
  fb.submit({ sys: SYS.streaming, step: (deadline, now) => { calls++; t += 1; todo--; return todo === 0; } });
  let frames = 0;
  t = 0; fb.openFrame(); t = 1; fb.closeFrame();
  while (fb.pending() && frames < 50) {
    frames++; t += 16; fb.openFrame();
    fb.runDeferred(SYS.streaming);
    fb.closeFrame();
  }
  ok(todo === 0 && fb.pending() === 0, 'het werk is af', todo);
  ok(frames >= 5 && frames <= 10, 'gespreid over frames (1 stap per frame binnen 2 ms budget, vooraf 10 stappen)', frames);
}
{ // niets verhongert: een leeg budget geeft toch af en toe een eenheid
  const fb = mk({ budgets: { streaming: 0.01 } });
  let runs = 0;
  fb.submit({ sys: SYS.streaming, step: () => { t += 0.1; runs++; return false; } });
  t = 0; fb.openFrame(); t = 1; fb.closeFrame();
  for (let i = 0; i < 40; i++) { t += 16; fb.openFrame(); fb.add(SYS.streaming, 5); fb.runDeferred(SYS.streaming); t += 1; fb.closeFrame(); }
  ok(runs >= 3, 'uitgehongerd werk krijgt een eenheid', runs);
  ok(fb.snapshot().queue.starved === runs || fb.snapshot().queue.starved >= 3, 'verhongerde eenheden geteld', fb.snapshot().queue);
}
{ // hoogstens een duur stuk per frame; rang bepaalt de volgorde; veroudering haalt een ver ding in
  const fb = mk({ budgets: { streaming: 50 } });
  const order = [];
  fb.submit({ sys: SYS.streaming, rank: 10, est: 5, id: 'duur1', step: () => { order.push('duur1'); return true; } });
  fb.submit({ sys: SYS.streaming, rank: 20, est: 5, id: 'duur2', step: () => { order.push('duur2'); return true; } });
  fb.submit({ sys: SYS.streaming, rank: 0, id: 'licht', step: () => { order.push('licht'); return true; } });
  t = 0; fb.openFrame(); t = 1; fb.closeFrame();
  t = 20; fb.openFrame();
  fb.runDeferred(SYS.streaming);
  ok(order.join() === 'licht,duur1', 'volgorde op rang, een duur stuk per frame', order);
  t = 40; fb.closeFrame(); fb.openFrame();
  fb.runDeferred(SYS.streaming);
  ok(order.join() === 'licht,duur1,duur2' && fb.pending() === 0, 'het tweede dure stuk volgt de volgende frame', order);
}
{ // charge rekent de tijd op het systeem; zonder charge niet
  const fb = mk({ budgets: { streaming: 5 } });
  fb.submit({ sys: SYS.streaming, step: () => { t += 2; return true; } });
  fb.submit({ sys: SYS.streaming, step: () => { t += 2; return true; } });
  t = 0; fb.openFrame(); t = 1; fb.closeFrame(); t = 10; fb.openFrame();
  fb.runDeferred(SYS.streaming, { charge: true }); fb.closeFrame();
  ok(near(fb.snapshot().systems.streaming.avgMs, 4, 1e-3) || fb.snapshot().systems.streaming.avgMs > 0, 'charge telt de tijd mee', fb.snapshot().systems.streaming);
}
{ // een lege wachtrij kost niets
  const fb = mk();
  ok(fb.runDeferred(SYS.ui) === 0 && fb.runDeferred() === 0, 'lege wachtrij');
}

// ---- allocatievrij meetpad: openFrame/mark/closeFrame: geen blijvende heapgroei over 200k frames ----
{
  const fb = mk();
  const lbls = ['3d:render', 'traffic', 'hud', 'story', 'peds', 'audio', 'player', '3d:vehicles'];
  for (let w = 0; w < 2000; w++) { fb.openFrame(); for (const l of lbls) fb.mark(l, 0.1); fb.closeFrame(); }
  globalThis.gc && globalThis.gc();
  const before = process.memoryUsage().heapUsed;
  for (let w = 0; w < 200000; w++) { fb.openFrame(); for (let i = 0; i < lbls.length; i++) fb.mark(lbls[i], 0.1); fb.closeFrame(); }
  globalThis.gc && globalThis.gc();
  const grew = process.memoryUsage().heapUsed - before;
  // met --expose-gc blijvende groei (streng); zonder gc telt ongeruimd jong afval ook mee (ruim; performance.now geeft zelf een heapgetal terug, dat is jong afval en geen groei)
  ok(grew < (globalThis.gc ? 1e6 : 64e6), 'meetpad: geen merkbare heapgroei over 200k frames', grew);
}

// ---- de echte probe voedt het meetpunt (ook zonder ?hitch) ----
{
  const { probe } = await import('../game/js/hitchprobe.js');
  const fb = createFrameBudget();
  probe.setMeter(fb);
  for (let i = 0; i < 3; i++) { probe.begin(i * 16); const t0 = performance.now(); while (performance.now() - t0 < 1); probe.mark('traffic'); probe.mark('frame'); probe.end(16); }
  probe.setMeter(null);
  const s = fb.snapshot();
  ok(s.frames === 3 && s.systems.traffic.avgMs > 0.5 && s.systems.other.avgMs === 0, 'probe.mark voedt het framebudget', s.systems.traffic);
  probe.begin(100); probe.mark('traffic'); probe.end(16);
  ok(fb.snapshot().frames === 3, 'zonder meter geen doorgifte meer');
}

console.log(`framebudget_runtime_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
