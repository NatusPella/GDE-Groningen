// Kwaliteitsronde 0.70, S11 (#1478): de kadedienst (was "Rondvaart", activities.js VAARDIENST). Besluit van de coördinator: E is altijd
// in- en uitstappen; de dienst start alleen in een rondvaartboot met een eigen toets ({G}). Eerst startte E de dienst in elke boot
// binnen 200 m van een jachthaven en stapte de eerste E in de boot niet uit. Verder: €100-150 per geslaagde dienst (was €0),
// een eigen naam (geen botsing met de bijbaan Rondvaartgids) en een vrije dienstboot bij de jachthaven (vindbaar).
// Draait de echte activiteit in node met een nep-wereld en een nep-jachthaven.
//   node scripts/kadedienst_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// de jachthavens komen in het spel uit marinas.json (fetch): hier één haven op (0, 0)
globalThis.window = globalThis.window || globalThis;
globalThis.location = globalThis.location || { href: 'http://spel.test/' };
globalThis.fetch = async () => ({ ok: true, json: async () => ({ marinas: [{ x: 0, y: 0, name: 'Testhaven' }] }) });
const K = await import('../game/js/kadedienst.js');
const A = await import('../game/js/activities.js');
const bron = fs.readFileSync(new URL('../game/js/activities.js', import.meta.url), 'utf8');

let n = 0;
const t = async (naam, f) => { await f(); n++; console.log('ok', naam); };

const boot = (kind, extra = {}) => ({ isBoat: true, model: { kind, name: 'boat' }, x: 6, y: 0, angle: 0, speed: 0, driver: 'player', ...extra });
function wereld(v) {
  const pressed = new Set();
  const player = { x: 6, y: 0, inVehicle: v || null };
  const w = {
    player, vehicles: v ? [v] : [], map: {}, time: 0, messages: [],
    addMessage(tekst) { this.messages.push(tekst); },
    input: { wasPressed: (k) => pressed.has(k), consume: (k) => pressed.delete(k), isDown: () => false },
    druk(k) { pressed.add(k); }, open: () => [...pressed],
  };
  return w;
}

// eerst één keer de havens laten laden (laadHavens is asynchroon)
const w0 = wereld(null);
const stil = console.error; console.error = () => {}; // andere activiteiten missen hun wereld in node; die fouten horen niet bij deze test
A.initActivities(w0);
console.error = stil;
const act = window.__activities.get('vaardienst');
act.spots();
await new Promise((r) => setTimeout(r, 20));

await t('regels: alleen een rondvaartboot, eigen toets, eigen naam, loon €100-150', () => {
  assert.equal(K.isRondvaartboot(boot('rondvaart')), true);
  assert.equal(K.isRondvaartboot(boot('speedboot')), false);
  assert.equal(K.isRondvaartboot({ model: { kind: 'rondvaart' } }), false, 'alleen een boot');
  assert.equal(K.KADEDIENST_TOETS, 'g');
  assert.equal(K.KADEDIENST_NAAM, 'Kadedienst');
  const run = {};
  assert.deepEqual(K.kadedienstLoon({ klaar: true, medaille: 3 }, run).geld, 150);
  assert.equal(K.kadedienstLoon({ klaar: true, medaille: 3 }, run).geld, 0, 'één keer per dienst');
  assert.equal(K.kadedienstLoon({ klaar: true, medaille: 1 }).geld, 100);
  assert.equal(K.kadedienstLoon({ klaar: true, medaille: 2 }).geld, 125);
  assert.equal(K.kadedienstLoon({ klaar: true, medaille: 0 }).geld, 0);
  assert.equal(K.kadedienstLoon({ klaar: false, mislukt: 'crash', medaille: 3 }).geld, 0);
  for (const m of [1, 2, 3]) { const g = K.kadedienstLoon({ klaar: true, medaille: m }).geld; assert.ok(g >= 100 && g <= 150, `medaille ${m}: €${g}`); }
});

await t('E in een speedboot bij de jachthaven: geen dienst, de toets blijft voor uitstappen', () => {
  const w = wereld(boot('speedboot'));
  w.druk('e');
  assert.equal(act.interact(w), false);
  act.tick(1 / 30, w);
  assert.ok(w.open().includes('e'), 'E is niet opgegeten');
  assert.equal(window.__vaardienst.state(), null, 'geen dienst gestart');
});

await t('E in een rondvaartboot: ook geen dienst (E is in- en uitstappen)', () => {
  const w = wereld(boot('rondvaart'));
  w.druk('e');
  assert.equal(act.interact(w), false);
  assert.ok(w.open().includes('e'));
});

