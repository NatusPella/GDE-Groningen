// Samen spelen-testbank (22-11, #1160): berovingen in een echte sessie, zonder Electron. Elke speler wordt lokaal beroofd tegen zijn eigen geld: een gast op zijn eigen
// scherm met zijn portemonnee op een plek op de kaart (geen lichaam van de dief, geen geweld). Er gaat niets over het net, het geld van de anderen en de host verandert niet,
// wie wegvalt verliest niets blijvends, en een gast die opener wordt (hostwissel) krijgt zijn portemonnee terug.
// De toestandsmachine (muggings.js) draait met dezelfde nepbuurmodules als scripts/muggings_gast_test.mjs; de sessie eromheen is de echte (coopnet.js, hub, hostwissel).
//   node scripts/coop/muggings_net_test.mjs
import assert from 'node:assert/strict';
import { register } from 'node:module';
import '../node3d.mjs'; // de nepbrowser (document, window) die de rest van het spel nodig heeft
import { installeerOpslag, startMem } from './netsessie.mjs';

const STUBS = {
  'pedestrians.js': 'export class Pedestrian {}; export const isSpawnHidden = () => true;',
  'pedgeom.js': 'export const isInsideBuilding = () => false;',
  'sidejobkit.js': 'export const walkPed = () => false;',
  'trafficfleet.js': "export const wijkProfileAt = () => ({ wijk: 'Binnenstad' });",
  'hudcards.js': 'export const showCard = () => {}; export const cardsBusy = () => false;',
  'cinematics.js': 'export const isCinematicActive = () => false;',
  'missionquery.js': 'export const isMissionActive = () => false;',
  'activities.js': 'export const isActivityActive = () => false;',
  'home.js': 'export const inHomeFlat = () => false;',
  'gebiedenlive.js': 'export const getProfiel = () => null; export const getIndeling = () => null;',
  'gebieden.js': 'export const veroverdOp = () => false;',
  'busy.js': 'export const playerBusy = () => ({ busy: false });',
};
const HOOK = 'const STUBS = ' + JSON.stringify(STUBS) + `;
export async function resolve(s, c, n) {
  const r = await n(s, c);
  const m = r.url.includes('/game/js/') ? [0, r.url.split('/').pop()] : null;
  if (m && STUBS[m[1]] && c.parentURL && c.parentURL.endsWith('/game/js/muggings.js')) return { url: 'data:text/javascript,' + encodeURIComponent(STUBS[m[1]]), shortCircuit: true };
  return r;
}`;
register('data:text/javascript,' + encodeURIComponent(HOOK));
installeerOpslag();
globalThis.window = globalThis.window || {};
const M = await import('../../game/js/muggingrules.js');
const mod = await import('../../game/js/muggings.js');

let n = 0;
const t = async (naam, f) => { try { await f(); n++; console.log('  ok ' + naam); } catch (e) { console.error('FAIL ' + naam + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 5).join('\n   ')); process.exit(1); } };
const rand = Math.random;
const forceer = () => { Math.random = () => 0.5; try { return window.__muggings.mug(); } finally { Math.random = rand; } };

// de wereld van een gast krijgt wat muggings.js leest (een eigen lichaam, een kaart zonder gebouwen en geld); de rest is de echte wereld uit de sessie
const geefLichaam = (w) => {
  const body = { x: 100, y: 100, angle: 0, inVehicle: null, swimming: false, dead: false };
  Object.assign(w, { player: body, players: [{ lokaal: true, slot: w.coopNet && w.coopNet.session ? w.coopNet.session.slot : 1, body }], map: { escapeBuilding: (x, y) => [x, y], buildingsNear: () => [], meta: {} }, pedestrians: [], money: 200, wanted: 0, paused: false });
  return body;
};

