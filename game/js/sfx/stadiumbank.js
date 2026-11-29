// De geluiden van het stadion (wens eigenaar 29-11: "ik mis de SFX in het stadion"): fluitjes van de scheidsrechter (kort, lang, drie keer,
// overtreding), de bal (zachte en harde trap, stuit op gras, paal, lat, net, keeper, kopbal), voeten op gras (sprint, glijden), het publiek (gejuich, oooh, boe,
// de golf, applaus), een trommel en een toeter op wedstrijddagen, de gong van de stadionomroep en één lus met het gezoem van een gevuld stadion.
// Alles procedureel uit de bouwstenen van dsp.js, geen opname, geen download. Puur gegevens, net als worldbank.js en missiebank.js: fxbank.js zet ze in de bank en in
// FX_INFO (de eenmalige geluiden) en ambience.js speelt de lus (BED_STADIUM). De regels (welke gebeurtenis welk geluid, afkoeltijd, stemplafond) staan in sfx/stadiumsound.js.
// De bestaande opnames (football_kick, football_net, crowd_goal_roar, crowd_groan, crowd_chant, referee_whistle, ball_bounce in sfx/sfxmap.js) blijven de eerste keus waar ze er zijn.
import { dspKit } from './dsp.js';

const { addNoiseBurst: nb, addPartials, addTone, addVoiced, thump, click, bq } = dspKit;
const TAU = Math.PI * 2;

const defs = {};
const add = (name, info, dur, gen, opts = {}) => { defs[name] = { info, dur, gen, opts }; };
const varianten = (base, label, info, dur, n, gen) => {
  for (let i = 0; i < n; i++) add(`${base}_${i}`, { ...info, label: `${label} (${String.fromCharCode(65 + i)})` }, dur, (c, sr, R) => gen(c[0], sr, R, i));
};
const SPORT = (gain, ref = 10, range = 220) => ({ cat: 'sport', gain, ref, range });
const CROWD = (gain, ref = 40, range = 420) => ({ cat: 'omgeving', gain, ref, range });

// ---- de scheidsrechterfluit: een kogelfluitje (een toon met een snelle trilling, wat adem en een tweede boventoon) --------------------------------------
function fluit(d, sr, R, t0, dur, f, { trill = 36, depth = 0.014, amp = 0.8, bend = 0 } = {}) {
  const s0 = Math.floor(t0 * sr), n = Math.floor(dur * sr), br = bq('bp', 3600, 1.2, sr);
  let ph = 0;
  for (let i = 0; i < n && s0 + i < d.length; i++) {
    const t = i / sr, u = i / n;
    const ff = f * (1 + bend * u) * (1 + depth * Math.sin(TAU * trill * t));
    ph += TAU * ff / sr;
    const env = Math.min(1, i / (0.018 * sr), (n - i) / (0.07 * sr)) * (0.9 + 0.1 * Math.sin(TAU * 5 * t));
    d[s0 + i] += (Math.sin(ph) + 0.28 * Math.sin(ph * 2) + 0.06 * Math.sin(ph * 3)) * env * amp * 0.8 + br.run(R() * 2 - 1) * env * 0.16 * amp;
  }
}
add('stadion_fluit_kort', { ...SPORT(0.62, 14, 320), label: 'Scheidsrechter: kort fluitsignaal' }, 0.55, (c, sr, R) => fluit(c[0], sr, R, 0.02, 0.32, 2950));
add('stadion_fluit_lang', { ...SPORT(0.62, 14, 320), label: 'Scheidsrechter: lang fluitsignaal (aftrap, rust)' }, 1.3, (c, sr, R) => fluit(c[0], sr, R, 0.02, 0.95, 2900, { bend: 0.03 }));
add('stadion_fluit_drie', { ...SPORT(0.65, 16, 360), label: 'Scheidsrechter: drie keer fluiten (einde)' }, 2.4, (c, sr, R) => {
  fluit(c[0], sr, R, 0.02, 0.3, 2950); fluit(c[0], sr, R, 0.5, 0.3, 2950); fluit(c[0], sr, R, 1.0, 1.05, 2850, { bend: -0.04 });
});
add('stadion_fluit_overtreding', { ...SPORT(0.62, 14, 320), label: 'Scheidsrechter: fluit bij een overtreding' }, 0.8, (c, sr, R) => { fluit(c[0], sr, R, 0.02, 0.22, 3100, { depth: 0.02 }); fluit(c[0], sr, R, 0.3, 0.2, 3100, { depth: 0.02, amp: 0.7 }); });

