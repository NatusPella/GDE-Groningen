// De kaartautomaten als één laag (ticketmachines3d.js, v077 #1460): dezelfde kasten en vloerplaten op dezelfde plek, met dezelfde kleur en
// schaduw als de oude losse groepen (punt voor punt, scripts/perf/drawequal.mjs), de badges op dezelfde plek en maat, en veel minder
// knopen, meshes en tekenaanroepen. Deterministisch, zonder GPU.
//   node scripts/ticketmachines_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
const SP = await import('../game/js/ticketmachines3d.js');
const { flattenDraws, compareDraws, drawStats } = await import('./perf/drawequal.mjs');
const { bobBadgeMaterial, BADGE_Y } = await import('../game/js/bobbadge3d.js');
const limits = JSON.parse(fs.readFileSync(new URL('./perf/scenebudget_limits.json', import.meta.url), 'utf8'));

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

// 190 automaten op vaste, verspreide plekken (zoals de stations en haltes van de provincie), sommige op een perron (z 1,02)
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
const spots = [];
for (let i = 0; i < 190; i++) spots.push([(rnd() - 0.5) * 60000, (rnd() - 0.5) * 50000, rnd() * Math.PI * 2 - Math.PI, i % 3 ? 0 : 1.02]);

const oud = new THREE.Group();
for (const [x, y, f, z] of spots) oud.add(SP.buildMachine(x, y, f, z));
const nieuw = new THREE.Group();
nieuw.add(SP.buildMachineLayer(spots.map(([x, y, f, z]) => SP.machineSpot(x, y, f, z))));

const A = flattenDraws(oud), B = flattenDraws(nieuw);
// de badges (geïnstancede vierkanten) vergelijken we hieronder apart met de sprites
const Bkast = { ...B, records: B.records.filter((r) => r.name !== 'station-badges') };
const verschil = compareDraws(A, Bkast, 1e-3);
ok(verschil.length === 0, 'kasten en vloerplaten: dezelfde punten, materialen en schaduwvlaggen', verschil.slice(0, 5).join('; '));
ok(A.records.length === 190 * 6 && Bkast.records.length === 190 * 6, 'zes onderdelen per automaat, voor en na', `${A.records.length} / ${Bkast.records.length}`);

// de badges: oud een sprite per automaat, nieuw een instantie in het gedeelde deinende vierkant
const badges = nieuw.getObjectByName('station-badges');
ok(!!badges && badges.count === 190, 'één badgelaag met 190 instanties');
const sprites = A.sprites;
ok(sprites.length === 190, '190 sprites in de oude bouw');
{
  const m = new THREE.Matrix4(), p = new THREE.Vector3();
  let md = 0;
  for (let i = 0; i < 190; i++) {
    badges.getMatrixAt(i, m);
    p.setFromMatrixPosition(m); p.y += BADGE_Y; // de shader legt de badge BADGE_Y boven de instantie
    const s = sprites[i].p;
    md = Math.max(md, Math.abs(p.x - s[0]), Math.abs(p.y - s[1]), Math.abs(p.z - s[2]));
  }
  ok(md < 1e-3, 'elke badge op de plek van zijn sprite (zelfde hoogte boven de automaat)', md.toExponential(2));
  const g = badges.geometry; g.computeBoundingBox();
  const w = g.boundingBox.max.x - g.boundingBox.min.x;
  ok(Math.abs(w - sprites[0].s[0]) < 1e-6, 'de badge is even groot als de sprite', `${w} / ${sprites[0].s[0]}`);
  ok(g.attributes.aPhase && g.attributes.aPhase.count >= 190, 'een eigen deinfase per badge');
}
// hetzelfde programma als de horecabadges: dezelfde shaderfunctie en dezelfde sleutel
{
  const h = bobBadgeMaterial(null);
  ok(badges.material.customProgramCacheKey() === h.customProgramCacheKey() && badges.material.onBeforeCompile === h.onBeforeCompile, 'de badge deelt het programma van de horecabadges');
  ok(typeof badges.onBeforeRender === 'function', 'de badgelaag zet de klok van de deining');
}
// gedeeld: een tweede laag maakt geen nieuwe geometrie of materialen voor de kasten
{
  const tweede = SP.buildMachineLayer([SP.machineSpot(0, 0, 0)]);
  const eerste = nieuw.getObjectByName('station-machines');
  const ia = eerste.children.filter((c) => c.name === 'station-machines'), ib = tweede.children.filter((c) => c.name === 'station-machines');
  ok(ia.length === 6 && ia.every((m, i) => m.geometry === ib[i].geometry && m.material === ib[i].material), 'zes gedeelde onderdelen (geometrie en materiaal) per laag');
  ok(eerste.matrixAutoUpdate === false && ia.every((m) => m.matrixAutoUpdate === false), 'de laag staat vast (geen matrix per frame)');
}
// de winst, en de grenzen uit scenebudget_limits.json
const sa = drawStats(A), sb = drawStats(B);
console.log(`190 automaten: knopen ${sa.nodes} -> ${sb.nodes}, meshes ${sa.meshes} -> ${sb.meshes}, tekenaanroepen ${sa.draws} -> ${sb.draws}`);
const L = limits.lagen && limits.lagen.stationMachines;
ok(!!L, 'scenebudget_limits.json heeft grenzen voor de automatenlaag');
if (L) {
  ok(sb.nodes <= L.knopen, `knopen binnen de grens (${L.knopen})`, `${sb.nodes}`);
  ok(sb.meshes <= L.meshes, `meshes binnen de grens (${L.meshes})`, `${sb.meshes}`);
  ok(sb.draws <= L.tekenaanroepen, `tekenaanroepen binnen de grens (${L.tekenaanroepen})`, `${sb.draws}`);
}
// de bedrading in stationtravel.js: de laag standaard, de oude groepen achter ?perfoff=stationlaag
{
  const src = fs.readFileSync(new URL('../game/js/stationtravel.js', import.meta.url), 'utf8');
  ok(/perfOff\('stationlaag'\)[^\n]*buildMachine\(/.test(src) && /buildMachineLayer\(machineSpots\)/.test(src), 'stationtravel.js: laag standaard, oude bouw achter ?perfoff=stationlaag');
  ok(!/scene\.add\(buildMachine\(s\./.test(src), 'geen losse automaat meer per station');
}
console.log(`ticketmachines_test: ${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
