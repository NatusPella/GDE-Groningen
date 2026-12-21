// Frame-cost probe for scripts/perf/run.sh (desktop --bench-eval, runs at
// dom-ready): main-thread time per animation frame (every rAF callback that
// shares a frame timestamp is summed), long tasks, and optional GPU time
// through EXT_disjoint_timer_query_webgl2 around each frame's callbacks.
(() => {
  if (window.__perfHook) return;
  // the boot timeline of PERF_ONLY=wegenklaar (#247): every 250 ms, until the menu is up, what the menu gate waits for
  // [ms, buildings + roads still to build, the viewpoint's tiles in, number of load marks]; routes.js hands it in with the gate's report
  const boot = window.__bootLog = [];
  const bootIv = setInterval(() => {
    const st = window.__menuPlekken && window.__menuPlekken.stand ? window.__menuPlekken.stand() : null;
    boot.push([Math.round(performance.now()), st && st.wacht ? st.wacht.buildings + st.wacht.roads : null, st ? st.tegels : null, window.__loadMarks ? Object.keys(window.__loadMarks).length : 0]);
    if ((window.__loadMarks && window.__loadMarks.menu) || boot.length > 1200) clearInterval(bootIv);
  }, 250);
  const H = window.__perfHook = { frames: [], longTasks: [], gpuSum: 0, recording: false, gl: null, ext: null, gpuState: 'off' };
  const raf = window.requestAnimationFrame.bind(window);
  let frameTs = -1, cpu = 0;
  const pending = []; // [query, frame index]
  // 30-fps norm (ADR 0079, PERF_FRAMES=1): the frame series itself, per frame the GPU ms, whether a load screen was up and, for a slow
  // frame, its likely cause (gc: the heap dropped; shader: a new program; streaming: tile work queued). Only while recording.
  const S = { gpu: [], load: [], cause: [], heap: 0, progs: -1, slow: 33.8 };
  // i: the frame just finished, ts: the start of the next one; the counters moved during frame i's work
  const note = (i, ts) => {
    const mem = performance.memory ? performance.memory.usedJSHeapSize : 0;
    const c = window.__perfCounters ? window.__perfCounters() : null;
    if (ts - frameTs > S.slow) S.cause[i] = S.heap - mem > 2e6 ? 'gc' : c && S.progs >= 0 && c[0] > S.progs ? 'shader' : c && c[1] > 0 ? 'streaming' : '';
    S.heap = mem; if (c) S.progs = c[0];
    S.load[i] = document.getElementById('load-screen') ? 1 : 0;
  };
  const flush = (ts) => {
    if (frameTs >= 0 && H.recording) { H.frames.push([frameTs, cpu]); hookProbe(); samplePasses(); if (window.__perfFrames) note(H.frames.length - 1, ts); }
    frameTs = ts; cpu = 0;
  };
  const pollGpu = () => {
    const gl = H.gl, ext = H.ext;
    while (pending.length) {
      const [q, fi] = pending[0];
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      pending.shift();
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; H.gpuSum += ms; if (window.__perfFrames) S.gpu[fi] = (S.gpu[fi] || 0) + ms; }
      gl.deleteQuery(q);
    }
  };
  // GPU time: one query around the RENDER only (21-12, docs/PERF-ANALYSE-21-12.md: a query around the whole rAF callback counted CPU
  // idle gaps as GPU time). The game brackets its main pass with gputimer.js beginGpuFrame/endGpuFrame, which call renderBegin/renderEnd
  // here while the hook holds the timer extension; summed per frame. gpuAvg is the total over the frames.
  let rq = null;
  H.renderBegin = () => {
    if (!H.ext || !H.recording || rq) return;
    pollGpu();
    if (pending.length < 32) { rq = H.gl.createQuery(); H.gl.beginQuery(H.ext.TIME_ELAPSED_EXT, rq); }
  };
  H.renderEnd = () => {
    if (!rq) return;
    H.gl.endQuery(H.ext.TIME_ELAPSED_EXT); pending.push([rq, H.frames.length]); rq = null;
  };
  window.requestAnimationFrame = (cb) => raf((ts) => {
    if (ts !== frameTs) flush(ts);
    const t0 = performance.now();
    try { cb(ts); } finally { cpu += performance.now() - t0; }
  });
  H.enableGpu = (gl) => {
    if (window.__perfNoGpu) { H.gpuState = 'uit (PERF_NOGPU)'; return H.gpuState; } // prestatiedoel (ADR 0074): de tijdquery rond elke rAF is meetoverhead
    H.gl = gl;
    H.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    H.gpuState = H.ext ? 'on' : 'unavailable';
    return H.gpuState;
  };
  try {
    new PerformanceObserver((list) => {
      if (!H.recording) return;
      for (const e of list.getEntries()) H.longTasks.push(Math.round(e.duration));
    }).observe({ type: 'longtask', buffered: false });
  } catch (e) { H.longTaskState = 'unavailable'; }
  // per-system and per-render-pass counters (#1758): the game's frame guard times every system it runs (framesafe.js probe) and the post chain
  // times its passes (postfx3d.js passMs); while recording the hook sums count, total and max per name, read as H.stop().marks. The owner
  // runs this once; nothing here runs outside a recording.
  const M = new Map();
  const mark = (name, ms) => { let m = M.get(name); if (!m) { m = { n: 0, sum: 0, max: 0 }; M.set(name, m); } m.n++; m.sum += ms; if (ms > m.max) m.max = ms; };
  H.mark = mark;
  const hookProbe = () => { const fg = window.__frameGuard; if (fg && fg.probe !== mark) fg.probe = mark; return fg; };
  const samplePasses = () => {
    const pf = window.__scene3d && window.__scene3d.postfx;
    if (!pf || !pf.passMs) return;
    pf.passMs.forEach((ms, i) => { if (ms >= 0) mark('pass:' + i, ms); });
  };
  const marksOut = () => {
    const out = {}, r2 = (x) => Math.round(x * 100) / 100;
    for (const [k, m] of M) out[k] = { n: m.n, avg: r2(m.sum / m.n), max: r2(m.max), perFrame: H.frames.length ? r2(m.sum / H.frames.length) : 0 };
    return out;
  };
  H.start = () => { M.clear(); hookProbe(); H.frames = []; H.longTasks = []; H.gpuSum = 0; pending.length = 0; S.gpu = []; S.load = []; S.cause = []; S.progs = -1; H.recording = true; };
  // the frame series for the 30-fps norm (scripts/perf/norm30_rules.mjs): frame k is the interval from frame k to k+1, with the work
  // (cpu), GPU ms and load-screen flag of frame k; boot0 = performance.now() of the first frame (the load window counts from the boot)
  const series = (f) => {
    const n = Math.max(0, f.length - 1), r1 = (x) => Math.round(x * 10) / 10;
    const out = { boot0: f.length ? r1(f[0][0]) : 0, t: [], dt: [], cpu: [], gpu: [], load: [], cause: {} };
    for (let k = 0; k < n; k++) {
      out.t.push(r1(f[k][0] - f[0][0])); out.dt.push(r1(f[k + 1][0] - f[k][0])); out.cpu.push(r1(f[k][1]));
      out.gpu.push(S.gpu[k] === undefined ? -1 : r1(S.gpu[k])); out.load.push(S.load[k] || 0);
      if (S.cause[k] !== undefined) out.cause[k] = S.cause[k];
    }
    return out;
  };
  // #804: frame pacing. De frame-intervallen horen op veelvouden van de schermperiode (16,7 ms bij
  // 60 Hz) te vallen; valt een interval ertussenin, dan is de cadans niet vsync-gebonden. Daarnaast
  // laat `cpuBovenEenBeeld` zien of de hoofdthread zelf over het beeldbudget gaat: dan is de volgende
  // emmer (33,3 ms) onvermijdelijk en is het geen planningsfout maar werk.
  const pacingStats = (frames) => {
    const R = 1000 / 60;
    const dts = [], cpus = [];
    for (let i = 1; i < frames.length; i++) { dts.push(frames[i][0] - frames[i - 1][0]); cpus.push(frames[i][1]); }
    const buckets = { een: 0, twee: 0, drie: 0, vier: 0, anders: 0 };
    for (const d of dts) {
      let n = 0;
      for (const k of [1, 2, 3, 4]) if (Math.abs(d - k * R) <= 4) { n = k; break; }
      if (n === 1) buckets.een++; else if (n === 2) buckets.twee++; else if (n === 3) buckets.drie++; else if (n === 4) buckets.vier++; else buckets.anders++;
    }
    let onder = 0, boven = 0, dubbel = 0, wacht = 0;
    for (let i = 0; i < cpus.length; i++) {
      if (cpus[i] <= R) onder++; else { boven++; if (cpus[i] > 2 * R) dubbel++; }
      if (dts[i] - cpus[i] >= 4) wacht++;
    }
    return { frames: dts.length, beeldMs: +R.toFixed(1), buckets, cpuOnderEenBeeld: onder, cpuBovenEenBeeld: boven, cpuBovenTweeBeelden: dubbel, metVsyncWacht: wacht };
  };
  H.pacing = () => pacingStats(H.frames);
  H.stop = () => {
    H.recording = false;
    if (window.__frameGuard && window.__frameGuard.probe === mark) window.__frameGuard.probe = null;
    if (H.ext) pollGpu();
    const f = H.frames;
    const dts = [];
    for (let i = 1; i < f.length; i++) dts.push(f[i][0] - f[i - 1][0]);
    const cpus = f.map((x) => x[1]);
    const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(1); };
    const avg = (a) => a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : 0;
    return {
      frames: dts.length, avg: avg(dts), p95: pct(dts, 0.95), p99: pct(dts, 0.99), max: pct(dts, 1),
      // Prestatiedoel Steam-pc (ADR 0074): p99,9 en het aantal frames boven 33,4 ms (de 30 fps-grens met 0,1 ms meetmarge) en boven 20 ms.
      p999: pct(dts, 0.999), over33: dts.filter((d) => d > 33.4).length, over20: dts.filter((d) => d > 20).length,
      // Prestatiedoel Steam-pc (ADR 0074): p99,9 en het aantal frames boven 33,4 ms (de 30 fps-grens, 0,1 ms meetmarge) en boven 20 ms.
      p999: pct(dts, 0.999), over33: dts.filter((d) => d > 33.4).length, over20: dts.filter((d) => d > 20).length,
      p25: pct(dts, 0.25), p50: pct(dts, 0.5), cpuP25: pct(cpus, 0.25), cpuP50: pct(cpus, 0.5), cpuAvg: avg(cpus), cpuP95: pct(cpus, 0.95), cpuP99: pct(cpus, 0.99),
      gpuAvg: H.ext ? +(H.gpuSum / Math.max(1, dts.length)).toFixed(2) : null,
      longTasks: H.longTasks.length, longMax: H.longTasks.length ? Math.max(...H.longTasks) : 0,
      over50: dts.filter((d) => d > 50).length, over100: dts.filter((d) => d > 100).length,
      pacing: pacingStats(f),
      marks: marksOut(),
      ...(window.__perfFrames ? { series: series(f) } : {}),
    };
  };
})();
