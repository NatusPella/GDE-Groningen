// Toets van de voertuigaudit van 28-11 (docs/VOERTUIGEN-AUDIT-28-11.md): gedrag, geen bronregex.
//   1. de hybride personenauto's (Quaternius-rompen) hebben een gele kentekenplaat, geen grijs blok (achter altijd, voor waar een plaat zit)
//   2. op LOD 1 heeft het wiel een lichte velgschijf (de band is geen zwarte schijf)
//   3. #1410: de geparkeerde auto's worden buiten de detailring gezet, de bouwstap gaat voor de dichtstbijzijnde brok en het
//      vooruitbouwpunt van parkedcars.js volgt de rijrichting en de snelheid
//   node scripts/voertuigen_audit_test.mjs
import './node3d.mjs';
const THREE = await import('three');
await import('../game/js/player.js');
const { buildVehicleMesh } = await import('../game/js/models3d_vehicles.js');
const PC = await import('../game/js/parkedcars.js');
const P3 = await import('../game/js/parked3d.js');
const { detailDistanceFor, DETAIL_DIST } = await import('../game/js/viewdist.js');

let bad = 0;
const check = (name, ok, info = '') => { if (!ok) { bad++; console.log('FAIL', name, info); } };

// --- 1. de kentekenplaten van de hybride auto's -------------------------------------------------------------------------------------
let teller = 900;
const car = (name, len, wid, extra = {}) => ({ id: teller++, health: 100, model: { name, len, wid, color: '#4a4d52', ...(extra.model || {}) }, ...(extra.v || {}) });
const bodyOf = (m) => m.userData.body || m.children.find((c) => c.isMesh && Array.isArray(c.material));
function endVertices(mesh, kant) {
  const g = bodyOf(mesh).geometry, pos = g.attributes.position, col = g.attributes.color, out = [];
  const box = new THREE.Box3().setFromBufferAttribute(pos);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const aanEinde = kant === 'achter' ? x < box.min.x + 0.3 : x > box.max.x - 0.3;
    if (!aanEinde || Math.abs(z) > 0.45 || y < 0.2 || y > 0.8) continue;
    out.push([col.getX(i), col.getY(i), col.getZ(i)]);
  }
  return out;
}
const geel = (c) => c[0] > 1.8 * c[2] && c[1] > 1.3 * c[2] && c[0] > 0.3; // r en g ruim boven b: de plaat
for (const [naam, len, wid, voorPlaat] of [['hatch', 3.8, 1.7, true], ['sedan', 4.3, 1.8, true], ['suv', 4.7, 1.95, false], ['taxi', 4.6, 1.8, true], ['sport', 4.1, 1.85, false], ['police', 4.3, 1.8, false]]) {
  const m = buildVehicleMesh(car(naam, len, wid, { v: naam === 'police' ? { isPolice: true } : {} }));
  const achter = endVertices(m, 'achter');
  check(`${naam}: er zijn hoekpunten bij de achterbumper`, achter.length > 0);
  check(`${naam}: de plaat achter is geel`, achter.some(geel), `${achter.length} hoekpunten`);
  if (voorPlaat) check(`${naam}: de plaat voor is geel`, endVertices(m, 'voor').some(geel));
}
{
  const m = buildVehicleMesh({ id: 77, health: 100, model: { name: 'escort', len: 4.0, wid: 1.65, color: '#a11f1f' }, isHeroCar: true });
  check('escapade: bouwt', !!bodyOf(m)); // zijn eigen plaat (escapadeKarakter) blijft; de romp zet er geen tweede bij
}

// --- 2. LOD 1: een velg op het wiel --------------------------------------------------------------------------------------------------
{
  const m = buildVehicleMesh(car('hatch', 3.8, 1.7));
  const l = m.userData.lods;
  check('lod: de hatch heeft niveaus', !!l && !!l.m1);
  if (l) {
    const col = l.m1.geometry.attributes.color, pos = l.m1.geometry.attributes.position;
    let licht = 0;
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 0.7 && col.getX(i) > 0.25 && col.getX(i) < 0.4 && Math.abs(col.getX(i) - col.getZ(i)) < 0.06) licht++;
    check('lod 1: de wielen hebben een lichte velgschijf (4 wielen x 2 zijden)', licht >= 4 * 2 * 3, `${licht} lichte hoekpunten`);
  }
}

