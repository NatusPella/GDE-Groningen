// Page half (run.mjs --page=..., met GDE_ELECTRON_FLAGS=--hitch): rijdt de eerste auto langs de ergste haperplek van de route
// (van (-1160,-480) naar (-1175,-320)) en leest de hapermeter (window.__hitch): welke secties kosten de trage frames, welke shaders zijn nieuw.
// Elke fase apart: koude start (eerste keer) en een tweede rit over dezelfde plek (warm). 1-12.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
for (let i = 0; i < 600 && !window.__bot; i++) await sleep(100);
const B = window.__bot;
if (!B) return JSON.stringify({ result: 'FOUT', reason: 'window.__bot ontbreekt' });
const world = B.world, player = B.player;
for (let i = 0; i < 120; i++) { const s = B.status(); if (s.blocking.pauseMenu) await B.press('escape'); else if (s.blocking.cinematic || s.blocking.banner) { B.down(' '); await sleep(1300); B.up(' '); } else if (i > 6 && !s.blocking.loading && !s.blocking.talk) break; await sleep(250); }
B.releaseAll(); world.devInvuln = true;
const car = (world.vehicles || []).find((v) => v.isHeroCar && !v.wrecked);
player.x = car.x + Math.cos(car.angle + Math.PI / 2) * 2.2; player.y = car.y + Math.sin(car.angle + Math.PI / 2) * 2.2;
await sleep(900); await B.press('e', 120);
for (let i = 0; i < 60 && !player.inVehicle; i++) await sleep(50);
const v = player.inVehicle;
const probe = () => window.__hitch;
// welke voorwerpen laten bij het tekenen een nieuw programma linken? Material.onBuild draait bij elke programmabouw, met het voorwerp erbij
const THREE = await import('/vendor/npm/three@0.160.0/build/three.module.js').catch(() => null);
const bijTekenen = [];
if (THREE && THREE.Material) {
  const oud = THREE.Material.prototype.onBuild;
  THREE.Material.prototype.onBuild = function (object, p, renderer) {
    try {
      const pw = window.__programWatch;
      const stack = String(new Error().stack || ''); // alleen programma's die bij het tekenen ontstaan (renderObject), niet door renderer.compile of de prewarm
      if (pw && pw.started && !pw.compiling && /renderObject|renderBufferDirect|renderScene/.test(stack) && !/ compile |.compile |prewarm/i.test(stack.split(String.fromCharCode(10)).slice(0, 14).join(' ')) && bijTekenen.length < 80) {
        let top = object; while (top && top.parent && top.parent.type !== 'Scene') top = top.parent;
        bijTekenen.push({ obj: object.name || object.type, root: top ? (top.name || top.type) : null, mat: this.name || this.type, matId: this.id, depth: !!(this.isMeshDepthMaterial || this.isMeshDistanceMaterial), puntLichten: p.numPointLights, spot: p.numSpotLights, dubbel: !!p.doubleSided, mist: !!p.useFog, skin: !!p.skinning, instanced: !!p.instancing, tgt: p.outputColorSpace, schaduw: !!p.shadowMapEnabled });
      }
    } catch (e) { /* diagnostiek */ }
    if (oud) oud.call(this, object, p, renderer);
  };
}
const ms = (a) => Math.round(a * 10) / 10;
const rit = async (naam, van) => {
  v.x = van[0]; v.y = van[1]; v.angle = Math.atan2(160, -15); v.speed = 0;
  player.x = v.x; player.y = v.y;
  await sleep(1500);
  const h0 = probe() && probe().summary ? probe().summary() : null;
  const n0 = h0 && h0.slow ? h0.slow.length : 0;
  B.down('w');
  const t0 = B.time(); const rows = [];
  let last = performance.now(), maxGap = 0, gaps100 = 0;
  const tik = (t) => { const d = t - last; last = t; if (d > maxGap) maxGap = d; if (d > 100) gaps100++; if (B.time() - t0 < 14) requestAnimationFrame(tik); };
  requestAnimationFrame(tik);
  while (B.time() - t0 < 14) { await sleep(500); rows.push([ms(B.time() - t0), Math.round(v.x), Math.round(v.y), ms(Math.abs(v.speed))]); }
  B.up('w'); await sleep(400);
  const h1 = probe() && probe().summary ? probe().summary() : null;
  const secties = h1 && h1.sections ? Object.fromEntries(Object.entries(h1.sections).slice(0, 14)) : null; // gemiddelde ms per frame per sectie sinds de start
  const slow = h1 && h1.slow ? h1.slow.slice(n0) : [];
  const worst = slow.slice().sort((a, b) => (b.ms || 0) - (a.ms || 0)).slice(0, 5).map((s) => ({ ms: Math.round(s.ms || 0), top: s.top ? s.top.slice(0, 4) : null, programs: s.programs ? s.programs.length : 0, pend: s.pending || null }));
  const pw = window.__programWatch; const pwStats = pw ? pw.stats() : null; const pwDraw = pw ? pw.late().filter((l) => l.phase === 'draw').slice(-12) : null;
  const lijst = bijTekenen.splice(0); const tel = {}; for (const q of lijst) { const k = [q.root, q.obj, q.mat, q.depth ? 'diepte' : '', 'punt' + q.puntLichten, q.dubbel ? 'dubbel' : '', q.mist ? '' : 'zondermist', q.skin ? 'skin' : '', q.instanced ? 'inst' : '', q.schaduw ? '' : 'zonderschaduw'].join('|'); tel[k] = (tel[k] || 0) + 1; }
  B.log('feel', { wat: 'haperplek-' + naam, tekenLink: tel, programWatch: pwStats, bijHetTekenen: pwDraw, secties, pieken: h1 && h1.peaks ? h1.peaks : null, shaders: h1 && h1.programs ? h1.programs.length : null, shaderNamen: h1 && h1.programs ? h1.programs.slice(-12).map((p) => p.name) : null, maxGapMs: Math.round(maxGap), boven100: gaps100, traag: slow.length, worst, eind: rows[rows.length - 1], rows: rows.filter((_, i) => i % 3 === 0) });
  return { naam, maxGap: Math.round(maxGap), gaps100, worst };
};
if (probe() && probe().reset) probe().reset();
if (window.__programWatch) window.__programWatch.markStart(); // vanaf hier telt een nieuw programma als na de start (bij het tekenen = hapering)
const a = await rit('koud', [-1160, -480]);
B.shot('haperplek-koud');
const b = await rit('warm', [-1160, -480]);
B.shot('haperplek-warm');
return JSON.stringify({ result: 'KLAAR', reason: 'haperplek', a, b, heeftProbe: !!probe() });
