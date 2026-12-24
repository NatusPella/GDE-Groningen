// Perrons en trappen (#436):  node scripts/perrons_test.mjs
// - de bouw (scripts/world/perrons.mjs) op een klein nepstation: een perron op de hoogte van de spoorvloer + 1,02 m, het spoor erlangs
//   vrij (PLATFORM_EDGE), een helling voor een laag perron en een trap voor een hoog perron (station op een dijk), niets in de weg;
// - het hoogtemodel: je loopt op het perron (groundHeightAt, surfaceAt), je komt er via de trap op, een auto niet; een trein raakt
//   wie op het perron staat niet, wie op het spoor staat wel.
import './node3d.mjs';

const { derivePerrons, stripsOf } = await import('./world/perrons.mjs');
const P = await import('../game/js/perrons.js');
const E = await import('../game/js/elevation.js');
const R = await import('../game/js/railprofile.js');
const P3 = await import('../game/js/perrons3d.js');

let n = 0, fails = 0;
const ok = (cond, name, info = '') => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };
const near = (a, b, e = 0.02) => Math.abs(a - b) <= e;
const line = (x0, x1, y, z, step = 25) => { const pts = [], zs = []; for (let x = x0; x <= x1; x += step) { pts.push([x, y]); zs.push(z); } return { pts, z: zs }; };
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

// 1. een laag station: twee sporen op het maaiveld, een eilandperron ertussen (de OSM-vlak ligt slordig over de sporen heen)
{
  const data = {
    rails: [line(-200, 200, 0, 0), line(-200, 200, 10, 0)],
    railPlatforms: [{ pts: rect(-80, -2.5, 80, 12.5), layer: 0, ref: '1' }],
    roads: [], buildings: [], water: [], stations: [{ name: 'Groningen Proef', x: 0, y: 5 }],
  };
  const { rows, rep } = derivePerrons(data);
  ok(rows.length >= 1, 'er komt een strook', JSON.stringify(rep));
  const row = rows[0];
  ok(row.p.every((q) => near(q[3], R.RAIL_TOP + R.PLATFORM_ABOVE_RAIL)), 'bovenkant 1,02 m boven het maaiveld', row.p[0][3]);
  // het spoor blijft vrij: elk punt van de strook ligt minstens PLATFORM_EDGE van beide hartlijnen
  const edgeOk = rows.every((r) => r.p.every((q) => Math.abs(q[1] - 0) - q[2] >= R.PLATFORM_EDGE - 0.001 && Math.abs(q[1] - 10) - q[2] >= R.PLATFORM_EDGE - 0.001));
  ok(edgeOk, 'het perron raakt de baan van de trein niet', rows.map((r) => r.p.slice(0, 2).join('|')).join(' ; '));
  ok(row.r.length >= 1 && row.r.every((r) => r.k === 'helling'), 'een helling bij een laag perron', JSON.stringify(row.r));
  ok(!rep.zonderTrap.length, 'een trap of helling past', JSON.stringify(rep.zonderTrap));
  const hl = row.r[0];
  ok(near(hl.za, row.p[0][3], 0.05) && hl.zb === 0, 'de helling loopt van het perron naar het maaiveld');
  const len = Math.hypot(hl.b[0] - hl.a[0], hl.b[1] - hl.a[1]);
  ok(near(len, 1.02 / 0.085, 0.3), 'een helling van 1:12', len.toFixed(1));
}

