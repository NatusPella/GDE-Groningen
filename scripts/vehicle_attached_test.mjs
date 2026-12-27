// Niets zweeft los van het voertuig (melding eigenaar 26-12): voor elk model hangt alles wat bij de romp hoort als kind aan de romp
// (dus beweegt het mee met de vering), en elk los stuk (kenteken, grille, lampen, lichtbalk, uitlaat, opschrift) raakt de romp.
//   node scripts/vehicle_attached_test.mjs
import './node3d.mjs';
const THREE = await import('three');
await import('../game/js/player.js');
const { buildVehicleMesh, updateIndicatorLamps, updateBrakeLamps, applyVehicleDamage } = await import(
  '../game/js/models3d_vehicles.js'
);
const C = await import('../game/js/vehicle_catalog.js');

let n = 0,
  bad = 0;
const ok = (c, name, info = '') => {
  n++;
  if (!c) {
    bad++;
    console.log('FAIL', name, info);
  }
};
const MARGE = 0.03; // m

const gevallen = [];
for (const m of C.MODELLEN)
  for (const oud of [false, true]) {
    gevallen.push([
      m.id + (oud ? ' (oud)' : ''),
      {
        model: C.catalogusModel(m.id, { oud, color: '#4a6a9a', bouwjaar: oud ? m.bouw[0] : 2024 }),
        isPolice: m.klasse === 'politie',
        isTaxi: m.klasse === 'taxi',
      },
    ]);
  }
for (const [name, len, wid] of [
  ['sedan', 4.3, 1.8],
  ['hatch', 3.9, 1.75],
  ['wagon', 4.6, 1.8],
  ['sport', 4.3, 1.8],
  ['suv', 4.5, 1.9],
  ['pickup', 5, 1.9],
  ['taxi', 4.4, 1.8],
  ['van', 5, 2],
  ['cashvan', 5, 2],
]) {
  gevallen.push([name, { model: { name, len, wid, color: '#8a3030' } }]);
}
gevallen.push(['ambulance', { model: { name: 'van', len: 5.2, wid: 2, color: '#f1d21c' }, isAmbulance: true }]);
gevallen.push(['escapade', { isHeroCar: true, model: { name: 'escort', len: 4.2, wid: 1.75, color: '#888888' } }]);

const driehoeken = (o) => {
  const p = o.geometry.attributes.position,
    ix = o.geometry.index,
    c = ix ? ix.count : p.count,
    uit = [];
  for (let i = 0; i + 2 < c; i += 3)
    uit.push(
      new THREE.Triangle(
        ...[0, 1, 2].map((k) =>
          new THREE.Vector3().fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(o.matrixWorld),
        ),
      ),
    );
  return uit;
};
// de samenhangende stukken (blokjes, vlakken) van een geometrie: driehoeken die een hoekpunt delen
function stukken(tris) {
  const ouder = tris.map((_, i) => i),
    eerste = new Map();
  const vind = (a) => {
    while (ouder[a] !== a) a = ouder[a];
    return a;
  };
  tris.forEach((t, i) => {
    for (const p of [t.a, t.b, t.c]) {
      const k = `${Math.round(p.x * 500)},${Math.round(p.y * 500)},${Math.round(p.z * 500)}`;
      if (eerste.has(k)) ouder[vind(i)] = vind(eerste.get(k));
      else eerste.set(k, i);
    }
  });
  const g = new Map();
  tris.forEach((t, i) => {
    const r = vind(i);
    if (!g.has(r)) g.set(r, []);
    g.get(r).push(t);
  });
  return [...g.values()];
}

function controleer(naam, g) {
  const U = g.userData,
    body = U.body;
  if (!body) return; // gelede en midibus: de hele groep beweegt (geen aparte vering van een romp), dus er kan niets achterblijven
  const wielen = new Set(U.wheels || []);
  g.updateMatrixWorld(true);
  for (const c of g.children)
    ok(
      !c.isMesh || c === body || wielen.has(c) || c === U.busRear || c.name === 'lookGlow',
      `${naam}: alleen romp, wielen en achterwagen hangen aan de groep`,
      c.name || c.type,
    );
  const romp = [...driehoeken(body), ...(U.deurenDicht ? driehoeken(U.deurenDicht) : [])];
  const delen = [];
  body.traverse((o) => {
    if (
      !o.isMesh ||
      o === body ||
      o === U.deurenDicht ||
      /^lod|^interieur|^naden/.test(o.name) ||
      o.name === 'lookGlow'
    )
      return;
    for (let p = o; p && p !== body; p = p.parent) if (p.name === 'deurenDicht' || p.name === 'interieurSimpel') return;
    for (const s of stukken(driehoeken(o))) delen.push({ o, punten: s.flatMap((t) => [t.a, t.b, t.c]), tris: s });
  });
  // een stuk dat tegen een ander vast stuk zit (lamp op de voet van de lichtbalk) zit ook vast
  const vast = [...romp];
  let open = delen;
  for (let ronde = 0; ronde < 6 && open.length; ronde++) {
    open = open.filter((d) => {
      const doel = ronde ? vast : romp;
      const binnen = new THREE.Box3().setFromPoints(d.punten).expandByScalar(MARGE);
      if (!doel.some((t) => binnen.intersectsTriangle(t))) return true;
      vast.push(...d.tris);
      return false;
    });
  }
  const los = open.map(
    (d) =>
      `${d.o.name || d.o.type} ${new THREE.Box3()
        .setFromPoints(d.punten)
        .getCenter(new THREE.Vector3())
        .toArray()
        .map((x) => x.toFixed(2))}`,
  );
  ok(!open.length, `${naam}: niets zweeft los van de romp`, `${open.length}: ${los.slice(0, 4).join(' | ')}`);
}

