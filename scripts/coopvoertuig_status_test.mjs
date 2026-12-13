// Samen spelen: de status van een voertuig in het register (coopstatus.js VOERTUIG) volgt uit de coöp-regel per model in
// vehicleregister.js (coopVoertuig: stoelen, passagiers, bestuur), zodat de twee niet weer uit elkaar lopen (G17, #1460; audit
// samen-spel, "Spreiding"). De afleiding: kan een gast minstens één model van die soort zelf besturen (bestuur 'gast'), dan werkt het;
// kan hij alleen meerijden (bestuur 'nee', wel een stoel of plek achterin), dan is het deels; anders nee. Een soort die bewust afwijkt,
// staat met reden in AFWIJKEND; die reden moet ook nog kloppen.
//   node scripts/coopvoertuig_status_test.mjs
import assert from 'node:assert/strict';
const { REGISTER, WERKT, DEELS, NEE, toelichtingVan } = await import('../game/js/coopstatus.js');
const { coopVoertuig, REGISTER_NAMEN } = await import('../game/js/vehicleregister.js');
const { BALLOON_CRAFT_MODEL } = await import('../game/js/vehicle_balloon.js');
const MB = await import('../game/js/multiplayerballon.js');

let n = 0, fout = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fout++; console.log('FAIL', naam, '\n  ', e.message); } };

// welke modellen (vehicle.js model.name) bij een soort van het register horen (coopworld.js voertuigSoort en gokUiterlijk)
const MODELLEN = {
  auto: ['hatch', 'sedan', 'wagon', 'suv', 'sport', 'cashvan', 'quad'],
  bakkie: ['van'],
  bus: ['bus', 'midibus'],
  vrachtwagen: ['truck'],
  politie: ['police'],
  taxi: ['taxi'],
  motor: ['motor'],
  scooter: ['scooter'],
  step: ['scooter'],       // de deelstep rijdt als scooter (vehicleregister.js winkel 'deelstep')
  fiets: ['bike'],
  boot: ['boat'],
  skutsje: ['boat'],       // een skûtsje is een boot met een eigen romp (boattypes.js)
  trekker: ['tractor', 'maaidorser', 'laadmachine'],
  trein: ['train'],
  heli: ['heli', 'plane'],
  ballon: [],              // de mand is geen registervoertuig (vehicle_balloon.js BALLOON_CRAFT_MODEL): zie AFWIJKEND
};
// Soorten die bewust anders staan dan de afleiding, met de reden en een controle dat die reden nog klopt.
const AFWIJKEND = {
  // een gast bestuurt de bus van een ander niet, maar in de buscoop (bijbaan lijn en bus, S4b #1481) heeft hij een eigen rol
  bus: { status: WERKT, reden: 'buscoop', klopt: () => REGISTER.bijbaan.bus === WERKT && REGISTER.bijbaan.lijn === WERKT },
  // #1565: de eigen politieauto van een speler bestuurt hij zelf (coopBezit); een dienstwagen niet (weigerReden: v.isPolice): dus deels
  politie: { status: DEELS, reden: 'eigen politieauto ja, dienstwagen nee', klopt: () => true },
  // G19: de ballonmand staat niet in vehicleregister.js; een gast stapt in als passagier (multiplayerballon.js), de brander blijft bij de opener
  ballon: { status: WERKT, reden: 'passagier in de mand die de brander meebedient (#1565)', klopt: () => !REGISTER_NAMEN.includes(BALLOON_CRAFT_MODEL.name) && typeof MB.ballonGebruik === 'function' && typeof MB.ballonBrander === 'function' },
};
// Nog open: het register wijkt af zonder geldige reden. De test meldt ze (geen fout) en faalt zodra de afwijking weg is, zodat de regel
// hier dan ook weg moet. Leeg sinds G17 (politie staat op deels, met TOELICHTING 'voertuig/politie').
const OPEN = {};
const afgeleid = (soort) => {
  const regels = MODELLEN[soort].map((m) => coopVoertuig(m));
  if (regels.some((r) => r && r.bestuur === 'gast')) return WERKT;
  if (regels.some((r) => r && r.stoelen + r.passagiers >= 2)) return DEELS;
  return NEE;
};

t('elke soort in het register heeft modellen, en elk model staat in vehicleregister.js', () => {
  for (const soort of Object.keys(REGISTER.voertuig)) {
    assert.ok(MODELLEN[soort], `${soort}: geen modellen in deze test (voeg ze toe aan MODELLEN)`);
    for (const m of MODELLEN[soort]) assert.ok(REGISTER_NAMEN.includes(m) && coopVoertuig(m), `${soort}: model ${m} heeft geen coöp-regel`);
  }
  for (const soort of Object.keys(MODELLEN)) assert.ok(REGISTER.voertuig[soort], `${soort} staat niet meer in het register`);
});
t('de status volgt uit de coöp-regel van de modellen (bestuur gast: werkt; alleen meerijden: deels)', () => {
  const mis = [];
  for (const soort of Object.keys(REGISTER.voertuig)) {
    const a = AFWIJKEND[soort];
    const moet = a ? a.status : afgeleid(soort);
    if (REGISTER.voertuig[soort] === moet) continue;
    if (OPEN[soort]) { console.log(`OPEN  ${soort}: register ${REGISTER.voertuig[soort]}, afgeleid ${moet}: ${OPEN[soort]}`); continue; }
    mis.push(`${soort}: register ${REGISTER.voertuig[soort]}, afgeleid ${moet}`);
  }
  assert.deepEqual(mis, [], mis.join('; '));
});
t('een open punt staat er alleen zolang het register nog afwijkt', () => {
  for (const soort of Object.keys(OPEN)) assert.notEqual(REGISTER.voertuig[soort], AFWIJKEND[soort] ? AFWIJKEND[soort].status : afgeleid(soort), `${soort} klopt nu: haal hem uit OPEN`);
});
t('een afwijking heeft een reden die nog klopt en wijkt echt af', () => {
  for (const [soort, a] of Object.entries(AFWIJKEND)) {
    assert.ok(a.klopt(), `${soort}: de reden (${a.reden}) klopt niet meer`);
    assert.notEqual(afgeleid(soort), a.status, `${soort}: wijkt niet meer af, haal hem uit AFWIJKEND`);
  }
});
t('deels betekent meerijden: elke deels-soort heeft een toelichting', () => {
  for (const [soort, s] of Object.entries(REGISTER.voertuig)) if (s === DEELS) assert.ok(toelichtingVan('voertuig', soort), `${soort}: deels zonder TOELICHTING`);
});

console.log(fout ? `coopvoertuig_status_test: ${fout} van ${n} mislukt` : `coopvoertuig_status_test: ${n}/${n} ok`);
if (fout) process.exitCode = 1;
