// Hertest (#1668): gedrag van twee gesloten bugs waarvan geen test het nummer noemde.
// #782: een klokverschil tussen host en gast blokkeert het aansluiten niet.
// #763: een kapotte decoder-worker wordt niet eindeloos herstart; een pack buiten de index laat niemand wachten.
import assert from 'node:assert/strict';
import { JOIN, maakNonce, maakPostvak, leesPostvak } from '../game/js/net/joingate.js';
import { codeer, decodeer } from '../game/js/net/serverlijst.js';
import { maakSleutelpaar, sleutelTekst } from '../game/js/net/sigcrypto.js';
import { TileStore, makeWorkerDecoder } from '../game/js/tilestore.js';

let n = 0;
const t = async (naam, f) => { await f(); n++; console.log(`ok ${naam}`); };
const rust = (ms) => new Promise((r) => setTimeout(r, ms));

const hostKey = await sleutelTekst(await maakSleutelpaar());
const MIN = 60000;
const T0 = 1800000000000;

await t('#782: vijf minuten klokverschil mag, in beide richtingen', () => {
  const nonce = maakNonce();
  const vak = maakPostvak(new Map([[nonce, { blob: 'abc', t: T0 }]]), T0, hostKey);
  const regel = codeer({ naam: 'Zomeravond', spelers: 2, max: 4, versie: '0.46.0', id: 'abcd1234ef', hostKey, nu: T0 });
  for (const scheef of [5 * MIN, -5 * MIN]) {
    const post = leesPostvak(vak, T0 + scheef);
    assert.equal(post.ok, true);
    assert.equal(Object.keys(post.a).length, 1, 'het antwoord zelf telt ook mee');
    assert.equal(decodeer(regel, T0 + scheef).ok, true);
  }
  // heel oud blijft geweigerd
  assert.equal(leesPostvak(vak, T0 + 30 * MIN).reason, 'tijd');
  assert.equal(decodeer(regel, T0 + 30 * MIN).reason, 'tijd');
  assert.ok(JOIN.scheef < 30 * MIN);
});

await t('#763: een worker die niet laadt wordt hoogstens drie keer vervangen', async () => {
  const oud = globalThis.Worker, warn = console.warn;
  let gemaakt = 0;
  globalThis.Worker = class {
    constructor() { gemaakt++; setTimeout(() => this.onerror && this.onerror({ message: '404' }), 1); }
    postMessage() {}
    terminate() {}
  };
  console.warn = () => {};
  try {
    const decode = makeWorkerDecoder('kapot.js', 1, null, { timeoutMs: 500, fallback: async () => ({}) });
    await rust(150);
    assert.equal(gemaakt, 4, 'de eerste plus drie herstarts');
    decode.terminate();
  } finally { globalThis.Worker = oud; console.warn = warn; }
});

await t('#763: een pack dat niet in de index staat: alle wachters krijgen antwoord', async () => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    const store = new TileStore({
      source: { read: async () => new Uint8Array(10), readAll: async () => new Uint8Array() },
      index: { packs: {}, tiles: { k: { i: 0, j: 0, pack: 'weg', off: 0, len: 10, raw: 1 } } },
      decode: async () => ({}),
    });
    const klaar = Promise.allSettled([store.request('k'), store.request('k')]);
    const uit = await Promise.race([klaar, rust(1000).then(() => 'hangt')]);
    assert.notEqual(uit, 'hangt');
    for (const u of uit) assert.match(String(u.reason && u.reason.message), /tegelpakket ontbreekt/);
  } finally { console.warn = warn; }
});

console.log(`hertest_klok_tegels_test: ${n}/${n} ok`);
process.exit(0);
