// Pre-script (desktop --bench-eval) for scripts/qa/tester_bugs.mjs --check=radiogeluid (kwaliteitsronde 0.70, F4i): records what the
// radio really sends to the output. Needs --audio-graph: the game then plays into a muted output, so nothing is heard, but every
// sample is there. Patches AudioNode.connect (never changes what the game connects) and taps five points into one recorder:
//   0, 1  the limiter output, left and right (the last stage before the speaker: clipping, gaps; kept as a wav to listen to)
//   2     the music path after the music bus and the music lowpass (radio, tune, scenario music; volume and mute included); the
//         radio's own clicks are judged here, without the city's sounds
//   3     the tuning sweep alone (sfx/radiotune.js; found by its noise buffer, before the music bus)
//   4     the SFX and voice path (soft clip output; the DJ ident's mumble goes here)
// The recorder is an AudioWorklet (audio thread): a ScriptProcessor on the main thread dropped whole blocks when a frame was slow
// (measured: sample jumps exactly on its 2048-sample boundaries), which looked like clicks that were not in the game's sound.
// The page script (tester_radiogeluid.page.js) starts and stops segments with window.__radioTap.start(name)/stop(). Channels 0 to 2
// are kept sample by sample (16 bit), 2 to 4 also as an envelope (RMS and peak per 256 samples). Clipping is counted on the float signal.
(() => {
  if (window.__radioTap || typeof AudioNode === 'undefined') return;
  const ENV = 256, CH = 5, BLOCK = 2048;
  const T = { sr: 0, ctx: null, cur: null, segs: [], stateFn: null, tunes: 0, taps: { out: 0, music: 0, sfx: 0 }, ready: false, err: null, lost: 0 };
  window.__radioTap = T;
  const orig = AudioNode.prototype.connect;
  let merger = null, node = null, ctxSeen = null;
  // the first sample of the tune's noise buffer (sfx/radiotune.js noiseBuffer, fixed seed)
  const TUNE_FIRST = (((0x2f6e2b1 * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  const WORKLET = `class GdeRadioRec extends AudioWorkletProcessor {
    constructor() { super(); this.on = false; this.buf = null; this.n = 0; this.seq = 0; this.port.onmessage = (e) => { this.on = !!e.data.on; this.buf = null; this.n = 0; }; }
    process(inputs) {
      const inp = inputs[0];
      if (!this.on) return true;
      if (!this.buf) { this.buf = []; for (let c = 0; c < ${CH}; c++) this.buf.push(new Float32Array(${BLOCK})); this.n = 0; this.t0 = currentTime; }
      for (let c = 0; c < ${CH}; c++) { const d = inp && inp[c]; if (d) this.buf[c].set(d, this.n); }
      this.n += 128;
      if (this.n >= ${BLOCK}) { this.port.postMessage({ seq: this.seq++, t: this.t0, ch: this.buf }, this.buf.map((b) => b.buffer)); this.buf = null; }
      return true;
    }
  }
  registerProcessor('gde-radio-rec', GdeRadioRec);`;

  function ensure(ctx) {
    if (merger && ctxSeen === ctx) return true;
    try {
      ctxSeen = ctx; T.ctx = ctx; T.sr = ctx.sampleRate;
      merger = ctx.createChannelMerger(CH);
      const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
      ctx.audioWorklet.addModule(url).then(() => {
        node = new AudioWorkletNode(ctx, 'gde-radio-rec', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: CH, channelCountMode: 'explicit', channelInterpretation: 'discrete' });
        orig.call(merger, node);
        const z = ctx.createGain(); z.gain.value = 0;
        orig.call(node, z); orig.call(z, ctx.destination);
        node.port.onmessage = (e) => onBlock(e.data);
        T.ready = true;
      }, (e) => { T.err = String(e && e.message || e); });
      return true;
    } catch (e) { T.err = String(e && e.message || e); return false; }
  }

  function onBlock({ seq, t, ch }) {
    const s = T.cur;
    if (!s) return;
    if (s.seq !== null && seq !== s.seq + 1) T.lost++;
    s.seq = seq;
    const n = ch[0].length;
    if (s.t0 === null) s.t0 = t;
    const L = ch[0], R = ch[1], M = ch[2];
    const li = new Int16Array(n), ri = new Int16Array(n), mi = new Int16Array(n);
    for (let i = 0; i < n; i++) {
      const a = L[i], b = R[i];
      const aa = a < 0 ? -a : a, bb = b < 0 ? -b : b;
      if (aa > s.peak) s.peak = aa;
      if (bb > s.peak) s.peak = bb;
      if (aa > 0.99 || bb > 0.99) s.clip++;
      if (!Number.isFinite(a) || !Number.isFinite(b)) s.nan++;
      li[i] = Math.max(-32767, Math.min(32767, Math.round(a * 32767)));
      ri[i] = Math.max(-32767, Math.min(32767, Math.round(b * 32767)));
      mi[i] = Math.max(-32767, Math.min(32767, Math.round(M[i] * 32767)));
    }
    s.L.push(li); s.R.push(ri); s.M.push(mi);
    for (const [c, key] of [[2, 'music'], [3, 'tune'], [4, 'sfx']]) {
      const d = ch[c];
      for (let o = 0; o < n; o += ENV) {
        let sum = 0, pk = 0;
        for (let i = o; i < o + ENV && i < n; i++) { const v = d[i]; sum += v * v; const av = v < 0 ? -v : v; if (av > pk) pk = av; }
        s.env[key].push(Math.sqrt(sum / ENV), pk);
      }
    }
    if (T.stateFn) { try { const v = T.stateFn(); s.state.push(Array.isArray(v) && Array.isArray(v[0]) ? [(s.L.length - 1) * n, v[0], v[1]] : [(s.L.length - 1) * n, v]); } catch (er) { /* meting */ } }
  }

  AudioNode.prototype.connect = function (dest, ...rest) {
    const r = orig.call(this, dest, ...rest);
    try {
      const ctx = this.context;
      const isLimiter = typeof DynamicsCompressorNode !== 'undefined' && this instanceof DynamicsCompressorNode;
      const toLimiter = typeof DynamicsCompressorNode !== 'undefined' && dest instanceof DynamicsCompressorNode;
      if (isLimiter && !this.__rtOut && (dest instanceof GainNode || dest === ctx.destination) && ensure(ctx)) {
        this.__rtOut = true; T.taps.out++;
        const sp = ctx.createChannelSplitter(2);
        orig.call(this, sp); orig.call(sp, merger, 0, 0); orig.call(sp, merger, 1, 1);
      } else if (toLimiter && this instanceof BiquadFilterNode && !this.__rtMusic && ensure(ctx)) {
        this.__rtMusic = true; T.taps.music++;
        orig.call(this, merger, 0, 2);
      } else if (toLimiter && this instanceof WaveShaperNode && !this.__rtSfx && ensure(ctx)) {
        this.__rtSfx = true; T.taps.sfx++;
        orig.call(this, merger, 0, 4);
      } else if (this instanceof AudioBufferSourceNode && this.buffer && this.buffer.numberOfChannels === 1 && Math.abs(this.buffer.duration - 0.5) < 0.01
        && Math.abs(this.buffer.getChannelData(0)[0] - TUNE_FIRST) < 1e-6 && dest instanceof BiquadFilterNode) {
        dest.__rtTuneBp = true;
      } else if (this.__rtTuneBp && dest instanceof GainNode && ensure(ctx)) {
        T.tunes++;
        orig.call(dest, merger, 0, 3);
      }
    } catch (e) { /* never breaks the game's audio */ }
    return r;
  };

  T.start = (name) => {
    T.cur = { name, t0: null, seq: null, at: T.ctx ? T.ctx.currentTime : 0, L: [], R: [], M: [], env: { music: [], tune: [], sfx: [] }, state: [], marks: [], peak: 0, clip: 0, nan: 0 };
    if (node) node.port.postMessage({ on: true });
    return T.ready;
  };
  T.mark = (label) => { if (T.cur && T.ctx) T.cur.marks.push([label, T.ctx.currentTime]); };
  T.stop = () => {
    if (node) node.port.postMessage({ on: false });
    const s = T.cur; T.cur = null;
    if (!s) return null;
    T.segs.push(s);
    return { name: s.name, blocks: s.L.length, peak: s.peak, clip: s.clip };
  };
  // one segment as plain data: 16-bit channels as base64, the envelopes rounded, the marks in seconds from the segment start
  const b64 = (chunks) => {
    let len = 0; for (const c of chunks) len += c.length;
    const all = new Int16Array(len); let o = 0;
    for (const c of chunks) { all.set(c, o); o += c.length; }
    const u8 = new Uint8Array(all.buffer);
    let str = '';
    for (let i = 0; i < u8.length; i += 0x8000) str += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(str);
  };
  const r5 = (v) => Math.round(v * 1e5) / 1e5;
  T.export = (s) => ({
    name: s.name, sr: T.sr, env: ENV, peak: r5(s.peak), clip: s.clip, nan: s.nan,
    marks: s.marks.map(([l, t]) => [l, Math.round((t - (s.t0 === null ? s.at : s.t0)) * 1000) / 1000]),
    state: s.state, L: b64(s.L), R: b64(s.R), M: b64(s.M),
    music: s.env.music.map(r5), tune: s.env.tune.map(r5), sfx: s.env.sfx.map(r5),
  });
})();
