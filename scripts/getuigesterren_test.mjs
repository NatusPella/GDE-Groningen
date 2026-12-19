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

// 1. host (besluit eigenaar 19-12): één getuige en één schot geven niet meer dan één ster; pas een herhaling tilt hem naar twee
{
  const w = wereld([burger(120, 100)]);
  reportCrime(w, 'gunfire', { seen: false });
  ok(w.wanted === 1, 'een schot met één getuige blijft op één ster', `wanted=${w.wanted}`);
  w.time += 2; reportCrime(w, 'gunfire', { seen: false });
  ok(w.wanted === 1, 'een salvo binnen de herhalingstijd telt als één schot', `wanted=${w.wanted}`);
  w.time += C.HERHALING_S; reportCrime(w, 'gunfire', { seen: false });
  ok(w.wanted === 2, 'een herhaling na de herhalingstijd geeft twee sterren', `wanted=${w.wanted}`);
  ok(w.messages.some((m) => /tweede getuige/.test(m)), 'de reden staat op de kaart', JSON.stringify(w.messages));
  for (let t = 1; t < 5; t++) { w.time += 3; reportCrime(w, 'gunfire', { seen: false }); }
  ok(w.wanted === 2, 'doorschieten maakt er nooit meer dan twee van', `wanted=${w.wanted}`);
}
// 1b. meerdere getuigen van hetzelfde schot tillen de ster meteen
{
  const w = wereld([burger(120, 100), burger(118, 104)]);
  reportCrime(w, 'gunfire', { seen: false });
  ok(w.wanted === 2, 'twee getuigen van één schot: meteen twee sterren', `wanted=${w.wanted}`);
  const e = wereld([burger(120, 100), { ...burger(121, 100), isCop: true }]);
  reportCrime(e, 'gunfire', { seen: false });
  ok(e.wanted === 1, 'een agent telt niet als tweede getuige', `wanted=${e.wanted}`);
}
// 1c. een nieuwe episode: na het wegvallen van de sterren begint de herhalingstijd opnieuw
{
  const w = wereld([burger(120, 100)]);
  reportCrime(w, 'gunfire', { seen: false });
  w.time += 30; w.wanted = 0; C.tweedeGetuigeSter(w, 0, 'gunfire');
  ok(w.getuigeEerste[0] === undefined, 'zonder ster is de episode gewist');
  w.wanted = 1; w.time += 1;
  ok(C.tweedeGetuigeSter(w, 0, 'gunfire') === false, 'een nieuwe ster begint zonder herhaling', `wanted=${w.wanted}`);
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
  ok(C.tweedeGetuigeSter(w, 0, 'gunfire') === false, 'het eerste schot tijdens de ster geeft met één getuige niets');
  w.time += C.HERHALING_S;
  ok(C.tweedeGetuigeSter(w, 0, 'gunfire') === true, 'eerste keer (herhaling)');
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
  ok(C.tweedeGetuigeSter(w, 2, 'shot') === false, 'een gast met één getuige blijft eerst op één');
  w.time += C.HERHALING_S;
  ok(C.tweedeGetuigeSter(w, 2, 'shot') === true && w.coopWanted[2] === 2 && w.wanted === 0, 'de gast krijgt twee, de host blijft op nul', JSON.stringify(w.coopWanted));
  ok(C.tweedeGetuigeSter(w, 2, 'shot') === false && w.coopWanted[2] === 2, 'niet meer dan twee');
  // de pauze van de gast is niet die van de host
  w.wanted = 1; w.player = { x: 205, y: 200 };
  C.tweedeGetuigeSter(w, 0, 'shot'); w.time += C.HERHALING_S;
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
