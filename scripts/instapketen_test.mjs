// De instapketen (#1533): deurpunten per voertuigtype, fasen, afbreekregels bij wegrijden, geometrie (het lichaam blijft buiten de
// carrosserie tot de deur) en het EXTRA-bericht voor Samen spelen.
//   node scripts/instapketen_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as K from '../game/js/instapketen.js';
import { DEUR_DEFS, GEEN_DEUR } from '../game/js/vehicledoors.js';

let n = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { console.log('FAIL', naam, e && e.message); throw e; } };
const maten = { hatch: [3.8, 1.7], sedan: [4.3, 1.8], taxi: [4.3, 1.8], wagon: [4.5, 1.8], suv: [4.6, 1.9], sport: [4.1, 1.85], escort: [4.0, 1.8], police: [4.3, 1.8],
  van: [5.0, 2.0], cashvan: [5.0, 2.0], ambulance: [5.6, 2.1], truck: [7.5, 2.5], foodtruck: [5.2, 2.1], tractor: [4.3, 2.3], trekkerlimo: [5.6, 2.3],
  bus: [11.2, 2.55], midibus: [8.4, 2.5], tram: [14, 2.65], train: [20, 2.9] };
const voertuig = (name, extra = {}) => ({ x: 0, y: 0, angle: 0, speed: 0, model: { name, len: (maten[name] || [4, 1.8])[0], wid: (maten[name] || [4, 1.8])[1] }, ...extra });
const vlaggen = { bus: { isBus: true }, midibus: { isBus: true }, tram: { isTram: true }, train: { isTrain: true } };

// 1) elk model met deuren: loopdoel en deurpunt liggen buiten de carrosserie, de klink op de deur
for (const naam of Object.keys(DEUR_DEFS)) {
  for (const rol of ['bestuurder', 'bijrijder', 'achter']) {
    t(`${naam}/${rol}: punten buiten de carrosserie`, () => {
      const v = voertuig(naam, vlaggen[naam] || {});
      const p = K.instapPunten(v, rol);
      const half = v.model.wid / 2;
      assert.ok(Math.abs(p.approach.z) >= half + K.APPROACH_AFSTAND - 1e-9, 'approach ligt 0,6 m buiten');
      assert.ok(Math.abs(p.door.z) > half, 'deurpunt buiten het plaatwerk');
      assert.ok(Math.abs(p.approach.z) > Math.abs(p.door.z), 'je loopt van buiten naar de deur');
      assert.equal(Math.sign(p.approach.z), p.kant);
      assert.ok(Math.abs(p.approach.x) <= v.model.len / 2, 'naast de carrosserie, niet voor de neus');
      assert.ok(p.handle.y > 0.3 && p.handle.y < 3, 'klink op een zinnige hoogte');
    });
  }
}
// 2) voertuigen zonder deur: opstappen, rand of cabine; punten buiten het voertuig
for (const [naam, vl, soort] of [['bike', { isBike: true }, 'opstap'], ['scooter', { isScooter: true }, 'opstap'], ['boat', { isBoat: true }, 'rand'], ['heli', { isHeli: true }, 'cabine'], ['plane', { isPlane: true }, 'cabine'], ['quad', {}, 'opstap'], ['horse', { _mount: 'horse' }, 'opstap']]) {
  t(`${naam}: ${soort} zonder deurfase`, () => {
    const v = voertuig(naam, vl); v.model.wid = naam === 'plane' ? 8 : 1.0;
    assert.equal(K.instapSoort(v), soort);
    assert.equal(K.heeftDeurFase(v), false);
    const p = K.instapPunten(v, 'bestuurder');
    const half = v.isPlane ? K.PLANE_ROMP_HALF : v.model.wid / 2;
    assert.ok(Math.abs(p.approach.z) >= half + 0.5, `${naam}: loopdoel buiten het voertuig`);
    const k = K.bouwKeten({ naderT: 0.2, zitT: 0.4, deur: false });
    assert.ok(!k.fasen.some((f) => f.fase === 'deur-open' || f.fase === 'deur-dicht'), 'geen deurfasen');
  });
}
t('soorten: bus, tram en trein zijn een halte; vrachtwagen en trekker klimmen', () => {
  assert.equal(K.instapSoort(voertuig('bus', { isBus: true })), 'halte');
  assert.equal(K.instapSoort(voertuig('tram', { isTram: true })), 'halte');
  assert.equal(K.instapSoort(voertuig('train', { isTrain: true })), 'halte');
  assert.equal(K.instapSoort(voertuig('truck')), 'klim');
  assert.equal(K.instapSoort(voertuig('tractor')), 'klim');
  assert.equal(K.instapSoort(voertuig('sedan')), 'deur');
  assert.equal(K.heeftDeurFase(voertuig('bus', { isBus: true })), false, 'de busdeur is van de halte');
  assert.equal(K.heeftDeurFase(voertuig('sedan')), true);
  assert.equal(K.heeftDeurFase(voertuig('truck')), true);
});
t('elk geen-deur-model is gedekt (GEEN_DEUR)', () => assert.ok(GEEN_DEUR.every((m) => ['bike', 'scooter', 'quad', 'boat', 'heli', 'plane', 'kart', 'motorbike', 'horse'].includes(m))));

