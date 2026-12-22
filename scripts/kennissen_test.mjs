// #1618: standen van kennissen (kennissen.js): een terugkerend gezicht, namen en een reactie op jouw staat, met bekenden.js als teller.
//   node scripts/kennissen_test.mjs
import assert from 'node:assert/strict';
import { standVan, STANDEN, GRENZEN, kenNaam, kennisContext, opvallend, kennisReactie, groetKans, zwaaitTerug, sorryKorting, groepsGroet, GROEP_LIJNEN, GROEP_ALLEMAAL } from '../game/js/kennissen.js';
import { KENNEN_VAST, KENNEN_GOED, emptyBekenden, noteMet, metCount } from '../game/js/bekenden.js';

let n = 0;
const t = (naam, fn) => { fn(); n++; console.log('ok  ' + naam); };
const res = { id: 4, name: 'Lotte', arche: 'student', label: 'student' };
const ctx = (o = {}) => ({ sterren: 0, gezondheid: 100, geld: 100, uur: 14, nat: 0, naam: 'Tammo', ...o });

t('de standen volgen het aantal dagen en sluiten aan op bekenden.js', () => {
  assert.deepEqual([...STANDEN], ['onbekend', 'gezicht', 'bekende', 'goede-bekende', 'vriend']);
  assert.equal(GRENZEN.bekende, KENNEN_VAST);
  assert.equal(GRENZEN['goede-bekende'], KENNEN_GOED);
  for (const [d, s] of [[0, 'onbekend'], [1, 'gezicht'], [2, 'gezicht'], [3, 'bekende'], [6, 'bekende'], [7, 'goede-bekende'], [14, 'goede-bekende'], [15, 'vriend'], [200, 'vriend'], [-3, 'onbekend'], [NaN, 'onbekend']]) assert.equal(standVan(d), s, String(d));
});
t('een terugkerend gezicht kent je naam nog niet, een bekende wel', () => {
  const g = kennisReactie(res, 1, ctx(), 0.9);
  assert.ok(!g.includes('Tammo') && /ken|zag|vaker|Moi/.test(g), g);
  assert.ok(kennisReactie(res, 4, ctx(), 0.9).includes('Tammo'));
  assert.equal(kenNaam(res), 'de student');
  assert.equal(kenNaam(null), 'die man of vrouw');
});
t('onbekend: eigen naam en werk, ook zonder spelersnaam', () => {
  assert.equal(kennisReactie(res, 0, ctx(), 0.5, 'Ik studeer hier.'), 'Moi! Lotte hier. Ik studeer hier.');
  assert.equal(kennisReactie(null, 5, ctx()), null);
});
t('wat hem opvalt: gezocht gaat voor gewond, nacht, nat en rijk', () => {
  assert.equal(opvallend(ctx({ sterren: 2, gezondheid: 10 })), 'gezocht');
  assert.equal(opvallend(ctx({ gezondheid: 10 })), 'gewond');
  assert.equal(opvallend(ctx({ uur: 2 })), 'nacht');
  assert.equal(opvallend(ctx({ uur: 23.5 })), 'nacht');
  assert.equal(opvallend(ctx({ nat: 0.8 })), 'nat');
  assert.equal(opvallend(ctx({ geld: 9000 })), 'rijk');
  assert.equal(opvallend(ctx()), null);
  assert.equal(opvallend(null), null);
});
t('een bekende reageert op je staat (met een lage worp), anders een gewone groet', () => {
  const regels = new Set();
  for (let r = 0; r < 1; r += 0.02) regels.add(kennisReactie(res, 5, ctx({ sterren: 1 }), r));
  assert.ok([...regels].some((l) => /politie|gezien|ken je niet/i.test(l)), [...regels].join(' | '));
  assert.ok([...regels].some((l) => /Moi|Dag|moi/.test(l)), 'ook gewone groeten');
});
t('elke stand en elke staat heeft regels, met de naam erin voor wie je bij naam kent, en zonder naam geen losse haakjes', () => {
  const staten = [{ sterren: 2 }, { gezondheid: 5 }, { uur: 1 }, { nat: 1 }, { geld: 9999 }, {}];
  for (const dagen of [1, 3, 7, 15]) for (const st of staten) for (let r = 0; r < 1; r += 0.05) {
    const m = kennisReactie(res, dagen, ctx(st), r);
    assert.ok(typeof m === 'string' && m.length > 3, `${dagen} ${JSON.stringify(st)}`);
    assert.ok(!m.includes('{') && !m.includes('}'), m);
    const zonder = kennisReactie(res, dagen, ctx({ ...st, naam: '' }), r);
    assert.ok(!zonder.includes('{') && !/\s,|,\s*[!?.]/.test(zonder), 'zonder naam: ' + zonder);
  }
});
t('geen echte merken of personen en altijd zomer in de regels', () => {
  const alles = new Set();
  for (const dagen of [1, 3, 7, 15]) for (const st of [{ sterren: 2 }, { gezondheid: 5 }, { uur: 1 }, { nat: 1 }, { geld: 9999 }, {}]) for (let r = 0; r < 1; r += 0.01) alles.add(kennisReactie(res, dagen, ctx(st), r));
  const tekst = [...alles].join(' ').toLowerCase();
  for (const slecht of ['sneeuw', 'winter', 'ijs', 'vorst', 'google', 'coca', 'albert']) assert.ok(!tekst.includes(slecht), slecht);
  assert.ok(alles.size >= 25, 'aantal verschillende regels ' + alles.size);
});
t('kennisContext leest de wereld en valt terug op standaardwaarden', () => {
  const c = kennisContext({ wanted: 3, health: 20, money: 12, dayNight: { hour: 1 }, weather: { wet: 0.9 } }, 'Tessa');
  assert.deepEqual(c, { sterren: 3, gezondheid: 20, geld: 12, uur: 1, nat: 0.9, naam: 'Tessa' });
  assert.deepEqual(kennisContext(null), { sterren: 0, gezondheid: 100, geld: 0, uur: 14, nat: 0, naam: '' });
});
t('bekenden groeten vaker en zwaaien terug; een gezochte speler maakt ze stiller', () => {
  let vorige = 0;
  for (const s of STANDEN) { const k = groetKans(s); assert.ok(k >= vorige); vorige = k; }
  assert.ok(groetKans('vriend', { sterren: 1 }) < groetKans('vriend', { sterren: 0 }));
  assert.equal(zwaaitTerug('vriend', 0.999), true);
  assert.equal(zwaaitTerug('onbekend', 0.9), false);
  assert.equal(zwaaitTerug('goede-bekende', 0.5), true);
});
t('de teller telt echt drie dagen voor een bekende (bekenden.js) en de stand volgt', () => {
  let s = emptyBekenden();
  s = noteMet(s, 'bewoner', 4, 10); s = noteMet(s, 'bewoner', 4, 10);
  assert.equal(standVan(metCount(s, 'bewoner', 4)), 'gezicht');
  s = noteMet(s, 'bewoner', 4, 11); s = noteMet(s, 'bewoner', 4, 12);
  assert.equal(standVan(metCount(s, 'bewoner', 4)), 'bekende');
});
t('bedrading: de bewoner reageert via kennisReactie in pedestrians.js', async () => {
  const { readFileSync } = await import('node:fs');
  assert.match(readFileSync(new URL('../game/js/pedestrians.js', import.meta.url), 'utf8'), /kennisReactie\(res, gezien, kennisContext\(world/);
});
t('een getuige die je kent vraagt minder bij sorry zeggen, een gezochte speler krijgt geen korting', () => {
  assert.equal(sorryKorting('onbekend'), 1);
  let vorige = 1;
  for (const st of STANDEN) { const k = sorryKorting(st); assert.ok(k <= vorige); vorige = k; }
  assert.equal(sorryKorting('vriend'), 0.25);
  assert.equal(sorryKorting('vriend', 2), 1);
  assert.equal(sorryKorting('bestaatniet'), 1);
});
t('een groepje groet samen: de beste kennis bepaalt de regel, een vreemdengroep zwijgt', () => {
  assert.equal(groepsGroet(['vriend'], 0.2), null);
  assert.equal(groepsGroet(['onbekend', 'onbekend'], 0.2), null);
  assert.equal(groepsGroet(['gezicht', 'onbekend', 'onbekend'], 0.2), GROEP_ALLEMAAL);
  assert.ok(GROEP_LIJNEN.vriend.includes(groepsGroet(['onbekend', 'vriend'], 0.2)));
  assert.ok(GROEP_LIJNEN.bekende.includes(groepsGroet(['bekende', 'gezicht', 'onbekend'], 0.99)));
  assert.equal(groepsGroet(null), null);
});
t('bedrading: de groetscan weegt groetKans mee', async () => {
  const { readFileSync } = await import('node:fs');
  assert.match(readFileSync(new URL('../game/js/pedestrians.js', import.meta.url), 'utf8'), /kennisGroetMul\(p, world\)/);
});
console.log(`kennissen: alle ${n} checks groen`);

// #1618: de bedrading: korting in het sorry-plan (ook voor een gast via zijn lijstje) en de groep.
import { kennisLijst, dagenUitLijst, groepRond } from '../game/js/kennissen.js';
import { sorryPlan, sorryFee } from '../game/js/praatterug.js';
import { sorryEvent, sorryHost } from '../game/js/multiplayersorry.js';
import { readFileSync } from 'node:fs';
{
  const eis = (c, m) => { if (!c) { console.log('FOUT', m); process.exitCode = 1; } };
  const call = { kind: 'x', ped: { x: 0, y: 0 } };
  const vol = sorryPlan(call, { x: 0, y: 0 }, 1e6, 0);
  eis(vol.fee === sorryFee('x'), 'zonder korting het volle bedrag');
  eis(sorryPlan(call, { x: 0, y: 0 }, 1e6, 0, 0.25).fee === Math.max(1, Math.round(sorryFee('x') * 0.25)), 'vriend betaalt een kwart');
  const lijst = kennisLijst([{ id: 'a' }, { id: 'b' }], (id) => (id === 'b' ? 16 : 0));
  eis(lijst.length === 1 && dagenUitLijst(lijst, 'b') === 16 && dagenUitLijst(lijst, 'a') === 0, 'lijstje van kennissen');
  eis(dagenUitLijst('kapot', 'a') === 0, 'kapot lijstje');
  let gezien = null;
  sorryHost({ time: 5 }, 1, sorryEvent(100, lijst), { lichaam: { x: 0, y: 0 }, stuur: () => {}, sust: (sp, g, st, kn) => { gezien = kn; return null; } });
  eis(gezien && gezien[0][0] === 'b', 'de gast stuurt zijn kennissen mee naar de host');
  eis(groepRond({ x: 0, y: 0 }, [{ x: 1, y: 0 }, { x: 9, y: 0 }, { x: 1, y: 1, state: 'flee' }]).length === 2, 'groep binnen bereik');
  const ped = readFileSync(new URL('../game/js/pedestrians.js', import.meta.url), 'utf8');
  eis(/groepsGroet\(groep/.test(ped) && /sorryKorting\(/.test(ped), 'aangesloten in pedestrians.js');
}
