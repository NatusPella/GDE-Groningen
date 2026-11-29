// Vliegcamera van de heli-missie (#166), pure: achter de heli, iets boven, en een
// beetje vooruitkijkend in de richting waarin hij echt beweegt. Zonder THREE;
// helirun.js geeft het resultaat aan world.cameraOverride. Tests: scripts/helictl_test.mjs
// en scripts/heli_camera_test.mjs (geometrie en regie).

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Camera-instellingen van de heli als data (offset, FOV, volgsnelheid, minimale afstanden).
// Eén plek, zodat een afstelling geen zoektocht door helirun.js wordt.
export const HELI_CAM = {
  backBase: 20, backSpeed: 0.4, // m achter de heli, plus per m/s
  upBase: 6, upSpeed: 0.1, // m boven de heli
  lookBase: 14, lookSpeed: 0.5, // m vooruit waar de lens naar kijkt
  fovBase: 58, fovSpeed: 8, // graden, groeit tot +fovSpeed bij vliegsnelheid 40
  rate: 4, // volgsnelheid (1/s): ~0,25 s
  minBack: 12, // m: nooit dichter bij de heli dan dit (rotor 5 m + marge)
  groundClear: 3, // m: de lens blijft zo ver boven de grond onder hem
  maxTurn: 2, // rad/s: de lens draait nooit sneller om de heli (een shot-wissel is een ruime boog, geen ruk)
  fovRate: 3, // 1/s: de beeldhoek glijdt tussen shots in plaats van te springen
};

// h: { x, y, z, angle, vx, vy }; geeft waar de camera wil staan en waar hij naar kijkt.
export function chaseTarget(h) {
  const C = HELI_CAM;
  const hs = Math.hypot(h.vx || 0, h.vy || 0);
  // kijkrichting: de neus, een stukje richting de bewegingsrichting bij snelheid. Achteruit
  // vliegen (afwijking rond een halve slag) laat de bijsturing vloeiend uitdoven: een harde
  // grens zou de camera bij elke tik over de +/-0,6 rad laten springen.
  let dir = h.angle;
  if (hs > 4) {
    const d = wrap(Math.atan2(h.vy, h.vx) - h.angle);
    const fade = clamp(1 - (Math.abs(d) - 2.2) / 0.7, 0, 1);
    dir = h.angle + clamp(d, -0.6, 0.6) * fade * clamp((hs - 4) / 14, 0, 1);
  }
  const back = C.backBase + hs * C.backSpeed, up = C.upBase + hs * C.upSpeed;
  const ahead = C.lookBase + hs * C.lookSpeed;
  return {
    pos: { x: h.x - Math.cos(dir) * back, y: h.y - Math.sin(dir) * back, z: h.z + up },
    look: { x: h.x + Math.cos(dir) * ahead, y: h.y + Math.sin(dir) * ahead, z: h.z + 1 },
    fov: C.fovBase + clamp(hs / 40, 0, 1) * C.fovSpeed,
    dir, back, up, ahead,
  };
}

// camera glijdt naar het doel; rate ~4 geeft een rustige volgtijd van ~0,25 s
export function followCam(cam, target, dt, rate = 4) {
  const s = 1 - Math.exp(-rate * dt);
  if (!cam) return { ...target.pos };
  return { x: cam.x + (target.pos.x - cam.x) * s, y: cam.y + (target.pos.y - cam.y) * s, z: cam.z + (target.pos.z - cam.z) * s };
}

