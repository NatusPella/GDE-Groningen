// Samen spelen (#1697 vervolg): het voertuig van een gast voorspeld.   node scripts/multiplayervoorspel_voertuig_test.mjs
// Een nephost rijdt het echte voertuig (Vehicle.applyControls van het spel) met de invoer van de gast, die LAT s later aankomt; de stand gaat INTERP + LAT s terug.
// De gast tekent zijn eigen voertuig met het vereenvoudigde model en trekt het naar de host. Geen geld, voortgang of snapshot: het is een tekening op het eigen
// scherm (world.coopVoertuigVoorspel, alleen in het geheugen). Boten, helikopters en tweewielers volgen de kale stand van de host.
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { Vehicle, MODELS } = await import('../game/js/vehicle.js');
const V = await import('../game/js/multiplayervoorspel.js');
const { INTERP_DELAY } = await import('../game/js/net/interp.js');

let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL', naam, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join('\n  ')); } };
const model = MODELS.find((m) => m.name === 'hatch') || MODELS[0];
const { playerTune } = await import('../game/js/vehicle/tuning.js');
const par = V.voertuigParams(model, playerTune({ model, driver: 'player' }));

// invoerAt(t) -> { mx, my, buttons }; wand: de host staat stil voorbij x = wand (een muur); voorspel: aan of uit; geeft de fouten ten opzichte van de ideale stand
function sim({ lat = 0.04, seconden = 6, invoerAt, wand = Infinity, voorspel = true, dt = 1 / 60 }) {
  const host = new Vehicle(0, 0, 0, model); host.driver = 'player';
  const ideaal = new Vehicle(0, 0, 0, model); ideaal.driver = 'player';          // dezelfde rit zonder vertraging: wat de gast "zou moeten" zien
  const hist = [], log = [], vs = V.nieuweVoertuigVoorspelling();
  const world = { coopRole: 'client', coopWiel: true, coopEigenInvoer: null, coopRttS: lat * 2 };
  let tt = 0, maxFout = 0, maxKaal = 0, gesneld = 0;
  for (let i = 0; i < seconden / dt; i++) {
    tt += dt;
    const m = invoerAt(tt); world.coopEigenInvoer = m; log.push([tt, m]);
    const stap = (v, inv, blok) => { v.applyControls(dt, -inv.my, inv.mx, (inv.buttons & 2) ? 1 : 0); if (blok && v.x > wand) { v.x = wand; v.speed = 0; } };
    const aan = [...log].reverse().find(([x]) => x <= tt - lat);
    stap(host, aan ? aan[1] : { mx: 0, my: 0, buttons: 0 }, true);
    stap(ideaal, m, true);
    hist.push([tt, { x: host.x, y: host.y, angle: host.angle }]);
    const ontvangen = [...hist].reverse().find(([x]) => x <= tt - lat - INTERP_DELAY);
    const auth = ontvangen ? ontvangen[1] : { x: 0, y: 0, angle: 0 };
    const uit = voorspel ? V.voorspelVoertuig(vs, auth, m, dt, { rttS: lat * 2, magNu: true, par }) : null;
    const getekend = uit || auth;
    if (tt > 1) { maxFout = Math.max(maxFout, Math.hypot(getekend.x - ideaal.x, getekend.y - ideaal.y)); maxKaal = Math.max(maxKaal, Math.hypot(auth.x - ideaal.x, auth.y - ideaal.y)); }
    if (uit && Math.hypot(uit.x - (vs._vorig ? vs._vorig.x : uit.x), uit.y - (vs._vorig ? vs._vorig.y : uit.y)) > 2) gesneld++;
    vs._vorig = uit ? { x: uit.x, y: uit.y } : null;
  }
  return { maxFout, maxKaal, gesneld, vs, host, ideaal };
}
const gas = (tt) => ({ mx: 0, my: -1, buttons: 0 });

