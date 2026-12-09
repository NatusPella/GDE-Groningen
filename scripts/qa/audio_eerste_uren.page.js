// Page half of scripts/qa/audio_eerste_uren.mjs (UX audit 01-12): speelt elk effect van de bank en elke eenmalige opname via world.audioEvents in het
// echte spel en meet met de audiotap (--audio-graph) of er iets de uitgang bereikt: een stil effect is een ontbrekend geluid. Per effect: bronnen (buffers
// die startten) en de piek van de uitgang tegenover de ruis van het moment ervoor. Niemand hoort iets: dit meet alleen dat er geluid komt en hoe hard.
const D = window.__debug; const w = D.world; const p = w.player;
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
const fxb = await imp('sfx/fxbank');
const smp = await imp('sfx/samples');
const uim = await imp('sfx/ui');
const spc = await imp('speech');
for (let i = 0; i < 240 && !(D && D.world); i++) await sleep(500);
await sleep(6000);
const tap = window.__qaAudio;
// de tap meet pas als de graaf naar de uitgang loopt: wacht daarop, anders is de basis leeg en lijken de eerste effecten stil (09-12)
for (let i = 0; i < 60 && tap && tap.rms.length < 20; i++) await sleep(500);
const now = () => Math.round(performance.now() - (tap ? tap.t0 : 0));
const stat = (a, b) => {
  const rows = (tap ? tap.rms : []).filter((r) => r.t >= a && r.t <= b);
  if (!rows.length) return { n: 0, rms: 0, piek: 0 };
  return { n: rows.length, rms: Math.max(...rows.map((r) => r.rms)), piek: Math.max(...rows.map((r) => r.peak)) };
};
const cfg = window.__aeu || {};
const result = { basis: null, fx: {}, sample: {}, ui: {}, events: {}, stil: [] };
// de ruis van het moment: wat het spel zonder ingreep uitgeeft
const b0 = now(); await sleep(6000);
result.basis = stat(b0, now());
const drempel = Math.max(result.basis.piek * 1.5, 0.004);
async function probe(label, fire, wait = 900) {
  await sleep(250);
  const s0 = tap ? tap.sfx.length : 0;
  const t0 = now();
  try { fire(); } catch (e) { return { fout: String(e).slice(0, 100) }; }
  await sleep(wait);
  const r = stat(t0, now());
  const bronnen = tap ? tap.sfx.length - s0 : 0;
  return { bronnen, piek: r.piek, rms: r.rms, stil: bronnen === 0 && r.piek < drempel };
}
const ev = (e) => w.audioEvents.push({ x: p.x + 3, y: p.y, ...e });
const only = cfg.only || [];
// een lege --list geeft [] (truthy): alleen een gevulde lijst is de herhaalmodus
const herhaalModus = !!(cfg.list && cfg.list.length);
if (herhaalModus) {
  // opnieuw, los: elk effect na 3 s rust, twee keer, met een lang venster (een eerdere klank of afkoeltijd kan een effect smoren)
  result.herhaal = {};
  for (const name of cfg.list) {
    const isUi = name.startsWith('ui_');
    const isSample = !(name in fxb.FX_INFO) && name in smp.SAMPLE_INFO;
    const res = [];
    for (let i = 0; i < (cfg.herhaal || 2); i++) {
      await sleep(3000);
      const duck = spc.musicDuck();
      const r1 = await probe(name, () => (isUi ? uim.uiFx(name) : isSample ? ev({ kind: 'sample', key: name }) : ev({ kind: 'fx', name })), 1800);
      r1.duck = duck;
      res.push(r1);
    }
    result.herhaal[name] = res;
  }
}
if (!herhaalModus && (!only.length || only.includes('fx'))) {
  for (const name of Object.keys(fxb.FX_INFO)) {
    if (name.startsWith('ui_')) { result.ui[name] = await probe(name, () => uim.uiFx(name), 700); if (result.ui[name].stil) result.stil.push('ui:' + name); continue; }
    result.fx[name] = await probe(name, () => ev({ kind: 'fx', name }));
    if (result.fx[name].stil) result.stil.push('fx:' + name);
  }
}
const lus = /loop|lus|regen|wind_|zomer_|stad_|kermis|motor|vliegtuig|heli_|boot_|band_|donder|golfjes|menigte|kikkers|ruimte_|alarm_loeit|stationair|rol_/;
if (!herhaalModus && (!only.length || only.includes('sample'))) {
  for (const key of Object.keys(smp.SAMPLE_INFO)) {
    if (lus.test(key) || /^stap_/.test(key)) continue;
    result.sample[key] = await probe(key, () => ev({ kind: 'sample', key }), 1100);
    if (result.sample[key].stil) result.stil.push('sample:' + key);
  }
}
if (!herhaalModus && (!only.length || only.includes('events'))) {
  const lijst = [
    ['door_open_hout', { kind: 'door_open', wood: true }], ['door_open_auto', { kind: 'door_open', auto: true }], ['door_open', { kind: 'door_open' }],
    ['door_close', { kind: 'door_close' }], ['notify', { kind: 'notify' }], ['prestatie', { kind: 'prestatie' }], ['achievement', { kind: 'achievement' }],
    ['engine_start', { kind: 'engine_start' }], ['engine_stop', { kind: 'engine_stop' }], ['splash', { kind: 'splash' }], ['bell', { kind: 'bell' }],
    ['horn', { kind: 'horn' }], ['shout', { kind: 'shout' }], ['giggle', { kind: 'giggle' }], ['impact', { kind: 'impact' }], ['bullet_hit', { kind: 'bullet_hit', material: 'metal' }],
    ['camera_shutter', { kind: 'camera_shutter' }], ['gear-ok', { kind: 'gear-ok' }], ['whistle', { kind: 'whistle' }], ['applause', { kind: 'applause' }],
    ['alarm', { kind: 'alarm' }], ['step', { kind: 'step' }], ['purr', { kind: 'purr' }], ['hiccup', { kind: 'hiccup' }],
  ];
  for (const [n, e] of lijst) { result.events[n] = await probe(n, () => ev(e), 1300); if (result.events[n].stil) result.stil.push('event:' + n); }
}
if (only.includes('radio')) {
  // de radio echt: aan, een nummer met een eindtijd vlak voor zijn einde zetten en kijken of de radio meteen doorgaat (geen gat van 2 s), precies één keer
  const rad = await imp('audio/radio');
  const log = [];
  rad.setRadioOn(true);
  await sleep(6000);
  for (let ronde = 0; ronde < 6 && log.length < 3; ronde++) {
    const el = rad.radioCurrentTrackEl();
    const tr = el && el.gmusicTrack;
    if (!el) { await sleep(1500); continue; }
    if (!tr || !tr.end || !Number.isFinite(el.duration)) { try { el.currentTime = Math.max(0, el.duration - 1.5); } catch (e) { /* nog niet zoekbaar */ } await sleep(5000); continue; }
    const naam = tr.id;
    const hist0 = rad.radioState().history.length;
    try { el.currentTime = tr.end - 2; } catch (e) { continue; }
    const t0 = performance.now();
    let wisselNa = null;
    for (let i = 0; i < 100; i++) { await sleep(100); if (rad.radioCurrentTrackEl() !== el) { wisselNa = Math.round(performance.now() - t0) / 1000; break; } }
    const nieuw = rad.radioCurrentTrackEl();
    await sleep(4000); // de stille staart van het oude nummer loopt af: er mag geen tweede wissel volgen
    const st = rad.radioState();
    log.push({ naam, eind: tr.end, duur: el.duration, wisselNa, nieuw: nieuw && (nieuw.gmusicTitle || nieuw.gmusicJingleKey), daarna: st.current, oudePaused: el.paused, history: st.history.length - hist0 });
  }
  result.radio = log;
}
return JSON.stringify({ results: { geluid: result, tap: !!tap } });
