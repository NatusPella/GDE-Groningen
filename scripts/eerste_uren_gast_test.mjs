// Het gastbeeld van de missies van de eerste uren in Samen spelen (1-12, ux-b): M01, M02, M03, M05, M09 en M10 met de echte defs.
// Wat een gast mag: bij het startpunt een opdracht vragen (startReden), niet van ver, niet onder een andere naam, en welke opdracht de
// wereld alleen voor één speler klaarzet (`solo`: dan zegt het spel dat in gewone woorden). Pure logica, geen netwerk, geen opslag.
//   node scripts/eerste_uren_gast_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';

const M = await import('../game/js/missions.js');
const C = await import('../game/js/coopmissie.js');
const { ververs } = await import('../game/js/spelersregister.js');
document.body = document.createElement('div');
const spot = (x, y) => ({ x, y, road: null });
const KAART = {
  meta: { bounds: null, shops: [], garages: [], neighbourhoodPoints: [] }, water: [], roads: [], buildings: [], tiles: [],
  isOpenSpot: () => true, nearestRoadPoint: (x, y) => ({ x, y, road: { pts: [[x, y], [x + 1, y], [x + 1, y + 2], [x + 3, y + 2]], oneway: false } }), orderedRoads: () => [],
  openSpotNear: (x, y) => spot(x, y), findOpenSpawn: (x, y) => spot(x, y), spawnZ: () => 0, buildingsNear: () => [], roadsNear: () => [], isOnBridge: () => false,
  escapeBuilding: (x, y) => [x + 1, y + 1], roadAt: () => null, groundHeightAt: () => 0, surfaceAt: () => ({ z: 0 }), spawnState: () => ({}),
};
const w = { map: KAART, onRespawn: [], player: { x: 0, y: 0, z: 0, gz: 0, angle: 0, inVehicle: null, radius: 0.35, exitVehicle() { this.inVehicle = null; } },
  vehicles: [], pedestrians: [], wildlife: [], stats: { pedKills: 0, copKills: 0 }, health: 100, armor: 0, money: 0, wanted: 0, time: 0, coopPartners: [], meldingen: [], ammo: {},
  input: { wasPressed: () => false, consume: () => {}, isDown: () => false }, addMessage() {} };
ververs(w, 0);
M.initMissions(w);

let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); console.log('ok    ' + naam); } catch (e) { fails++; process.exitCode = 1; console.log('FAIL  ' + naam + '\n      ' + (e.message || e)); } };

const IDS = ['bakkiestunt', 'pinautomaat', 'loket', 'kei', 'eieren', 'wierde'];
const defs = M.getMissionDefs();
const byLabel = (id) => { const i = M.missionIndexById(id); assert.ok(i >= 0, `missie ${id} bestaat`); return { i, def: defs[i] }; };

for (const id of IDS) {
  const { i, def } = byLabel(id);
  const verzoek = C.leesVerzoek(C.verzoekEvent(i, def.label));
  t(`${id}: het verzoek van een gast is leesbaar`, () => assert.deepEqual(verzoek, { i, label: def.label }));
  t(`${id}: een gast bij het startpunt mag vragen, of krijgt de gewone zin dat de opdracht alleen in het eigen spel is`, () => {
    const r = C.startReden({ verzoek, def, lichaam: { x: def.start.x + 3, y: def.start.y } });
    assert.ok(r === null || r === C.MISSIE_TEKST.alleen, String(r));
    if (def.solo) assert.equal(r, C.MISSIE_TEKST.alleen);
  });
  if (!def.solo) {
    t(`${id}: een gast van ver hoort dat hij bij het startpunt moet staan`, () => assert.equal(C.startReden({ verzoek, def, lichaam: { x: def.start.x + 200, y: def.start.y } }), C.MISSIE_TEKST.nietBijStart));
    t(`${id}: een andere naam dan de gast noemde is onbekend`, () => assert.equal(C.startReden({ verzoek: { i, label: 'Iets anders' }, def, lichaam: { x: def.start.x, y: def.start.y } }), C.MISSIE_TEKST.onbekend));
    t(`${id}: niet jouw beurt in je eigen verhaal wordt gemeld`, () => assert.equal(C.startReden({ verzoek, def, eigen: { index: i + 1 }, lichaam: { x: def.start.x, y: def.start.y } }), C.MISSIE_TEKST.nietJouwBeurt));
  }
}
t('de gastheer die zelf in een opdracht zit houdt de wereld bezet (de gast krijgt een zin, geen stilte)', () => {
  const g = { ...w, wanted: 1 };
  assert.equal(C.verzoekBlok(g), C.MISSIE_TEKST.politie);
  assert.equal(C.verzoekBlok(g, 1), null, 'besluit 8 (#1608): de sterren van de gastheer blokkeren de gast niet');
});
t('elke wachtzin voor een gast is Nederlands en kort', () => {
  for (const [k, v] of Object.entries(C.MISSIE_TEKST)) { const s = typeof v === 'function' ? v('Het Loket') : v; assert.ok(s.length > 8 && s.length < 140 && /[a-z]/.test(s), k); }
});
// #1298: de echte gastlus; een gast in een auto van de gastheer krijgt de autokaart en die staat daarna als gezien bewaard
const { gastWereld } = await import('./lib/gastwereld.mjs');
const { updateGastLokaal } = await import('../game/js/coopgastlokaal.js');
const { KEYS } = await import('../game/js/storagekeys.js');
t('een gast krijgt zelf de eerste-keer-uitleg (#1615): de gastlus laat de autokaart zien', () => {
  document.body.classList = { contains: (k) => k === 'game-started', add() {}, remove() {}, toggle() {} };
  localStorage.removeItem(KEYS.hintsGezien);
  const g = gastWereld({ coopInVoertuig: true, coopZit: 'auto', map: KAART });
  for (let i = 0; i < 400; i++) { g.time += 1; updateGastLokaal(g, 1); }
  assert.ok(/auto|voertuig/i.test(localStorage.getItem(KEYS.hintsGezien) || ''), 'gezien: ' + localStorage.getItem(KEYS.hintsGezien));
});
console.log('opdrachten van de eerste uren die de wereld alleen voor één speler klaarzet: ' + (IDS.filter((id) => byLabel(id).def.solo).join(', ') || 'geen'));
console.log(`eerste_uren_gast_test: ${n - fails}/${n} ok`);
