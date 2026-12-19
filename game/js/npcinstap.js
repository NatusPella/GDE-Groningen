// NPC's stappen zichtbaar in en uit (#1533, vervolg op instapketen.js). Een taxiklant liep naar de auto en verdween bij de deur
// (removePed), en een uitstappende klant stond opeens naast de auto: magisch, en het verkeer en de chauffeur wachtten nergens op.
// Hier de keten voor een NPC, puur en zonder three.js: bouwNpcInstap maakt de keten met de deurpunten van het voertuig (instapPunten) en
// stapStand geeft op elk moment waar het lichaam staat (wereldcoördinaten), of het nog zichtbaar is en of de keten klaar is.
//  - instappen: van de loopdoel naast de deur, deur open, het lichaam schuift naar de stoel, deur dicht; daarna verdwijnt de figuur
//    (de klant zit dan als rekwisiet achterin, taxipassagier3d.js);
//  - uitstappen: de klant verschijnt op de stoel, deur open, loopt naar buiten, deur dicht;
//  - het voertuig wacht (houdVast) zolang de keten loopt en niet in 'deur-dicht' is, zodat de chauffeur niet wegrijdt met een klant half
//    in de auto; rijdt het voertuig toch (onderbreking), dan grijpt de klant vast en zit meteen (instappen) of de keten stopt (wrak).
// Samen spelen: de klant en het voertuig zijn van de wereld van wie het spel opende (de bijbaan is van wie hem startte); een gast ziet de
// figuur lopen via de snapshot en de deur via de gewone deurstand. Geen beloning en geen voortgang hier.
import { devWarn } from './devwarn.js';
import { ensureDoors, wantDoor } from './vehicledoors.js';
import { bouwKeten, faseOp, instapPunten, heeftDeurFase, onderbreking, kanOptrekken, houdVast, deurOpenOp } from './instapketen.js';

const STOEL_ACHTER = { x: -0.25, z: 0.3 };   // voertuig-lokaal: een achterbank iets achter het midden; z krijgt het teken van de kant

// van: wereldpunt waar de instapper begint (alleen instappen). o: { uit, kant (+1 rechts, -1 links), rol, stoel: { x, z }, zitT, naderT }.
export function bouwNpcInstap(v, van, o = {}) {
  const rol = o.rol || 'bijrijder';
  const pun = instapPunten(v, rol, o.kant || 0);
  const stoel = o.stoel || { x: STOEL_ACHTER.x * ((v && v.model && v.model.len) || 4) / 4, z: pun.kant * STOEL_ACHTER.z };
  const c = Math.cos(v.angle || 0), s = Math.sin(v.angle || 0);
  // wereld -> voertuig-lokaal: x vooruit, z rechts (voor ons: de rechterkant is het teken +1)
  const lok = (px, py) => { const dx = px - v.x, dy = py - v.y; return { x: dx * c + dy * s, z: -dx * s + dy * c }; };
  const lokVan = van ? lok(van.x, van.y) : null;
  const naderT = o.uit || !lokVan ? 0 : Math.hypot(lokVan.x - pun.approach.x, lokVan.z - pun.approach.z) / 1.6;
  const keten = bouwKeten({ uit: !!o.uit, naderT, zitT: o.zitT || 0.5, deur: heeftDeurFase(v) });
  return { v, pun, stoel, keten, lokVan, t: 0, uit: !!o.uit };
}

// De stand op tijd t (s sinds het begin). Geeft { x, y, hoek, fase, zichtbaar, klaar, deurOpen }.
export function stapStand(job, t) {
  const { v, pun, stoel, keten, lokVan } = job;
  const fase = faseOp(keten, t);
  const klaar = t >= keten.duur;
  const f = fase && keten.fasen.find((r) => r.fase === fase);
  const p = f ? (t - f.van) / Math.max(1e-6, f.tot - f.van) : 1;
  const lerp = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k });
  // één doorlopende weg zonder sprongen: naderen tot de deur, wachten bij de deur terwijl hij opengaat, in twee delen de deur door naar de
  // stoel, en de omgekeerde weg bij het uitstappen (lichaamPunt in instapketen.js is er voor controles en gasten, met losse fasen)
  let lp;
  if (klaar || fase === null) lp = keten.uit ? pun.approach : stoel;
  else if (fase === 'naderen') lp = lerp(lokVan || pun.approach, pun.approach, p);
  else if (fase === 'deur-open') lp = pun.approach;
  else if (fase === 'instappen') lp = p < 0.4 ? lerp(pun.approach, pun.door, p / 0.4) : lerp(pun.door, stoel, (p - 0.4) / 0.6);
  else if (fase === 'uitstappen') lp = p < 0.6 ? lerp(stoel, pun.door, p / 0.6) : lerp(pun.door, pun.approach, (p - 0.6) / 0.4);
  else lp = keten.uit ? pun.approach : stoel;   // zitten, deur-dicht
  const c = Math.cos(v.angle || 0), s = Math.sin(v.angle || 0);
  const x = v.x + lp.x * c - lp.z * s, y = v.y + lp.x * s + lp.z * c;
  const zichtbaar = keten.uit ? true : !(fase === 'deur-dicht' || klaar) && !(fase === 'zitten');
  // het gezicht naar de deur (instappen) of van het voertuig af (uitstappen); op de deur zelf: loodrecht op de zijkant
  const dx = v.x + pun.door.x * c - pun.door.z * s - x, dy = v.y + pun.door.x * s + pun.door.z * c - y;
  const naarDeur = Math.hypot(dx, dy) > 0.05 ? Math.atan2(dy, dx) : (v.angle || 0) + pun.kant * -Math.PI / 2;
  const hoek = keten.uit ? naarDeur + Math.PI : naarDeur;
  return { x, y, hoek, fase, zichtbaar, klaar, deurOpen: deurOpenOp(keten, t) };
}