// --- 3. #1410: geparkeerde auto's ----------------------------------------------------------------------------------------------------
{
  const standaard = PC.parkedRadius();
  check('geparkeerd: de oude waarden zijn de standaard', standaard.spawn === 135 && standaard.despawn === 165, JSON.stringify(standaard));
  for (const q of ['laag', 'middel', 'hoog']) {
    const ring = detailDistanceFor(q, 400, 0);
    PC.setParkedRadius(ring);
    const r = PC.parkedRadius();
    check(`geparkeerd (${q}): de auto's staan er buiten de detailring`, r.spawn > ring, JSON.stringify(r));
    check(`geparkeerd (${q}): wegzetten ligt ruim buiten het zetten`, r.despawn - r.spawn >= 30);
  }
  PC.setParkedRadius(DETAIL_DIST.hoog);
  check('geparkeerd: hoog 170 m geeft een zetstraal van 182 m', PC.parkedRadius().spawn === 182, JSON.stringify(PC.parkedRadius()));
  PC.setParkedRadius(NaN);
  check('geparkeerd: een onbekende afstand valt terug op de oude straal', PC.parkedRadius().spawn === 135);
  PC.setParkedRadius(100); // zwakke cpu: de ring is kleiner, de zetstraal blijft op de oude 135 m
  check('geparkeerd: een kleine ring verkleint de oude straal niet', PC.parkedRadius().spawn === 135);
  PC.setParkedRadius(135);

  check('bakken: het budget groeit met het aantal open brokken en stopt op 2x', P3.bakeBudget(0) === P3.bakeBudget(2) && P3.bakeBudget(4) > P3.bakeBudget(2) && P3.bakeBudget(6) === P3.bakeBudget(40) && P3.bakeBudget(40) === 2 * P3.bakeBudget(0));

  const rijder = (speed, angle, extra = {}) => ({ x: 100, y: 50, inVehicle: { speed, angle, kind: 'car', parked: false, ...extra } });
  check('vooruitbouw: te voet geen extra punt', PC.vooruitFocus({ x: 0, y: 0, inVehicle: null }) === null);
  check('vooruitbouw: stapvoets geen extra punt', PC.vooruitFocus(rijder(2, 0)) === null);
  const v1 = PC.vooruitFocus(rijder(20, 0));
  check('vooruitbouw: op 20 m/s ligt het punt vooruit in de rijrichting (x)', v1 && v1.x > 100 + 40 && Math.abs(v1.y - 50) < 1e-6, JSON.stringify(v1));
  const v2 = PC.vooruitFocus(rijder(20, Math.PI / 2));
  check('vooruitbouw: de rijrichting is de hoek van het voertuig (y)', v2 && v2.y > 50 + 40 && Math.abs(v2.x - 100) < 1e-6, JSON.stringify(v2));
  const v3 = PC.vooruitFocus(rijder(-20, 0));
  check('vooruitbouw: achteruit kijkt achteruit', v3 && v3.x < 100 - 40, JSON.stringify(v3));
  const snel = PC.vooruitFocus(rijder(60, 0)), traag = PC.vooruitFocus(rijder(10, 0));
  check('vooruitbouw: sneller is verder vooruit, met een bovengrens van 200 m', snel.x > traag.x && snel.x - 100 <= 200 + 1e-6, `${snel.x} ${traag.x}`);
  check('vooruitbouw: een geparkeerde auto geeft geen punt', PC.vooruitFocus(rijder(20, 0, { parked: true })) === null);
  check('vooruitbouw: een NaN-positie geeft geen punt', PC.vooruitFocus({ x: NaN, y: 0, inVehicle: { speed: 20, angle: 0, kind: 'car' } }) === null);
}

console.log(bad ? `voertuigen_audit_test: ${bad} fout(en)` : 'voertuigen_audit_test: ok');
process.exit(bad ? 1 : 0);
