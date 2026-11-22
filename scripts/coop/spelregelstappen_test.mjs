// De testbankstappen tuning, radio, muggings, voetbal en interieur (suite 'alles', 22-11), zonder Electron: de stappen in scripts/coop/coop.page.js (allesstap) draaien
// voor host, gast en gast2 met een nepvenster (nep-wereld, echte modules waar dat kan), de keuring (spelregelstappen_check.mjs) moet nul fouten geven, een kapotte uitkomst
// moet de juiste fout geven, en de bedrading (het programma en de keuring in testbank.mjs) wordt tegen de bron gecontroleerd. De echte run met drie vensters is nog niet gedaan.
//   node scripts/coop/spelregelstappen_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { keurSpelregelStappen, keurTuning, keurRadio, keurMuggings, keurVoetbal, keurInterieur, SPELREGEL_STAPPEN } from './spelregelstappen_check.mjs';
import { building } from '../interior_fixtures.mjs';
import { mulberry32 } from '../../game/js/rng.js';

let n = 0, fails = 0;
const t = async (name, fn) => { n++; try { await fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join(' | ')); } };
const src = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const page = src('./coop.page.js'), bank = src('./testbank.mjs');

// de methode allesstap uit het paginascript halen en met een nepomgeving laten draaien
const a = page.indexOf('  async allesstap('), b = page.indexOf('  // de gast verlaat het spel via het menu');
assert.ok(a > 0 && b > a, 'allesstap in coop.page.js');
const maakStap = new Function('CFG', 'W', 'imp', 'sleep', 'key', 'log', 'bezitAlles', 'window', 'performance', `return { ${page.slice(a, b).replace(/,\s*$/, '')} };`);

const echt = async (f) => import('../../game/js/' + f + '.js');
const WD = await echt('multiplayerwedstrijd');
WD.registreerWedstrijd('voetbal', { naam: 'Voetbal Euroborg' });
const { b: pand } = building('woning', null, 9, 13, mulberry32(8));

// een nepvenster per speler: de echte modules voor wat puur is, een nepversie voor wat beeld en geluid nodig heeft
function venster(naam, { stuk = null } = {}) {
  const w = { money: 200, map: { buildingsNear: () => [JSON.parse(JSON.stringify(pand))] }, coopRoster: [{ slot: 0, avatar: { outfit: 'x' } }, { slot: 1 }], messages: [], addMessage() {}, ...(naam !== 'host' && stuk !== 'haak' ? { coopBezitVraag: () => ({ ok: true }) } : {}) };
  let zender = 'gmusic', aan = false;
  const R = {
    channelStatuses: () => [{ id: 'gmusic', status: 'open' }, { id: 'nachtstreek', status: 'open' }, { id: 'wierde', status: 'open' }, { id: 'ruis', status: 'hidden' }],
    selectChannel: (id) => { zender = id; aan = true; if (stuk === 'radiolek' && naam === 'gast2') zender = 'wierde'; return true; }, currentChannel: () => zender, radioIsOn: () => aan, setRadio: (v) => { aan = v; },
  };
  const mod = { radio: R, voetbal: { guestRatingsText: () => (naam === 'gast' ? '1.00ffffffff' : '') } };
  const imp = async (f) => (mod[f] ? mod[f] : echt(f));
  const logs = [];
  const log = (type, data) => logs.push({ type, ...data });
  const win = { __muggings: { mug: () => { if (stuk === 'muggings' && naam === 'gast') return true; if (naam === 'gast') { w.money -= 40; return true; } return false; }, state: () => ({ guestSpot: naam === 'gast' ? { x: 1, y: 2 } : null }) } };
  if (stuk === 'muggings' && naam === 'host') win.__muggings.mug = () => false;
  const CFG = { role: naam === 'host' ? 'host' : 'gast', name: naam };
  const methoden = maakStap(CFG, () => w, imp, () => Promise.resolve(), () => {}, log, async () => ({}), win, { now: () => 0 });
  return { w, logs, run: async (stap, wie = 'gast') => { await methoden.allesstap({ stap, wie, s: 1 }); return logs.filter((l) => l.type === 'alles-' + stap).pop() || null; } };
}