// ---- de bal ------------------------------------------------------------------------------------------------------------------------------------
varianten('stadion_trap_zacht', 'Bal: zachte trap of pass', SPORT(0.7, 8, 110), 0.28, 3, (d, sr, R, i) => {
  thump(d, sr, 0, 140 + i * 12, 0.045, 0.7); nb(d, sr, 0, R, { type: 'lp', f: 1500 + i * 150, q: 0.7, tau: 0.02, amp: 0.7 }); nb(d, sr, 0, R, { f: 3200, q: 0.9, tau: 0.006, amp: 0.25 });
});
varianten('stadion_trap_hard', 'Bal: harde trap of schot', SPORT(0.95, 10, 180), 0.4, 3, (d, sr, R, i) => {
  thump(d, sr, 0, 105 + i * 9, 0.07, 1); nb(d, sr, 0, R, { type: 'lp', f: 2200, q: 0.7, tau: 0.03, amp: 0.9 }); nb(d, sr, 0, R, { f: 3800, q: 0.9, tau: 0.008, amp: 0.45 });
  thump(d, sr, 0.015, 62, 0.09, 0.5);
});
varianten('stadion_stuit_gras', 'Bal: stuit op gras', SPORT(0.6, 6, 80), 0.25, 3, (d, sr, R, i) => { thump(d, sr, 0, 95 + i * 14, 0.05, 0.6); nb(d, sr, 0.004, R, { type: 'lp', f: 600, q: 0.7, tau: 0.03, amp: 0.4 }); nb(d, sr, 0.004, R, { type: 'hp', f: 3500, q: 0.7, tau: 0.01, amp: 0.1 }); });
add('stadion_paal', { ...SPORT(0.9, 14, 260), label: 'Bal tegen de paal' }, 0.9, (c, sr, R) => {
  const d = c[0]; thump(d, sr, 0, 150, 0.02, 0.6); addPartials(d, sr, 0, 520, [[1, 1, 0.22], [2.4, 0.55, 0.14], [4.3, 0.3, 0.08], [6.8, 0.15, 0.05]], 0.85, R);
  nb(d, sr, 0, R, { f: 1800, q: 1, tau: 0.01, amp: 0.7 });
});
add('stadion_lat', { ...SPORT(0.9, 14, 260), label: 'Bal tegen de lat' }, 1.0, (c, sr, R) => {
  const d = c[0]; thump(d, sr, 0, 170, 0.02, 0.6); addPartials(d, sr, 0, 410, [[1, 1, 0.32], [2.1, 0.5, 0.2], [3.9, 0.3, 0.1], [5.9, 0.16, 0.06]], 0.9, R);
  nb(d, sr, 0, R, { f: 1500, q: 1, tau: 0.012, amp: 0.7 });
});
add('stadion_net', { ...SPORT(0.75, 12, 200), label: 'Bal in het net' }, 0.7, (c, sr, R) => {
  const d = c[0]; nb(d, sr, 0, R, { f: 2300, q: 0.7, tau: 0.08, amp: 0.8, attack: 0.012, len: 0.5 }); nb(d, sr, 0.02, R, { type: 'hp', f: 4200, q: 0.7, tau: 0.05, amp: 0.3 }); thump(d, sr, 0, 90, 0.05, 0.4);
});
add('stadion_keeper', { ...SPORT(0.85, 10, 180), label: 'Keeper vangt de bal (handschoen)' }, 0.4, (c, sr, R) => { const d = c[0]; thump(d, sr, 0, 120, 0.05, 0.9); nb(d, sr, 0, R, { type: 'lp', f: 1300, q: 0.7, tau: 0.025, amp: 0.9 }); nb(d, sr, 0, R, { f: 2600, q: 1.2, tau: 0.01, amp: 0.4 }); });
add('stadion_kopbal', { ...SPORT(0.7, 8, 120), label: 'Kopbal' }, 0.3, (c, sr, R) => { const d = c[0]; thump(d, sr, 0, 175, 0.03, 0.9); nb(d, sr, 0, R, { type: 'lp', f: 900, q: 0.8, tau: 0.02, amp: 0.8 }); });

// ---- voeten op gras --------------------------------------------------------------------------------------------------------------------------
varianten('stadion_stap_gras', 'Voetstap op gras (sprint)', { cat: 'voetstap', gain: 0.55, ref: 4, range: 60 }, 0.18, 3, (d, sr, R, i) => {
  thump(d, sr, 0, 90 + i * 10, 0.03, 0.5); nb(d, sr, 0, R, { type: 'lp', f: 1200 + i * 200, q: 0.7, tau: 0.018, amp: 0.5 }); nb(d, sr, 0.01, R, { type: 'hp', f: 3500, q: 0.7, tau: 0.01, amp: 0.15 });
});
add('stadion_slide', { cat: 'voetstap', gain: 0.7, ref: 6, range: 90, label: 'Glijtackle over het gras' }, 0.7, (c, sr, R) => {
  const d = c[0], f = bq('bp', 1800, 0.7, sr), n = Math.floor(0.55 * sr);
  for (let i = 0; i < n; i++) { const u = i / n; if ((i & 63) === 0) f.set(2600 - 1700 * u, 0.7); d[i] += f.run(R() * 2 - 1) * Math.min(1, u * 14) * (1 - u) ** 1.4 * 0.7; }
  thump(d, sr, 0.0, 80, 0.06, 0.5);
});

