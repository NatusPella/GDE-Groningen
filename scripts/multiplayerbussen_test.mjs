// Samen spelen en live bussen (#922, ADR 0063): alleen de host vraagt de bron op; een gast ziet dezelfde bussen (de snapshot) en op
// zijn kaart dezelfde Live- en Rooster-bussen (het stukje MISC_BUSSEN in het EXTRA-bericht). Een gast zonder netwerk naar de bron
// mist niets; heeft de host geen bron, dan rijdt bij iedereen de eigen dienst. Plus: de uitzetter in de instellingen (gde-settings,
// standaard aan, een oud bestand zonder de sleutel valt op aan terug, een gekozen uit blijft uit). Puur, eigen opslag.
//   node scripts/multiplayerbussen_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SETTINGS_VERSION } from '../game/js/savemigrate.js';

const KEY = 'gde-settings';
const opslag = new Map();
globalThis.localStorage = {
  getItem: (k) => (k === KEY && opslag.has(k) ? opslag.get(k) : null),
  setItem: (k, v) => { if (k !== KEY) throw new Error(`test schreef naar ${k}`); opslag.set(k, String(v)); },
  removeItem: (k) => opslag.delete(k),
  clear: () => opslag.clear(),
};

const { verzamelBussen, codeerBussen, leesBussen, gastBussen, MAX_BUSSEN, BUS_RADIUS } = await import('../game/js/multiplayerbussen.js');
const X = await import('../game/js/coopextra.js');
const { MISC_BUSSEN, standBussen } = X;
const { prepareLine } = await import('../game/js/busroutes.js');
const V = await import('../game/js/vehicle/buspop.js');
const M = await import('../game/js/busmap.js');

let n = 0;
const ok = (c, naam) => { n++; assert.ok(c, naam); };

const lijn = prepareLine({ id: 445777, ref: '6', from: 'Delfzijl, Station', to: 'Haren, P+R Haren A28', pts: [[0, 0], [1500, 0]], stops: [] });
const ander = prepareLine({ id: 'zonder-nummer', ref: '9', pts: [[0, 50], [1500, 50]], stops: [] });
const bus = (id, x, extra = {}) => ({ id, isBus: true, x, y: 0, angle: 0, busRun: { line: lijn, dir: 1 }, ...extra });

// 1. de host verzamelt de bussen bij de gast: lijn, richting, live (de bron kent de echte bus nog), leeftijd
{
  const bron = { positie: (id) => (id === 'echt-1' ? { leeftijd: 14.4 } : null) };
  const world = { vehicles: [bus(1, 100, { liveId: 'echt-1' }), bus(2, 300, { busRun: { line: lijn, dir: -1 } }), bus(3, 200, { liveId: 'weg' }), bus(4, 5000), bus(5, 50, { wrecked: true }), bus(6, 60, { busRun: { line: ander, dir: 1 } }), { id: 7, x: 10, y: 0 }] };
  const l = verzamelBussen(world, [{ x: 0, y: 0 }], bron);
  ok(l.map((b) => b.id).join() === '1,3,2', `de bussen bij de gast, dichtstbij eerst, zonder wrak, verre bus of lijn zonder id: ${l.map((b) => b.id)}`);
  ok(l[0].live && Math.round(l[0].leeftijd) === 14 && l[0].lijn === 445777 && l[0].dir === 1, 'live bus met leeftijd en lijn');
  ok(!l[1].live, 'een bus waarvan de bron de echte bus niet meer kent: rooster');
  ok(l[2].dir === -1 && !l[2].live, 'richting terug');
  ok(verzamelBussen(world, [{ x: 0, y: 0 }], null).every((b) => !b.live), 'zonder bron (uit, fout): alles rooster');
  const veel = { vehicles: Array.from({ length: 20 }, (_, i) => bus(i + 1, i * 10)) };
  ok(verzamelBussen(veel, [{ x: 0, y: 0 }]).length === MAX_BUSSEN, 'begrensd');
  ok(verzamelBussen(world, [{ x: 4900, y: 0 }]).map((b) => b.id).join() === '4', 'meerdere gasten: rond elke gast');
  ok(BUS_RADIUS >= 700, 'de straal dekt de kaartlaag');
}