// 2. een hoog station: spoor op een dijk van 5,6 m, een zijperron ernaast, vrije grond aan de buitenkant, een gebouw aan de andere kant
{
  const data = {
    rails: [line(-200, 200, 0, 5.6)],
    railPlatforms: [{ pts: rect(-60, 2.5, 60, 8), layer: 1, ref: '2' }],
    roads: [], buildings: [{ pts: rect(-30, -30, 30, -8) }], water: [], stations: [{ name: 'Groningen Hoog', x: 0, y: 5 }],
  };
  const { rows, rep } = derivePerrons(data);
  ok(rows.length === 1, 'één strook', String(rows.length));
  const row = rows[0];
  ok(near(row.p[0][3], 5.6 + 1.02), 'perron op de hoogte van de spoorvloer + 1,02 m', row.p[0][3]);
  ok(row.r.length >= 1 && row.r.every((r) => r.k === 'trap'), 'een trap bij een hoog perron', JSON.stringify(row.r));
  ok(!rep.zonderTrap.length, 'een trap past', JSON.stringify(rep.zonderTrap));
  const tr = row.r[0];
  const len = Math.hypot(tr.b[0] - tr.a[0], tr.b[1] - tr.a[1]);
  ok(near(len, (5.6 + 1.02) / 0.28, 0.4), 'een trap van 1:3,6', len.toFixed(1));
  // niets in de weg: de voet van de trap ligt niet in het gebouw
  ok(!(tr.b[1] < -8 && Math.abs(tr.b[0]) < 30), 'de trap staat niet in het gebouw', tr.b.join(','));
  ok(stripsOf(rect(-60, 2.5, 60, 8), [data.rails[0].pts]).length === 1, 'stripsOf: één strook langs een enkel spoor');

  // het hoogtemodel
  const map = { perrons: rows, roads: [], rails: data.rails, terrainOn: false };
  const elev = E.addPerrons(map, { has: false });
  ok(elev.has && !!elev.perrons, 'het model kent de perrons');
  const top = row.p[0][3];
  const x = 0, y = 5.2;
  ok(near(E.groundHeightAt(elev, x, y, top), top, 0.01), 'je staat op het perron', String(E.groundHeightAt(elev, x, y, top)));
  ok(near(E.groundHeightAt(elev, x, y, 0), 0, 0.01), 'vanaf straatniveau kom je er niet zomaar op');
  // de trap op lopen: de hoogte loopt mee van de voet naar boven
  const s0 = { z: 0, ribbon: null };
  const steps = 200;
  let maxJump = 0, zTop = 0;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, px = tr.b[0] + (tr.a[0] - tr.b[0]) * t, py = tr.b[1] + (tr.a[1] - tr.b[1]) * t;
    const before = s0.z;
    elev.map = elev.map || map;
    E.surfaceAt(elev, px, py, s0);
    maxJump = Math.max(maxJump, Math.abs(s0.z - before));
    zTop = s0.z;
  }
  ok(maxJump < 0.5, 'de trap is zonder sprong te belopen', maxJump.toFixed(2));
  ok(near(zTop, top, 0.1), 'boven aan de trap sta je op het perron', zTop.toFixed(2));
  // de rand: te voet een muur, een voertuig komt er niet op, ook niet vanaf de dijk
  // (het perron staat op een dijk van 5,6 m: daar staat de auto, en een straat eronder loopt er gewoon onderdoor, #509)
  const edgeY = row.p[10][1] + row.p[10][2];
  const onDike = top - P.PERRON_TOP;
  const wall = E.resolveElevWalls(elev, row.p[10][0], edgeY - 0.1, 0, 0.35);
  ok(!wall, 'onder het viaduct loopt een voetganger door (#509)', JSON.stringify(wall));
  ok(!E.resolveElevWalls(elev, row.p[10][0], edgeY - 1, top, 0.35), 'wie op het perron staat wordt niet teruggezet');
  const veh = E.elevWallContact(elev, row.p[10][0], edgeY - 0.3, onDike + 0.2, 1.4, false, null);
  ok(!!veh, 'een auto op de dijk wordt bij de rand tegengehouden');
  ok(!E.elevWallContact(elev, row.p[10][0], edgeY - 0.3, 0.2, 1.4, false, null), 'een auto rijdt op straat onder het perron door (#509)');
  // bij de trap is de rand open: een voetganger op de trap wordt niet teruggezet
  const midRamp = [(tr.a[0] + tr.b[0]) / 2, (tr.a[1] + tr.b[1]) / 2];
  ok(!E.resolveElevWalls(elev, midRamp[0], midRamp[1], (top) / 2, 0.35), 'op de trap staat niets in de weg');
  const P2 = P.buildPerrons(rows);
  ok(P2.posts.length >= 2, 'paaltjes aan de voet van de trap (een auto past er niet tussen)', String(P2.posts.length));
  // #1039: alle paaltjes zijn één drawcall en alle masten ook (was een mesh per stuk)
  {
    const g3 = P3.buildPerrons3D(map);
    const paal = g3.getObjectByName('perron-paaltjes'), mast = g3.getObjectByName('perron-masten');
    ok(!!paal && paal.isInstancedMesh && paal.count === P2.posts.length, 'de paaltjes zijn één InstancedMesh met alle paaltjes', paal && String(paal.count));
    ok(!!mast && mast.isInstancedMesh && mast.count === 2 * rows.reduce((n, r) => n + (r.r || []).length, 0), 'de masten zijn één InstancedMesh (twee per trap)', mast && String(mast.count));
    let meshes = 0; g3.traverse((o) => { if (o.isMesh) meshes++; });
    const trappen = rows.reduce((n, r) => n + (r.r || []).length, 0);
    ok(meshes <= 7 + 2 + trappen, 'draws: de vlakken, twee instanced en een bord per trap', meshes + ' voor ' + trappen + ' trappen');
  }
  const gap = P2.posts.filter((p) => Math.hypot(p.x - tr.b[0], p.y - tr.b[1]) < 1).map((p) => p).sort((a, b) => a.x - b.x || a.y - b.y);
  void gap;
  ok(P.onPerron(P2, 0, 5.2, top), 'onPerron: op het vloertje');
  ok(!P.onPerron(P2, 0, 5.2, 0), 'onPerron: niet vanaf de grond');
  ok(!P.onPerron(P2, midRamp[0], midRamp[1], top / 2), 'onPerron: een trap telt niet (een trein raakt je er wel)');
}

