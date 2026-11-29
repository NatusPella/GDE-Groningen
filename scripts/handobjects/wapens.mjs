// wapens in de hand: elk wapen van GUN_SPECS (models3d_people.js) in staan, lopen, rennen, richten, schieten en de zwaaien van de slagwapens
export async function run({ M, P, W, ok, check, frame, V }) {
  const keys = W.WEAPON_MODEL_KEYS.filter((k) => true);
  const MELEE = { knuppel: 'bat', hockeystick: 'slap', bezem: 'bat', fietspomp: 'bat', klomp: 'stab', polsstok: 'thrust' };
  for (const [rig, female, seed] of [['man', false, 1001], ['vrouw', true, 4242]]) for (const key of keys) {
    const m = M.buildModularPerson(seed, { female });
    frame(m, 10);
    P.setHeldWeapon(m, key);
    const g = m.userData.guns && m.userData.guns[key];
    if (!g) continue;
    const swing = MELEE[key];
    const states = [['staan', 0, null, null], ['lopen', 1.4, null, null], ['rennen', 5, null, null], ['richten', 0, null, true], ['schieten', 0, { type: 'muzzle', start: 1.0, weapon: key }, true]];
    if (swing) for (const u of [0.1, 0.3, 0.5, 0.8]) states.push([`slag-${u}`, 0, { type: 'melee', swing, start: 5 }, null, 5 + u * ({ bat: 0.55, slap: 0.45, stab: 0.3, thrust: 0.9 }[swing])]);
    for (const [label, speed, fx, aim, now] of states) {
      frame(m, 30, speed, () => P.applyAttackPose(m, fx, now ?? (fx ? 1.2 : 5), aim));
      check(`${rig} ${key} ${label}`, m, g, 'R');
    }
  }
}