// Eén frame van de chase-cam van de missie: levert de nieuwe camera en de override die
// helirun.js in world.cameraOverride zet. Heeft de speler met V een filmstand gekozen
// (cinematics.js, getCinemaCamMode), dan is override null: die hoek is dan van de speler en
// de missie mag hem niet elke frame terugzetten (#502). De chase-cam zelf loopt door, zodat
// de camera meteen klopt als de speler de filmstand weer uitzet.
//
// De camera hangt als een arm aan de heli: richting, afstand en hoogte worden gladgestreken
// (niet de ruimtelijke plek). Zo draait de lens in een boog om de heli bij een bocht, in plaats
// van in een rechte lijn er dwars doorheen (de rotor) te schuiven, blijft de heli in het midden
// van het beeld en kijkt de lens niet in een tik een andere kant op. cam is
// {x,y,z[,dir,back,up,fov]} van het vorige beeld (na de intro alleen x,y,z: de arm wordt dan
// uit die plek afgeleid, zonder sprong). opts.groundAt(x, y): grondhoogte onder de lens; opts.fov: beeldhoek van het vorige shot.
export function chaseStep(v, cam, dt, mode = 0, opts = {}) {
  const C = HELI_CAM;
  const T = chaseTarget(v);
  const s = 1 - Math.exp(-C.rate * dt);
  let dir, back, up, fov;
  if (!cam) { dir = T.dir; back = T.back; up = T.up; fov = T.fov; }
  else {
    const hd = Math.hypot(v.x - cam.x, v.y - cam.y);
    const d0 = cam.dir != null ? cam.dir : (hd > 0.5 ? Math.atan2(v.y - cam.y, v.x - cam.x) : T.dir);
    const b0 = cam.back != null ? cam.back : Math.max(hd, C.minBack);
    const u0 = cam.up != null ? cam.up : cam.z - v.z;
    dir = d0 + clamp(wrap(T.dir - d0) * s, -C.maxTurn * dt, C.maxTurn * dt);
    back = b0 + (T.back - b0) * s;
    up = u0 + (T.up - u0) * s;
    fov = cam.fov != null ? cam.fov : opts.fov != null ? opts.fov : T.fov;
    fov += (T.fov - fov) * (1 - Math.exp(-C.fovRate * dt));
  }
  back = Math.max(back, C.minBack);
  let z = v.z + up;
  if (opts.groundAt) {
    const g = opts.groundAt(v.x - Math.cos(dir) * back, v.y - Math.sin(dir) * back);
    if (Number.isFinite(g)) z = Math.max(z, g + C.groundClear);
  }
  const next = { x: v.x - Math.cos(dir) * back, y: v.y - Math.sin(dir) * back, z, dir, back, up: z - v.z, fov };
  const look = { x: v.x + Math.cos(dir) * T.ahead, y: v.y + Math.sin(dir) * T.ahead, z: v.z + 1 };
  return {
    cam: next,
    yaw: dir,
    override: mode ? null : { position: { x: next.x, y: next.y, z: next.z }, lookAt: look, fov, cut: true },
  };
}

// De overige shots van een heli-missie als pure functies (helirun.js zet ze in de override).
// Elk geeft { pos, look, fov }.
export function introShot(v, startAngle, phaseT) {
  const a = (startAngle || 0) + 2.2 + phaseT * 0.12;
  return {
    pos: { x: v.x + Math.cos(a) * 26, y: v.y + Math.sin(a) * 26, z: v.z + 8 + Math.min(phaseT, 12) * 0.6 },
    look: { x: v.x, y: v.y, z: v.z + 1.5 }, fov: 55,
  };
}
export function cruiseShot(v) {
  const ch = Math.cos(v.angle), sh = Math.sin(v.angle);
  return {
    pos: { x: v.x - ch * 30 + sh * 12, y: v.y - sh * 30 - ch * 12, z: v.z + 9 },
    look: { x: v.x + ch * 30, y: v.y + sh * 30, z: v.z }, fov: 60,
  };
}
export function resultShot(v, b, phaseT) {
  const a = phaseT * 0.18 + v.angle + 2.4;
  const near = Math.hypot(b.x - v.x, b.y - v.y) < 200;
  const mx = near ? (v.x + b.x) / 2 : v.x, my = near ? (v.y + b.y) / 2 : v.y, mz = (near ? (v.z + b.z) / 2 : v.z) + 4;
  // de heli en de ballon moeten allebei in beeld blijven: de baan groeit mee met hun onderlinge afstand
  const half = near ? Math.hypot(b.x - v.x, b.y - v.y, b.z - v.z) / 2 : 0;
  const R = Math.max(45, half * 1.8 + 20);
  return {
    pos: { x: mx + Math.cos(a) * R, y: my + Math.sin(a) * R, z: mz + 12 },
    look: { x: mx, y: my, z: mz }, fov: 55,
  };
}

// De filmstanden van cinematics.js rekenen met z = hoogte boven de grond (een auto
// staat op de weg). Vliegt de speler, dan telt de hoogte van de heli erbij: anders
// kijkt de gekozen stand op straatniveau onder de heli langs. De hoek blijft die
// van de speler, alleen de hoogte schuift mee (#502). Een stand die zijn hoogte al
// zelf bepaalt (het binnenzicht) blijft ongemoeid, net als een stand op de grond.
export function liftPose(pose, v) {
  const h = (v && v.z) || 0;
  if (!pose || pose.interior || h <= 0) return pose;
  if (!pose.position || !pose.lookAt) return pose;
  return {
    ...pose,
    position: { ...pose.position, z: (pose.position.z ?? 0) + h },
    lookAt: { ...pose.lookAt, z: (pose.lookAt.z ?? 0) + h },
  };
}