t('rechtdoor optrekken: de eigen tekening ligt veel dichter bij de ideale stand dan de kale stand van de host', () => {
  const m = sim({ invoerAt: gas }), k = sim({ invoerAt: gas, voorspel: false });
  assert.ok(m.maxFout < 3, 'fout met voorspelling ' + m.maxFout.toFixed(2));
  assert.ok(m.maxFout < k.maxKaal / 2, `voorspeld ${m.maxFout.toFixed(2)} m tegen kaal ${k.maxKaal.toFixed(2)} m`);
});
t('een bocht: stuur naar rechts halverwege, de tekening blijft binnen een paar meter van de ideale stand', () => {
  const m = sim({ invoerAt: (tt) => (tt < 2 ? gas(tt) : { mx: 0.7, my: -0.6, buttons: 0 }), seconden: 7 });
  const k = sim({ invoerAt: (tt) => (tt < 2 ? gas(tt) : { mx: 0.7, my: -0.6, buttons: 0 }), seconden: 7, voorspel: false });
  assert.ok(m.maxFout < 4, 'fout ' + m.maxFout.toFixed(2)); assert.ok(m.maxFout < k.maxKaal, 'beter dan de kale stand');
  assert.ok(Math.abs(m.vs.angle) > 0.2, 'de tekening draait mee');
});
t('met een trage verbinding (150 ms) is de voorspelling nog steeds beter dan de kale stand', () => {
  const m = sim({ lat: 0.15, invoerAt: gas }), k = sim({ lat: 0.15, invoerAt: gas, voorspel: false });
  assert.ok(m.maxFout < k.maxKaal * 0.6, `voorspeld ${m.maxFout.toFixed(2)} tegen kaal ${k.maxKaal.toFixed(2)}`);
});
t('remmen met de handrem na het optrekken: de tekening staat stil en schiet niet door', () => {
  const r = sim({ invoerAt: (tt) => (tt < 3 ? gas(tt) : { mx: 0, my: 0, buttons: 2 }), seconden: 8 });
  assert.ok(Math.abs(r.vs.speed) < 0.5, 'snelheid ' + r.vs.speed.toFixed(2));
  assert.ok(Math.hypot(r.vs.x - r.host.x, r.vs.y - r.host.y) < 3, 'bij de host aangekomen');
});
t('een muur: de host staat stil, de tekening laat het gas los en komt terug bij de host (geen verre sprong)', () => {
  const r = sim({ invoerAt: gas, wand: 60, seconden: 9 });
  assert.ok(Math.hypot(r.vs.x - r.host.x, r.vs.y - r.host.y) < 2, 'bij de muur: ' + Math.hypot(r.vs.x - r.host.x, r.vs.y - r.host.y).toFixed(2));
  assert.ok(r.gesneld <= 1, 'hooguit een sprong, geen trillen: ' + r.gesneld);
});
t('een teleport of aanrijding (host springt ver weg) wordt direct overgenomen', () => {
  const vs = V.nieuweVoertuigVoorspelling(); const m = { mx: 0, my: -1, buttons: 0 };
  for (let i = 0; i < 60; i++) V.voorspelVoertuig(vs, { x: i * 0.3, y: 0, angle: 0 }, m, 1 / 60, { par });
  const u = V.voorspelVoertuig(vs, { x: 500, y: 200, angle: 1 }, m, 1 / 60, { par });
  assert.ok(Math.hypot(u.x - 500, u.y - 200) < 1.5 && Math.abs(u.angle - 1) < 0.1, 'overgenomen');
});
t('niet voorspeld: de stand van de host is de stand en de staat begint opnieuw bij het volgende voorspellen', () => {
  const vs = V.nieuweVoertuigVoorspelling();
  assert.equal(V.voorspelVoertuig(vs, { x: 5, y: 6, angle: 0.5 }, { mx: 0, my: -1 }, 0.016, { magNu: false }), null);
  assert.equal(vs.aan, false); assert.equal(vs.x, 5);
  assert.equal(V.voorspelVoertuig(null, { x: 1, y: 1 }, {}, 0.016), null); assert.equal(V.voorspelVoertuig(vs, { x: NaN, y: 1 }, {}, 0.016), null);
  const u = V.voorspelVoertuig(vs, { x: 5, y: 6, angle: 0.5 }, { mx: 0, my: 0, buttons: 0 }, 0.016, { par });
  assert.ok(u && Math.hypot(u.x - 5, u.y - 6) < 0.5, 'begint bij de host');
});
t('wanneer mag het: alleen een gast die zelf stuurt van een wegvoertuig; een uitzetter schakelt het uit', () => {
  const basis = () => ({ coopRole: 'client', coopWiel: true, coopEigenInvoer: { mx: 0, my: -1, buttons: 0 } });
  const p = { inVeh: true };
  assert.equal(V.magVoertuigVoorspellen(basis(), p), true);
  assert.equal(V.magVoertuigVoorspellen({ ...basis(), coopRole: 'host' }, p), false, 'de host rekent het echte voertuig');
  assert.equal(V.magVoertuigVoorspellen({ ...basis(), coopWiel: false }, p), false, 'een passagier stuurt niet');
  assert.equal(V.magVoertuigVoorspellen(basis(), { inVeh: false }), false);
  assert.equal(V.magVoertuigVoorspellen(basis(), p, { soort: 'boot' }), false); assert.equal(V.magVoertuigVoorspellen(basis(), p, { soort: 'heli' }), false);
  assert.equal(V.magVoertuigVoorspellen(basis(), p, { soort: 'fiets' }), false);
  assert.equal(V.magVoertuigVoorspellen(basis(), p, { soort: 'bus' }), true);
  assert.equal(V.magVoertuigVoorspellen({ ...basis(), coopVoertuigVoorspelUit: true }, p), false, 'de uitzetter');
  assert.equal(V.magVoertuigVoorspellen({ ...basis(), paused: true }, p), false); assert.equal(V.magVoertuigVoorspellen({ ...basis(), coopHold: true }, p), false);
  assert.equal(V.magVoertuigVoorspellen({ ...basis(), coopScene: { filmpje: true } }, p), false);
  assert.equal(V.magVoertuigVoorspellen({ ...basis(), coopEigenInvoer: { mx: NaN, my: 0 } }, p), false);
  assert.equal(V.magVoertuigVoorspellen({ ...basis(), coopEigenInvoer: null }, p), false); assert.equal(V.magVoertuigVoorspellen(null, p), false);
});
t('de koppeling: staat alleen op de wereld van de gast, geeft null voor de host en raakt geld en snapshot niet', () => {
  const host = { coopRole: 'host', money: 5 };
  assert.equal(V.voorspeldVoertuig(host, { x: 1, y: 1, inVeh: true }, 0.016), null); assert.equal(host.coopVoertuigVoorspel, undefined);
  const gast = { coopRole: 'client', coopWiel: true, money: 7, coopEigenInvoer: { mx: 0, my: -1, buttons: 0 } };
  const p = { x: 3, y: 4, angle: 0, inVeh: true };
  let u = null; for (let i = 0; i < 30; i++) u = V.voorspeldVoertuig(gast, p, 1 / 60, { model, soort: 'auto' });
  assert.ok(u && Number.isFinite(u.x) && gast.coopVoertuigVoorspel.aan); assert.equal(gast.money, 7); assert.deepEqual(p, { x: 3, y: 4, angle: 0, inVeh: true });
  gast.coopVoertuigVoorspelUit = true; assert.equal(V.voorspeldVoertuig(gast, p, 1 / 60, { model }), null);
});
t('parameters uit het model: een bus draait ruimer dan een hatchback; ontbrekende waarden krijgen een gewone auto', () => {
  const bus = V.voertuigParams({ name: 'bus', len: 12, maxSpeed: 22, accel: 3 }), auto = V.voertuigParams(model);
  assert.ok(bus.radius > auto.radius * 2 && bus.grip < auto.grip);
  const leeg = V.voertuigParams(); assert.ok(leeg.top > 0 && leeg.accel > 0 && leeg.radius > 0); assert.ok(V.voertuigParams({ maxSpeed: -3, accel: NaN }).top > 0);
});
t('ook de bestuurder zelf (zijn eigen auto) wordt voorspeld, niet alleen een bijrijder met het stuur', () => {
  const w = { coopRole: 'client', coopBestuurder: true, coopEigenInvoer: { mx: 0, my: -1, buttons: 0 } };
  assert.equal(V.magVoertuigVoorspellen(w, { inVeh: true }), true);
  assert.equal(V.magVoertuigVoorspellen({ ...w, coopBestuurder: false }, { inVeh: true }), false, 'wie niet stuurt, voorspelt niet');
});
t('eigenVoertuigStand (#1697): gezag is het voertuig in de lijst van de host; de stand komt op de wereld voor de tekening en wordt gewist zodra het niet mag', () => {
  const w = { coopRole: 'client', coopBestuurder: true, money: 9, coopEigenInvoer: { mx: 0, my: -1, buttons: 0 }, coopHost: { voertuigen: [{ id: 7, soort: 'auto', x: 10, y: 20, angle: 0.5, len: 4.2 }] } };
  const p = { x: 10, y: 20, angle: 0.5, inVeh: true, vehicle: 7 };
  let r = null; for (let i = 0; i < 20; i++) r = V.eigenVoertuigStand(w, p, 1 / 60);
  assert.ok(r && Number.isFinite(r.x)); assert.deepEqual(Object.keys(w.coopVoertuigStand).sort(), ['angle', 'id', 'x', 'y']); assert.equal(w.coopVoertuigStand.id, 7); assert.equal(w.money, 9);
  assert.equal(V.eigenVoertuigStand({ ...w, coopRole: 'host' }, p, 1 / 60), null, 'de host rekent het echte voertuig');
  assert.equal(V.eigenVoertuigStand(w, { ...p, vehicle: 99 }, 1 / 60), null, 'het voertuig staat (nog) niet in de lijst'); assert.equal(w.coopVoertuigStand, null);
  r = null; for (let i = 0; i < 5; i++) r = V.eigenVoertuigStand(w, p, 1 / 60); assert.ok(r);
  assert.equal(V.eigenVoertuigStand(w, { ...p, inVeh: false }, 1 / 60), null); assert.equal(w.coopVoertuigStand, null, 'uitgestapt: de stand is weg');
  r = V.eigenVoertuigStand({ ...w, coopBestuurder: false }, p, 1 / 60); assert.equal(r, null, 'een passagier zonder stuur volgt de host');
  const boot = { ...w, coopHost: { voertuigen: [{ id: 7, soort: 'boot', x: 1, y: 2, angle: 0, len: 6 }] } };
  assert.equal(V.eigenVoertuigStand(boot, p, 1 / 60), null, 'een boot volgt de kale stand');
});
t('bedrading: de bronnen lezen de stand en de vlag; standaard aan sinds de rijwaarden meegaan (vparam), met een uitzetter', () => {
  const bron = fs.readFileSync(new URL('../game/js/coopclient.js', import.meta.url), 'utf8');
  assert.match(bron, /eigenVoertuigStand\(world, p, dt\)/); assert.match(bron, /FLAGS\.voertuigvoorspel/);
  const ent = fs.readFileSync(new URL('../game/js/coopentities3d.js', import.meta.url), 'utf8');
  assert.match(ent, /world\.coopVoertuigStand/); assert.match(ent, /vst\.id === v\.id/);
  const m = fs.readFileSync(new URL('../game/js/multiplayervoorspel.js', import.meta.url), 'utf8');
  assert.match(m, /standaard AAN/); assert.match(m, /coopVoertuigVoorspelUit/);
  assert.match(fs.readFileSync(new URL('../game/js/devflags.js', import.meta.url), 'utf8'), /voertuigvoorspel: val\('voertuigvoorspel'\) !== '0'/, '?voertuigvoorspel=0 zet het uit');
});
await (async () => {
  const { applyHostState } = await import('../game/js/coopclient.js');
  const pl = (o) => ({ slot: 0, x: 5, y: 5, z: 0, angle: 0, alive: true, inVeh: false, vehicle: null, crouch: false, seat: 0, weapon: 0, attack: 0, ...o });
  const snap = (ik) => ({ players: [pl({ slot: 0, x: 50, y: 60 }), pl({ slot: 1, ...ik })], shared: { wanted: 0 } });
  const wereld = (extra = {}) => ({ player: { x: 100, y: 0, character: 'anita', vx: 0, vy: 0 }, companion: { x: 0, y: 0, character: 'tammo', vx: 0, vy: 0 }, time: 100, coopFigures: {}, coopRole: 'client', coopBestuurder: true, coopEigenInvoer: { mx: 0, my: -1, buttons: 0, yaw: 0 }, coopHost: { voertuigen: [{ id: 7, soort: 'auto', x: 100, y: 0, angle: 0, len: 4.2 }] }, ...extra });
  const rij = (w) => { for (let i = 0; i < 20; i++) applyHostState(w, 1, snap({ x: 100, y: 0, inVeh: true, vehicle: 7, driver: true }), null, 1 / 60); };
  t('applyHostState: met de vlag aan loopt het eigen lichaam en de tekening van het voertuig vooruit op het stuur van de gast', () => {
    const w = wereld({ coopVoertuigVoorspelAan: true }); rij(w);
    assert.ok(w.player.x > 100.2, `het lichaam is al verder (${w.player.x.toFixed(2)})`);
    assert.ok(w.coopVoertuigStand && w.coopVoertuigStand.id === 7 && Math.abs(w.coopVoertuigStand.x - w.player.x) < 1e-9, 'de tekening van het voertuig en het lichaam staan op dezelfde plek');
    assert.deepEqual([w.companion.x, w.companion.y], [50, 60], 'een andere speler volgt de kale snapshot');
  });
  t('applyHostState: met de vlag uit (standaard) blijft het de kale snapshot, ook met stuur en invoer', () => {
    const w = wereld({ coopVoertuigVoorspelAan: false }); rij(w);
    assert.deepEqual([w.player.x, w.player.y], [100, 0]); assert.ok(!w.coopVoertuigStand);
  });
})();

console.log(fails ? `multiplayervoorspel_voertuig_test: ${fails} van ${n} mislukt` : `multiplayervoorspel_voertuig_test: ${n} ok`); process.exit(fails ? 1 : 0);
