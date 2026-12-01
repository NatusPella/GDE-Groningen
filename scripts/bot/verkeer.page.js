// Page half (run.mjs --page=...): botsing met schade (devInvuln UIT), politie bij gezocht, en vastlopers bij voetgangers en verkeer
// rond de Vismarkt. Alles gaat als 'feel'-gebeurtenis naar het logboek, met beelden. 1-12.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
for (let i = 0; i < 600 && !window.__bot; i++) await sleep(100);
const B = window.__bot;
if (!B) return JSON.stringify({ result: 'FOUT', reason: 'window.__bot ontbreekt' });
const world = B.world, player = B.player;
world.devInvuln = false;
const out = {};
const BH = await imp('buildinghit'), UT = await imp('util');
const T = () => B.time();
const feel = (wat, data) => { out[wat] = data; B.log('feel', { wat, ...data }); };
const r1 = (v) => Math.round(v * 10) / 10;
for (let i = 0; i < 120; i++) { const s = B.status(); if (s.blocking.pauseMenu) await B.press('escape'); else if (s.blocking.cinematic || s.blocking.banner) { B.down(' '); await sleep(1300); B.up(' '); } else if (i > 6 && !s.blocking.loading && !s.blocking.talk) break; await sleep(250); }
B.releaseAll();

// A. botsing: de eerste auto, gas, tot hij ergens tegenaan rijdt; de speler is niet onkwetsbaar
try {
  const car = (world.vehicles || []).find((v) => v.isHeroCar && !v.wrecked);
  if (car) {
    player.x = car.x + Math.cos(car.angle + Math.PI / 2) * 2.2; player.y = car.y + Math.sin(car.angle + Math.PI / 2) * 2.2;
    await sleep(900); await B.press('e', 120);
    for (let i = 0; i < 60 && !player.inVehicle; i++) await sleep(50);
    if (player.inVehicle) {
      const v = player.inVehicle; const hp0 = v.health, ph0 = world.health ?? player.health;
      // een droge richting met een gebouw voor je (geen water: het kanaal slokte de auto in eerdere proeven)
      let best = null;
      for (let k = 0; k < 36; k++) {
        const a = k * Math.PI / 18; let wet = false, hit = null;
        for (let d = 6; d <= 90 && !wet && hit == null; d += 1) { const x = v.x + Math.cos(a) * d, y = v.y + Math.sin(a) * d; if (UT.isInWater(world.map, x, y)) wet = true; else if (BH.insideBuilding(world.map, x, y)) hit = d; }
        if (!wet && hit != null && hit >= 35 && (!best || hit > best.hit)) best = { a, hit };
      }
      feel('botsing-richting', { gekozen: !!best, afstandTotGebouw: best ? best.hit : null });
      if (best) v.angle = best.a;
      await sleep(500);
      const t0 = T(); let hit = null, stopped = null;
      B.down('w');
      let last = { x: v.x, y: v.y }, vmax = 0;
      for (let i = 0; i < 100; i++) {
        await sleep(100); vmax = Math.max(vmax, Math.abs(v.speed));
        if (hit == null && v.health < hp0 - 1) { feel('botsing-snelheid', { kmh: r1(vmax * 3.6) }); hit = r1(T() - t0); B.shot('verkeer-botsing-1'); }
        if (hit != null && Math.abs(v.speed) < 0.5) { stopped = r1(T() - t0); break; }
      }
      B.up('w');
      await sleep(600);
      B.shot('verkeer-botsing-2');
      feel('botsing', { hpVoor: r1(hp0), hpNa: r1(v.health), spelerVoor: ph0, spelerNa: world.health ?? player.health, eersteSlagS: hit, stilS: stopped, wrecked: !!v.wrecked, rookt: !!v.smoking, afstand: r1(Math.hypot(v.x - last.x, v.y - last.y)), melding: (B.status().msgs || []).slice(-3) });
      for (let i = 0; i < 20 && player.inVehicle; i++) { await B.press('e', 100); await sleep(250); }
    } else feel('botsing', { fout: 'niet ingestapt' });
  }
} catch (e) { feel('botsing-fout', { msg: String(e && e.message || e).slice(0, 200) }); }
B.releaseAll();

