// Samen spelen (#1697): de rijwaarden van het voertuig dat een gast stuurt gaan mee (bericht 'vparam', versie 1), zodat zijn eigen voorspelling dezelfde
// snelheidsgrens en hetzelfde optrekken gebruikt als de host. Een nephost rijdt het echte voertuig (Vehicle.applyControls met playerTune) met de invoer
// van de gast, die LAT s later aankomt; de stand gaat INTERP + LAT s terug. We meten de grootste afwijking van de tekening ten opzichte van de ideale stand
// (dezelfde rit zonder vertraging) bij 40, 80 en 150 ms voor een gewone auto, een snelle afgestelde auto, een bus en een vrachtwagen.
//   node scripts/multiplayervoorspel_params_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const { Vehicle, MODELS } = await import('../game/js/vehicle.js');
const V = await import('../game/js/multiplayervoorspel.js');
const { INTERP_DELAY } = await import('../game/js/net/interp.js');
const { playerTune } = await import('../game/js/vehicle/tuning.js');

let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); console.log('  ok ' + naam); } catch (e) { fails++; console.log('FAIL', naam, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join('\n  ')); } };
const modelVan = (naam) => MODELS.find((m) => m.name === naam);
const SNEL = MODELS.filter((m) => !m.isBike && !m.twoWheel && Number.isFinite(m.maxSpeed)).sort((a, b) => b.maxSpeed - a.maxSpeed)[0];

// eigen: de waarden die de gast gebruikt: 'bericht' (de vparam van de host), 'standaard' (alleen lengte en soort, zoals voorheen) of null (geen voorspelling)
function sim({ model, tuning = null, lat = 0.08, seconden = 8, invoerAt, eigen = 'bericht', dt = 1 / 60 }) {
  const maak = () => { const v = new Vehicle(0, 0, 0, model); v.driver = 'player'; if (tuning) v.tuning = tuning; return v; };
  const host = maak(), ideaal = maak();
  const ev = V.voertuigParamsBericht(7, host, playerTune(host));
  const world = { coopRole: 'client' };
  if (eigen === 'bericht') assert.ok(V.zetVoertuigParams(world, JSON.parse(JSON.stringify(ev))), 'het bericht komt aan');
  const { model: mm, tune } = V.modelVoorVoertuig(world, { id: 7, len: model.len, soort: model.name === 'bus' ? 'bus' : 'auto' });
  const par = V.voertuigParams(mm, tune);
  const hist = [], log = [], vs = V.nieuweVoertuigVoorspelling();
  let tt = 0, maxFout = 0, maxKaal = 0;
  for (let i = 0; i < seconden / dt; i++) {
    tt += dt;
    const m = invoerAt(tt); log.push([tt, m]);
    const stap = (v, inv) => v.applyControls(dt, -inv.my, inv.mx, (inv.buttons & 2) ? 1 : 0);
    const aan = [...log].reverse().find(([x]) => x <= tt - lat);
    stap(host, aan ? aan[1] : { mx: 0, my: 0, buttons: 0 });
    stap(ideaal, m);
    hist.push([tt, { x: host.x, y: host.y, angle: host.angle }]);
    const ontvangen = [...hist].reverse().find(([x]) => x <= tt - lat - INTERP_DELAY);
    const auth = ontvangen ? ontvangen[1] : { x: 0, y: 0, angle: 0 };
    const uit = eigen ? V.voorspelVoertuig(vs, auth, m, dt, { rttS: lat * 2, magNu: true, par }) : null;
    const g = uit || auth;
    if (tt > 1) { maxFout = Math.max(maxFout, Math.hypot(g.x - ideaal.x, g.y - ideaal.y)); maxKaal = Math.max(maxKaal, Math.hypot(auth.x - ideaal.x, auth.y - ideaal.y)); }
  }
  return { maxFout, maxKaal, top: ideaal.speed };
}
const gas = () => ({ mx: 0, my: -1, buttons: 0 });
const bocht = (tt) => (tt < 3 ? gas() : { mx: 0.6, my: -0.7, buttons: 0 });

