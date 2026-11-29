// Schademodel voor luchtvaartuigen (29-11): zones met een eigen gezondheid, de gevolgen voor het vliegen,
// wat er aan de buitenkant te zien is en wat de HUD laat zien. Pure regels, geen DOM en geen THREE
// (scripts/aircraftdamage_test.mjs).
//
// De bron van waarheid blijft v.health (0 tot 100): garage, HUD-balk, brand onder 30 en de wrakstaat
// werken er al mee. De zones zijn een verdeling daarvan: elke daling van v.health wordt aan een zone
// toegekend (waar de klap viel, anders een vaste verdeling) en een herstel (v.health weer omhoog, zoals de
// garage, de werf, missionvehicleguard.js en de vliegschool doen) zet alle zones terug. Daardoor hoeft
// geen enkele bestaande schadebron te veranderen en blijft een oude save (zonder zones) laden.
// Niets hier wordt bewaard: v.airZones is alleen runtime-staat. Bloedloos: alleen plaatwerk, rook en vuur;
// er wordt nooit een piloot of passagier getoond of geraakt.
//
// Zones: vliegtuig motor, vleugelL, vleugelR, staart, romp, gestel; helikopter rotor, staartrotor, motor, romp.
// Een zone is 100 (heel) tot 0 (weg). Status: heel (>= 65), geel (30 tot 65), rood (< 30), weg (0).

export const ZONES = {
  plane: ['motor', 'vleugelL', 'vleugelR', 'staart', 'romp', 'gestel'],
  heli: ['rotor', 'staartrotor', 'motor', 'romp'],
};

export const ZONE_LABEL = {
  motor: 'Motor', vleugelL: 'Linkervleugel', vleugelR: 'Rechtervleugel', staart: 'Staart', romp: 'Romp', gestel: 'Landingsgestel',
  rotor: 'Rotor', staartrotor: 'Staartrotor',
};

// Hoeveel van een klap aan de zone zelf blijft hangen (de zone is breekbaarder dan het toestel als geheel).
const ZONE_SHARE = 2;
// De verdeling van een klap zonder bekende plek: [zone, aandeel].
const DEFAULT_SPLIT = {
  plane: [['romp', 0.5], ['motor', 0.3], ['gestel', 0.2]],
  heli: [['rotor', 0.45], ['romp', 0.3], ['staartrotor', 0.25]],
};
// Welke zone naast de geraakte ook iets voelt (een deel van de klap).
const NEIGHBOUR = {
  motor: 'romp', vleugelL: 'romp', vleugelR: 'romp', staart: 'romp', gestel: 'romp', romp: null,
  rotor: 'motor', staartrotor: 'romp',
};

export const GREEN_AT = 65;
export const RED_BELOW = 30;
export const FIRE_BELOW = 15;      // een zone onder dit getal staat in brand
export const SMOKE_BELOW = 55;     // een motor of zone onder dit getal rookt
export const FIRE_HEALTH = 30;     // gelijk aan vehicle.js VEHICLE_FIRE_HEALTH_THRESHOLD
export const EMERGENCY_BURN_S = 14; // extra tijd voor een noodlanding voor een brandend toestel explodeert

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (n, d) => (Number.isFinite(n) ? n : d);

export function airKind(v) {
  if (!v) return null;
  if (v.isPlane) return 'plane';
  if (v.isHeli) return 'heli';
  return null;
}

export function zonesOf(v) {
  const k = airKind(v);
  if (!k) return null;
  if (!v.airZones || typeof v.airZones !== 'object') v.airZones = {};
  for (const z of ZONES[k]) if (!Number.isFinite(v.airZones[z])) v.airZones[z] = 100;
  return v.airZones;
}

export function resetAir(v) {
  if (!airKind(v)) return v;
  v.airZones = null;
  zonesOf(v);
  v._airHp = Number.isFinite(v.health) ? v.health : 100;
  v._airLost = null;
  v._airBurnExt = false;
  v._airWrecked = false;
  return v;
}

export function zoneStatus(h) {
  if (!(h > 0)) return 'weg';
  return h >= GREEN_AT ? 'heel' : h >= RED_BELOW ? 'geel' : 'rood';
}

