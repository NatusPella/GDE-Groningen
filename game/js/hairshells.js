// Kapsels die het pack niet als hoofd heeft (#1611 B2): krullen, volle krullen, bob, pony, opgekamd, kort en pittig en undercut deelden op de
// vrouw allemaal hetzelfde hoofd. Elk kapsel is hier een of twee dunne schalen over het hoofd, in het kader van de pet (capFrame: hart en
// stralen van de schedel; het gezicht kijkt naar +x). Pure data en rekenwerk, zonder three.js. Alles hangt aan het hoofdbot.

// Een schaal: NU x NV punten; point(u, v) met u en v in 0..1 geeft [dx, dy, dz] t.o.v. het hart van de schedel (in meters).
// tuck: onder een pet blijft alleen wat onder de rand hangt over (de rest vervalt).
const dome = (f, t, e, k) => [f.rx * k * Math.cos(e) * Math.cos(t), f.ry * k * Math.sin(e), f.rz * k * Math.cos(e) * Math.sin(t)];
const lerp = (a, b, u) => a + (b - a) * u;
const front = (t) => (Math.cos(t) + 1) / 2;   // 1 vooraan, 0 achter

// krullen: rondom, vooraan boven de wenkbrauwen en achter tot in de nek, met bultjes
const curls = (k, bump, back) => ({ nu: 17, nv: 6, closed: true, point: (f, u, v, i, j) => {
  const t = u * Math.PI * 2, lo = lerp(back, 0.62, Math.pow(front(t), 1.6)), e = lerp(lo, Math.PI / 2, v);
  return dome(f, t, e, k + (j < 5 ? bump * (((i % 16) + j) % 2 ? 1 : -0.4) : 0));
} });
// gordijn: open aan de voorkant, van net onder de kruin recht naar beneden tot bottom (t.o.v. het hart)
const curtain = (bottom, flare, open = 1.15) => ({ nu: 13, nv: 5, tuck: false, curtain: true, point: (f, u, v, i, j, capped) => {
  const t = lerp(open, Math.PI * 2 - open, u), top = capped ? -0.03 : 0.085, y = lerp(top, bottom, v);
  const k = capped && j === 0 ? 1.02 : lerp(y > 0 ? Math.sqrt(Math.max(0, 1 - (y / f.ry) ** 2)) + 0.14 : 1.14, flare, v * v);
  return [f.rx * k * Math.cos(t), y, f.rz * k * Math.sin(t)];
} });
// pluk vooraan: van t0 tot t1, tussen de hoogtehoeken e0(u) en e1
const tuft = (t0, t1, e0, e1, k) => ({ nu: 9, nv: 4, point: (f, u, v) => dome(f, lerp(t0, t1, u), lerp(e0(u), e1, v), k(u, v)) });

export const SHELL_STYLES = {
  curly: [curls(1.14, 0.09, -0.55)],
  afro: [curls(1.38, 0.07, -0.3)],
  bob: [curtain(-0.125, 1.2), tuft(-1.2, 1.2, () => 0.62, 1.45, () => 1.09)],
  fringe: [curtain(-0.2, 1.08), tuft(-1.0, 1.0, () => 0.36, 1.3, (u, v) => 1.13 - 0.04 * v)],
  quiff: [tuft(-0.9, 0.9, () => 0.55, 1.5, (u, v) => 1.04 + 0.42 * Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.1)))],
  pixie: [tuft(-1.5, 1.1, (u) => lerp(0.3, 0.8, u), 1.45, (u, v) => 1.1 + 0.05 * (1 - v))],
  undercut: [{ nu: 9, nv: 5, point: (f, u, v) => {
    // een kam over het midden, van het voorhoofd naar de kruin, naar een kant gelegd
    const a = lerp(0.75, 2.2, u), side = lerp(-0.45, 0.75, v), k = 0.95 + 0.25 * Math.sin(Math.PI * v) * (1 - 0.6 * u);
    return [f.rx * k * Math.cos(a) * Math.cos(side), f.ry * k * Math.sin(a) * Math.cos(side), f.rz * k * Math.sin(side)];
  } }],
};

const parts = (style, capped) => (SHELL_STYLES[style] || []).filter((s) => !capped || s.curtain);
export function shellCounts(style, capped) {
  let v = 0, i = 0;
  for (const s of parts(style, capped)) { v += s.nu * s.nv; i += (s.nu - 1) * (s.nv - 1) * 12; }
  return { v, i };
}

// Schrijft de schalen in de buffers vanaf v0 en i0; aan beide kanten getekend (binnenkant iets donkerder kan niet zonder extra punten).
export function shellGeometry(style, capped, frame, P, C, SI, SW, I, v0, i0, col, headBone) {
  for (const s of parts(style, capped)) {
    const base = v0;
    for (let j = 0; j < s.nv; j++) for (let i = 0; i < s.nu; i++) {
      const [x, y, z] = s.point(frame, i / (s.nu - 1), j / (s.nv - 1), i, j, capped);
      P[v0 * 3] = frame.cx + x; P[v0 * 3 + 1] = frame.cy + y; P[v0 * 3 + 2] = frame.zc + z;
      const shade = 0.86 + 0.14 * ((i * 3 + j) % 3) / 2;   // lokken: kleine verschillen in tint
      C[v0 * 3] = col[0] * shade; C[v0 * 3 + 1] = col[1] * shade; C[v0 * 3 + 2] = col[2] * shade;
      SI[v0 * 4] = headBone; SW[v0 * 4] = 255;
      v0++;
    }
    for (let j = 0; j < s.nv - 1; j++) for (let i = 0; i < s.nu - 1; i++) {
      const a = base + j * s.nu + i, b = a + 1, c = a + s.nu, d = c + 1;
      for (const k of [a, b, c, b, d, c, a, c, b, b, c, d]) I[i0++] = k;
    }
  }
  return { v: v0, i: i0 };
}