// 3) de keten: volgorde, aansluiting, duur
t('instappen: naderen, deur-open, instappen, zitten, deur-dicht; aaneengesloten', () => {
  const k = K.bouwKeten({ naderT: 0.3, zitT: 0.42, slideT: 0.18 });
  assert.deepEqual(k.fasen.map((f) => f.fase), [...K.FASEN_IN]);
  for (let i = 1; i < k.fasen.length; i++) assert.equal(k.fasen[i].van, k.fasen[i - 1].tot);
  assert.ok(Math.abs(k.duur - (0.3 + K.DEUR_OPEN_S + 0.42 + 0.18 + K.DEUR_DICHT_S)) < 1e-9);
  assert.equal(K.faseOp(k, 0), 'naderen');
  assert.equal(K.faseOp(k, 0.31), 'deur-open');
  assert.equal(K.faseOp(k, k.duur - 0.01), 'deur-dicht');
  assert.equal(K.faseOp(k, k.duur + 0.01), null);
});
t('uitstappen: deur-open, uitstappen, deur-dicht', () => {
  const k = K.bouwKeten({ uit: true, naderT: 0.2, zitT: 0.36 });
  assert.deepEqual(k.fasen.map((f) => f.fase), [...K.FASEN_UIT]);
});
t('de deur staat open van vlak voor aankomst tot hij dichtgaat', () => {
  const k = K.bouwKeten({ naderT: 0.3, zitT: 0.4 });
  assert.equal(K.deurOpenOp(k, 0), 0, 'bij het begin is hij dicht');
  assert.equal(K.deurOpenOp(k, 0.3), 1);
  const c = k.fasen.find((f) => f.fase === 'deur-dicht');
  assert.equal(K.deurOpenOp(k, c.van + 0.01), 1, 'gaat dicht in de laatste fase');
  assert.equal(K.deurOpenOp(k, k.duur - 0.001), 0);
  assert.equal(K.deurOpenOp(K.bouwKeten({ naderT: 0.3, deur: false }), 0.3), 0, 'zonder deurfase blijft hij dicht');
});
t('een keten blijft kort: onder twee seconden, ook met carjack en schuiven', () => assert.ok(K.bouwKeten({ naderT: 0.4, zitT: 0.55, slideT: 0.18, jack: true }).duur < 2));

