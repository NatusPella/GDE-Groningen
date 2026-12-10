// Dronken (drunk.js, #1460): ophogen tot hooguit 1, vasthouden zolang je doordrinkt, daarna langzaam nuchter, wissen bij
// dood of respawn, en het pilsje in de kroeg (interiorbuy.js) dat er een beetje bij doet. Pure test zonder browser.
//   node scripts/drunk_test.mjs
// het vignet van drunk.js wil een document: een kaal nepje is genoeg
const cl = () => ({ toggle() {}, add() {}, remove() {}, contains: () => false });
const el = () => ({ className: '', style: {}, dataset: {}, classList: cl(), setAttribute() {}, appendChild() {}, after() {} });
globalThis.document = globalThis.document || { createElement: el, getElementById: () => null, querySelector: () => null, body: el(), documentElement: el() };
const { addDrunk, clearDrunk, updateDrunk, drunkLevel, drunkMove } = await import('../game/js/drunk.js');
const { productFor, buyProduct } = await import('../game/js/interiorbuy.js');

let bad = 0, n = 0;
const check = (naam, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', naam, info); } };
const wereld = () => ({ time: 0, health: 100, drunk: 0, paused: false, player: { x: 0, y: 0, angle: 0, inVehicle: null, character: 'tammo' }, pedestrians: [], audioEvents: [], addMessage() {} });
const loop = (w, secs, dt = 0.5) => { for (let t = 0; t < secs; t += dt) { w.time += dt; updateDrunk(dt, w); } };

// --- ophogen en het plafond ---
const w = wereld();
addDrunk(w, 0.4); addDrunk(w, 0.4); addDrunk(w, 0.4);
check('dronken gaat nooit boven 1', w.drunk === 1, String(w.drunk));
updateDrunk(0.1, w);
check('het niveau van dit beeld volgt world.drunk', drunkLevel() > 0);

// --- vasthouden en nuchter worden ---
const w2 = wereld();
addDrunk(w2, 0.5);
loop(w2, 20);
check('tijdens het vasthouden (25 s) zakt het niet', Math.abs(w2.drunk - 0.5) < 1e-9, String(w2.drunk));
loop(w2, 30);
check('daarna zakt het langzaam', w2.drunk < 0.5 && w2.drunk > 0.3, String(w2.drunk));
loop(w2, 400);
check('en uiteindelijk ben je nuchter', w2.drunk === 0 && drunkLevel() === 0);

// --- wissen bij dood en respawn ---
const w3 = wereld();
addDrunk(w3, 0.6); w3.health = 0; updateDrunk(0.1, w3);
check('dood wist het', w3.drunk === 0);
const w4 = wereld();
addDrunk(w4, 0.6); w4.pendingRespawn = true; updateDrunk(0.1, w4);
check('een respawn wist het', w4.drunk === 0);
const w5 = wereld();
addDrunk(w5, 0.6); clearDrunk(w5);
check('clearDrunk wist het', w5.drunk === 0);

// --- lopen: nuchter verandert de richting niet ---
const w6 = wereld(); updateDrunk(0.1, w6);
check('nuchter loop je recht', drunkMove(w6, { angle: 1.2 }, 0.016).angle === 1.2);

// --- het pilsje in de kroeg ---
const pils = productFor('horeca', 'kroeg');
check('de kroeg verkoopt een pilsje dat een beetje dronken maakt', pils && pils.drunk > 0 && pils.drunk < 0.5, JSON.stringify(pils));
const kas = { money: 20, health: 100 };
const r = buyProduct(kas, pils);
check('een pilsje kan ook bij volle gezondheid', r.ok && r.drunk === pils.drunk && kas.money === 20 - pils.price);
const w7 = wereld(); addDrunk(w7, r.drunk);
check('het pilsje zet de speler op dronken', w7.drunk === pils.drunk);

if (bad) { console.log(`drunk_test: ${bad} van ${n} FOUT`); process.exit(1); }
console.log(`drunk_test: ${n} controles ok`);
