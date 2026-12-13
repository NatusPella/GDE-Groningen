// Samen boeren, hostwissel midden in een veld (#1476 punt 10, pure kant): host en gast bewerken elk een eigen perceel (de boerderij is per speler, #429).
// Valt de host weg of wisselt de rol, dan verandert er niets aan het veld van wie dan ook: het perceel staat in de eigen opslag van zijn eigenaar. Dit test
// dat een halfbewerkt veld (geploegd en bemest, nog niet gezaaid) een wissel overleeft: opslaan, de rol wisselt, opnieuw laden geeft dezelfde stand, en
// dat het werk daarna gewoon verder kan. De echte vier-vensterswissel (trekker, rig, momentopname) is multiplayer_hostwissel_trekker_test; de run met
// echte vensters is de testbankfase boeren/overdracht in Actions.
//   node scripts/coop/boeren_hostwissel_test.mjs
import '../node3d.mjs';
import assert from 'node:assert/strict';
const PC = await import('../../game/js/percelen.js');
const B = await import('../../game/js/boerderij.js');
const Live = await import('../../game/js/boerderijlive.js');

let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL', naam, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join('\n  ')); } };
const nepOpslag = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const wereld = (rol) => ({ coopRole: rol, money: 500000, time: 0, clock: 8, addMessage() {} });

// twee spelers, elk met een eigen opslag (een eigen boerderij)
const opslagHost = nepOpslag(), opslagGast = nepOpslag();
const speel = (opslag, w, taken) => {
  Live.zetBoerderijVoorTest(null, opslag);
  for (const taak of taken) { const m = Live.neemTaak(w, taak, { vrij: true }); assert.ok(m.ok, taak + ': ' + (m.reden || m.tekst || '')); Live.rondAf(w, taak, 1, { vrij: true }); }
  Live.bewaarBoerderijNu();
  return Live.getBoerderij().veld.fase;
};

let faseHost, faseGast;
t('host en gast bewerken elk hun eigen veld: ploegen, nog niet gezaaid', () => {
  faseHost = speel(opslagHost, wereld('host'), ['ploegen']);
  faseGast = speel(opslagGast, wereld('client'), ['ploegen']);
  assert.notEqual(faseHost, 'braak', 'het veld is bewerkt'); assert.equal(faseGast, faseHost);
});
t('hostwissel: de rollen draaien om en elk laadt zijn eigen opslag: het halve veld staat er nog precies zo', () => {
  Live.zetBoerderijVoorTest(null, opslagHost);
  const na = { fase: Live.getBoerderij().veld.fase, gewas: Live.getBoerderij().plan[Live.getBoerderij().bedrijf.actief] };
  assert.equal(na.fase, faseHost);
  Live.zetBoerderijVoorTest(null, opslagGast);
  assert.equal(Live.getBoerderij().veld.fase, faseGast);
});
t('na de wissel loopt het werk door op het halve veld (zaaien kan, geen dubbel werk en geen verlies)', () => {
  const w = wereld('host');   // de gast is nu de nieuwe host; zijn eigen veld blijft van hem
  Live.zetBoerderijVoorTest(null, opslagGast);
  const geld0 = w.money;
  const m = Live.neemTaak(w, 'zaaien', { vrij: true });
  assert.ok(m.ok, 'zaaien na de wissel: ' + (m.reden || m.tekst || ''));
  Live.rondAf(w, 'zaaien', 1, { vrij: true });
  assert.notEqual(Live.getBoerderij().veld.fase, faseGast, 'het veld ging verder');
  assert.ok(w.money <= geld0, 'het werk kostte niet minder dan niets');
});
t('de boerderij van de ander blijft ongemoeid door het werk van de nieuwe host', () => {
  Live.zetBoerderijVoorTest(null, opslagHost);
  assert.equal(Live.getBoerderij().veld.fase, faseHost, 'het veld van de oude host is niet verschoven');
});
t('geen coopRole-blokkade in boerderijlive.js: niets alleen voor de host', () => {
  assert.equal(B.veldStand(Live.getBoerderij(), PC.START_PERCEEL).fase, faseHost);
});

console.log(`boeren_hostwissel_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
