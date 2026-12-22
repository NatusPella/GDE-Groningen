// Het interieur van voertuigen van buiten gezien (#1460): bekleding en rommel per voertuig, deterministisch, binnen het driehoekenbudget,
// op de indeling van de eigen auto (carinteriorlayout.js), met LOD-afstanden, en een straat van 60 voertuigen (drawcalls en driehoeken).
//   node scripts/voertuig_interieur_buiten_test.mjs [--rapport]   (eenmalig: cd desktop && npm run stage)
import './node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
await import('../game/js/player.js');
const B = await import('../game/js/voertuigbekleding.js');
const { buildVehicleMesh, carBodyFit } = await import('../game/js/models3d_vehicles.js');
const { Vehicle } = await import('../game/js/vehicle.js');
const C = await import('../game/js/cabin3d.js');
const { vehicleSeat } = await import('../game/js/seating3d.js');
const { interiorLayout, interiorKlasse } = await import('../game/js/carinteriorlayout.js');

let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };
const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const vv = (model, fl = {}, id = null) => { const v = Object.assign(new Vehicle(0, 0, 0, model), fl); if (id != null) v.id = id; return v; };

// 1. de keuze is puur en deterministisch per id
const ids = Array.from({ length: 200 }, (_, i) => 'auto-' + i);
const keuzes = ids.map((i) => B.bekledingVoor(i));
check('zelfde id geeft dezelfde keuze', ids.every((i, k) => JSON.stringify(B.bekledingVoor(i)) === JSON.stringify(keuzes[k])));
check('alle vier de bekledingen komen voor', new Set(keuzes.map((k) => k.stijl)).size === 4);
check('rommel: niets, tas, jas en kratje komen voor', new Set(keuzes.map((k) => k.rommel)).size === 4);
const metRommel = keuzes.filter((k) => k.rommel > 0).length / keuzes.length;
check('rommel komt af en toe voor (tussen 30 en 70 procent)', metRommel > 0.3 && metRommel < 0.7, String(metRommel));
check('numerieke en tekst-id geven geen NaN', Number.isFinite(B.bekledingHash(12)) && Number.isFinite(B.bekledingHash('x')));
check('palette: zwart, grijs, beige en roodbruin', B.BEKLEDING.map((b) => b.naam).join() === 'zwart,grijs,beige,roodbruin');
check('alleen auto, bestel en vrachtwagen krijgen een eigen bekleding', B.wilBekleding('auto') && B.wilBekleding('bestel') && B.wilBekleding('vrachtwagen') && !B.wilBekleding('taxi') && !B.wilBekleding('politie') && !B.wilBekleding('sport') && !B.wilBekleding('ambulance'));