await t('G in een speedboot doet niets; G in een rondvaartboot start de kadedienst', () => {
  const ws = wereld(boot('speedboot'));
  ws.druk('g'); act.tick(1 / 30, ws);
  assert.ok(ws.open().includes('g'), 'G blijft liggen in een gewone boot');
  assert.equal(ws.messages.length, 0);
  const w = wereld(boot('rondvaart'));
  w.druk('g'); act.tick(1 / 30, w);
  assert.ok(!w.open().includes('g'), 'G is verwerkt');
  // zonder vaarnet in node kan de route niet worden uitgezet: dan zegt de dienst dat (start is wel geprobeerd)
  assert.ok(window.__vaardienst.state() || w.messages.some((m) => /vaarroute/.test(m)), w.messages.join(' | '));
});

await t('S13: tijdens de dienst wijst de route naar de volgende kade, niet naar een doel op het land ("Geen vaarroute gevonden")', () => {
  assert.ok(bron.includes('w.dienstDoel = h && Number.isFinite(h.x)'), 'de dienst zet de volgende halte als doel');
  assert.ok(bron.includes('if (w.dienstDoel && w.dienstDoel.id === cfg.id) w.dienstDoel = null;'), 'en ruimt hem op bij het stoppen');
  const routing = fs.readFileSync(new URL('../game/js/routing.js', import.meta.url), 'utf8');
  const busy = routing.slice(routing.indexOf('function busyTarget'), routing.indexOf('function busyTarget') + 900);
  assert.ok(busy.indexOf('world.dienstDoel') > 0 && busy.indexOf('world.dienstDoel') < busy.indexOf('world.mission'), 'busyTarget kiest de dienst vóór de missie en het verhaal');
});

await t('S13: geen vaarroute naar een doel op het land zegt wat je moet doen, op het water blijft het de oude melding', async () => {
  const R = await import('../game/js/routing.js');
  const gracht = { pts: [[-50, -5], [50, -5], [50, 5], [-50, 5], [-50, -5]] };
  const kaart = { waterNear: (x, y) => (Math.abs(x) <= 51 && Math.abs(y) <= 6 ? [gracht] : []) };
  assert.equal(R.boatNoRouteText(kaart, { x: 0, y: 0 }), 'Geen vaarroute gevonden');
  assert.equal(R.boatNoRouteText(kaart, { x: 0, y: 30 }), 'Geen vaarroute gevonden', 'vlak bij het water');
  assert.match(R.boatNoRouteText(kaart, { x: 0, y: 900 }), /op het land: leg aan/);
});

await t('te voet: geen eigen E-ring van de dienst, wel een plaatsbord met de toets', () => {
  const w = wereld(null);
  assert.equal(act.prompt(w), null);
  const sec = act.secondary(wereld(boot('rondvaart')));
  assert.ok(sec.some((s) => /\{G\}/.test(s.sub)), JSON.stringify(sec));
});

await t('controller: G staat in het actiewiel van een rondvaartboot, niet in dat van elke auto', async () => {
  const C = await import('../game/js/controls.js');
  const ids = (o) => C.wheelItemsFor('vehicle', o).flatMap((p) => p.items).map((i) => i.id);
  assert.ok(ids({ rondvaartboot: true }).includes('kadedienst'));
  assert.ok(!ids({}).includes('kadedienst'));
  assert.equal(C.padWheelFor('G', 'vehicle').id, 'kadedienst', 'de hint {G} wijst naar het wiel');
  assert.match(fs.readFileSync(new URL('../game/js/gamepad.js', import.meta.url), 'utf8'), /rondvaartboot: !!\(world && hoofdspeler\(world\) && isRondvaartboot\(hoofdspeler\(world\)\.inVehicle\)\)/);
});

await t('activities.js: de dienst kent zijn toets, zijn boot en betaalt', () => {
  assert.match(bron, /startToets: KADEDIENST_TOETS,/);
  assert.match(bron, /inVoertuig: isRondvaartboot,/);
  assert.match(bron, /if \(run \|\| cfg\.startToets\) return false; \/\/ E is in- en uitstappen/);
  assert.match(bron, /kadedienstLoon\(u, r\)/);
  assert.match(bron, /dienstVoertuig: kadeBoot,/);
  assert.doesNotMatch(bron, /Druk E om de rondvaart te starten/);
});

console.log(`kadedienst_test: ${n} ok`);
process.exit(0);
