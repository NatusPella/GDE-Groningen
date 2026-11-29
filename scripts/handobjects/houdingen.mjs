// houdingen van voorbijgangers (ADR 0051): bellen, telefoon, hengelen (alle fasen), gitaar; de voorwerpen aan de hand in de eigen animatie
export async function run({ M, P, ok, check, frame }) {
  const POSES = [
    ['phone', 'phone', ['R']], ['call', 'phone', ['R']],
    ['fish', 'rod', ['R', 'L']], ['hengel', 'rod', ['R', 'L']], ['hengel-uit', 'rod', ['R', 'L']], ['hengel-ruk', 'rod', ['R', 'L']], ['hengel-haal', 'rod', ['R', 'L']],
    ['muziek', 'guitar', ['R', 'L']],
  ];
  for (const [rig, female, seed] of [['man', false, 1001], ['vrouw', true, 4242]]) for (const [pose, prop, sides] of POSES) {
    const m = M.buildModularPerson(seed, { female });
    m.userData.lookSeed = 777;
    P.registerPoseSource(777, { pose, state: 'ok' });
    frame(m, 20, 0);
    const ud = m.userData;
    for (let f = 0; f < 180; f++) {
      P.animatePersonWalk(m, 0, 1 / 60);
      if (f < 30 || f % 30) continue;
      m.updateMatrixWorld(true);
      const p = ud.qProps && ud.qProps[prop];
      if (!p || !p.visible) { ok(false, `${rig} ${pose} f${f}: het voorwerp ${prop} is niet zichtbaar`); continue; }
      for (const side of sides) check(`${rig} ${pose} ${side} f${f}`, m, p, side, { palm: prop === 'rod' && side === 'L' ? 0.07 : 0.05, forearm: 0.025, inside: 0.03 }, ['palm', 'forearm']);
    }
    P.unregisterPoseSource(777);
  }
}
