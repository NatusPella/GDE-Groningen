// De ronde van de fietsdepot-handhaver (sidejob_fietsdepot.js, G17 #1460): een pure test met een nepcontext zoals sidejobs.js makeCtx hem
// geeft, zonder wereld of tegels. De fietsen staan al klaar (round() zoekt ze op de kaart). Gedekt: een fiets oppakken (alleen dichtbij),
// hem in het busje zetten (alleen bij het busje), de ronde klaar met loon en fooi, een boze eigenaar die de fiets uit je handen grist en
// terugzet, een eigenaar die afhaakt als je in een voertuig stapt, en onCarryLost (de fiets valt terug op zijn plek).
//   node scripts/fietsdepot_ronde_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';

const FD = await import('../game/js/sidejob_fietsdepot.js');
const job = FD.default;

let n = 0, fout = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fout++; console.log('FAIL', naam, '\n  ', e.stack || e.message); } };

// het busje bij (0, 0); drie fietsen tegen een gevel
function maakCtx() {
  const speler = { x: 0, y: 0, inVehicle: null };
  const world = { time: 0, player: speler, pedestrians: [], map: { escapeBuilding: (x, y) => [x, y] }, addMessage() {} };
  const c = {
    world, streak: 0, level: 1, timeLeft: 80, spot: { x: 0, y: 0 }, vehicle: { x: 0, y: 0, halfLen: 2.5 },
    meshes: new Set(), msgs: [], gedragen: null, klaar: null,
    addMesh(m) { this.meshes.add(m); return m; }, removeMesh(m) { this.meshes.delete(m); },
    carry(m) { this.gedragen = m; }, drop() { this.gedragen = null; },
    msg(x) { this.msgs.push(x); }, complete(r) { this.klaar = r; }, track: (p) => p, fail(x) { this.mislukt = x; },
  };
  const fiets = (x, y) => ({ x, y, angle: 0, color: 0x1c1c1c, state: 'parked', mesh: c.addMesh({}) });
  c.data = { bikes: [fiets(20, 0), fiets(30, 5), fiets(25, -10)], loaded: 0, protester: null, help: 0, nextProtest: 1e9 };
  return { c, speler, world };
}
const ga = (speler, x, y) => { speler.x = x; speler.y = y; };

t('oppakken: alleen binnen 1,7 m van een fiets; de fiets gaat van de grond naar je handen', () => {
  const { c, speler } = maakCtx();
  ga(speler, 17, 0);
  assert.equal(job.prompt(c), null); assert.equal(job.interact(c), false, 'te ver');
  ga(speler, 19, 0);
  assert.equal(job.prompt(c).label, 'Fiets oppakken');
  assert.equal(job.interact(c), true);
  assert.equal(c.data.bikes[0].state, 'carried'); assert.equal(c.data.bikes[0].mesh, null);
  assert.ok(c.gedragen, 'je draagt de fiets');
  assert.equal(job.view(c).goal.label, 'Naar het busje');
});
t('in het busje: alleen bij het busje; elke fiets telt, de laatste maakt de ronde af met loon en fooi', () => {
  const { c, speler } = maakCtx();
  for (const [i, b] of c.data.bikes.entries()) {
    ga(speler, b.x, b.y);
    assert.equal(job.interact(c), true, 'oppakken ' + i);
    ga(speler, 15, 0);
    assert.equal(job.interact(c), false, 'ver van het busje gaat hij er niet in');
    ga(speler, 4, 0);
    assert.equal(job.prompt(c).label, 'In het busje');
    assert.equal(job.interact(c), true, 'erin ' + i);
    assert.equal(c.data.loaded, i + 1);
    assert.equal(c.gedragen, null);
  }
  assert.ok(c.klaar, 'de ronde is klaar');
  assert.equal(c.klaar.base, 10 + 3 * 7);
  assert.equal(c.klaar.tip, Math.round(80 / 4), 'tijd over geeft fooi');
  assert.equal(c.klaar.text, 'Stoep weer vrij!');
});
t('een boze eigenaar haalt je in en zet de fiets terug op zijn plek', () => {
  const { c, speler, world } = maakCtx();
  ga(speler, 20, 0);
  job.interact(c);
  ga(speler, 10, 0);
  c.data.nextProtest = 0; world.time = 1;
  job.update(0.1, c);
  const pr = c.data.protester;
  assert.ok(pr && pr.bike === c.data.bikes[0], 'de eigenaar van de gedragen fiets komt eraan');
  assert.ok(job.view(c).progress.includes('eigenaar in aantocht'));
  for (let i = 0; i < 100 && c.data.protester; i++) { world.time += 0.1; job.update(0.1, c); }
  assert.equal(c.data.protester, null);
  const b = c.data.bikes[0];
  assert.equal(b.state, 'parked'); assert.ok(b.mesh, 'de fiets staat weer op de grond');
  assert.equal(c.gedragen, null);
  assert.ok(c.msgs.some((m) => /grist de fiets uit je handen/.test(m)));
  assert.equal(pr.ped.jobPed, false, 'de eigenaar loopt daarna gewoon verder');
});
t('wegrijden: een eigenaar haakt af als je in een voertuig zit', () => {
  const { c, speler, world } = maakCtx();
  c.data.nextProtest = 0; world.time = 1;
  const oud = Math.random; Math.random = () => 0.1; // zonder gedragen fiets komt er met kans 0,3 een eigenaar
  try { job.update(0.1, c); } finally { Math.random = oud; }
  assert.ok(c.data.protester, 'er komt een eigenaar');
  speler.inVehicle = c.vehicle;
  job.update(0.1, c);
  assert.equal(c.data.protester, null);
  assert.equal(c.data.bikes.filter((b) => b.state === 'parked').length, 3, 'er verandert niets aan de fietsen');
});
t('onCarryLost: wie de fiets kwijtraakt (vallen, instappen), ziet hem terug op zijn plek', () => {
  const { c, speler } = maakCtx();
  ga(speler, 30, 5);
  job.interact(c);
  const b = c.data.bikes[1];
  assert.equal(b.state, 'carried');
  job.onCarryLost(c);
  assert.equal(b.state, 'parked'); assert.ok(c.meshes.has(b.mesh)); assert.equal(c.gedragen, null);
  job.onCarryLost(c); // niets in handen: niets gebeurt
  assert.equal(c.data.bikes.filter((x) => x.state === 'parked').length, 3);
});
t('in een voertuig: geen prompt en geen E', () => {
  const { c, speler } = maakCtx();
  ga(speler, 20, 0); speler.inVehicle = c.vehicle;
  assert.equal(job.prompt(c), null); assert.equal(job.interact(c), false);
});

console.log(fout ? `fietsdepot_ronde_test: ${fout} van ${n} mislukt` : `fietsdepot_ronde_test: ${n}/${n} ok`);
if (fout) process.exitCode = 1;