// ---- het publiek ------------------------------------------------------------------------------------------------------------------------------
// Een koor: n stemmen met een eigen toonhoogte, klinker en inzet. env(u) is de omhulling over de hele duur (0..1), glide de verschuiving van de toon over de duur.
function koor(d, sr, R, dur, n, { lo, hi, glide = 0, formants, formantsEnd, env, amp = 0.2, noise = 0.12, spread = 0.2, vib = 0.012 }) {
  const m = new Float32Array(d.length);
  for (let v = 0; v < n; v++) {
    const f0 = lo + R() * (hi - lo), t0 = R() * spread, len = dur - t0 - R() * 0.15, ff = [formants[0] * (0.9 + R() * 0.2), formants[1] * (0.9 + R() * 0.2)];
    const fe = formantsEnd ? [formantsEnd[0] * (0.9 + R() * 0.2), formantsEnd[1] * (0.9 + R() * 0.2)] : undefined;
    addVoiced(m, sr, t0, len, R, { f0, f1: f0 * (1 + glide), formants: ff, formantsEnd: fe, amp: amp * (0.6 + R() * 0.4), attack: 0.05, release: 0.12, noise, vib, vibRate: 4 + R() * 3, q: [3, 5] });
  }
  for (let i = 0; i < d.length; i++) d[i] += m[i] * Math.max(0, env(i / sr / dur));
}
const bell = (u) => Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 1.3;
add('stadion_juich_0', { ...CROWD(0.95), label: 'Publiek juicht na een doelpunt' }, 3.8, (c, sr, R) => {
  const d = c[0];
  koor(d, sr, R, 3.8, 22, { lo: 190, hi: 330, glide: 0.08, formants: [700, 1250], formantsEnd: [600, 1100], env: (u) => Math.min(1, u / 0.07) * (u < 0.55 ? 1 : 1 - (u - 0.55) / 0.45) ** 1.4, amp: 0.2, noise: 0.25, spread: 0.3 });
  for (let k = 0; k < 140; k++) { const t = 0.4 + R() * 2.6; nb(d, sr, t, R, { f: 1800 + R() * 2400, q: 0.8, tau: 0.004, amp: 0.12 * (1 - t / 4) }); }   // klappen en gillen
});
add('stadion_ooh_0', { ...CROWD(0.8), label: 'Publiek: oooh bij een bijna-doelpunt' }, 1.8, (c, sr, R) => {
  koor(c[0], sr, R, 1.8, 16, { lo: 210, hi: 330, glide: 0.15, formants: [310, 870], formantsEnd: [330, 900], env: bell, amp: 0.2, noise: 0.06, spread: 0.12 });
});
add('stadion_boe_0', { ...CROWD(0.85), label: 'Publiek boe-t bij een overtreding' }, 2.0, (c, sr, R) => {
  koor(c[0], sr, R, 2.0, 18, { lo: 105, hi: 175, glide: -0.1, formants: [300, 760], formantsEnd: [290, 700], env: (u) => Math.min(1, u / 0.18) * (1 - u) ** 0.8, amp: 0.24, noise: 0.1, spread: 0.2 });
});
add('stadion_golf_0', { ...CROWD(0.7), label: 'Publiek maakt de golf' }, 3.6, (c, sr, R) => {
  const d = c[0]; koor(d, sr, R, 3.6, 12, { lo: 220, hi: 330, glide: 0.2, formants: [320, 870], env: (u) => Math.sin(Math.PI * u) ** 2, amp: 0.17, noise: 0.08, spread: 0.6 });
  const f = bq('bp', 1100, 0.6, sr); for (let i = 0; i < d.length; i++) d[i] += f.run(R() * 2 - 1) * Math.sin(Math.PI * i / d.length) ** 2 * 0.12;
});
add('stadion_klap_0', { ...CROWD(0.7), label: 'Applaus van een vol stadion' }, 3.4, (c, sr, R) => {
  const d = c[0]; const hp = bq('bp', 2400, 0.6, sr);
  for (let k = 0; k < 520; k++) { const u = R(), t = u * 3.1; nb(d, sr, t, R, { f: 1500 + R() * 3000, q: 0.8, tau: 0.003 + R() * 0.004, amp: 0.4 * bell(0.15 + 0.7 * (t / 3.4)) }); }
  for (let i = 0; i < d.length; i++) d[i] += hp.run(R() * 2 - 1) * bell(i / d.length) * 0.05;
});