// 2. coderen en lezen
{
  const l = [{ id: 1, lijn: 445777, dir: 1, live: true, leeftijd: 14 }, { id: 65535, lijn: 0xfffffffe, dir: -1, live: false, leeftijd: 999 }];
  const b = codeerBussen(l);
  ok(b.length === 1 + 2 * 8, 'acht bytes per bus');
  const m = leesBussen(b);
  ok(m.get(1).lijn === 445777 && m.get(1).dir === 1 && m.get(1).live && m.get(1).leeftijd === 14, 'terug gelezen');
  ok(m.get(65535).dir === -1 && !m.get(65535).live && m.get(65535).leeftijd === 255, 'leeftijd begrensd');
  ok(leesBussen(new Uint8Array([3, 1])) === null && leesBussen(null) === null, 'een kapot stukje: null');
  ok(leesBussen(codeerBussen([])).size === 0, 'leeg');
}

// 3. in het EXTRA-bericht van de host, en terug bij de gast
{
  V.setLiveBussen({ positie: (id) => (id === 'echt-1' ? { leeftijd: 5 } : null) });
  const world = { vehicles: [bus(1, 100, { liveId: 'echt-1' })], props: [], animals: [], peds: [] };
  const bij = [{ x: 0, y: 0 }];
  const uit = X.verzamelExtra(world, bij, X.nieuwGeheugen(), {});
  const stuk = (uit.misc || []).find((s) => s.tag === MISC_BUSSEN);
  ok(stuk && leesBussen(stuk.data).get(1).live, 'de host stuurt de bussen mee');
  // over de draad (coderen en lezen zoals coopnet.js) naar de stand van de gast
  const stand = X.nieuweStand();
  X.pasExtraToe(stand, X.leesExtra(X.codeerExtra(uit, bij[0])), 10);
  ok(standBussen(stand, 11).get(1).live && standBussen(stand, 11).get(1).lijn === 445777, 'de gast leest het stukje');
  ok(standBussen(stand, 20).size === 0, 'te oud: weg (de host stuurt het niet meer)');
  V.setLiveBussen(null);
}

// 4. de kaart van de gast: dezelfde live bussen als de host, op de plek uit de snapshot
{
  V.setBusLines([lijn, ander]);
  const kaart = new Map([[1, { lijn: 445777, dir: 1, live: true, leeftijd: 12 }], [2, { lijn: 445777, dir: -1, live: false, leeftijd: 0 }], [3, { lijn: 999, dir: 1, live: true, leeftijd: 0 }]]);
  const voertuigen = [{ id: 1, x: 100, y: 0, angle: 0 }, { id: 2, x: 200, y: 0, angle: 3 }, { id: 3, x: 50, y: 0 }, { id: 4, x: 10, y: 0 }];
  const g = gastBussen(voertuigen, kaart, [lijn, ander], 0, 0);
  ok(g.length === 2 && g[0].line === lijn && g[0].live && g[1].dir === -1, 'alleen bussen met een bekende lijn');
  const gast = { coopRole: 'client', time: 11, player: { x: 0, y: 0 }, coopHost: { voertuigen }, coopExtra: { at: 10, misc: new Map([[MISC_BUSSEN, { at: 10, data: codeerBussen([{ id: 1, lijn: 445777, dir: 1, live: true, leeftijd: 12 }, { id: 2, lijn: 445777, dir: -1, live: false, leeftijd: 0 }]) }]]) } };
  const live = M.liveBusMarks(gast.player, 4, 900, gast);
  ok(live.length === 1 && live[0].soort === 'live' && /Lijn 6/.test(live[0].sub) && /richting Haren/.test(live[0].sub) && /Live bus/.test(live[0].sub), `de gast ziet de live bus van de host: ${live[0] && live[0].sub}`);
  ok(M.roosterBusMarks(gast, 3).length === 0, 'met live bussen geen rooster erbij (zoals bij de host)');
  // de host heeft geen bron (of geen live bus): de gast ziet het rooster van de host
  gast.coopExtra.misc.set(MISC_BUSSEN, { at: 10, data: codeerBussen([{ id: 2, lijn: 445777, dir: -1, live: false, leeftijd: 0 }]) });
  ok(M.liveBusMarks(gast.player, 4, 900, gast).length === 0, 'geen live bus');
  const r = M.roosterBusMarks(gast, 3);
  ok(r.length === 1 && /Rooster/.test(r[0].sub) && /richting Delfzijl/.test(r[0].sub), 'het rooster van de host, met de richting');
  // geen stukje (een oudere host): niets, geen fout
  gast.coopExtra = null;
  ok(M.liveBusMarks(gast.player, 4, 900, gast).length === 0 && M.roosterBusMarks(gast, 3).length === 0, 'zonder stukje: niets');
  V.setBusLines([]);
}

