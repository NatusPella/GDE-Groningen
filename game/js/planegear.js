// Landingsgestel van het arcade-vliegtuig (plane3d.js): de poten en wielen klappen zichtbaar in en uit.
// Pure standen en een kleine toepasser op de eenheden van buildPlaneMesh (geen THREE hier, zodat het in node te testen is).
// Stand t: 0 = uitgeklapt (wielen onder het toestel), 1 = ingetrokken (poten en wielen in de romp en verborgen).
// v.gear (planecontrol.js) is true als het gestel UIT staat; het geluid (sfx/aircraft.js, gearEvent) luistert naar dezelfde vlag.

export const GEAR_S = 0.9;          // duur van het in- of uitklappen, in seconden (gelijk aan het geluid vliegtuig_gestel)
export const NOSE_RETRACT = 1.75;   // hoek van de hoofdpoten als ze ingetrokken zijn (rad, om de lengteas, naar de romp)
export const TAIL_RETRACT = 1.5;    // hoek van het staartwiel (rad, om de dwarsas, naar voren de romp in)

// 1 als het gestel IN moet, 0 als het UIT moet
export const gearTarget = (v) => (v && v.gear === false ? 1 : 0);

// Eén stap van de animatie; vloeiend begin en eind via gearEase.
export function stepGear(t, target, dt, dur = GEAR_S) {
  if (!(dt > 0)) return t;
  const d = dt / dur;
  return target > t ? Math.min(target, t + d) : Math.max(target, t - d);
}
export const gearEase = (t) => t * t * (3 - 2 * t);

// De standen van de scharnieren bij stand t.
export function gearPose(t) {
  const e = gearEase(Math.max(0, Math.min(1, t)));
  return { nose: e * NOSE_RETRACT, tail: e * TAIL_RETRACT, hidden: t >= 0.999, moving: t > 0.001 && t < 0.999 };
}

// Hoeksnelheid van een wiel (rad/s): rollen op de grond met het gestel uit; in de lucht en ingetrokken staat het stil.
export function wheelSpinRate(speed, radius, onGround, t) {
  if (!onGround || t > 0.001 || !(radius > 0)) return 0;
  return (Number(speed) || 0) / radius;
}

// Automatische stand (voor de besturing die het gestel zelf bedient, bv. Ontspannen): true = gestel uit.
// In bij opstijgen boven ~10 m of boven 1,3 x de overtreksnelheid; uit bij de grond of bij landen (laag en langzaam).
// Daartussen blijft de vorige stand staan (geen geflipper).
export function autoGear(prevOut, { onGround, agl, speed, stall }) {
  if (onGround) return true;
  if (agl < 40 && speed < stall * 1.25) return true;
  if (agl > 10 && speed > stall * 1.3) return false;
  return prevOut !== false;
}

// Zet de eenheden (userData.gearUnits van het model) op stand t. Een eenheid is een scharnier met userData
// { kind: 'nose'|'tail', side: 1|-1, inner: Object3D (poot en wiel; verborgen als ingetrokken), spin: [{ obj, radius }] }.
// De schade (aircraftfx3d.js) zet op een scharnier userData.dmgRot (extra hoek bij een afgebroken poot).
export function poseGearUnits(units, t, spinAng = 0) {
  const p = gearPose(t);
  for (const u of units) {
    const d = u.userData;
    const dmg = d.dmgRot || 0;
    if (d.kind === 'tail') u.rotation.z = p.tail;
    else u.rotation.x = (d.side || 1) * p.nose + dmg;
    if (d.inner) d.inner.visible = !p.hidden;
    for (const s of d.spin || []) s.obj.rotation.z = spinAng / s.radius;
  }
  return p;
}

// Per frame op een vliegtuigmesh: volgt v.gear, loopt de animatie en laat de wielen draaien. Geeft de stand terug.
export function updatePlaneGear(mesh, v, dt) {
  const ud = mesh && mesh.userData;
  if (!ud || !ud.gearUnits) return 0;
  const target = gearTarget(v);
  if (ud.gearT === undefined) ud.gearT = target; // een toestel dat al ingetrokken is, begint ingetrokken (laden, aansluiten)
  ud.gearT = stepGear(ud.gearT, target, dt);
  const sp = Math.abs(Number(v.speed) || 0);
  ud.gearSpin = ((ud.gearSpin || 0) + wheelSpinRate(sp, 1, v.onGround !== false, ud.gearT) * Math.max(0, dt || 0)) % (Math.PI * 2 * 1000);
  poseGearUnits(ud.gearUnits, ud.gearT, ud.gearSpin);
  return ud.gearT;
}
