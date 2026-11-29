// voorwerpen die voorbijgangers dragen (streetlife3d.js CARRY): de handen aan het voorwerp bij lopen en staan, beide rigs
export async function run({ M, P, S, ok, check, frame, V, THREE }) {
  for (const [rig, female, seed] of [['man', false, 1001], ['vrouw', true, 4242]]) for (const kind of ['sofa', 'matras', 'plant', 'eend']) for (const [label, speed] of [['lopen', 1.4], ['staan', 0]]) {
    const m = M.buildModularPerson(seed, { female });
    S.attachCarry(m, kind);
    const cm = m.userData.carryMesh;
    frame(m, 60, speed, () => S.carryPose(m, kind));
    m.updateMatrixWorld(true);
    for (const side of ['L', 'R']) check(`${rig} ${kind} ${label} ${side}`, m, cm, side, { palm: 0.06, forearm: 0.03, inside: 0.04 });
  }
}