// 3. een trein raakt wie op het perron staat niet, wel wie op het spoor staat (railway.js)
{
  const rows = [{ id: 't', nm: 'Perron 1', p: [[-30, 3.8, 1.9, 1.02], [0, 3.8, 1.9, 1.02], [30, 3.8, 1.9, 1.02]], r: [] }];
  const map = { perrons: rows, roads: [], rails: [], terrainOn: false };
  const elev = E.addPerrons(map, { has: false });
  const PP = elev.perrons;
  ok(P.onPerron(PP, 0, 3.8, 1.02), 'speler op het perron');
  ok(!P.onPerron(PP, 0, 0, 0.26), 'speler op het spoor: niet op het perron');
}

// 4. de onderkant van een perronkap is licht (#463): de kap boven een perron
//    krijgt een lichte plaat onder de donkere slab, een kap elders niet
{
  const C = await import('../game/js/canopies3d.js');
  const row = { id: 'k', nm: 'Perron 1', p: [[-20, 5, 2, 1.02], [0, 5, 2, 1.02], [20, 5, 2, 1.02]], r: [] };
  const ring = (cx, cy) => [[cx - 8, cy - 3], [cx + 8, cy - 3], [cx + 8, cy + 3], [cx - 8, cy + 3]];
  const map = { perrons: [row], canopies: [{ pts: ring(0, 5) }, { pts: ring(200, 5) }], rails: [], roads: [], roadsNear: () => [], railNear: () => [] };
  const grp = C.buildCanopies(map);
  const under = [];
  grp.traverse((o) => { if (o.name === 'perronkap-onder') under.push(o); });
  ok(under.length === 1, 'alleen de kap boven het perron krijgt een lichte onderkant', String(under.length));

  // een lange kap die het perron aan één kant dekt: het zwaartepunt ligt tientallen meters van het
  // perron, maar de kap hangt er wel boven — die bleef eerst donker (#463, perron Noord)
  {
    const ver = { id: 'k2', nm: 'Perron 2', p: [[90, 5, 2, 1.02], [100, 5, 2, 1.02], [110, 5, 2, 1.02]], r: [] };
    const lang = [[-100, 2], [110, 2], [110, 8], [-100, 8]];
    const map2 = { perrons: [ver], canopies: [{ pts: lang }], rails: [], roads: [], roadsNear: () => [], railNear: () => [] };
    const grp2 = C.buildCanopies(map2);
    const under2 = [];
    grp2.traverse((o) => { if (o.name === 'perronkap-onder') under2.push(o); });
    ok(under2.length === 1, 'een lange kap met het zwaartepunt naast het perron krijgt toch een lichte onderkant', String(under2.length));
  }
  // (#917) overlappende luifels: geen twee platen op dezelfde hoogte, en geen lichte onderkant in het vlak van een buurplaat
  {
    const veel = Array.from({ length: 8 }, (_, i) => ({ pts: ring(i * 0.5, 5 + i * 0.1) }));
    const grp3 = C.buildCanopies({ perrons: [row], canopies: veel, rails: [], roads: [], roadsNear: () => [], railNear: () => [] });
    const onder = [], boven = [];
    grp3.traverse((o) => {
      if (o.name !== 'kap-plaat' && o.name !== 'perronkap-onder') return;
      o.geometry.computeBoundingBox();
      (o.name === 'kap-plaat' ? boven : onder).push(o.geometry.boundingBox.min.y);
    });
    ok(new Set(boven.map((y) => y.toFixed(3))).size === boven.length, 'acht overlappende luifels hangen elk op een eigen hoogte', boven.map((y) => y.toFixed(3)).join(' '));
    ok(onder.length === 8 && onder.every((u) => boven.every((y) => Math.abs(u - y) > 0.004)), 'geen lichte onderkant valt in het vlak van een buurplaat');
  }
  if (under[0]) {
    const c = under[0].material.color;
    ok(c.r > 0.5 && c.g > 0.5 && c.b > 0.5, 'de onderkant van de perronkap is licht', `${c.r.toFixed(2)},${c.g.toFixed(2)},${c.b.toFixed(2)}`);
    const y = under[0].geometry.attributes.position.getY(0);
    ok(near(y, 5.17, 0.01), 'de lichte plaat hangt net onder de kap (geen z-fighting)', y.toFixed(3));
  }
  // (#463) de plaat boven de lichte onderkant blijft dicht en donkerder dan de
  // onderkant: je ziet de onderkant niet door het dak heen, en de kap is bij dag
  // geen zwart vlak (de onderkant heeft eigen licht, de plaat is middengrijs)
  const platen = [];
  grp.traverse((o) => { if (o.name === 'kap-plaat') platen.push(o); });
  ok(platen.length === 2, 'elke kap heeft een plaat', String(platen.length));
  const dicht = (m) => !!m && m.transparent !== true && m.opacity === 1 && m.visible !== false;
  ok(platen.every((p) => dicht(p.material)) && (!under[0] || dicht(under[0].material)), 'de plaat en de onderkant zijn ondoorzichtig: niets schijnt erdoor');
  const lum = (m) => { const h = m.color.getHex(); return (0.2126 * ((h >> 16) & 255) + 0.7152 * ((h >> 8) & 255) + 0.0722 * (h & 255)) / 255; };
  ok(platen.every((p) => lum(p.material) > 0.25), 'de plaat zelf is bij dag geen bijna-zwart vlak', platen.map((p) => lum(p.material).toFixed(2)).join(','));
  if (platen[0] && under[0]) {
    // de onderkant hangt onder de onderste ring van de plaat en binnen dezelfde
    // omtrek: van bovenaf valt er niets van de lichte plaat te zien
    const pos = platen[0].geometry.attributes.position;
    let y0 = Infinity, x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      y0 = Math.min(y0, pos.getY(i));
      x0 = Math.min(x0, pos.getX(i)); x1 = Math.max(x1, pos.getX(i));
      z0 = Math.min(z0, pos.getZ(i)); z1 = Math.max(z1, pos.getZ(i));
    }
    const u = under[0].geometry.attributes.position;
    let uy = Infinity, ux0 = Infinity, uz0 = Infinity, ux1 = -Infinity, uz1 = -Infinity;
    for (let i = 0; i < u.count; i++) {
      uy = Math.min(uy, u.getY(i));
      ux0 = Math.min(ux0, u.getX(i)); ux1 = Math.max(ux1, u.getX(i));
      uz0 = Math.min(uz0, u.getZ(i)); uz1 = Math.max(uz1, u.getZ(i));
    }
    ok(uy < y0 - 0.005 && uy > y0 - 0.1, 'de lichte onderkant hangt onder de plaat, binnen 10 cm', `${uy.toFixed(3)} onder ${y0.toFixed(3)}`);
    ok(near(ux0, x0, 0.001) && near(ux1, x1, 0.001) && near(uz0, z0, 0.001) && near(uz1, z1, 0.001), 'de onderkant heeft dezelfde omtrek als de plaat', `${ux0.toFixed(2)}..${ux1.toFixed(2)} / ${x0.toFixed(2)}..${x1.toFixed(2)}`);
    ok(lum(under[0].material) > lum(platen[0].material) + 0.2, 'de onderkant is duidelijk lichter dan de plaat erboven', `${lum(under[0].material).toFixed(2)} vs ${lum(platen[0].material).toFixed(2)}`);
    ok(under[0].material.emissive && under[0].material.emissiveIntensity > 0, 'de onderkant heeft eigen licht, ook in de schaduw van de kap');
  }
}