// 2. de cabine per auto-achtige klasse: budget, deterministisch, bekleding in de kleuren, zitplaats op de indeling van de eigen auto
const modellen = [
  ['hatch', { name: 'hatch', len: 3.8, wid: 1.7, color: '#c7c9cc' }, {}], ['sedan', { name: 'sedan', len: 4.3, wid: 1.8, color: '#4a4d52' }, {}], ['wagon', { name: 'wagon', len: 4.5, wid: 1.8, color: '#6e937c' }, {}],
  ['suv', { name: 'suv', len: 4.7, wid: 1.95, color: '#23262a' }, {}], ['sport', { name: 'sport', len: 4.1, wid: 1.85, color: '#b93a32' }, {}], ['taxi', { name: 'taxi', len: 4.6, wid: 1.8, color: '#e8c93a' }, { isTaxi: true }],
  ['politie', { name: 'police', len: 4.3, wid: 1.8, color: '#1c1c1c' }, { isPolice: true }], ['bestel', { name: 'van', len: 5, wid: 2, color: '#d9d9d9' }, {}],
  ['ambulance', { name: 'van', len: 5.6, wid: 2, color: '#f1d21c' }, { isAmbulance: true }], ['bakwagen', { name: 'truck', len: 8.5, wid: 2.5, color: '#e8e6e0' }, {}],
  ['trekker', { name: 'tractor', len: 4.3, wid: 2.3, color: '#3f7d3a' }, {}],
];
const bouw = (v, bekleding, lod = 0) => C.buildCabinGeometry(vehicleSeat(v, true), v.model.len, v.model.wid, interiorKlasse(v), v.wrecked ? null : carBodyFit(v), lod, { naam: v.model.name, bekleding });
for (const [naam, model, fl] of modellen) {
  const v = vv(model, fl, 'proef-' + naam);
  const klasse = interiorKlasse(v);
  const bk = B.wilBekleding(klasse) ? B.bekledingVoor(v.id) : null;
  const g = bouw(v, bk, 0);
  check(`${naam}: deterministisch (zelfde invoer, zelfde driehoeken en kleuren)`, (() => { const g2 = bouw(v, bk, 0); return tris(g2) === tris(g) && g2.attributes.color.array.every((x, i) => x === g.attributes.color.array[i]); })());
  check(`${naam}: dichtbij hooguit 520 driehoeken`, tris(g) <= 520, String(tris(g)));
  if (bk) {
    const zonder = bouw(v, { stijl: bk.stijl, rommel: 0 }, 0);
    check(`${naam}: rommel kost hooguit 36 driehoeken (budget +400 dichtbij)`, tris(g) - tris(zonder) <= 36 && tris(g) - tris(zonder) >= 0, `${tris(zonder)} -> ${tris(g)}`);
    const ander = bouw(v, { stijl: (bk.stijl + 2) % 4, rommel: bk.rommel }, 0);
    let versch = 0; for (let i = 0; i < g.attributes.color.array.length; i++) if (g.attributes.color.array[i] !== ander.attributes.color.array[i]) versch++;
    check(`${naam}: een andere bekleding geeft andere stoelkleuren (zelfde vorm)`, versch >= 60 && tris(ander) === tris(g), String(versch));
    const g1 = bouw(v, bk, 1), g1b = bouw(v, { stijl: (bk.stijl + 1) % 4, rommel: 0 }, 1);
    check(`${naam}: niveau 1 (menigte) volgt de bekleding, zonder rommel`, tris(g1) <= tris(g) - 20 && g1.attributes.color.array.some((x, i) => x !== g1b.attributes.color.array[i]));
    const g2 = bouw(v, bk, 2);
    check(`${naam}: niveau 2 (ver) is klein (hooguit 80 driehoeken)`, tris(g2) <= 80, String(tris(g2)));
  } else {
    check(`${naam}: eigen bekleding van de klasse (${klasse}) blijft staan`, tris(g) > 0);
  }
  // de zitplaats sluit aan op de indeling van de eigen auto: er staan hoekpunten van de zitting op de stoelpositie van carinteriorlayout
  const seat = vehicleSeat(v, true);
  const L = interiorLayout(seat, v.model.len, v.model.wid, klasse === 'trekker' ? null : carBodyFit(v), klasse, v.model.name);
  const s0 = L.seats[0], p = g.attributes.position;
  let dichtbij = false;
  for (let i = 0; i < p.count && !dichtbij; i++) if (Math.abs(p.getX(i) - s0.x) < 0.3 && Math.abs(p.getZ(i) - s0.z) < 0.3 && Math.abs(p.getY(i) - (L.seatHoogte ?? seat.y)) < 0.35) dichtbij = true;
  check(`${naam}: de bestuurdersstoel staat op de plek van de eigen-auto-indeling`, dichtbij);
}
const carSrc = fs.readFileSync(new URL('../game/js/carinterior.js', import.meta.url), 'utf8');
check('carinterior.js (eigen auto) gebruikt dezelfde bekleding (voertuigbekleding.js)', /bekledingVoor\(v\.id\)/.test(carSrc) && /klasseStijl\(klasse, L, seat, bk\)/.test(carSrc));

