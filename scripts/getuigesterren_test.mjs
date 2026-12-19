// #1680 / #1684 (besluit 0.72, aangescherpt 19-12): een schot met een getuige geeft maximaal 1 ster; de tweede komt pas bij herhaling
// of bij twee getuigen tegelijk, hooguit twee sterren, alleen bij een schot of een ontploffing, nooit bij diefstal of schade, per speler (coopgezocht.js tweedeGetuigeSter, bedraad in crime.js).
//   node scripts/getuigesterren_test.mjs
const BLOCKED = new Set(['gde-save-v1', 'gde-settings', 'gde-prestaties-v1']);
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { if (BLOCKED.has(k)) throw new Error('test schrijft naar echte opslag: ' + k); store.set(k, String(v)); },
  removeItem: (k) => { store.delete(k); },
};
const C = await import('../game/js/coopgezocht.js');
const { reportCrime } = await import('../game/js/crime.js');
let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };

const burger = (x, y) => ({ x, y, angle: 0, state: 'wander' });
function wereld(peds, wanted = 1) {
  const msgs = [];
  return { player: { x: 100, y: 100 }, time: 50, vehicles: [], pedestrians: peds, wanted, coopWanted: {}, messages: msgs, addMessage: (m) => msgs.push(m), stats: {} };
}

// 1. host: één getuige, eerste schot: het blijft bij één ster; herhaling na de pauze geeft de tweede; nooit meer dan twee
{
  const w = wereld([burger(120, 100)]);
  reportCrime(w, 'gunfire', { seen: false });
  ok(w.wanted === 1, 'één getuige, eerste schot: maximaal 1 ster', `wanted=${w.wanted}`);
  w.time += 5; reportCrime(w, 'gunfire', { seen: false });
  ok(w.wanted === 1, 'binnen de pauze telt een tweede schot nog niet als herhaling', `wanted=${w.wanted}`);
  w.time += C.TWEEDE_GETUIGE_PAUZE; reportCrime(w, 'gunfire', { seen: false });
  ok(w.wanted === 2, 'herhaling na de pauze: de tweede ster', `wanted=${w.wanted}`);
  ok(w.messages.some((m) => /getuige belde/.test(m)), 'de reden staat op de kaart', JSON.stringify(w.messages));
  for (let t = 1; t < 5; t++) { w.time += 25; reportCrime(w, 'gunfire', { seen: false }); }
  ok(w.wanted === 2, 'doorschieten maakt er nooit meer dan twee van', `wanted=${w.wanted}`);
}
// 1b. twee getuigen tegelijk geven direct de tweede ster
{
  const w = wereld([burger(120, 100), burger(110, 105)]);
  reportCrime(w, 'gunfire', { seen: false });
  ok(w.wanted === 2, 'twee getuigen tegelijk: de tweede ster', `wanted=${w.wanted}`);
}
// 1c. een herhaling te laat (buiten het venster) telt als een nieuwe eerste waarneming
{
  const w = wereld([burger(120, 100)]);
  reportCrime(w, 'gunfire', { seen: false });
  w.time += C.GETUIGE_HERHAAL_VENSTER + 5; reportCrime(w, 'gunfire', { seen: false });
  ok(w.wanted === 1, 'een schot na het venster is weer een eerste waarneming', `wanted=${w.wanted}`);
}
// 1d. zonder ster en met één burger als getuige: hoeveel er ook geschoten wordt in een korte tijd, het blijft bij 1 ster
{
  const w = wereld([burger(110, 100)], 0);
  for (let t = 0; t < 12; t++) { w.time += 1.6; reportCrime(w, 'gunfire', { seen: false, severity: 200 }); }
  ok(w.wanted <= 1, 'een schot dat alleen een burger ziet: maximaal 1 ster', `wanted=${w.wanted}`);
}
// 2. nooit bij diefstal of schade
for (const kind of ['autoDiefstal', 'pedHit', 'copBump', 'overlast', 'cashVanLoot']) {
  const w = wereld([burger(110, 100)]);
  reportCrime(w, kind, { seen: false });
  ok(w.wanted === 1, `${kind}: geen tweede ster door een getuige`, `wanted=${w.wanted}`);
}
// 3. zonder ster is een getuige van een schot niet genoeg voor twee (de eerste ster blijft één: G40)
{
  const w = wereld([burger(110, 100)], 0);
  reportCrime(w, 'gunfire', { seen: false });
  ok(w.wanted === 0, 'zonder ster geeft de getuige hier niets (de eerste ster blijft aan pedestrians.js)', `wanted=${w.wanted}`);
}
// 4. de getuige moet het zien: te ver weg, een agent telt niet, een lijk ziet niets
{
  for (const [naam, ped] of [['te ver (60 m)', burger(160, 100)], ['een agent', { ...burger(105, 100), isCop: true }], ['een dode', { ...burger(105, 100), state: 'dead' }], ['een gevelde', { ...burger(105, 100), state: 'knockedDown' }]]) {
    const w = wereld([ped]);
    reportCrime(w, 'gunfire', { seen: false });
    ok(w.wanted === 1, `${naam} is geen getuige`, `wanted=${w.wanted}`);
  }
}
// 5. de pauze: na een telefoontje geen tweede binnen 20 s, ook niet als de ster er weer af is
{
  const w = wereld([burger(110, 100)]);
  w.pedestrians.push(burger(112, 100));
  ok(C.tweedeGetuigeSter(w, 0, 'gunfire') === true, 'eerste keer (twee getuigen)');
  w.wanted = 1; w.time += 5;
  ok(C.tweedeGetuigeSter(w, 0, 'gunfire') === false, 'binnen de pauze niet', `pauze=${C.TWEEDE_GETUIGE_PAUZE}`);
  w.time += C.TWEEDE_GETUIGE_PAUZE;
  ok(C.tweedeGetuigeSter(w, 0, 'gunfire') === true, 'na de pauze weer (twee getuigen)');
}
// 6. per speler: een gast met een ster krijgt de tweede, de host niet
{
  const w = wereld([burger(210, 200)], 0);
  w.coopWanted = { 2: 1 };
  w.coopWantedMeld = () => {};
  w.coopFigures = { 2: { slot: 2, x: 200, y: 200, vx: 0, vy: 0 } };
  ok(C.plekVan(w, 2) !== null, 'de gast heeft een plek');
  w.pedestrians.push(burger(205, 205)); // twee getuigen tegelijk
  ok(C.tweedeGetuigeSter(w, 2, 'shot') === true && w.coopWanted[2] === 2 && w.wanted === 0, 'de gast krijgt twee, de host blijft op nul', JSON.stringify(w.coopWanted));
  ok(C.tweedeGetuigeSter(w, 2, 'shot') === false && w.coopWanted[2] === 2, 'niet meer dan twee');
  // de pauze van de gast is niet die van de host
  w.wanted = 1; w.player = { x: 205, y: 200 };
  ok(C.tweedeGetuigeSter(w, 0, 'shot') === true && w.wanted === 2, 'de host heeft zijn eigen pauze');
}
// 7. de dader met voertuig-slot: reportCrime stuurt dader>0 naar de gast, niet naar de host
{
  const w = wereld([burger(110, 100)], 1);
  reportCrime(w, 'gunfire', { seen: false, dader: 3 });
  ok(w.wanted === 1, 'een schot van een gast raakt het niveau van de host niet', `wanted=${w.wanted}`);
}
console.log(`getuigesterren_test: ${n - bad}/${n}`);
process.exit(bad ? 1 : 0);