// 5. de perronvloer komt er ook later bij (#961): een landhalte voegt zijn rij na de
//    start toe. Een tweede addPerrons mag de randen van de stadstations niet dubbel
//    in het muurraster zetten.
{
  const rows = [{ id: 'tweede', nm: 'Perron 1', p: [[-30, 3.8, 1.9, 1.02], [0, 3.8, 1.9, 1.02], [30, 3.8, 1.9, 1.02]], r: [] }];
  const map = { perrons: rows, roads: [], terrainOn: false };
  const e1 = E.addPerrons(map, { has: false });
  const cel = e1.wallGrid.at(0, 3.8) || [];
  const n1 = cel.length;
  const e2 = E.addPerrons(map, e1);
  const cel2 = e2.wallGrid.at(0, 3.8) || [];
  ok(n1 > 0, 'de rand van het perron staat in het muurraster', String(n1));
  ok(cel2.length === n1 && new Set(cel2).size === cel2.length, 'een tweede addPerrons zet geen dubbele randstukken neer', `${cel2.length} tegen ${n1}`);
  ok(E.groundHeightAt(e2, 0, 3.8, 1.02) > 0.9, 'het perron is na de tweede keer nog steeds een vloer');
}

// 6. het hoge perron van Groningen Noord (#961): de zijkant van de vloer houdt op waar
//    het perron op staat (de dijk, 1,02 m onder de bovenkant), niet op straatniveau,
//    zodat de Kastanjelaan eronder vrij zichtbaar blijft. De onderkant is dicht, want
//    van onderen keek je anders door de open vloer heen. Een laag perron blijft tot de
//    grond doorlopen.
{
  const top = 6.62;
  const hoog = { id: 'hoog', nm: 'Perron 1', p: [[-20, 5, 2, top], [0, 5, 2, top], [20, 5, 2, top]], r: [] };
  const grp = P3.buildPerrons3D({ perrons: [hoog] });
  const zij = grp.getObjectByName('perron-zij');
  ok(!!zij, 'de zijkant van het hoge perron is er');
  let minY = Infinity, maxY = -Infinity;
  const pos = zij.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) { minY = Math.min(minY, pos.getY(i)); maxY = Math.max(maxY, pos.getY(i)); }
  ok(minY >= top - P.PERRON_TOP - 0.1, 'de zijkant stopt op de dijk, niet op straat (#961)', minY.toFixed(2));
  ok(maxY <= top + 0.02, 'de zijkant komt niet boven het perron uit', maxY.toFixed(2));
  const onder = grp.getObjectByName('perron-onder');
  ok(!!onder, 'de onderkant van een hoog perron is dicht');
  if (onder) {
    let oy = Infinity, oy2 = -Infinity;
    const op = onder.geometry.attributes.position;
    for (let i = 0; i < op.count; i++) { oy = Math.min(oy, op.getY(i)); oy2 = Math.max(oy2, op.getY(i)); }
    ok(near(oy, top - P.PERRON_TOP - 0.05, 0.02), 'de onderkant ligt op de dijk', oy.toFixed(2));
    ok(near(oy2, oy, 0.001), 'de onderkant is vlak');
  }
  const laag = { id: 'laag', nm: 'Perron 1', p: [[-20, 5, 2, 1.02], [0, 5, 2, 1.02], [20, 5, 2, 1.02]], r: [] };
  const grp2 = P3.buildPerrons3D({ perrons: [laag] });
  const zij2 = grp2.getObjectByName('perron-zij');
  let minY2 = Infinity;
  const pos2 = zij2.geometry.attributes.position;
  for (let i = 0; i < pos2.count; i++) minY2 = Math.min(minY2, pos2.getY(i));
  ok(minY2 <= 0, 'een laag perron loopt gewoon tot de grond door', minY2.toFixed(2));
  ok(!grp2.getObjectByName('perron-onder'), 'een laag perron heeft geen losse onderkant nodig');
}

console.log(`${n - fails}/${n} perron-controles gehaald`);
process.exit(fails ? 1 : 0);
