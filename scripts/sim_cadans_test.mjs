// Test voor game/js/simcadence.js (#1760): determinisme, faseverdeling, tijdsprong en maximum aantal stappen. Puur, geen Electron.
import { createStepClock, createCadence, SIM_RATES } from '../game/js/simcadence.js';

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error('FOUT: ' + m); } };

// 1. klok: gelijke stappen, geen verlies, alpha binnen 0..1
{
  const c = createStepClock({ hz: 60 });
  let total = 0;
  for (let i = 0; i < 600; i++) { total += c.advance(1 / 144); ok(c.alpha >= 0 && c.alpha <= 1, 'alpha buiten 0..1'); }
  ok(Math.abs(total - Math.floor(600 / 144 * 60)) <= 1, `144 Hz: ${total} stappen in 4,17 s, verwacht ~250`);
  const c2 = createStepClock({ hz: 60 });
  let t2 = 0; for (let i = 0; i < 120; i++) t2 += c2.advance(1 / 60);
  ok(t2 === 120, `60 Hz: ${t2} stappen, verwacht 120`);
}

// 2. spiral of death: een grote dt levert hoogstens maxSteps en laat de rest vallen
{
  const c = createStepClock({ hz: 60, maxSteps: 5 });
  const n = c.advance(10);
  ok(n === 5 && c.dropped > 0, `tijdsprong: ${n} stappen, verwacht 5`);
  ok(c.advance(0) === 0, 'na de sprong geen inhaalslag');
  ok(c.advance(NaN) === 0 && c.advance(-1) === 0, 'NaN en negatieve dt geven geen stappen');
}

// 3. determinisme: dezelfde dt-reeks geeft dezelfde uitkomst, en over een lange tijd even veel runs bij 60 en 144 Hz
function runs(fps, seconds, table = SIM_RATES) {
  const cad = createCadence(table);
  const n = Object.keys(table).length;
  const count = Object.fromEntries(Object.keys(table).map((k) => [k, 0]));
  const time = { ...count };
  let maxDue = 0;
  for (let f = 0; f < fps * seconds; f++) {
    const o = cad.tick(1 / fps);
    let due = 0;
    for (const k in o) if (o[k] > 0) { count[k]++; time[k] += o[k]; due++; }
    maxDue = Math.max(maxDue, due);
  }
  return { count, time, maxDue, n };
}
{
  const a = runs(60, 20), b = runs(60, 20);
  ok(JSON.stringify(a) === JSON.stringify(b), 'niet deterministisch');
  const h = runs(144, 20);
  for (const [k, hz] of Object.entries(SIM_RATES)) {
    ok(Math.abs(a.count[k] - hz * 20) <= 2, `${k}: ${a.count[k]} runs in 20 s bij 60 fps, verwacht ${hz * 20}`);
    ok(Math.abs(h.count[k] - hz * 20) <= 2, `${k}: ${h.count[k]} runs in 20 s bij 144 fps, verwacht ${hz * 20}`);
    // de systemen krijgen samen de verstreken tijd: geen verloren speeltijd
    ok(Math.abs(a.time[k] - 20) < 0.3, `${k}: ontvangen tijd ${a.time[k].toFixed(3)} s, verwacht 20 s`);
    ok(Math.abs(h.time[k] - 20) < 0.3, `${k}: ontvangen tijd ${h.time[k].toFixed(3)} s bij 144 fps`);
  }
}

// 4. faseverdeling: de systemen vallen niet allemaal op hetzelfde beeld
{
  const r = runs(60, 20);
  const ideal = Object.values(SIM_RATES).reduce((s, hz) => s + hz / 60, 0); // gemiddeld aantal per beeld
  ok(r.maxDue <= 6, `hoogstens ${r.maxDue} systemen op één beeld, verwacht <= 6 (van ${r.n}; gemiddeld ${ideal.toFixed(2)})`);
  const same = Object.fromEntries(Object.keys(SIM_RATES).map((k) => [k, 10]));
  const worst = runs(60, 20, same).maxDue;
  ok(worst < Object.keys(same).length / 2, `gelijke rate: ${worst} van ${Object.keys(same).length} op één beeld, fasen zijn niet gespreid`);
}

// 5. pauze en tijdsprong: reset haalt niets in; dt 0 doet niets
{
  const cad = createCadence({ a: 10, b: 5 });
  for (let i = 0; i < 100; i++) cad.tick(1 / 60);
  cad.reset();
  let tot = 0;
  for (let i = 0; i < 6; i++) { const o = cad.tick(1 / 60); tot += o.a + o.b; }
  ok(tot <= 0.2, `na reset ${tot.toFixed(3)} s ontvangen in 0,1 s`);
  const z = cad.tick(0);
  ok(z.a === 0 && z.b === 0, 'dt 0 laat niets draaien');
  const big = cad.tick(30);
  ok(big.a <= 5 / 60 + 0.2 && big.b <= 5 / 60 + 0.2, 'tijdsprong levert een begrensde dt');
}

// 6. uitgeschakeld (?perfoff=cadans): elk beeld, met de beelddt, zoals voor de wijziging
{
  const cad = createCadence({ a: 5 }, { enabled: false });
  const o = cad.tick(0.016);
  ok(o.a === 0.016, 'uitgeschakeld geeft de beelddt');
  cad.enabled = true;
  let n = 0; for (let i = 0; i < 60; i++) if (cad.tick(1 / 60).a > 0) n++;
  ok(n >= 4 && n <= 6, `aan: ${n} runs in 1 s, verwacht 5`);
}

// 7. tabel: elke rate is positief en lager dan 60, geen dubbele namen
{
  const names = Object.keys(SIM_RATES);
  ok(new Set(names).size === names.length, 'dubbele systeemnaam');
  ok(names.every((k) => SIM_RATES[k] > 0 && SIM_RATES[k] < 60), 'rate buiten 0..60');
}

if (fails) { console.error(`${fails} fouten`); process.exit(1); }
console.log('sim_cadans_test: alles ok');
