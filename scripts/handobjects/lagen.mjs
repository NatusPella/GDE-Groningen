// voorwerpen van de bovenlijflagen (animstate.js): telefoon, drinken, eten, tas; in staan en lopen, door de hele ronde (4 s) heen
export async function run({ M, P, ok, check, frame }) {
  for (const [rig, female, seed] of [['man', false, 1001], ['vrouw', true, 4242]]) for (const name of ['phone', 'drink', 'eat', 'bag']) for (const [label, speed] of [['staan', 0], ['lopen', 1.4]]) {
    const m = M.buildModularPerson(seed, { female });
    frame(m, 30, speed);
    const ud = m.userData;
    for (let f = 0; f < 240; f++) {
      P.animatePersonWalk(m, speed, 1 / 60); M.modularUpper(m, name);
      if (f < 100 || f % 12) continue;   // pas na het inmengen, om de 0,2 s
      m.updateMatrixWorld(true);
      const prop = ud.qProps && ud.qProps['up-' + name];
      if (!prop || !prop.visible) { ok(false, `${rig} ${name} ${label} ${f}: het voorwerp is niet zichtbaar`); continue; }
      check(`${rig} ${name} ${label} f${f}`, m, prop, ud.qLeft ? 'L' : 'R', undefined, ['palm', 'forearm']);
    }
  }
}