// 4) afbreken bij wegrijden
t('stilstaand: geen onderbreking; wegrijden: vastgrijpen of vallen; nooit klippen', () => {
  const k = K.bouwKeten({ naderT: 0.3, zitT: 0.4 });
  assert.equal(K.onderbreking(k, 0.1, { speed: 0 }), null);
  assert.equal(K.onderbreking(k, 0.1, { speed: 2 }), 'vastgrijpen', 'rijdt langzaam');
  assert.equal(K.onderbreking(k, 0.1, { speed: 9 }), 'val', 'te hard om nog in te stappen');
  const zit = k.fasen.find((f) => f.fase === 'instappen');
  assert.equal(K.onderbreking(k, zit.van + 0.05, { speed: 9 }), 'vastgrijpen', 'al half binnen: vastgrijpen, niet vallen');
  const dicht = k.fasen.find((f) => f.fase === 'deur-dicht');
  assert.equal(K.onderbreking(k, dicht.van + 0.01, { speed: 9 }), null, 'zit en de deur gaat dicht');
  assert.equal(K.onderbreking(k, 0.1, { wrecked: true }), 'wrak');
  assert.equal(K.onderbreking(null, 0, { speed: 9 }), null);
  assert.equal(K.onderbreking(K.bouwKeten({ uit: true }), 0.05, { speed: 9 }), null, 'uitstappen heeft de snelheid al');
});
t('de bestuurder trekt pas op als zijn deur dicht is', () => {
  const k = K.bouwKeten({ naderT: 0.3, zitT: 0.4 });
  assert.equal(K.kanOptrekken(k, 0.1), false);
  assert.equal(K.kanOptrekken(k, k.fasen.find((f) => f.fase === 'instappen').van + 0.1), false);
  assert.equal(K.kanOptrekken(k, k.fasen.find((f) => f.fase === 'deur-dicht').van + 0.01), true);
  assert.equal(K.kanOptrekken(k, k.duur + 1), true);
  assert.equal(K.kanOptrekken(null, 0), true);
});

// 5) geometrie: in naderen en deur-open blijft het lichaam buiten de carrosserie (niet door de auto heen)
for (const naam of Object.keys(DEUR_DEFS)) {
  t(`${naam}: het lichaam blijft buiten de carrosserie tot het instapt`, () => {
    const v = voertuig(naam, vlaggen[naam] || {}), half = v.model.wid / 2, len = v.model.len;
    const p = K.instapPunten(v, 'bestuurder'), stoel = { x: p.door.x, z: -p.kant * 0.3 };
    for (const fase of ['naderen', 'deur-open']) for (let s = 0; s <= 10; s++) {
      const l = K.lichaamPunt(p, fase, s / 10, stoel);
      const binnen = Math.abs(l.z) < half && Math.abs(l.x) < len / 2;
      assert.ok(!binnen, `${naam} ${fase} ${s / 10}: (${l.x.toFixed(2)}, ${l.z.toFixed(2)}) zit in de carrosserie`);
    }
    const eind = K.lichaamPunt(p, 'instappen', 1, stoel);
    assert.ok(Math.abs(eind.z) <= half, 'na het instappen zit hij op zijn stoel');
  });
}