// getunede en beroeste auto's, tot en met de spoiler en de uitlaat
for (const name of ['sedan', 'hatch', 'suv']) {
  gevallen.push([
    name + ' getuned',
    {
      model: { name, len: 4.3, wid: 1.8, color: '#8a3030' },
      look: { exhaust: 'twin', lamps: 'halo', spoiler: 'lip', kit: 'wide' },
    },
  ]);
  for (const variant of ['ev', 'tokkie'])
    gevallen.push([
      `${name} ${variant}`,
      {
        model: { name, len: 4.3, wid: 1.8, color: '#8a3030', electric: variant === 'ev', tokkie: variant === 'tokkie' },
      },
    ]);
  for (let k = 0; k < 12; k++)
    gevallen.push([`${name} oud ${k}`, { model: { name, len: 4.3, wid: 1.8, color: '#8a3030', rusty: true } }]);
}

for (const [name, len, wid, extra] of [
  ['foodtruck', 5.4, 2.1],
  ['snackwagen', 5.4, 2.1],
  ['truck', 8.5, 2.5],
  ['tractor', 4.3, 2.3],
  ['quad', 2.1, 1.2],
  ['trekkerlimo', 9, 2.4],
  ['maaidorser', 7.4, 3.3],
  ['laadmachine', 3.4, 1.8],
  ['bietenrooier', 8, 3],
  ['bus', 11.2, 2.55, { isBus: true }],
  ['midibus', 8, 2.4, { isBus: true }],
]) {
  gevallen.push([name, { model: { name, len, wid, color: '#2f6fb0' }, ...extra }]);
}

let id = 1;
for (const [naam, spec] of gevallen) {
  const v = { id: id++, health: 100, x: 0, y: 0, speed: 8, indicator: 'hazard', ...spec };
  const g = buildVehicleMesh(v);
  updateIndicatorLamps(g, v, 0.1);
  v.speed = 2;
  updateBrakeLamps(g, v, 0.1);
  controleer(naam, g);
  // de vering: de platen gaan mee met de romp
  const plaat = g.getObjectByName('kenteken');
  if (plaat) {
    g.updateMatrixWorld(true);
    const voor = new THREE.Box3().setFromObject(plaat).getCenter(new THREE.Vector3()).y;
    g.userData.body.position.y = 0.15;
    g.updateMatrixWorld(true);
    ok(
      Math.abs(new THREE.Box3().setFromObject(plaat).getCenter(new THREE.Vector3()).y - voor - 0.15) < 1e-6,
      `${naam}: het kenteken veert mee`,
    );
    g.userData.body.position.y = 0;
  }
}
// na een klap voor liggen de platen weer tegen de romp
const v = { id: 500, health: 100, x: 0, y: 0, model: { name: 'sedan', len: 4.3, wid: 1.8, color: '#8a3030' } };
const g = buildVehicleMesh(v);
const voorX = () => {
  const p = g.getObjectByName('kenteken').geometry.attributes.position;
  let m = -Infinity;
  for (let i = 0; i < p.count; i++) m = Math.max(m, p.getX(i));
  return m;
};
const heel = voorX();
applyVehicleDamage(g, v, 2.15, 0, 1.4); // de voorbumper valt
ok(
  voorX() < heel - 0.02,
  'na een deuk voor schuift de voorplaat mee naar binnen',
  `${heel.toFixed(3)} -> ${voorX().toFixed(3)}`,
);

console.log(bad ? `${bad} van ${n} mislukt` : `vehicle_attached_test: ${n}/${n} ok`);
process.exit(bad ? 1 : 0);