// ---- trommel en toeter van de supporters ----------------------------------------------------------------------------------------------------------
varianten('stadion_trommel', 'Trommel van de supporters', CROWD(0.75, 25, 380), 2.6, 2, (d, sr, R, i) => {
  const hits = i === 0 ? [0, 0.5, 1.0, 1.25, 1.5, 2.0] : [0, 0.375, 0.75, 1.0, 1.5, 1.875];
  hits.forEach((t, k) => { thump(d, sr, t, 78 + (k % 2) * 14, 0.12, 0.9); nb(d, sr, t, R, { f: 700, q: 0.8, tau: 0.04, amp: 0.45 }); nb(d, sr, t, R, { type: 'lp', f: 300, q: 0.7, tau: 0.12, amp: 0.4 }); });
  const rev = bq('lp', 700, 0.7, sr); for (let k = 0; k < d.length; k++) d[k] += rev.run(R() * 2 - 1) * 0.015 * (1 - k / d.length);
});
add('stadion_toeter_0', { ...CROWD(0.55, 30, 500), label: 'Toeter van een supporter' }, 1.0, (c, sr, R) => {
  const d = c[0], f = bq('lp', 2600, 0.7, sr), n = Math.floor(0.75 * sr);
  let p1 = 0, p2 = 0;
  for (let i = 0; i < n; i++) {
    const env = Math.min(1, i / (0.04 * sr), (n - i) / (0.12 * sr)); p1 += 466 / sr; p2 += 587 / sr;
    d[i] += f.run(((p1 % 1) * 2 - 1) * 0.5 + ((p2 % 1) * 2 - 1) * 0.4) * env * 0.8;
  }
});
// de gong van de stadionomroep: drie zachte klokkentonen (de stem zelf is er niet, die staat in docs/verhaal/TTS-NIEUW-29-11-stadion.md)
add('stadion_omroep_0', { ...CROWD(0.6, 30, 400), label: 'Stadionomroep: gong voor de mededeling' }, 2.0, (c, sr, R) => {
  [[0, 784], [0.42, 659], [0.84, 523]].forEach(([t, f]) => addPartials(c[0], sr, t, f, [[1, 1, 0.5], [2.01, 0.3, 0.3], [3.9, 0.12, 0.15]], 0.7, R));
});

// ---- de lus: het gezoem van een gevuld stadion (laag gerommel, een zee van losse stemmen, af en toe een samen ingezet "hup") -------------------------------
function bedStadium(chs, sr, R, len) {
  const total = chs[0].length;
  chs.forEach((d, c) => {
    const br = bq('lp', 160, 0.7, sr), voices = 26;
    for (let i = 0; i < total; i++) d[i] += br.run(R() * 2 - 1) * 0.4;
    for (let v = 0; v < voices; v++) {
      const base = R() < 0.55 ? 100 + R() * 40 : 170 + R() * 80, fa = bq('bp', 520, 4, sr), fb = bq('bp', 1500, 6, sr), amp = 0.5 + R() * 0.5, pan = c ? 0.35 + R() * 0.65 : 1 - (0.35 + R() * 0.65) * 0.6;
      let t = R() * 0.5, ph = 0;
      while (t < len) {
        const syl = 0.12 + R() * 0.3, f = [[730, 1090], [310, 870], [530, 1840], [440, 1020]][Math.floor(R() * 4)];
        fa.set(f[0] * (0.9 + R() * 0.2), 4); fb.set(f[1] * (0.9 + R() * 0.2), 6);
        const s0 = Math.floor(t * sr), n = Math.floor(syl * sr);
        for (let i = 0; i < n; i++) {
          const j = (s0 + i) % total, u = i / n; ph += base * (1 + (u - 0.5) * 0.1) / sr;
          const src = (ph % 1) * 2 - 1 + (R() * 2 - 1) * 0.2;
          d[j] += (fa.run(src) + fb.run(src) * 0.6) * Math.sin(Math.PI * u) ** 1.4 * amp * pan * 0.55;
        }
        t += syl + 0.02 + R() * 0.08;
      }
    }
    // het ritme van de tribune: een trage deining (4 s) over het geheel
    for (let i = 0; i < total; i++) d[i] *= 0.82 + 0.18 * Math.sin(TAU * (i / sr) / (len / 2) + c);
    const lp = bq('lp', 3000, 0.7, sr); for (let i = 0; i < total; i++) d[i] = lp.run(d[i]);
  });
}

export const STADIUM_FX = defs;
export const BED_STADIUM = { bed_stadion: { dur: 8, gen: bedStadium, opts: { ch: 2, rate: 22050, loop: 0.6 } } };