// 6) Samen spelen: het bericht
t('EXTRA-bericht: heen en terug, onbekende fase overgeslagen, rommel geweigerd', () => {
  const lijst = [{ id: 513, stoel: 1, uit: false, deur: 1, fase: 'deur-open', p: 0.5 }, { id: 7, stoel: 0, uit: true, deur: null, fase: 'uitstappen', p: 1 }];
  const b = K.codeerInstappers(lijst);
  assert.equal(b.length, 1 + 2 * 6);
  const r = K.leesInstappers(b);
  assert.equal(r.length, 2);
  assert.equal(r[0].id, 513); assert.equal(r[0].stoel, 1); assert.equal(r[0].deur, 1); assert.equal(r[0].fase, 'deur-open'); assert.ok(Math.abs(r[0].p - 0.5) < 0.01);
  assert.equal(r[1].uit, true); assert.equal(r[1].deur, null); assert.equal(r[1].fase, 'uitstappen');
  const vreemd = Uint8Array.from(b); vreemd[1 + 4] = 99;
  assert.equal(K.leesInstappers(vreemd).length, 1, 'een nieuwere fase van een nieuwere host wordt overgeslagen');
  assert.equal(K.leesInstappers(Uint8Array.of(3, 1)), null);
  assert.equal(K.leesInstappers(null), null);
  assert.equal(K.codeerInstappers(new Array(20).fill({ id: 1, fase: 'zitten' })).length, 1 + K.MAX_INSTAPPERS * 6);
  assert.deepEqual(K.leesInstappers(K.codeerInstappers([])), []);
});
t('elke fase heeft een vaste plek in het bericht (append-only)', () => {
  assert.deepEqual(K.FASE_NAMEN.slice(0, 5), ['naderen', 'deur-open', 'instappen', 'zitten', 'deur-dicht']);
  for (const f of [...K.FASEN_IN, ...K.FASEN_UIT]) assert.ok(K.FASE_NAMEN.includes(f), f);
});

// 7) host -> gast: de lopende keten wordt een bericht en de gast houdt de juiste deur open
const CE = await import('../game/js/coopextra.js');
t('MISC_INSTAP: de host verzamelt, de gast leest en opent precies de deur van de instapper', () => {
  const v = { id: 12, model: { name: 'sedan', len: 4.3, wid: 1.8 } };
  const w = { instapFasen: [{ v, stoel: 1, uit: false, deur: 1, fase: 'deur-open', p: 0.4 }, { v: { model: {} }, fase: 'naderen' }, null] };
  const lijst = CE.verzamelInstappers(w);
  assert.equal(lijst.length, 1, 'een voertuig zonder vast id telt niet mee');
  const terug = CE.leesInstappers(CE.codeerInstappers(lijst));
  assert.equal(terug[0].fase, 'deur-open');
  const m = CE.instapDeurMasker(terug);
  assert.equal(m.get(lijst[0].id), 1 << 1, 'de deur met index 1 staat open');
  const naderen = CE.instapDeurMasker([{ id: 3, deur: 0, fase: 'naderen' }, { id: 3, deur: 0, fase: 'zitten' }]);
  assert.equal(naderen.size, 0, 'bij het naderen en zitten is de deur dicht');
  assert.equal(CE.instapDeurMasker([{ id: 3, deur: -1, fase: 'deur-open' }, { id: 4, deur: 9, fase: 'deur-open' }]).size, 0, 'geen deur of een deur buiten het masker');
  assert.deepEqual(CE.verzamelInstappers({}), []);
});
t('MISC_INSTAP heeft een eigen vaste tag achter MISC_DRESSING', () => assert.equal(CE.MISC_INSTAP, CE.MISC_DRESSING + 1));

t('een gast die instapt of uitstapt laat ook de deur zien (geen hostrecht)', () => {
  const v = { model: { name: 'sedan', len: 4.3, wid: 1.8 }, id: 'g1', x: 0, y: 0, doors: null };
  assert.equal(K.gastKetenFase(null, 0), null);
  const fasen = [0.05, 0.2, 0.4, 0.55].map((a) => K.gastKetenFase({ v, uit: false, t0: 10 }, 10 + a).fase);
  assert.deepEqual(fasen, ['deur-open', 'instappen', 'zitten', 'deur-dicht']);
  assert.equal(K.gastKetenFase({ v, uit: false, t0: 10 }, 10.7), null);
  assert.deepEqual([0.05, 0.3, 0.5].map((a) => K.gastKetenFase({ v, uit: true, t0: 0 }, a).fase), ['deur-open', 'uitstappen', 'deur-dicht']);
  const f = K.gastKetenFase({ v, uit: false, t0: 0 }, 0.05);
  assert.ok(f.p >= 0 && f.p <= 1 && f.deur >= 0);
});