async function ronde(stuk = null) {
  const V = { host: venster('host', { stuk }), gast: venster('gast', { stuk }), gast2: venster('gast2', { stuk }) };
  const L = {};
  for (const stap of SPELREGEL_STAPPEN) { L[stap] = {}; for (const [naam, v] of Object.entries(V)) L[stap][naam] = await v.run(stap); }
  return L;
}

await t('een goede run: elke stap logt iets in elk venster en de keuring geeft nul fouten', async () => {
  const L = await ronde();
  for (const stap of SPELREGEL_STAPPEN) for (const naam of ['host', 'gast', 'gast2']) { assert.ok(L[stap][naam], `${stap}: ${naam} logde niets`); assert.ok(!L[stap][naam].fout, `${stap}: ${naam} fout ${L[stap][naam].fout}`); }
  assert.deepEqual(keurSpelregelStappen(L), [], JSON.stringify(keurSpelregelStappen(L)));
  assert.equal(L.radio.host.na, 'wierde'); assert.equal(L.radio.gast.na, 'nachtstreek'); assert.equal(L.radio.gast2.na, 'gmusic', 'gast2 koos niets');
  assert.ok(L.muggings.gast.na < L.muggings.gast.voor && L.muggings.host.na === L.muggings.host.voor);
  assert.equal(L.interieur.host.gebouwen.length, 1); assert.equal(L.interieur.host.gebouwen[0].hash, L.interieur.gast.gebouwen[0].hash);
  assert.equal(L.voetbal.gast.blokGeldig, true); assert.equal(L.voetbal.host.blok, '');
});

await t('een kapotte run wordt gezien: de haak om een voertuig te bezorgen ontbreekt, de zender lekt, een beroving raakt de host, een kamer verschilt', async () => {
  let L = await ronde('haak');
  assert.ok(keurTuning(L.tuning).some((m) => /gast.*geen haak/.test(m)), keurTuning(L.tuning).join('|'));
  const lek = { host: { rol: 'host', gekozen: true, eerder: 'wierde', na: 'nachtstreek', geenRadioInLijst: true, volgt: true }, gast: { rol: 'gast', gekozen: true, eerder: 'nachtstreek', na: 'nachtstreek', geenRadioInLijst: false, volgt: true } };
  const m = keurRadio(lek).join(' | ');
  assert.ok(/host kreeg een andere zender dan hij koos/.test(m) && /host koos wierde maar speelt nachtstreek/.test(m) && /gast ziet een radio- of zenderveld/.test(m), m);
  const bero = { host: { beroofd: false, voor: 1000, na: 960 }, gast: { beroofd: true, voor: 200, na: 200, mug: true, plek: false }, gast2: { beroofd: false, voor: 100, na: 100 } };
  const mm = keurMuggings(bero).join(' | ');
  assert.ok(/host verloor geld/.test(mm) && /geld ging niet omlaag/.test(mm) && /nergens op de kaart/.test(mm), mm);
  assert.ok(keurMuggings({ gast: { beroofd: true, voor: 500, na: 500, mug: false } }).some((x) => /kon niet beroofd worden/.test(x)));
  assert.deepEqual(keurMuggings({ gast: { beroofd: true, voor: 20, na: 20, mug: false } }), [], 'met te weinig geld kan niemand beroofd worden');
  assert.ok(keurVoetbal({ host: { registreerd: false }, gast: { registreerd: true, blok: '<script>', blokGeldig: false } }).length === 2);
  const verschil = keurInterieur({ host: { gebouwen: [{ seed: 7, ok: true, hash: 'aa' }] }, gast: { gebouwen: [{ seed: 7, ok: true, hash: 'bb' }] } });
  assert.ok(/andere kamer/.test(verschil.join()), verschil.join());
  assert.ok(/geen enkel gebouw/.test(keurInterieur({ host: { gebouwen: [{ seed: 1, ok: true, hash: 'a' }] }, gast: { gebouwen: [{ seed: 2, ok: true, hash: 'a' }] } }).join()), 'zonder gedeeld gebouw zegt de vergelijking niets');
  const tun = keurTuning({ gast: { veld: 'tuning', behouden: { look: true, onderdeel: false }, onzinWeg: false, vraagHaak: true } }).join(' | ');
  assert.ok(/verloor de look-code/.test(tun) && /liet onzin in de tuning door/.test(tun), tun);
});