// De zone onder een punt in het toestel zelf: lx langs de neus, lz opzij (links positief), len en wid de maten.
export function zoneAtLocal(kind, lx, lz, len = 8, wid = 10.6) {
  const a = lx / Math.max(0.1, len / 2), b = Math.abs(lz) / Math.max(0.1, wid / 2);
  if (kind === 'heli') {
    if (lx < -len * 0.3) return 'staartrotor';
    if (lx > len * 0.18 || (a > -0.2 && b > 0.55)) return 'motor';
    return b > 0.4 ? 'rotor' : 'romp';
  }
  if (b > 0.32) return lz > 0 ? 'vleugelL' : 'vleugelR';
  if (a > 0.5) return 'motor';
  if (a < -0.55) return 'staart';
  return 'romp';
}

// De plek van een klap in wereldcoördinaten naar een zone.
export function zoneAtWorld(v, x, y) {
  const k = airKind(v);
  if (!k || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const dx = x - v.x, dy = y - v.y, c = Math.cos(v.angle || 0), s = Math.sin(v.angle || 0);
  const m = v.model || {};
  return zoneAtLocal(k, dx * c + dy * s, -dx * s + dy * c, num(m.len, 8), num(m.wid, 10.6));
}

// Een klap van `dmg` (in punten van v.health) op een zone: de zone zelf en een buurzone voelen het.
// Past v.health NIET aan: dat doet de aanroeper of de bron al. Geeft de zones terug.
export function spreadDamage(v, dmg, zone = null) {
  const k = airKind(v), zs = zonesOf(v);
  if (!zs || !(dmg > 0)) return zs;
  const d = Math.min(dmg, 100);
  const parts = zone && zs[zone] !== undefined ? [[zone, 1]] : DEFAULT_SPLIT[k];
  for (const [z, f] of parts) {
    zs[z] = clamp(zs[z] - d * f * ZONE_SHARE, 0, 100);
    const nb = NEIGHBOUR[z];
    if (nb && zs[nb] !== undefined) zs[nb] = clamp(zs[nb] - d * f * 0.35, 0, 100);
  }
  return zs;
}

// Eén klap van een eigen bron (harde landing, botsing): zones en v.health samen.
export function hitAir(v, dmg, zone = null) {
  if (!airKind(v) || !(dmg > 0) || v.wrecked) return v;
  syncAir(v);
  const before = num(v.health, 100);
  v.health = Math.max(0, before - dmg);
  spreadDamage(v, before - v.health, zone);
  v._airHp = v.health;
  return v;
}

// Elk beeld: koppel v.health aan de zones. Daling: toekennen aan een zone (v.airHit: { x, y } van een kogel).
// Stijging (gerepareerd of heel gemaakt): alles terug. Een wrak laat de zones zoals de crash ze zette.
export function syncAir(v) {
  const k = airKind(v);
  if (!k) return null;
  const zs = zonesOf(v);
  const hp = num(v.health, 100);
  if (v._airHp === undefined) v._airHp = hp;
  if (!v.wrecked && v._airWrecked) { v._airWrecked = false; resetAir(v); return v.airZones; }
  if (v.wrecked) { v._airWrecked = true; v._airHp = hp; return zs; }
  if (hp > v._airHp + 0.5) {
    if (hp >= 99.5 || hp > v._airHp + 20) { resetAir(v); v._airHp = hp; return v.airZones; }
    for (const z of ZONES[k]) zs[z] = Math.min(100, zs[z] + (hp - v._airHp) * 2); // een kleine bijkomst (reparatieset)
  } else if (hp < v._airHp - 0.01) {
    let zone = null;
    if (v.airHit && Number.isFinite(v.airHit.x)) zone = zoneAtWorld(v, v.airHit.x, v.airHit.y);
    v.airHit = null;
    spreadDamage(v, v._airHp - hp, zone);
  }
  v._airHp = hp;
  return zs;
}

// Een crash: de zones gaan stuk volgens hoe hard en hoe het toestel erin ging (ernst 0..1, roll in radialen).
export function crashAir(v, severity = 1, roll = 0, pitch = 0) {
  const k = airKind(v);
  if (!k) return v;
  const zs = zonesOf(v);
  const s = clamp(num(severity, 1), 0, 1);
  const nose = clamp(-num(pitch, 0) * 3, 0, 1);       // neus omlaag: de motor krijgt de klap
  const side = clamp(num(roll, 0) * 2, -1, 1);        // rol naar links (negatief) of rechts: die vleugel raakt de grond
  if (k === 'plane') {
    zs.motor = clamp(100 - s * (70 + 30 * nose), 0, 100);
    zs.romp = clamp(100 - s * 85, 0, 100);
    zs.gestel = clamp(100 - s * 100, 0, 100);
    zs.staart = clamp(100 - s * (55 + 30 * (1 - nose)), 0, 100);
    zs.vleugelL = clamp(100 - s * (45 + 55 * Math.max(0, -side)), 0, 100);
    zs.vleugelR = clamp(100 - s * (45 + 55 * Math.max(0, side)), 0, 100);
  } else {
    zs.rotor = clamp(100 - s * 90, 0, 100);
    zs.staartrotor = clamp(100 - s * 80, 0, 100);
    zs.motor = clamp(100 - s * 75, 0, 100);
    zs.romp = clamp(100 - s * 85, 0, 100);
  }
  return v;
}

// Een harde landing: het landingsgestel en een beetje de romp. Begrensd: nooit meer dan MAX_LAND_HIT.
export const MAX_LAND_HIT = 28;
export function landingHit(sink, speed, spec = {}) {
  const landVz = num(spec.landVz, 4), stall = num(spec.stall, 22);
  const over = Math.max(0, num(sink, 0) - landVz * 0.7) * 4 + Math.max(0, num(speed, 0) - stall * 2) * 0.8;
  return clamp(over, 3, MAX_LAND_HIT);
}

// --- gevolgen voor het vliegen ----------------------------------------------------------------------------------
// Alles begrensd en vergevingsgezind: een gehavend toestel stuurt slechter maar blijft te landen.
export const LIMITS = { powerMin: 0.45, rollBias: 0.32, liftLoss: 0.2, yaw: 0.3, gear: 1 };

// Wat de zones doen met het vliegen (vliegtuig). Voor een helikopter blijft het vliegen zoals het was
// (power 1, geen trek): de heli toont zijn schade, hij vliegt er niet slechter van.
export function effects(v) {
  const k = airKind(v);
  const zs = zonesOf(v);
  const none = { power: 1, sputter: 0, rollBias: 0, liftLoss: 0, yawWobble: 0, gearLoss: 0, smoke: false, fire: false, burning: false, stopped: false, worst: null };
  if (!k) return none;
  const f = (z) => 1 - clamp(num(zs[z], 100), 0, 100) / 100;
  const out = { ...none };
  let worst = null, worstV = 101;
  for (const z of ZONES[k]) if (zs[z] < worstV) { worstV = zs[z]; worst = z; }
  out.worst = worst;
  const m = k === 'plane' ? zs.motor : zs.motor;
  out.smoke = zs.motor < SMOKE_BELOW || worstV < RED_BELOW;
  out.fire = worstV < FIRE_BELOW || !!v.disabled || num(v.health, 100) <= FIRE_HEALTH;
  if (out.fire) out.smoke = true;
  out.burning = out.fire;
  if (k !== 'plane') return out;
  const loss = f('motor');
  out.power = clamp(1 - 0.62 * loss, LIMITS.powerMin, 1);
  out.sputter = m < 50 ? clamp((50 - m) / 50, 0, 1) : 0;
  out.stopped = m <= 0;
  out.rollBias = clamp((f('vleugelR') - f('vleugelL')) * LIMITS.rollBias, -LIMITS.rollBias, LIMITS.rollBias);
  out.liftLoss = clamp((f('vleugelL') + f('vleugelR')) / 2 * LIMITS.liftLoss, 0, LIMITS.liftLoss);
  out.yawWobble = clamp(f('staart') * LIMITS.yaw, 0, LIMITS.yaw);
  out.gearLoss = clamp(f('gestel'), 0, LIMITS.gear);
  return out;
}

// Stuurinvoer aanpassen aan de schade (planecontrol.js). inp.throttle, roll en yaw; t is een lopende klok in seconden.
export function steerAir(v, inp, t = 0) {
  if (!v || !v.isPlane || !inp) return inp;
  const e = effects(v);
  const clampIn = (x) => clamp(num(x, 0), -1, 1);
  if (inp.throttle !== undefined) {
    // motor sputtert: het gas valt kort weg, nooit tot nul
    const dip = e.sputter > 0 ? 1 - 0.3 * e.sputter * (Math.sin(t * 9) > 0.55 ? 1 : 0) : 1;
    inp.throttle = clamp(num(inp.throttle, 0) * e.power * dip, 0, 1);
  }
  if (e.rollBias) inp.roll = clampIn(clampIn(inp.roll) + e.rollBias);
  if (e.yawWobble) inp.yaw = clampIn(clampIn(inp.yaw) + Math.sin(t * 2.3) * e.yawWobble);
  if (e.gearLoss > 0.3) inp.yaw = clampIn(clampIn(inp.yaw) + e.gearLoss * 0.12 * Math.sin(t * 0.9)); // glijdt op de baan
  return inp;
}

// De vliegspecificatie van dit toestel: lift-verlies maakt de overtreksnelheid hoger. Zonder schade is het het
// object zelf (geen kopie), met schade een gecachede kopie per gebroken stand.
export function specFor(v, base) {
  if (!v || !base) return base;
  const e = effects(v);
  if (!(e.liftLoss > 0.005)) return base;
  const key = Math.round(e.liftLoss * 100) + '|' + Math.round(e.power * 20);
  if (v._airSpecKey === key && v._airSpec && v._airSpecBase === base) return v._airSpec;
  const spec = { ...base, stall: base.stall * (1 + e.liftLoss), liftoff: base.liftoff * (1 + e.liftLoss), rotate: base.rotate * (1 + e.liftLoss * 0.6), vmax: base.vmax * (0.85 + 0.15 * e.power) };
  v._airSpec = spec; v._airSpecKey = key; v._airSpecBase = base;
  return spec;
}

// Een wrak in de lucht valt: geeft true als het toestel nog in beweging is.
export function fallWreck(p, dt, groundAt) {
  if (!p || p.onGround || !(dt > 0)) return false;
  const g = num(groundAt(p.x, p.y), p.z);
  p.vz = num(p.vz, 0) - 9.8 * dt;
  p.speed = Math.max(0, num(p.speed, 0) * (1 - 0.6 * dt));
  p.x += Math.cos(p.heading) * p.speed * dt;
  p.y += Math.sin(p.heading) * p.speed * dt;
  p.z += p.vz * dt;
  p.pitch = Math.max(-0.9, num(p.pitch, 0) - 0.8 * dt);
  if (p.z <= g) { p.z = g; p.vz = 0; p.speed = 0; p.onGround = true; p.roll = 0; }
  return true;
}

// --- onderdelen die los raken -------------------------------------------------------------------------------------
// Welke onderdelen er weg zijn bij deze zones (voor het model en de brokstukken).
export function lostParts(v) {
  const k = airKind(v);
  const zs = zonesOf(v);
  const out = [];
  if (!zs) return out;
  if (k === 'plane') {
    if (zs.vleugelL <= 15) out.push('tipL');
    if (zs.vleugelR <= 15) out.push('tipR');
    if (zs.staart <= 20) out.push('stabL');
    if (zs.staart <= 8) out.push('fin');
    if (zs.motor <= 5) out.push('prop');
    if (zs.gestel <= 10) out.push('gearL');
    if (zs.gestel <= 3) out.push('tail');
  } else {
    if (zs.staartrotor <= 10) out.push('tailRotor');
    if (zs.rotor <= 5) out.push('blade');
  }
  return out;
}

// Hoe ver een onderdeel doorbuigt voor het afbreekt (0..1), voor het model: een vleugel zakt voor hij breekt.
export function bend(v, zone) {
  const zs = zonesOf(v);
  if (!zs || zs[zone] === undefined) return 0;
  return clamp((GREEN_AT - zs[zone]) / (GREEN_AT - 15), 0, 1);
}

// --- vuur en rook --------------------------------------------------------------------------------------------------
// Waar de rook en vlammen zitten, in het toestel zelf: [lx, hoogte, lz] (links positief).
const ANCHOR = {
  plane: { motor: [3.2, 1.6, 0], vleugelL: [0.5, 2.7, 3.6], vleugelR: [0.5, 2.7, -3.6], staart: [-3.2, 1.9, 0], romp: [0, 2.0, 0], gestel: [0.9, 0.6, 0] },
  heli: { rotor: [0, 3.0, 0], staartrotor: [-3.6, 1.8, 0], motor: [-0.6, 2.4, 0], romp: [0.3, 1.5, 0] },
};
export function fireAnchor(v) {
  const k = airKind(v);
  if (!k) return null;
  const e = effects(v);
  const z = e.worst || (k === 'plane' ? 'motor' : 'motor');
  const a = ANCHOR[k][z] || ANCHOR[k].romp;
  const c = Math.cos(v.angle || 0), s = Math.sin(v.angle || 0);
  // een wrak brandt in het midden van het stuk
  const [lx, h, lz] = v.wrecked ? [0.4, 1.0, 0] : a;
  return { x: num(v.x, 0) + c * lx - s * lz, y: num(v.y, 0) + s * lx + c * lz, h, zone: z };
}

export const WRECK_FLAME_S = 10;  // een wrak brandt zo lang echt, daarna alleen rook (vehicle.js WRECK_FIRE_S is 25)
// Hoe de vuurmesh van een toestel eruitziet: schaal en of er vlammen zijn.
export function fireLook(v, time = 0) {
  if (!airKind(v)) return null;
  if (v.wrecked) {
    const age = Math.max(0, time - num(v.wreckedAt, time));
    const flame = age < WRECK_FLAME_S;
    const k = flame ? 1 - age / WRECK_FLAME_S : 0;
    return { flame, scale: clamp(1.2 + 1.4 * k, 0.9, 2.6) * (age > 18 ? clamp(1 - (age - 18) / 8, 0.3, 1) : 1) };
  }
  const e = effects(v);
  if (v.disabled) return { flame: true, scale: 1.5 + 1.3 * clamp(1 - num(v.burnLeft, 0) / 20, 0, 1) };
  return { flame: e.fire, scale: e.fire ? 1.1 : 0.8 };
}

// Vlaggen voor de gast (Samen spelen): bit 64 rookt, bit 128 brandt. Zonder schade 0.
export const FL_AIR_SMOKE = 64, FL_AIR_FIRE = 128;
export function airFlags(v) {
  if (!airKind(v) || v.wrecked) return 0;
  const e = effects(v);
  return (e.fire ? FL_AIR_FIRE : 0) | (e.smoke ? FL_AIR_SMOKE : 0);
}

// Brand het toestel nu? (voor vehicle.js)
export const airSmokes = (v) => !!airKind(v) && !v.wrecked && effects(v).smoke;
export const airBurns = (v) => !!airKind(v) && !v.wrecked && effects(v).fire;

// --- HUD ----------------------------------------------------------------------------------------------------------
// De silhouetindicator: per zone een kleur (heel = groen, geel, rood, weg = rood met kruis) in een 100x60-vak.
const HUD_POS = {
  plane: { motor: [88, 30], vleugelL: [46, 10], vleugelR: [46, 50], staart: [10, 30], romp: [52, 30], gestel: [62, 44] },
  heli: { rotor: [50, 10], staartrotor: [12, 28], motor: [62, 30], romp: [44, 38] },
};
export function hudData(v) {
  const k = airKind(v);
  if (!k || v.wrecked) return null;
  const zs = zonesOf(v);
  const zones = ZONES[k].map((id) => ({ id, label: ZONE_LABEL[id], pct: Math.round(clamp(zs[id], 0, 100)), status: zoneStatus(zs[id]), at: HUD_POS[k][id] }));
  const worst = zones.reduce((a, b) => (b.pct < a.pct ? b : a), zones[0]);
  const any = zones.some((z) => z.status !== 'heel');
  return { kind: k, zones, any, worst: worst.status === 'heel' ? null : worst.id, severe: zones.some((z) => z.status === 'rood' || z.status === 'weg') };
}

// Een korte zin bij de indicator, in gewone woorden: wat is stuk en wat te doen. Leeg als alles heel is.
export function hudHint(v) {
  const d = hudData(v);
  if (!d || !d.any) return '';
  const w = d.zones.find((z) => z.id === d.worst);
  const wat = { motor: 'Motor beschadigd', vleugelL: 'Linkervleugel beschadigd', vleugelR: 'Rechtervleugel beschadigd', staart: 'Staart beschadigd', romp: 'Romp beschadigd', gestel: 'Landingsgestel beschadigd', rotor: 'Rotor beschadigd', staartrotor: 'Staartrotor beschadigd' }[w.id];
  return `${wat}. Land rustig en repareer het bij een garage of hangar`;
}

// Het volgen van de tijd per toestel voor sputteren en wiebelen.
export function tickAir(v, dt) {
  if (!airKind(v)) return;
  v._airT = num(v._airT, 0) + clamp(num(dt, 0), 0, 0.25);
}

// Een brandend toestel (health 0, v.disabled) krijgt extra tijd voor een noodlanding, één keer.
export function extendBurn(v) {
  if (!airKind(v) || !v.disabled || v._airBurnExt) return false;
  v._airBurnExt = true;
  v.burnLeft = num(v.burnLeft, 8) + EMERGENCY_BURN_S;
  return true;
}