t('een figuur die instapt loopt van de deur naar zijn stoel (zichtbaar voor medespelers)', () => {
  const ap = { x: 0.4, z: -1.5 }, eind = { x: 0.2, y: 0.5, z: -0.4 };
  assert.deepEqual(K.instapStandLokaal('naderen', 0, ap, eind), { x: 0.4, y: 0, z: -1.5 });
  assert.deepEqual(K.instapStandLokaal('deur-open', 0.5, ap, eind), { x: 0.4, y: 0, z: -1.5 });
  const m = K.instapStandLokaal('instappen', 0.5, ap, eind);
  assert.ok(m.z > -1.5 && m.z < -0.4 && m.y > 0 && m.y < 0.5);
  const e1 = K.instapStandLokaal('instappen', 1, ap, eind);
  assert.ok(Math.abs(e1.x - eind.x) < 1e-9 && Math.abs(e1.y - eind.y) < 1e-9 && Math.abs(e1.z - eind.z) < 1e-9);
  assert.equal(K.instapStandLokaal('zitten', 0, ap, eind), null);
  assert.equal(K.instapStandLokaal('uitstappen', 0, ap, eind), null);
  assert.equal(K.instapStandLokaal('instappen', 0, null, eind), null);
});


// wachten op de instapper (#1533): het voertuig staat vast zolang de keten loopt en komt daarna vanzelf vrij
t('een voertuig wacht zolang een instapper bezig is en is daarna vrij', () => {
  const v = {};
  assert.equal(K.instapVast(v, 1000), false, 'zonder keten is niets vast');
  K.houdVast(v, 1000);
  assert.equal(K.instapVast(v, 1100), true, 'tijdens de keten staat hij vast');
  assert.equal(K.instapVast(v, 1000 + K.INSTAP_HOUD_MS + 1), false, 'zonder verlenging valt de wacht weg: de keten is klaar of afgebroken');
  assert.equal(K.instapVast(null), false);
  const keten = K.bouwKeten({ naderT: 0.3, zitT: 0.3, deur: true });
  assert.equal(K.kanOptrekken(keten, 0.05), false, 'midden in de keten kan hij niet optrekken');
  assert.equal(K.kanOptrekken(keten, keten.duur + 1), true, 'na de keten wel');
});
t('de speler en het verkeer lezen die wacht', () => {
  const lees = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
  assert.ok(/instapVast\(v\)/.test(lees('player.js')), 'de speler trekt niet op voor de deur dicht is');
  assert.ok(/instapVast\(v\)/.test(lees('vehicle/traffic.js')), 'het verkeer wacht op een instapper');
  assert.ok(/houdVast\(a\.v\)/.test(lees('seating3d.js')), 'de keten houdt het voertuig vast');
});

t('gastInstapWacht: de gast trekt pas op als de deur dicht is (handrem per voertuig)', () => {
  const v = voertuig('sedan');
  const world = { time: 10, instapGasten: [{ v, uit: false, t0: 10 }] };
  assert.equal(K.gastInstapWacht(world, v), true, 'midden in de keten: vast');
  assert.equal(K.instapVast(v), true, 'de handrem staat');
  world.time = 10 + K.GAST_KETEN_S + 0.01;
  assert.equal(K.gastInstapWacht(world, v), false, 'deur dicht: hij mag rijden');
  assert.equal(K.instapVast(v), false, 'de wacht is meteen weg');
  const ander = voertuig('van');
  world.time = 10.1;
  assert.equal(K.gastInstapWacht(world, ander), false, 'een ander voertuig wacht niet');
  assert.equal(K.gastInstapWacht({ time: 1, instapGasten: [{ v, uit: true, t0: 1 }] }, v), false, 'uitstappen houdt niet vast');
  const lees = fs.readFileSync(new URL('../game/js/coopbestuur.js', import.meta.url), 'utf8');
  assert.ok(lees.includes("gastInstapWacht(world, v)"), 'bestuurTick roept de wacht aan');
});

console.log(`instapketen_test: ${n} controles ok`);