t('het bericht: versie, waarden van model en afstelling, en een andere versie of onzin wordt genegeerd', () => {
  const v = new Vehicle(0, 0, 0, SNEL); v.driver = 'player';
  const ev = V.voertuigParamsBericht('a1', v, playerTune(v));
  assert.equal(ev.k, 'vparam'); assert.equal(ev.v, V.VPARAM_VERSIE);
  assert.ok(Math.abs(ev.top - playerTune(v).top) < 0.01);
  assert.equal(V.leesVoertuigParams({ ...ev, v: 2 }), null, 'een andere versie');
  assert.equal(V.leesVoertuigParams({ ...ev, top: NaN }), null);
  assert.equal(V.leesVoertuigParams({ ...ev, top: 9999 }), null);
  assert.equal(V.voertuigParamsBericht(null, v), null);
  const w = { coopRole: 'client' };
  assert.equal(V.zetVoertuigParams(w, { ...ev, v: 0 }), false); assert.equal(w.coopVoertuigParams, undefined);
});
t('de waarden horen bij één voertuig: een ander id valt terug op lengte en soort uit het snapshot', () => {
  const w = { coopVoertuigParams: { id: 3, top: 50, accel: 9, brake: 20, turn: 2, len: 4.6, bus: 0 } };
  assert.equal(V.modelVoorVoertuig(w, { id: 3, len: 4.6 }).tune.top, 50);
  assert.equal(V.modelVoorVoertuig(w, { id: 4, len: 4.6 }).tune, null);
  V.wisVoertuigVoorspelling(w); assert.equal(w.coopVoertuigParams, null, 'het einde van de sessie wist ze');
});
// de bus van een lijndienst (flavour.js) en de midibus (trafficfleet.js MIDIBUS_MODEL), als letterlijke waarden: die modules laden meer dan deze test nodig heeft
const BUS = { name: 'bus', len: 12, wid: 2.5, maxSpeed: 22, accel: 4, brake: 11, turnRate: 1.0 };
const MIDIBUS = { name: 'midibus', len: 8.4, wid: 2.3, maxSpeed: 20, accel: 5, brake: 12, turnRate: 1.3 };
const RIJTUIGEN = [['hatch', modelVan('hatch')], ['bestelbus', modelVan('van')], [`snelste model (${SNEL.name})`, SNEL], ['bus', BUS], ['midibus', MIDIBUS]];
for (const [naam, model] of RIJTUIGEN) {
  for (const lat of [0.04, 0.08, 0.15]) {
    t(`${naam}, ${Math.round(lat * 1000)} ms: met de echte waarden blijft de tekening begrensd en beter dan de kale stand`, () => {
      for (const invoerAt of [gas, bocht]) {
        const m = sim({ model, lat, invoerAt });
        const grens = Math.max(3, m.top * lat * 1.5); // nooit verder dan anderhalf keer de afstand die de vertraging zelf kost, en minstens 3 m
        assert.ok(m.maxFout < grens, `afwijking ${m.maxFout.toFixed(2)} m (grens ${grens.toFixed(2)})`);
        assert.ok(m.maxFout < m.maxKaal, `voorspeld ${m.maxFout.toFixed(2)} m tegen kaal ${m.maxKaal.toFixed(2)} m`);
        if (process.argv.includes('--meet')) console.log(`    ${invoerAt === gas ? 'rechtdoor' : 'bocht'}: ${m.maxFout.toFixed(2)} m (kaal ${m.maxKaal.toFixed(2)} m, top ${m.top.toFixed(1)} m/s)`);
      }
    });
  }
}
t('een snelle afgestelde auto: met de echte waarden geen rubberband, zonder (de standaard van een gewone auto) wel een grotere afwijking', () => {
  const met = sim({ model: SNEL, invoerAt: gas, seconden: 10 });
  const zonder = sim({ model: SNEL, invoerAt: gas, seconden: 10, eigen: 'standaard' });
  assert.ok(met.maxFout <= zonder.maxFout + 1e-6, `met ${met.maxFout.toFixed(2)} m, zonder ${zonder.maxFout.toFixed(2)} m`);
});
console.log(fails ? `multiplayervoorspel_params_test: ${fails} van ${n} FOUT` : `multiplayervoorspel_params_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
