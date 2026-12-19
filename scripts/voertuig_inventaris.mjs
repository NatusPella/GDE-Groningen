// Inventaris van de voertuigtypen en wat je er van buiten van het interieur ziet (#1460, docs/VOERTUIG-INTERIEURS.md).
// Bouwt elk type in Node (zonder GPU) en meet: glas (dekking), eenvoudig interieur in de romp, de cabine van buiten (cabin3d.js) per
// afstandsniveau, de LOD-driehoeken en de drawcalls. Gebruik:  node scripts/voertuig_inventaris.mjs [--json]
import './node3d.mjs';
await import('three');
await import('../game/js/player.js');
const { buildVehicleMesh } = await import('../game/js/models3d_vehicles.js');
const { Vehicle } = await import('../game/js/vehicle.js');
const C = await import('../game/js/cabin3d.js');
const { hasCarInterior, interiorKlasse } = await import('../game/js/carinteriorlayout.js');
const { BOAT_KINDS } = await import('../game/js/boattypes.js');

const car = (name, len, wid, color = '#4a4d52', extra = {}) => ({ spec: { name, len, wid, color, ...(extra.model || {}) }, flags: extra.flags || {} });
export const PROBES = [
  ['hatch', car('hatch', 3.8, 1.7, '#c7c9cc')], ['sedan', car('sedan', 4.3, 1.8)], ['wagon', car('wagon', 4.5, 1.8, '#6e937c')],
  ['suv', car('suv', 4.7, 1.95, '#23262a')], ['sport', car('sport', 4.1, 1.85, '#b93a32')], ['escort (held-auto)', car('escort', 4.0, 1.65, '#a11f1f', { flags: { isHeroCar: true } })],
  ['pickup', car('pickup', 4.9, 1.9, '#6b6f73')], ['taxi', car('taxi', 4.6, 1.8, '#e8c93a', { flags: { isTaxi: true } })],
  ['politieauto', car('police', 4.3, 1.8, '#1c1c1c', { flags: { isPolice: true } })], ['bestelbus', car('van', 5.0, 2.0, '#d9d9d9')],
  ['geldwagen', car('cashvan', 5.0, 2.0, '#e8e6e0')], ['ambulance', car('van', 5.6, 2.0, '#f1d21c', { flags: { isAmbulance: true } })],
  ['roestauto (eigen bouwer)', car('sedan', 4.3, 1.8, '#7a5a3a', { model: { rusty: true } })], ['elektrisch (hybride hatch)', car('hatch', 3.8, 1.7, '#99aabb', { model: { electric: true } })],
  ['bakwagen', car('truck', 8.5, 2.5, '#e8e6e0')], ['tankwagen', car('truck', 8.5, 2.5, '#2f6fb0', { model: { tank: true, livery: 'usmemvet' } })],
  ['foodtruck', car('foodtruck', 5.4, 2.1, '#2f6fb0')], ['trekker-limo', car('trekkerlimo', 5.6, 2.0, '#1b1c1f')],
  ['trekker', car('tractor', 4.3, 2.3, '#3f7d3a')], ['quad', car('quad', 2.1, 1.2, '#b8322a')], ['maaidorser', car('maaidorser', 7.4, 3.3, '#c43d2b')],
  ['laadmachine', car('laadmachine', 3.4, 1.8, '#e0a92b')], ['gelede bus', car('bus', 11.2, 2.55, '#132a44', { model: { trailer: 6.8 }, flags: { isBus: true } })],
  ['midibus', car('midibus', 8.4, 2.3, '#132a44', { flags: { isBus: true } })],
  ['fiets', car('bike', 1.75, 0.5, '#1c1c1c', { flags: { isBike: true } })], ['bakfiets', car('bike', 2.55, 0.72, '#2f4a3a', { model: { cargo: true }, flags: { isBike: true } })],
  ['fatbike', car('bike', 1.95, 0.62, '#20221f', { model: { fat: true }, flags: { isBike: true } })], ['step', car('scooter', 1.1, 0.4, '#e8e6e0', { flags: { isScooter: true } })],
  ['bromfiets', car('scooter', 1.7, 0.62, '#e6e1d6', { model: { moped: true }, flags: { isScooter: true } })],
  ['heli', car('heli', 8.8, 2.1, '#b8322a', { flags: { isHeli: true } })], ['vliegtuig', car('plane', 8, 10.6, '#e9e4d3', { flags: { isPlane: true } })],
  ...Object.entries(BOAT_KINDS).map(([k, m]) => ['boot: ' + k, { spec: { ...m }, flags: { isBoat: true } }]),
];

const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
export function meet(naam, { spec, flags }) {
  const v = Object.assign(new Vehicle(0, 0, 0, spec), flags);
  const rij = { naam, ok: true };
  let mesh;
  try { mesh = buildVehicleMesh(v); } catch (e) { return { naam, ok: false, fout: String(e.message).slice(0, 80) }; }
  const ud = mesh.userData;
  let dc = 0, t0 = 0;
  mesh.traverse((o) => { if (o.isMesh && o.visible && !o.name.startsWith('lod')) { dc += Array.isArray(o.material) ? Math.max(1, o.geometry.groups.length) : 1; t0 += tris(o.geometry); } });
  rij.tris = Math.round(t0); rij.drawcalls = dc;
  const body = ud.body || mesh.children.find((c) => c.isMesh && Array.isArray(c.material));
  const gl = body && Array.isArray(body.material) ? body.material[1] : null;
  rij.glasOpacity = gl && gl.transparent ? +gl.opacity.toFixed(2) : null;
  rij.glasKleur = gl && gl.color ? gl.color.getHexString() : null;
  rij.glasTris = body && body.geometry.groups[1] ? Math.round(body.geometry.groups[1].count / 3) : 0;
  rij.simpelTris = ud.interieurSimpel ? Math.round(tris(ud.interieurSimpel.geometry)) : 0;
  rij.lod = ud.lods ? ud.lods.tris : null;
  rij.hasCabin = hasCarInterior(v);
  rij.klasse = interiorKlasse(v);
  rij.cabine = null;
  if (rij.hasCabin && C.wantsCabin(v)) {
    const meshes = new Map([[v.id, mesh]]);
    rij.cabine = [];
    for (const d of [5, 25, 50]) {
      v.x = d; v.y = 0;
      for (let i = 0; i < 6; i++) C.syncCabins({ vehicles: [v] }, meshes, 0, 0);
      rij.cabine.push(ud.cabin && ud.cabin.visible ? Math.round(tris(ud.cabin.geometry)) : 0);
    }
  }
  return rij;
}
if (process.argv[1] && process.argv[1].endsWith('voertuig_inventaris.mjs')) {
  const rows = PROBES.map(([n, p]) => meet(n, p));
  if (process.argv.includes('--json')) console.log(JSON.stringify(rows));
  else for (const r of rows) console.log(r.ok === false ? `${r.naam}: FOUT ${r.fout}` : `${r.naam} | tris ${r.tris} dc ${r.drawcalls} | glas ${r.glasOpacity}/${r.glasKleur} gtri ${r.glasTris} | simpel ${r.simpelTris} | cabine(5,25,50m) ${r.cabine ? r.cabine.join('/') : '-'} | lod ${r.lod ? r.lod.join('/') : '-'} | ${r.klasse}${r.hasCabin ? '' : ' (geen cabine)'}`);
}
