// Geldwagen (cashvan.js, S1 #1475 en #1296): de buit is €150 plus €100 per ster van wie hem pakt, hoogstens drie zakken per speler per
// speldag, geboekt als Misdaad. Samen spelen: de zak is voor wie er het eerst bij is; een gast krijgt hem in zijn eigen portemonnee
// (coopDeel met alleen zijn plek) en de ster van het oprapen is van hem. Puur: een nepwereld, geen netwerk (coopdeel_test dekt coopDeel).
//   node scripts/cashvan_buit_test.mjs
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REGISTER = new URL('./lib/threemock_register.mjs', import.meta.url).href;
if (!process.env.GDE_THREEMOCK) {
  const r = spawnSync(process.execPath, ['--import', REGISTER, fileURLToPath(import.meta.url)], { stdio: 'inherit', env: { ...process.env, GDE_THREEMOCK: '1' } });
  process.exit(r.status === null ? 1 : r.status);
}

const store = new Map();
const BLOCKED = new Set(['gde-save-v1', 'gde-settings', 'gde-prestaties-v1']);
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { if (BLOCKED.has(k)) throw new Error('test schrijft naar echte opslag: ' + k); store.set(k, String(v)); },
  removeItem: (k) => { store.delete(k); },
};

const assert = (await import('node:assert/strict')).default;
const { updateCashVan, cashVanLootDebug, resetCashVan } = await import('../game/js/cashvan.js');
const { cashVanLoot, CASHVAN_PER_DAY } = await import('../game/js/economy.js');
const F = await import('../game/js/finance.js');

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); console.log('ok   ' + naam); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + e.message.split('\n')[0]); } };

const wereld = (extra = {}) => {
  const w = {
    time: 10, wanted: 0, wantedDecayTimer: 0, money: 0, coopWanted: {}, pedestrians: [], vehicles: [], messages: [],
    player: { x: 0, y: 0 }, addMessage(m) { this.messages.push(m); }, cardSink() {}, betaald: [], ...extra,
  };
  w.coopDeel = (bedrag, info) => { w.betaald.push({ bedrag, slots: info && info.slots }); return 1; };
  return w;
};
const wagen = (id, x, y, extra = {}) => ({ id, isCashVan: true, wrecked: true, x, y, wreckedByPlayer: true, ...extra });
const nieuweDag = () => { F.applyFinanceSave(null, 0); const l = F.getLedger(); F.syncLedger(l, 0, 10); };
const stap = (w) => { try { updateCashVan(0.016, w); } catch (e) { if (!/document|window|DOM/i.test(e.message)) throw e; } };

t('de host pakt de zak: €150 plus €100 per ster, geboekt als Misdaad', () => {
  resetCashVan(); nieuweDag();
  const w = wereld({ vehicles: [wagen(1, 100, 0)] });
  stap(w); // de wagen ligt open: er ligt een zak
  assert.equal(cashVanLootDebug().length, 1);
  w.player.x = 100; w.wanted = 2; const voor = w.money;
  stap(w);
  assert.equal(cashVanLootDebug().length, 0, 'de zak is opgeraapt');
  const sterren = w.wanted; // het oprapen zelf kan een ster geven; de buit telt de sterren daarna
  assert.equal(w.money - voor, cashVanLoot(sterren));
  F.syncLedger(F.getLedger(), w.money, 10);
  assert.ok((F.getLedger().total.in.Misdaad || 0) > 0, 'het kasboek boekt de buit onder Misdaad');
});

t('een gast is er het eerst bij: de buit gaat naar zijn plek, niet naar de host, en de ster van het oprapen is van hem', () => {
  resetCashVan(); nieuweDag();
  const gast = { slot: 2, x: 300, y: 0 };
  const w = wereld({ vehicles: [wagen(2, 300, 0, { wreckedByPlayer: false, wreckedByGast: 2 })], coopPartners: [gast] });
  stap(w);
  const host0 = w.money, gastSter0 = w.coopWanted[2] | 0;
  stap(w);
  assert.equal(w.money, host0, 'de host krijgt niets');
  assert.equal(w.betaald.length, 1);
  assert.deepEqual(w.betaald[0].slots, [2], 'alleen de plek van de gast');
  assert.equal(w.betaald[0].bedrag, cashVanLoot(w.coopWanted[2] | 0), 'de buit volgt de sterren van de gast');
  assert.ok((w.coopWanted[2] | 0) >= gastSter0, 'de gast houdt of krijgt de ster');
  assert.equal(w.wanted | 0, 0, 'de host krijgt geen ster voor de zak van de gast');
});

t(`hoogstens ${CASHVAN_PER_DAY} zakken per speler per speldag; daarna blijft de zak liggen tot de volgende dag`, () => {
  resetCashVan(); nieuweDag();
  const w = wereld();
  for (let i = 0; i < CASHVAN_PER_DAY; i++) {
    w.vehicles = [wagen(10 + i, 50, 0)]; stap(w); w.player.x = 50; stap(w); w.player.x = 0;
  }
  const na3 = w.money;
  w.vehicles = [wagen(20, 50, 0)]; stap(w); w.player.x = 50; stap(w);
  assert.equal(w.money, na3, 'de vierde zak levert niets op');
  assert.equal(cashVanLootDebug().length, 1, 'hij blijft liggen');
  assert.ok(w.messages.some((m) => /al 3 geldzakken/.test(m)), 'de speler hoort waarom');
  const l = F.getLedger(); l.speel += 300; F.syncLedger(l, w.money, 23); F.syncLedger(l, w.money, 1); // middernacht
  stap(w);
  assert.ok(w.money > na3, 'na middernacht mag het weer');
});

console.log(`cashvan_buit_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
