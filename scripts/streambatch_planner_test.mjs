// golf3-p27: de statische batchers delen het budget van de streamplanner en toetsen hun cellen om de beurt.
// node scripts/streambatch_planner_test.mjs
import './node3d.mjs';
const THREE = await import('three');
const { createStaticBatcher } = await import('../game/js/staticbatch3d.js');
let fail = 0, n = 0;
const ok = (name, cond, extra = '') => { n++; if (!cond) fail++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name} ${extra}`); };
const scene = new THREE.Scene(), meshes = new Map();
const geo = new THREE.BoxGeometry(2, 3, 2), wall = new THREE.MeshStandardMaterial({ color: 0x9a6b4a });
const items = [];
for (const [x, y] of [[0, 0], [10, 0], [20, 0], [60, 0], [70, 0], [80, 0], [120, 0], [130, 0], [140, 0]]) {
  const b = { bounds: [x - 3, y - 3, x + 3, y + 3] }, g = new THREE.Group();
  g.position.set(x, 0, y); g.add(new THREE.Mesh(geo, wall)); scene.add(g); meshes.set(b, g); items.push(b);
}
scene.updateMatrixWorld(true);
let validCalls = 0;
const batcher = createStaticBatcher({ name: 'test', bake: true, eligible: () => true, valid: (b, m, c, dist) => { validCalls++; return dist(b) <= c.detailR - 1; } });
let grants = 0, spent = 0;
const ctx = (over = {}) => ({ scene, meshes, hidden: null, px: 70, py: 0, detailR: 190, drawDist: 900, withDetail: true, budgetMs: () => { grants++; return 50; }, spend: (ms) => { spent += ms; }, ...over });
for (let i = 0; i < 40; i++) batcher.update(ctx());
const merged = [...batcher.info ? [batcher.info()] : []][0];
ok('de cellen zijn samengevoegd', merged && merged.meshes > 0, JSON.stringify(merged && { meshes: merged.meshes, builds: merged.builds }));
ok('budgetMs als functie wordt alleen gevraagd als er een taak loopt', grants > 0 && grants < 40, `grants ${grants} in 40 beelden`);
ok('de tijd van een lopende taak wordt aan de planner gemeld', spent > 0, spent.toFixed(3) + ' ms');
// geldigheidsronde: met drie samengevoegde cellen toetst een beeld niet alle leden
const cellen = merged.cells;
validCalls = 0;
for (let i = 0; i < 40; i++) batcher.update(ctx({ budgetMs: 0 }));
const perBeeld = validCalls / 40;
ok('een stabiele scene: de ledentoets loopt om de beurt, ~1/4 van de leden per beeld', perBeeld <= items.length / 4 + 1, `${perBeeld.toFixed(2)} toetsen per beeld bij ${items.length} gebouwen (was ${items.length})`);
console.log(`meting: ledentoetsen per beeld ${perBeeld.toFixed(2)} (voor: ${items.length}); cellen ${cellen}`);
// een gebouw dat uit de weg gaat wordt binnen VALIDATE_SLICES beelden gezien
meshes.delete(items[0]);
let weg = -1;
for (let i = 0; i < 8; i++) { batcher.update(ctx({ budgetMs: 0 })); if (weg < 0 && items.every((b) => !meshes.has(b) || true) && batcher.info().dropped > 0) weg = i + 1; }
ok('een verdwenen gebouw laat zijn cel los binnen 4 beelden', weg > 0 && weg <= 4, 'na ' + weg + ' beelden');
console.log(`streambatch_planner_test: ${n - fail}/${n}`);
process.exit(fail ? 1 : 0);
