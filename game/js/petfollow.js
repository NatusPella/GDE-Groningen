// Hoe een huisdier je volgt (besluit V10, #1463): puur, zonder THREE of DOM (scripts/pets_test.mjs). pets.js tekent het dier.
// Het dier loopt naar een plek schuin achter je, wandelt als je loopt en draaft als je rent, blijft staan als je stilstaat en
// gaat zitten na een tijdje. Te ver weg (je reisde, je stapte uit een auto) of in een voertuig: het dier springt naar je toe.

export const VOLG = {
  afstand: 1.8,       // m: zo dicht blijft het achter je
  zijwaarts: 0.9,     // m: schuin achter je, niet in je hielen
  stap: 1.1,          // m/s wandelen
  draf: 5.2,          // m/s rennen om bij te blijven
  sprong: 35,         // m: verder weg dan dit springt het naar je toe (reizen, rijden)
  zitNa: 6,           // s stilstaan, dan zit het
  aaiNa: 3,           // s stil naast je huisdier (binnen aaiR), dan aai je het (één keer per dag)
  aaiR: 2.4,          // m: het dier zit schuin achter je (ongeveer 2 m)
};

export const nieuwVolger = (x, y, ang = 0) => ({ x, y, ang, speed: 0, stride: 0, stil: 0, bijJou: 0, state: 'idle' });

// Het doel: schuin achter de speler, links of rechts naar side (-1 of 1).
export function doelVan(p, side = 1) {
  const a = Number.isFinite(p.angle) ? p.angle : 0;
  return { x: p.x - Math.cos(a) * VOLG.afstand + Math.cos(a + Math.PI / 2) * VOLG.zijwaarts * side, y: p.y - Math.sin(a) * VOLG.afstand + Math.sin(a + Math.PI / 2) * VOLG.zijwaarts * side };
}

// Eén stap. p: { x, y, angle, inVehicle }. Geeft { sprong, aai } en past de volger aan.
export function volgStap(v, p, dt, { side = 1, getraind = false } = {}) {
  const out = { sprong: false, aai: false };
  if (!(dt > 0) || !p) return out;
  const d0 = Math.hypot(p.x - v.x, p.y - v.y);
  if (p.inVehicle || d0 > VOLG.sprong) {
    const t = doelVan(p, side);
    Object.assign(v, { x: t.x, y: t.y, ang: Number.isFinite(p.angle) ? p.angle : v.ang, speed: 0, stil: 0, state: 'idle' });
    out.sprong = true;
    return out;
  }
  const t = doelVan(p, side);
  const dx = t.x - v.x, dy = t.y - v.y, d = Math.hypot(dx, dy);
  const marge = getraind ? 0.35 : 0.7;                     // getraind: loopt netjes naast je, blijft niet treuzelen
  let want = 0;
  if (d > marge) want = d > 6 ? VOLG.draf : d > 2.5 ? Math.min(VOLG.draf, VOLG.stap + (d - 2.5) * 1.3) : VOLG.stap * Math.min(1, d / 1.5);
  v.speed += (want - v.speed) * Math.min(1, dt * 4);
  if (v.speed < 0.05 && want === 0) v.speed = 0;
  if (v.speed > 0) {
    const s = Math.min(d, v.speed * dt);
    v.x += (dx / (d || 1)) * s; v.y += (dy / (d || 1)) * s;
    v.stride += s;
    const ta = Math.atan2(dy, dx);
    let da = ta - v.ang; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    v.ang += da * Math.min(1, dt * 6);
  }
  v.stil = v.speed > 0.05 ? 0 : v.stil + dt;
  v.state = v.speed > 0.05 ? 'loop' : v.stil > VOLG.zitNa ? 'zit' : 'idle';
  // aaien: de speler staat stil naast het dier
  const bij = Math.hypot(p.x - v.x, p.y - v.y) < VOLG.aaiR && !(p.speed > 0.2);
  v.bijJou = bij ? v.bijJou + dt : 0;
  if (v.bijJou >= VOLG.aaiNa) { v.bijJou = -1e9; out.aai = true; }   // één keer per keer naast je staan
  return out;
}