await t('een venster dat zich overslaat of een fout meldt telt niet mee, en een leeg logboek geeft geen fout van de keuring zelf', async () => {
  assert.deepEqual(keurSpelregelStappen({}), []);
  assert.deepEqual(keurSpelregelStappen({ tuning: { host: { skip: true }, gast: { fout: 'x' } } }), []);
});

await t('bedrading: elke stap staat in coop.page.js, in het programma van de suite alles en in de keuring van de testbank', async () => {
  for (const stap of SPELREGEL_STAPPEN) {
    assert.ok(new RegExp(`stap === '${stap}'`).test(page), `${stap}: de stap staat in coop.page.js`);
    assert.ok(new RegExp(`stap: '${stap}'`).test(bank), `${stap}: de stap staat in het programma van de testbank`);
  }
  assert.ok(bank.includes("from './spelregelstappen_check.mjs'") && bank.includes('keurSpelregelStappen(L)'), 'de testbank roept de keuring aan');
  assert.ok(/\['outfit', \.\.\.SPELREGEL_STAPPEN, 'bezit'\]/.test(bank), 'wie zich overslaat of faalt wordt gemeld');
  assert.ok(!/wacht op #1158/.test(page), 'de oude stap die op #1158 wachtte is vervangen');
  // de stappen leunen op echte haken in het spel
  const game = (f) => src('../../game/js/' + f);
  for (const [bestand, stuk] of [['multiplayerwedstrijd.js', 'export const WEDSTRIJDEN'], ['voetbal.js', 'export function guestRatingsText'], ['radio.js', 'export function selectChannel'], ['radio.js', 'export function channelStatuses'.replace('function ', 'const ')], ['muggings.js', 'window.__muggings'], ['interiorrules.js', 'export function planInterior'], ['interiorrules.js', 'export const interiorSeed'.replace('const ', 'function ')], ['coopbezit.js', 'export const TUNING_VELD'], ['multiplayergoal.js', 'export function occupancyOf'], ['radiochannels.js', 'export function channelForPlayer']]) {
    const g = game(bestand);
    assert.ok(g.includes(stuk) || g.includes(stuk.replace('function ', 'const ')), `${bestand}: ${stuk}`);
  }
  const blok = bank.slice(bank.indexOf('  alles: Object.fromEntries'), bank.indexOf('  touch:'));
  const opslag = blok.match(/\[(\d+), 'opslagcheck'/), laatste = Math.max(...[...blok.matchAll(/\[(\d+), 'allesstap'/g)].map((m) => +m[1]));
  assert.ok(opslag && +opslag[1] > laatste, 'de opslagcheck komt na de laatste stap van de suite alles');
  const volgorde2 = [...blok.matchAll(/\[(\d+), '(\w+)'/g)].map((m) => +m[1]);
  assert.deepEqual(volgorde2.slice(0, -1), [...volgorde2.slice(0, -1)].sort((p, q) => p - q), 'het programma van de suite alles staat op tijd');
});

console.log(fails ? `spelregelstappen_test: ${fails} van ${n} mislukt` : `spelregelstappen_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