const s = await startMem({ gasten: 2, wissel: true });
const { N, step, rol } = s; const [g1, g2] = s.gasten, hw = s.host;
await step(3);
// wat er over de lijn gaat: alles wat de gast verstuurt en de host verspreidt
const soorten = new Set();
const sendEv = g1.coopNet.session.sendEvent.bind(g1.coopNet.session); g1.coopNet.session.sendEvent = (b) => { if (b && b.k) soorten.add(b.k); return sendEv(b); };
const ann = hw.coopNet.hub.announce.bind(hw.coopNet.hub); hw.coopNet.hub.announce = (b, slot) => { if (b && b.k) soorten.add(b.k); return ann(b, slot); };

await t('een gast wordt beroofd tegen zijn eigen geld, zonder dief en zonder geweld; host en medegast verliezen niets en er gaat geen beroving over het net', async () => {
  const body = geefLichaam(g1); mod.initMuggings(g1);
  const hostGeld = hw.money, g2Geld = g2.money;
  assert.equal(g1.coopRole, 'client', 'een gast is een dunne client: updateMuggingsGast');
  assert.equal(forceer(), true);
  const st = window.__muggings.state();
  assert.equal(g1.money, 200 - M.stolenAmount(200), 'een deel van zijn eigen geld');
  assert.ok(st.guestSpot && Math.hypot(st.guestSpot.x - body.x, st.guestSpot.y - body.y) >= 6, 'de portemonnee ligt op een plek');
  assert.equal(st.thief, false); assert.equal(g1.pedestrians.length, 0, 'geen lichaam van de dief');
  await step(3);
  assert.equal(hw.money, hostGeld, 'de host verliest niets'); assert.equal(g2.money, g2Geld, 'de andere gast ook niet');
  assert.equal([...soorten].some((k) => /mug|beroof|dief/i.test(k)), false, 'geen beroving op de lijn: ' + [...soorten].join(','));
  assert.equal(forceer(), false, 'geen tweede portemonnee zolang de eerste ligt');
  assert.ok(!/(geslagen|mes|pistool|bloed|geweld)/i.test(g1.messages.at(-1) || ''), 'geen geweld in de melding');
  // op tijd bij de plek: het geld terug, per speler
  body.x = st.guestSpot.x; body.y = st.guestSpot.y; mod.updateMuggingsGast(0.1, g1);
  assert.equal(g1.money, 200, 'op tijd: het geld is terug');
  assert.equal(window.__muggings.state().guestSpot, null);
});

await t('te laat: het geld blijft weg, maar alleen van de gast zelf; wie wegvalt verliest niets blijvends', async () => {
  geefLichaam(g1); mod.initMuggings(g1);
  assert.equal(forceer(), true); const na = g1.money;
  for (let i = 0; i < Math.ceil((M.MUG.guestTime + 1) / 0.5); i++) mod.updateMuggingsGast(0.5, g1);
  assert.equal(g1.money, na, 'te laat: weg');
  assert.ok(/ben je kwijt/.test(g1.messages.at(-1)), g1.messages.at(-1));
  assert.equal(hw.money, 1000, 'de host is er niet voor opgedraaid');
  // een gast die met een portemonnee op de grond wegvalt: het geld blijft van hemzelf, de host merkt er niets van
  geefLichaam(g1); mod.initMuggings(g1); assert.equal(forceer(), true);
  N.stopCoopNet(g1); s.werelden.splice(s.werelden.indexOf(g1), 1);
  await step(4);
  assert.equal(hw.money, 1000); assert.equal(g2.money, 110, 'de andere gast raakte niets kwijt');
});

await t('hostwissel: een gast die opener wordt terwijl zijn portemonnee ligt krijgt hem terug', async () => {
  geefLichaam(g2); mod.initMuggings(g2);
  assert.equal(forceer(), true); assert.ok(g2.money < 200);
  assert.ok(window.__muggings.state().guestSpot, 'de portemonnee ligt');
  const nieuw = await s.geef(hw, g2.coopNet.session.slot);
  assert.equal(nieuw, g2); assert.equal(rol(g2), 'host');
  mod.updateMuggings(0.1, g2); // nu draait de updatefunctie van een host
  assert.equal(g2.money, 200, 'de nieuwe host krijgt zijn portemonnee terug');
  assert.equal(window.__muggings.state().guestSpot, null);
});

console.log(`muggings_net_test: ${n}/3 ok`);
process.exit(0);
