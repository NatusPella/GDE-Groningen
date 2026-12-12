// De klant van de taxi-bijbaan zit zichtbaar achterin (#1535). Het figuur is een echt persoonsmodel (zoals coopzitten3d.js) dat in het
// voertuigmodel hangt, op de achterbank rechts (de kant van het trottoir, waar de klant instapte): dezelfde stoel en houding als het
// spel voor een passagier gebruikt (seating3d.js vehicleSeatAt en placeSeatedLocal), dus binnen de carrosserie.
// Samen spelen: de klant is beeld van het spel dat de baan draait (de host); een gast ziet hem nog niet (vervolg: EXTRA-bericht
// met zitplaats, zie docs/COOP-GAST.md). De baan zelf (rit, fooi, voortgang) hangt er niet van af.
import { buildPersonMesh } from './models3d_people.js';
import { vehicleSeatAt, placeSeatedLocal } from './seating3d.js';
import { getVehicleMesh } from './models3d_vehicles.js';
import { ruimMeshOp } from './coopruim.js';

export const KLANT_STOEL = 3; // achterbank rechts (stoelen: 0 bestuurder, 1 bijrijder, 2 en hoger de bank achterin)

// Een vaste uiterlijkkeuze per klantsoort: dezelfde klant ziet er elke rit hetzelfde uit.
export function klantLook(wie) {
  let h = 2166136261;
  for (const ch of String(wie || 'klant')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const kleuren = [0xc9553a, 0x3b6fa8, 0x6a8f3c, 0xb8892e, 0x7a4a8f, 0xd8d2c4];
  const huid = [0xe0b48a, 0xc68b60, 0x8d5a3a, 0xf0c9a0];
  return { shirt: kleuren[h % kleuren.length], skin: huid[(h >>> 8) % huid.length], opts: { seed: h % 997, variant: h % 3 } };
}

function haal(d) {
  const e = d.klantFig;
  d.klantFig = null;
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
  return true;
}

export function ruimKlantOp(c) { haal(c.data); }
