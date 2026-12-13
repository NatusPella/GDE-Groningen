// De klant van de taxi-bijbaan zit zichtbaar achterin (#1535). Het figuur is een echt persoonsmodel (zoals coopzitten3d.js) dat in het
// voertuigmodel hangt, op de achterbank rechts (de kant van het trottoir, waar de klant instapte): dezelfde stoel en houding als het
// spel voor een passagier gebruikt (seating3d.js vehicleSeatAt en placeSeatedLocal), dus binnen de carrosserie.
// Samen spelen: de klant is beeld van het spel dat de baan draait (de host); een gast ziet hem nog niet (vervolg: EXTRA-bericht
// met zitplaats, zie docs/COOP-GAST.md). De baan zelf (rit, fooi, voortgang) hangt er niet van af.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { buildPersonMesh, SEAT_CAR } from './models3d_people.js';
import { vehicleSeatAt, placeSeatedLocal } from './seating3d.js';
import { getVehicleMesh } from './models3d_vehicles.js';
import { ruimMeshOp } from './coopruim.js';
import { lopendeTaxiRitten } from './taxibord.js';

export const KLANT_STOEL = 3; // achterbank rechts (stoelen: 0 bestuurder, 1 bijrijder, 2 en hoger de bank achterin)

// Een vaste uiterlijkkeuze per klantsoort: dezelfde klant ziet er elke rit hetzelfde uit.
export function klantId(wie) {
  let h = 2166136261;
  for (const ch of String(wie || 'klant')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return (h ^ (h >>> 16)) & 0xffff; // 16 bits: gaat als id van het rekwisiet mee naar een gast, die er hetzelfde uiterlijk van afleidt
}
export function klantLookVanId(id) {
  const h = (id & 0xffff) * 2654435761 >>> 0;
  const kleuren = [0xc9553a, 0x3b6fa8, 0x6a8f3c, 0xb8892e, 0x7a4a8f, 0xd8d2c4];
  const huid = [0xe0b48a, 0xc68b60, 0x8d5a3a, 0xf0c9a0];
  return { shirt: kleuren[h % kleuren.length], skin: huid[(h >>> 8) % huid.length], opts: { seed: h % 997, variant: h % 3 } };
}
export const klantLook = (wie) => klantLookVanId(klantId(wie));

// Samen spelen (#1535): de klant zit in het voertuig van de host; een gast ziet hem als rekwisiet (soort 'taxiklant', coopextra3d.js) op
// dezelfde plek: een groep op de plek van de stoel (x, y van het bericht, hoek van de auto), het figuur erin zittend met de stoelhoogte
// uit het bericht (staat, in cm). Het figuur is van de gast zelf (releaseRideProp ruimt het op), de baan blijft bij de host.
export function bouwKlantFiguur(id, stoelHoogte = 0.5) {
  const look = klantLookVanId(id);
  const g = new THREE.Group();
  const fig = buildPersonMesh(look.shirt, look.skin, look.opts);
  fig.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.add(fig);
  placeSeatedLocal(fig, { x: 0, z: 0, y: stoelHoogte, face: 0, pose: SEAT_CAR }, 0);
  g.userData.person = fig;
  g.userData.ownsGeometry = true;
  return g;
}

// De klant als rekwisiet voor de gasten: [{ soort, id, x, y, z, hoek, staat }] in de wereld (x vooruit = hoek), of [] zonder klant aan boord.
export function klantRekwisiet(v, wie) {
  if (!v || !Number.isFinite(v.x) || !Number.isFinite(v.y)) return null;
  let seat; try { seat = vehicleSeatAt(v, KLANT_STOEL); } catch (er) { return null; }
  if (!seat) return null;
  const a = Number.isFinite(v.angle) ? v.angle : 0, c = Math.cos(a), s = Math.sin(a);
  return { soort: 'taxiklant', id: klantId(wie), x: v.x + seat.x * c - seat.z * s, y: v.y + seat.x * s + seat.z * c, z: 0, hoek: a, staat: Math.max(0, Math.min(255, Math.round((seat.y || 0.5) * 100))) };
}

function haal(d) {
  const e = d.klantFig;
  d.klantFig = null;
  d.klantVoorGasten = false;
  if (!e) return;
  if (e.mesh.parent) e.mesh.parent.remove(e.mesh);
  ruimMeshOp(null, e.mesh);
}

// Elk beeld: zit er een klant aan boord (aan), dan staat het figuur op de achterbank van de taxi; anders is hij weg.
// c: de baan (c.data, c.vehicle). Geeft true als er een figuur zit.
export function zetKlantAanBoord(c, aan) {
  const d = c.data, v = c.vehicle;
  const mesh = aan && v ? getVehicleMesh(v.id) : null;
  if (!mesh) { haal(d); return false; }
  const ouder = mesh.userData.body || mesh;
  let e = d.klantFig;
  if (e && e.ouder !== ouder) { haal(d); e = null; }
  if (!e) {
    const look = klantLook(d.fare && d.fare.who);
    const fig = buildPersonMesh(look.shirt, look.skin, look.opts);
    fig.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    ouder.add(fig);
    e = d.klantFig = { mesh: fig, ouder };
    try { placeSeatedLocal(fig, vehicleSeatAt(v, KLANT_STOEL), 0); } catch (er) { haal(d); return false; }
  }
  e.mesh.visible = !v.hideInScene;
  d.klantVoorGasten = e.mesh.visible; // taxibord.js geeft hem door aan de gasten
  return true;
}

export function ruimKlantOp(c) { if (c && c.data) haal(c.data); }

// Voor de gasten: een klant per lopende taxirit van de host waar hij echt aan boord zit (zetKlantAanBoord heeft hem getoond).
export function taxiKlantRekwisieten() {
  const uit = [];
  for (const c of lopendeTaxiRitten()) {
    if (!c || c.ended || !c.data || !c.data.klantVoorGasten) continue;
    const r = klantRekwisiet(c.vehicle, c.data.fare && c.data.fare.who);
    if (r) uit.push(r);
  }
  return uit;
}