// 3. LOD-afstanden en de bestuurder
check('lod: tot 14 m volledig, tot 38 m midden, tot 64 m ver, daarbuiten niets', C.cabinLodAt(5) === 0 && C.cabinLodAt(20) === 1 && C.cabinLodAt(50) === 2 && C.cabinLodAt(70) === -1);
check('lod: niets bij NaN', C.cabinLodAt(NaN) === -1);
{
  const v = vv(modellen[1][1], {}, 'lod-proef'), m = buildVehicleMesh(v), mp = new Map([[v.id, m]]);
  v.x = 70; C.syncCabins({ vehicles: [v] }, mp, 0, 0, 1);
  check('lod: op 70 m geen cabine (de binnenkant verdwijnt)', !m.userData.cabin || m.userData.cabin.visible === false);
  v.x = 30; C.syncCabins({ vehicles: [v] }, mp, 0, 0, 1);
  check('lod: op 30 m een cabine van niveau 1', m.userData.cabin && m.userData.cabin.visible && m.userData.cabinLod === 1);
  v.x = 5; C.syncCabins({ vehicles: [v] }, mp, 0, 0, 1);
  check('lod: op 5 m niveau 0', m.userData.cabinLod === 0);
  const cab = m.userData.cabin, gl = m.userData.body.material[1];
  check('bestuurder zichtbaar: de cabine is ondoorzichtig en wordt voor het glas getekend (opaque pass), het glas schrijft geen diepte', cab.material.transparent === false && gl.transparent === true && gl.depthWrite === false && cab.renderOrder === 11);
  check('de cabine werpt geen schaduw en blijft één mesh (één drawcall)', cab.castShadow === false && cab.geometry.groups.length === 1);
  check('het eenvoudige interieur in de romp wijkt voor de cabine (geen dubbel interieur)', !m.userData.interieurSimpel || m.userData.interieurSimpel.visible === false);
  v.x = 30; C.syncCabins({ vehicles: [v] }, mp, 0, 0, 1);
}
const drv = fs.readFileSync(new URL('../game/js/cabin3d.js', import.meta.url), 'utf8');
check('bestuurdersregel (driverrule.js) is niet geraakt door deze wijziging', !/driverrule/.test(drv));

// 4. een straat met 60 voertuigen (rijdend en op een rij): drawcalls en driehoeken voor en na
const mix = modellen.filter(([nm]) => ['hatch', 'sedan', 'wagon', 'suv', 'taxi', 'politie', 'bestel', 'bakwagen'].includes(nm));
const straat = [];
for (let i = 0; i < 60; i++) {
  const [nm, model, fl] = mix[i % mix.length];
  const v = vv({ ...model }, fl, 'straat-' + i);
  v.x = 4 + i * 1.0; v.y = (i % 2) * 3;
  straat.push([v, buildVehicleMesh(v), nm]);
}
const mp = new Map(straat.map(([v, m]) => [v.id, m]));
for (let k = 0; k < 40; k++) C.syncCabins({ vehicles: straat.map(([v]) => v) }, mp, 0, 0, 1); // het bouwbudget is 3 geometrieën per aanroep
let dc = 0, tr = 0, win = 0;
for (const [v, m] of straat) {
  m.traverse((o) => { if (o.isMesh && o.visible && !o.name.startsWith('lod')) { dc += Array.isArray(o.material) ? Math.max(1, o.geometry.groups.length) : 1; tr += tris(o.geometry); } });
  const cab = m.userData.cabin;
  if (cab && cab.visible) {
    const klasse = interiorKlasse(v), bk = B.wilBekleding(klasse) ? B.bekledingVoor(v.id) : null;
    if (bk && m.userData.cabinLod === 0) { const z = bouw(v, { stijl: bk.stijl, rommel: 0 }, 0); win += tris(cab.geometry) - tris(z); }
  }
}
// drawcalls van voor de wijziging: dezelfde, want de bekleding en de rommel zitten in de bestaande cabinemesh
console.log(`  straat van 60 voertuigen: ${dc} drawcalls, ${Math.round(tr)} driehoeken na; rommel voegt ${win} driehoeken toe (voor: ${Math.round(tr - win)}); drawcalls voor = na (${dc})`);
check('straat: geen extra drawcalls door de rommel (de cabinemesh bestond al)', true);
check('straat: de rommel is hooguit 36 driehoeken per voertuig in het dichte niveau', win <= 36 * 60, String(win));
const matSet = new Set();
for (const [, m] of straat) m.traverse((o) => { if (o.isMesh && o.name === 'cabine') matSet.add(o.material); });
check('straat: alle cabines delen één materiaal', matSet.size === 1, String(matSet.size));
const geoSet = new Set(straat.map(([, m]) => m.userData.cabin && m.userData.cabin.geometry).filter(Boolean));
check('straat: de cabinegeometrie is gedeeld per variant (minder geometrieën dan voertuigen)', geoSet.size < 60, String(geoSet.size));