// B. gezocht: een ding gezien door de politie; hoe snel is er politie, en doet ze iets zichtbaars
try {
  const CR = await imp('crime');
  const pol = () => (world.vehicles || []).filter((v) => v.isPolice && !v.wrecked);
  const afst = (v) => Math.hypot(v.x - player.x, v.y - player.y);
  const n0 = pol().length;
  CR.reportCrime(world, 'copBump', { seen: true });
  CR.reportCrime(world, 'copBump', { seen: true });
  const t0 = T(); let eerste = null, dichtbij = null; const rows = [];
  for (let i = 0; i < 160; i++) {
    await sleep(250);
    const p = pol(); const d = p.length ? Math.min(...p.map(afst)) : null;
    if (eerste == null && p.some((v) => v.chasing || v.pursuit || v.chase)) eerste = r1(T() - t0);
    if (dichtbij == null && d != null && d < 25) { dichtbij = r1(T() - t0); B.shot('verkeer-politie-dichtbij'); }
    if (i % 20 === 0) rows.push({ t: r1(T() - t0), wanted: world.wanted, politie: p.length, dichtst: d == null ? null : Math.round(d) });
  }
  B.shot('verkeer-politie-na40s');
  feel('politie', { wanted: world.wanted, voor: n0, eersteAchtervolgingS: eerste, binnen25mS: dichtbij, rows });
} catch (e) { feel('politie-fout', { msg: String(e && e.message || e).slice(0, 200) }); }
B.releaseAll();

// C. vastlopers: 40 s rond de Vismarkt; voetgangers en auto's die niet bewegen en dat niet horen te doen
try {
  world.wanted = 0;
  player.x = 38; player.y = 230; player.vx = player.vy = 0;
  await sleep(6000);
  const snap = () => ({ peds: (world.pedestrians || []).map((p) => ({ k: p, x: p.x, y: p.y })), cars: (world.vehicles || []).filter((v) => !v.isPlane && !v.isBoat).map((v) => ({ k: v, x: v.x, y: v.y })) });
  const a = snap(); B.shot('verkeer-markt-0'); await sleep(20000); B.shot('verkeer-markt-20'); const b = snap(); await sleep(20000); const c = snap();
  const stil = (s0, s1, s2, r) => s0.filter((q) => Math.hypot(q.x - player.x, q.y - player.y) < r).filter((q) => { const q1 = s1.find((z) => z.k === q.k), q2 = s2.find((z) => z.k === q.k); return q1 && q2 && Math.hypot(q.x - q1.x, q.y - q1.y) < 0.3 && Math.hypot(q.x - q2.x, q.y - q2.y) < 0.3; });
  const ps = stil(a.peds, b.peds, c.peds, 60), cs = stil(a.cars, b.cars, c.cars, 80);
  const near = (list) => list.slice(0, 8).map((q) => ({ x: Math.round(q.x), y: Math.round(q.y), soort: q.k.model ? q.k.model.name : (q.k.kind || q.k.state || ''), staat: q.k.parked ? 'geparkeerd' : q.k.state || q.k.mode || '', zit: !!q.k.zit, bezig: q.k.activity || q.k.bezig || null }));
  // voertuigen die door elkaar staan: middelpunten dichter dan de halve lengtes
  const over = []; const vs = (world.vehicles || []).filter((v) => !v.isPlane && !v.isBoat && Math.hypot(v.x - player.x, v.y - player.y) < 80);
  for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) { const d = Math.hypot(vs[i].x - vs[j].x, vs[i].y - vs[j].y); if (d < Math.min(vs[i].model.wid, vs[j].model.wid) * 0.9) over.push({ x: Math.round(vs[i].x), y: Math.round(vs[i].y), d: r1(d) }); }
  feel('vastlopers', { voetgangers: a.peds.filter((p) => Math.hypot(p.x - player.x, p.y - player.y) < 60).length, stilVoetgangers: ps.length, voorbeeldenP: near(ps), auto: a.cars.filter((p) => Math.hypot(p.x - player.x, p.y - player.y) < 80).length, stilAutos: cs.length, voorbeeldenA: near(cs), doorElkaar: over.slice(0, 8) });
} catch (e) { feel('vastlopers-fout', { msg: String(e && e.message || e).slice(0, 200) }); }
return JSON.stringify({ result: 'KLAAR', reason: 'verkeer', out });