// 5. alleen de host vraagt op: de opvraag zit in de populatiebeurt van main.js (die een gast niet draait) en nergens anders
{
  const main = fs.readFileSync(new URL('../game/js/main.js', import.meta.url), 'utf8');
  ok((main.match(/busLive\.tick\(/g) || []).length === 1, 'één aanroep van de opvraag');
  const i = main.indexOf('busLive.tick(');
  ok(main.lastIndexOf("slot === 'bikes'", i) > main.lastIndexOf('function ', i) - 1 && main.slice(i - 400, i).includes('manageBikePopulation'), 'in de populatiebeurt van de host');
  for (const f of ['coopnet.js', 'coopextra.js', 'multiplayerbussen.js', 'busmap.js']) {
    const src = fs.readFileSync(new URL(`../game/js/${f}`, import.meta.url), 'utf8');
    ok(!/haalLiveBussen|maakBusLive|kiesFetch|gtfs\.ovapi/.test(src), `${f} vraagt de bron niet op`);
  }
}

// 6. de uitzetter: standaard aan, een oud bestand zonder de sleutel valt op aan terug, een gekozen uit blijft uit, in het menu Spel
{
  const laad = async () => import(`../game/js/settings.js?livebus=${Math.random()}`);
  opslag.clear();
  ok((await laad()).getSettings().liveBussen === true, 'standaard aan');
  opslag.set(KEY, JSON.stringify({ v: SETTINGS_VERSION, masterVolume: 0.4 }));
  let S = await laad();
  ok(S.getSettings().liveBussen === true && S.getSettings().masterVolume === 0.4, 'oud bestand zonder de sleutel: aan, de rest blijft');
  opslag.set(KEY, JSON.stringify({ v: SETTINGS_VERSION, liveBussen: false }));
  S = await laad();
  ok(S.getSettings().liveBussen === false, 'uit blijft uit');
  opslag.set(KEY, JSON.stringify({ v: 1, liveBussen: false }));
  S = await laad();
  ok(S.getSettings().liveBussen === false, 'ook na een migratie van een heel oud bestand');
  const regels = fs.readFileSync(new URL('../game/js/settingsrules.js', import.meta.url), 'utf8');
  ok(/spel: \[[^\]]*'liveBussen'/.test(regels), 'in de groep Spel');
  const menu = fs.readFileSync(new URL('../game/js/pausemenu.js', import.meta.url), 'utf8');
  ok(/toggle\('liveBussen', 'Live bussen'/.test(menu), 'een schakelaar in Instellingen');
}

console.log(`multiplayerbussen_test: ${n} ok`);