// De deur van deze keten open (1) of dicht (0) vragen; de stand zelf stapt scene3d.js (vehicledoors.js stepDoors). Zonder deur niets.
export function zetNpcDeur(job, open) {
  if (!job || !job.v || !job.pun || !job.pun.deurId) return false;
  wantDoor(ensureDoors(job.v), job.pun.deurId, !!open);
  return true;
}

// Eén stap: tijd erbij, het voertuig vasthouden zolang de klant er niet in zit, de onderbreking regelen. Geeft de stand en wat er gebeurde.
// Geeft { stand, einde: null | 'klaar' | 'vastgrijpen' | 'wrak' }.
export function stapNpcInstap(job, dt, nu = Date.now()) {
  job.t += Math.max(0, dt || 0);
  const v = job.v;
  const ond = onderbreking(job.keten, job.t, { speed: v.speed, wrecked: v.wrecked, sinking: v.sinking });
  if (ond === 'wrak') return { stand: stapStand(job, job.keten.duur), einde: 'wrak' };
  if (ond === 'vastgrijpen' || ond === 'val') return { stand: stapStand(job, job.keten.duur), einde: 'vastgrijpen' };
  if (!kanOptrekken(job.keten, job.t)) houdVast(v, nu);
  const stand = stapStand(job, job.t);
  return { stand, einde: stand.klaar ? 'klaar' : null };
}

// ---- uitstappen in de wereld: een lijst lopende ketens (world.npcUit), per beeld gestapt door tickNpcUit ----
// ped krijgt scripted = true zolang de keten loopt (pedestrians.js laat hem dan met rust); aan het eind gaat hij op het voetpad verder
// (onEind, bijvoorbeeld freePed van de bijbaan). Maximaal MAX_UIT tegelijk: een volgende start sluit de oudste meteen af.
export const MAX_UIT = 6;
export function startUitstap(world, v, ped, o = {}) {
  if (!world || !v || !ped) return null;
  const job = bouwNpcInstap(v, null, { uit: true, rol: o.rol || 'bijrijder', kant: o.kant || 1, zitT: o.zitT || 0.55 });
  job.ped = ped; job.onEind = typeof o.onEind === 'function' ? o.onEind : null;
  const lijst = world.npcUit || (world.npcUit = []);
  while (lijst.length >= MAX_UIT) eindig(lijst.shift());
  ped.scripted = true;
  const s = stapStand(job, 0);
  ped.x = s.x; ped.y = s.y; ped.angle = s.hoek;
  lijst.push(job);
  return job;
}
function eindig(job) {
  if (!job || !job.ped) return;
  const s = stapStand(job, job.keten.duur);
  job.ped.x = s.x; job.ped.y = s.y;
  job.ped.scripted = false;
  zetNpcDeur(job, 0);
  if (job.onEind) { try { job.onEind(job.ped); } catch (e) { devWarn('npcinstap', e); } }
  job.ped = null;
}
export function tickNpcUit(world, dt) {
  const lijst = world && world.npcUit;
  if (!lijst || !lijst.length) return 0;
  for (let i = lijst.length - 1; i >= 0; i--) {
    const job = lijst[i];
    if (!job.ped || job.ped.state === 'dead') { lijst.splice(i, 1); zetNpcDeur(job, 0); continue; }
    const r = stapNpcInstap(job, dt);
    job.ped.x = r.stand.x; job.ped.y = r.stand.y; job.ped.angle = r.stand.hoek;
    zetNpcDeur(job, r.stand.deurOpen);
    if (r.einde) { eindig(job); lijst.splice(i, 1); }
  }
  return lijst.length;
}