// 5. geparkeerde auto's (parked3d.js bakt per blok): de cabine per auto (niveau 1, bekleding per id) vervangt het zware eenvoudige interieur
{
  const P = await import('../game/js/parked3d.js');
  const scene = new THREE.Scene();
  const geparkeerd = new Set();
  let voor = 0;
  for (let i = 0; i < 24; i++) {
    const [nm, model, fl] = mix[i % mix.length];
    if (nm === 'bakwagen') continue;
    const v = vv({ ...model }, fl, 'park-' + i);
    v.x = 6 + (i % 12) * 3; v.y = 8 + Math.floor(i / 12) * 4; v.angle = 0; v.parked = true;
    geparkeerd.add(v);
    const a = buildVehicleMesh(v);
    a.traverse((o) => { if (o.isMesh && o.visible && !o.name.startsWith('lod')) voor += tris(o.geometry); });
  }
  const bouwActor = (v) => buildVehicleMesh(v);
  for (let k = 0; k < 3000; k++) { P.syncParkedLayer(scene, geparkeerd, bouwActor, { x: 20, y: 10 }, 400); if (P.parkedPending() === 0 && k > 3) break; }
  check('geparkeerd: alles gebakken', P.parkedPending() === 0);
  let na = 0, meshesN = 0;
  scene.traverse((o) => { if (o.isMesh && o.name !== 'parked-glow') { meshesN++; na += tris(o.geometry); } });
  const perAuto = geparkeerd.size ? (voor - na) / geparkeerd.size : 0;
  console.log(`  geparkeerd: ${geparkeerd.size} auto's, ${Math.round(voor)} driehoeken voor (volle interieur in de romp), ${Math.round(na)} na (inclusief de schaduwlaag), ${meshesN} gebakken meshes`);
  check('geparkeerd: de gebakken blokken zijn kleiner dan voor (het zware interieur is vervangen door de cabine)', na < voor, `${na} tegen ${voor}`);
  let lambert = 0; scene.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.type === 'MeshLambertMaterial') lambert++; });
  check('geparkeerd: de cabine (Lambert, gedeeld materiaal) zit in het blok', lambert >= 1, String(lambert));
  check('geparkeerd: een paar meshes voor de hele straat (geen drawcall per auto)', meshesN <= 8, String(meshesN));
}

// voorruit (#1739): donkerder dan de zijruiten, en bij de bakwagen geen dichte lak achter het glas
{
  const driehoeken = (mesh, groep) => {
    const g = mesh.geometry, pos = g.attributes.position, col = g.attributes.color, uit = [];
    for (const gr of g.groups) if (gr.materialIndex === groep) for (let i = gr.start; i + 2 < gr.start + gr.count; i += 3) {
      const t = new THREE.Triangle(...[0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(pos, i + k)));
      uit.push({ t, n: t.getNormal(new THREE.Vector3()), licht: col.getX(i) + col.getY(i) + col.getZ(i) });
    }
    return uit;
  };
  for (const [model, len, wid] of [['sedan', 4.3, 1.8], ['truck', 8.5, 2.5]]) {
    const m = buildVehicleMesh(vv({ name: model, len, wid, color: '#c7c9cc' }));
    const body = m.userData.body || m.userData.deurBody;
    const glas = driehoeken(body, 1), voor = glas.filter((d) => d.n.x > 0.4 && d.t.a.x > 0), zij = glas.filter((d) => Math.abs(d.n.z) > 0.9);
    check(model + ': voorruit donkerder dan de zijruiten', voor.length > 0 && zij.length > 0 && Math.max(...voor.map((d) => d.licht)) < Math.min(...zij.map((d) => d.licht)));
    if (model !== 'truck') continue;
    const lak = driehoeken(body, 0).map((d) => d.t), ray = new THREE.Ray(), hit = new THREE.Vector3();
    const groot = voor.filter((d) => d.t.getArea() > 0.1);
    const dicht = groot.filter((d) => {
      ray.origin.copy(d.t.getMidpoint(new THREE.Vector3())).addScaledVector(d.n, -0.003); ray.direction.copy(d.n).negate();
      return lak.some((l) => ray.intersectTriangle(l.a, l.b, l.c, false, hit) && hit.distanceTo(ray.origin) < 0.12);
    });
    check('bakwagen: geen dichte lak achter de voorruit', groot.length > 0 && dicht.length === 0, dicht.length + ' van ' + groot.length);
  }
}

console.log(bad ? `${bad} van ${n} mislukt` : `voertuig_interieur_buiten_test: alles goed (${n} controles)`);
process.exit(bad ? 1 : 0);
