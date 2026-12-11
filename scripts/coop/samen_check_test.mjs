// Test van de keuring van de Samen-spelen-suites (F3b, #1474): een stille mislukking moet falen, een volledige run slagen.
// Draaien: node scripts/coop/samen_check_test.mjs
import assert from 'node:assert/strict';
import { WACHT_ALLEEN, WACHT_GAST } from './samen_check.mjs';
import { keurSuite, keurGroep, keurSamenQa, keurBijbaan, keurOvername, keurEigenAuto, keurSamenbaan, keurGastrit } from './samen_check.mjs';

const heeft = (f, re) => f.some((m) => re.test(m));
const fase = (name) => ({ type: 'fase', name, begin: true });

// ---- samenqa: voorheen ALLES OK zonder één controle; een gast die na de warp 800 m verderop staat moet nu falen
const qaGoed = {
  host: [fase('qamensen'), fase('qawarp'), fase('qazit'),
    { type: 'qa-mensen-host', gast: { char: 'rik' }, roster: [{ slot: 0 }, { slot: 1 }] },
    { type: 'qa-warp-m11-host', gastVoor: 600, gastNa: 3.1, host: 0 }, { type: 'qa-warp-m20-host', n: 1, gastAfstand: 2.4 },
    { type: 'qa-warp-m06-host', n: 1, hostInBoot: true, gast: { inBoot: true, stoel: 1 } }, { type: 'qa-warp-m06-uit-host', n: 1, gastUit: true, afstand: 2 },
    { type: 'qa-zit-host', hostIn: true, gastIn: true }, { type: 'qa-zit-host-uit', gastUit: true, inVeh: false }],
  gast: [fase('qamensen'), fase('qawarp'), fase('qazit'),
    { type: 'qa-mensen-gast-host', companion: { opHost: 0.2 } }, { type: 'qa-mensen-gast', host: { afstand: 3.3 } },
    { type: 'qa-warp-m11-gast', verplaatst: 600, afstandHost: 3 }, { type: 'qa-warp-m20-gast', afstandHost: 2.5 },
    { type: 'qa-warp-m06-gast', inVoertuig: true, afstandHost: 1 }, { type: 'qa-warp-m06-uit-gast', inVoertuig: false, zwemt: false },
    { type: 'qa-zit-gast', inVoertuig: true, zitters: [[0, 1, 0, true]] }, { type: 'qa-zit-gast-uit', inVoertuig: false }],
};
assert.deepEqual(keurSamenQa(qaGoed), []);
const weg = { ...qaGoed, gast: qaGoed.gast.map((e) => (e.type === 'qa-warp-m11-gast' ? { ...e, afstandHost: 812 } : e)) };
assert.ok(heeft(keurSamenQa(weg), /M11: de gast staat na de warp niet bij de host/), 'gast niet bij de groep na de warp faalt');
const nietAanBoord = { ...qaGoed, host: qaGoed.host.map((e) => (e.type === 'qa-warp-m06-host' ? { ...e, gast: { inBoot: false } } : e)) };
assert.ok(heeft(keurSamenQa(nietAanBoord), /niet mee aan boord/), 'gast niet mee aan boord faalt');
assert.ok(heeft(keurSamenQa({ host: [fase('qadier')], gast: [] }), /wolf: de host logde niets/), 'een fase zonder logregels faalt');
assert.ok(heeft(keurSamenQa({ host: [fase('qamensen'), { type: 'fase-fout', name: 'qamensen', msg: 'x' }], gast: [] }), /qamensen: host faalde/), 'een fase-fout faalt');
assert.ok(heeft(keurSamenQa({ host: [], gast: [] }), /geen enkele fase/), 'niets gedraaid faalt');

// ---- bij de groep met B
const groepGoed = { host: [{ type: 'qa-groep-host-weg', verplaatst: 400 }, { type: 'qa-groep-host', gastAfstand: 4 }], gast: [{ type: 'qa-groep-gast', voor: 405, na: 4, druk: 1 }] };
assert.deepEqual(keurGroep(groepGoed), []);
assert.ok(heeft(keurGroep({ ...groepGoed, gast: [{ type: 'qa-groep-gast', voor: 405, na: 380, druk: 6 }] }), /na B niet bij de host/), 'B zonder effect faalt');
assert.ok(heeft(keurGroep({ ...groepGoed, gast: [{ type: 'qa-groep-gast', voor: 3, na: 3, druk: 0 }] }), /bewijst dan niets/), 'een gast die al bij de host stond bewijst niets');

// ---- rijden: elk een eigen auto
const rijGoed = {
  host: [{ type: 'eigenauto-host', autos: 2, hostIn: true }, { type: 'eigenauto-rijden', hostM: 18, gastM: 15, afstand: 20, gastBestuurder: true, hostBestuurder: true }],
  gast: [{ type: 'eigenauto-gast-in', bestuurder: true, inVoertuig: true }, { type: 'eigenauto-gast-ziet', hostM: 17 }, { type: 'eigenauto-gast-uit', bestuurder: false, inVoertuig: false }],
};
assert.deepEqual(keurEigenAuto(rijGoed), []);
const stilGast = { ...rijGoed, host: rijGoed.host.map((e) => (e.type === 'eigenauto-rijden' ? { ...e, gastM: 0.2 } : e)) };
assert.ok(heeft(keurEigenAuto(stilGast), /auto van de gast reed niet/));
assert.ok(heeft(keurEigenAuto({ ...rijGoed, gast: rijGoed.gast.map((e) => (e.type === 'eigenauto-gast-in' ? { ...e, bestuurder: false } : e)) }), /geen bestuurder/));
assert.ok(heeft(keurEigenAuto({ host: [{ type: 'eigenauto-host', geenGast: true }], gast: [] }), /geen gast/));
// F3e: een ster in je eigen auto faalt (de host kreeg 'getuigeDiefstal' toen er iemand achter het stuur van zijn auto zat)
assert.deepEqual(keurEigenAuto({ ...rijGoed, host: [...rijGoed.host, { type: 'eigenauto-leeg', wachtendeBestuurder: 1 }, { type: 'eigenauto-host-eind', hostSterren: 0, gastSterren: 0 }] }), []);
assert.ok(heeft(keurEigenAuto({ ...rijGoed, host: [...rijGoed.host, { type: 'eigenauto-host-eind', hostSterren: 1, hostWaarom: 'getuigeDiefstal', gastSterren: 0 }] }), /host kreeg 1 ster\(ren\) in zijn eigen auto \(getuigeDiefstal\)/));
assert.ok(heeft(keurEigenAuto({ ...rijGoed, host: [...rijGoed.host, { type: 'eigenauto-host-eind', hostSterren: 0, gastSterren: 2 }] }), /gast kreeg 2/));

// ---- gastrit (meerijden met E en het stuur met Y)
const ritGoed = {
  host: [{ type: 'gastrit-host-in', host: true, tessa: true }, { type: 'gastrit-wiel-gegeven', wielSlot: 1 }, { type: 'gastrit-gereden-door-gast', m: 9 }, { type: 'gastrit-wiel-terug', wielSlot: null }, { type: 'gastrit-host-reed-zelf', m: 6 }],
  gast: [{ type: 'gastrit-gast-in', inVoertuig: true }, { type: 'gastrit-gast-wiel', wiel: true, meldingen: ['Tammo geeft je het stuur.'] }, { type: 'gastrit-gast-wiel-terug', wiel: false }, { type: 'gastrit-gast-uit', inVoertuig: false }, { type: 'gastrit-gast-weer-in', inVoertuig: true }],
};
assert.deepEqual(keurGastrit(ritGoed), []);
assert.ok(heeft(keurGastrit({ ...ritGoed, gast: ritGoed.gast.filter((e) => e.type !== 'gastrit-gast-weer-in') }), /niet weer in/));
// de gast stapte in, maar in een ander voertuig dan dat van de host (rijden3)
assert.ok(heeft(keurGastrit({ ...ritGoed, host: [...ritGoed.host, { type: 'gastrit-host-ziet-gast', zit: [], binnen: false }] }), /niet in zijn voertuig/));
assert.deepEqual(keurGastrit({ ...ritGoed, host: [...ritGoed.host, { type: 'gastrit-host-ziet-gast', zit: [[1, 2]], binnen: false }] }), []);
assert.deepEqual(keurSuite('rijden', { host: [...rijGoed.host, ...ritGoed.host], gast: [...rijGoed.gast, ...ritGoed.gast] }), []);

// ---- samenbaan (taxi samen): J, instappen, rit, loon per meespeler
const baanGoed = {
  host: [{ type: 'samenbaan-start', gestart: true, via: 'E', voertuig: true }, { type: 'samenbaan-meedoen', ja: [1] }, { type: 'samenbaan-in', hostIn: true, gastIn: [1] },
    { type: 'samenbaan-rit', opgehaald: true, rondes: 1, hostGeld: 61, deelBasis: 40 }],
  gast: [{ type: 'samenbaan-j', uitn: 'Taxi' }, { type: 'samenbaan-gast-in', inVoertuig: true }, { type: 'samenbaan-gast-eind', geldWinst: 40, zagBaan: true }],
};
assert.deepEqual(keurSamenbaan(baanGoed), []);
const geenLoon = { ...baanGoed, gast: baanGoed.gast.map((e) => (e.type === 'samenbaan-gast-eind' ? { ...e, geldWinst: 0 } : e)) };
assert.ok(heeft(keurSamenbaan(geenLoon), /kreeg geen loon/), 'meerijden zonder loon faalt');
const halfLoon = { ...baanGoed, gast: baanGoed.gast.map((e) => (e.type === 'samenbaan-gast-eind' ? { ...e, geldWinst: 20 } : e)) };
assert.ok(heeft(keurSamenbaan(halfLoon), /minder dan het volle loon/), 'half loon faalt');
assert.ok(heeft(keurSamenbaan({ ...baanGoed, gast: baanGoed.gast.filter((e) => e.type !== 'samenbaan-j') }), /geen Meedoen/));
assert.ok(heeft(keurSamenbaan({ host: [{ type: 'samenbaan-start', gestart: false, reden: 'x' }], gast: [] }), /begon niet/));
// met twee gasten: de tweede zei J maar staat niet bij de meespelers
const tweeGasten = { ...baanGoed, gast2: [{ type: 'samenbaan-j' }, { type: 'samenbaan-gast-in', inVoertuig: true }, { type: 'samenbaan-gast-eind', geldWinst: 40, zagBaan: true }] };
assert.ok(heeft(keurSamenbaan(tweeGasten), /gast2 zei J maar staat bij de host niet/));
assert.ok(heeft(keurSamenbaan(tweeGasten), /host ziet gast2 niet in de taxi/));

// ---- bijbaan door een gast: de oude keuring nam +1 euro voor lief en eiste niets van wie J zei
const bijGoed = {
  host: [{ type: 'gastbijbaan-begin', spot: [1, 2] }, { type: 'gastbijbaan-beloning', ok: true, ja: [1, 2], basis: 150, id: 'krantenwijk' }, { type: 'gastbijbaan-eind', geldWinst: 0 }],
  gast: [{ type: 'gastbijbaan-eind', deelde: true, geldWinst: 173 }],
  gast2: [{ type: 'gastbijbaan-j', uitn: 'Krantenwijk', baan: 'krantenwijk' }, { type: 'gastbijbaan-eind', deelde: true, geldWinst: 173 }],
};
assert.deepEqual(keurBijbaan(bijGoed, [['gast', 'krantenwijk', true]]), []);
const ongelijk = { ...bijGoed, gast2: [bijGoed.gast2[0], { type: 'gastbijbaan-eind', deelde: true, geldWinst: 1 }] };
assert.ok(heeft(keurBijbaan(ongelijk, [['gast', 'krantenwijk', true]]), /niet hetzelfde volle loon/), 'een meespeler met +1 faalt');
const jNietMee = { ...bijGoed, host: bijGoed.host.map((e) => (e.type === 'gastbijbaan-beloning' ? { ...e, ja: [1] } : e)), gast2: [bijGoed.gast2[0], { type: 'gastbijbaan-eind', deelde: false, geldWinst: 0 }] };
assert.ok(heeft(keurBijbaan(jNietMee, [['gast', 'krantenwijk', true]]), /gast2 zei J maar staat niet bij de meespelers/));
const hostKreeg = { ...bijGoed, host: bijGoed.host.map((e) => (e.type === 'gastbijbaan-eind' ? { ...e, geldWinst: 173 } : e)) };
assert.ok(heeft(keurBijbaan(hostKreeg, [['gast', 'krantenwijk', true]]), /host \(zonder J\) kreeg geld/));

// ---- overname: precies één opvolger, iedereen bij hem, klok loopt, niemand in een wachtscherm
const s = (clock, partners, extra = {}) => ({ type: 'sample', clock, partners, ...extra });
const ovGoed = {
  host: [],
  gast: [{ type: 'gastbijbaan-stand', rol: 'client', geld: 500 }, { type: 'gastbijbaan-stand', rol: 'host', geld: 520 }, s(10, [[2, 'b']]), s(12, [[2, 'b']])],
  gast2: [{ type: 'gastbijbaan-stand', rol: 'client', geld: 500 }, s(10, [[1, 'a']]), s(11, [[1, 'a']])],
};
assert.deepEqual(keurOvername(ovGoed), []);
const tweeHosts = { ...ovGoed, gast2: [{ type: 'gastbijbaan-stand', rol: 'host', geld: 500 }, ...ovGoed.gast2.slice(1)] };
assert.ok(heeft(keurOvername(tweeHosts), /precies één opvolger/));
const stil = { ...ovGoed, gast: [...ovGoed.gast.slice(0, 2), s(10, [[2, 'b']]), s(10, [[2, 'b']])] };
assert.ok(heeft(keurOvername(stil), /klok van de opvolger gast staat stil/));
const hangt = { ...ovGoed, gast2: [...ovGoed.gast2, s(12, [[1, 'a']], { hold: true })] };
assert.ok(heeft(keurOvername(hangt), /gast2 hangt aan het eind/));

// ---- een onbekende suite keurt hier niets
assert.deepEqual(keurSuite('basis', { host: [], gast: [] }), []);
console.log('samen_check_test: ok');

// ---- gastacties, de wachtkamer (F3x): de teksten van de huidige hub (testbank 10-12) tellen; zonder wachtregel faalt het
assert.ok(WACHT_ALLEEN.test('Open je spel\n\nGeef de kamercode aan je medespeler.\n\nWachten op spelers…\n\nSPEL STARTEN'));
assert.ok(WACHT_ALLEEN.test('Wacht op een medespeler: starten kan met minstens twee spelers.'));
assert.ok(!WACHT_ALLEEN.test('Open je spel\n\nGeef de kamercode aan je medespeler.\n\nSPEL STARTEN'));
assert.ok(WACHT_GAST.test('Spelers (2 van 8).\n\nWachten tot Bouwer het spel start.\n\nSPEL VERLATEN'));
assert.ok(WACHT_GAST.test('Wacht tot Tammo het spel start.'));
assert.ok(!WACHT_GAST.test('Spelers (2 van 8).\n\nSPEL VERLATEN'));
{
  const G = (alleen, wacht, gast) => keurSuite('gastacties', { host: [{ type: 'start-alleen', knop: true, uit: true, tekst: alleen }, { type: 'wachtkamer', gateKnop: true, gateKnopUit: false, tekst: wacht }], gast: [{ type: 'hek-gast', tekst: gast, cam: false }] });
  const nu = G('Wachten op spelers…\nSPEL STARTEN', 'Alle 2 spelers zijn er.\nSPEL STARTEN', 'Wachten tot Bouwer het spel start.');
  assert.ok(!heeft(nu, /wachtkamer: (alleen jij|met twee spelers|de gast leest)/), 'de huidige hub keurt de wachtkamer groen: ' + nu.filter((m) => /wachtkamer/.test(m)).join(' | '));
  const stil = G('SPEL STARTEN', 'IEDEREEN STOPPEN', 'SPEL VERLATEN');
  for (const re of [/alleen jij/, /met twee spelers/, /de gast leest/]) assert.ok(heeft(stil, re), 'een wachtkamer zonder uitleg faalt: ' + re);
}
console.log('samen_check_test: wachtkamer ok');

// ---- ovgast (F3z): bus en trein met een echte gast; een gast die als reiziger zonder rol meereed (de rode run 10-12) faalt
{
  const { keurOvBus, keurOvTrein, keurStartAlleen } = await import('./samen_check.mjs');
  const busGoed = {
    host: [{ type: 'ovbus-start', gestart: true, bus: true }, { type: 'ovbus-in', hostIn: true, gastIn: true, rol: 'hulpje', deelnemers: [0, 1] },
      { type: 'ovbus-halte1', gevalideerd: 4, wacht: 0, deuren: [['open', 3], ['dicht', 5]] }, { type: 'ovbus-weg', snelheid: 4.2, gastIn: true },
      { type: 'ovbus-halte2-aan', fase: 'dwell', gastIn: true }, { type: 'ovbus-halte2', fase: 'drive', deel: [{ bedrag: 9, slots: [1] }], deuren: [['open', 1], ['dicht', 4]] },
      { type: 'ovbus-uit', gastUit: true, afstand: 3.1 }],
    gast: [{ type: 'ovbus-j' }, { type: 'ovbus-gast-in', inVoertuig: true, rol: 'Je doet mee als hulpje: jij doet de deuren ({O}) en de kaartjes ({E}).' },
      { type: 'ovbus-gast-halte1', valideer: ['Kaartje gevalideerd (1). Nog 3.', 'Kaartje gevalideerd (4). Iedereen is klaar.'], deuren: ['Deuren open.', 'Deuren dicht.'] },
      { type: 'ovbus-gast-rit', maxM: 380, bleefIn: true }, { type: 'ovbus-gast-halte2', deuren: ['Deuren open.', 'Deuren dicht.'], haltePlus: 9 }, { type: 'ovbus-gast-uit', inVoertuig: false }],
  };
  assert.deepEqual(keurOvBus(busGoed), []);
  const rood = { ...busGoed, host: busGoed.host.map((e) => (e.type === 'ovbus-in' ? { ...e, rol: 'kijkt mee', deelnemers: [0] } : e)) };
  assert.ok(heeft(keurOvBus(rood), /niet mee als hulpje/), 'de gast zonder rol (vertrek na drie seconden stilstand) faalt');
  assert.ok(heeft(keurOvBus({ ...busGoed, gast: busGoed.gast.filter((e) => e.type !== 'ovbus-gast-in') }), /stapte niet met E in de bus/));
  assert.ok(heeft(keurOvBus({ ...busGoed, gast: busGoed.gast.map((e) => (e.type === 'ovbus-gast-halte2' ? { ...e, haltePlus: 0 } : e)) }), /geen geld/));
  assert.ok(heeft(keurOvBus({ ...busGoed, gast: busGoed.gast.map((e) => (e.type === 'ovbus-gast-uit' ? { ...e, inVoertuig: true } : e)) }), /stapte niet uit/));
  // een lijn met twee haltes: de tweede is de eindhalte (deuren open, de dienst betaalt, uitstappen; geen kaartjes en geen vertrek)
  const eindGoed = { host: busGoed.host.map((e) => (e.type === 'ovbus-halte2' ? { ...e, eindhalte: true, klaar: true, fase: 'dwell' } : e)),
    gast: [...busGoed.gast.map((e) => (e.type === 'ovbus-gast-halte2' ? { ...e, deuren: ['Deuren open.', null], haltePlus: 0, valideer: ['-'] } : e)), { type: 'ovbus-gast-eind', geldWinst: 370 }] };
  assert.deepEqual(keurOvBus(eindGoed), []);
  assert.ok(heeft(keurOvBus({ ...eindGoed, host: eindGoed.host.map((e) => (e.type === 'ovbus-halte2' ? { ...e, klaar: false } : e)) }), /niet afgerond/));
  assert.ok(heeft(keurOvBus({ ...eindGoed, gast: eindGoed.gast.map((e) => (e.type === 'ovbus-gast-eind' ? { ...e, geldWinst: 0 } : e)) }), /geen geld/));
  const treinGoed = {
    host: [{ type: 'ovtrein-start', trein: true, ingestapt: true }, { type: 'ovtrein-in', rol: 'conducteur', opWagen: 2 }, { type: 'ovtrein-host-ziet', wagen: 0, cabineWagen: 0, z: 0.75, vloer: 0.75, gangpad: true, loopt: true, inBeeldGraden: 4 }, { type: 'ovtrein-rit', station: true, gastM: 900, opWagen: 2, rolNu: 'conducteur' }, { type: 'ovtrein-uit', gastUit: true, naastWagen: 4, water: false }],
    gast: [{ type: 'ovtrein-gast-in', aan: true, rol: 'conducteur' }, { type: 'ovtrein-gast-cam', stand: 'binnen', cam: true, binnen: true, oog: true, lx: -3, lz: 0, boven: 1.6, half: 8.5 }, { type: 'ovtrein-gast-cam', stand: 'buiten', cam: true, binnen: false, oog: false }, { type: 'ovtrein-gast-cam', stand: 'terug', cam: true, binnen: true, oog: true, lx: -3, lz: 0, boven: 1.6, half: 8.5 }, { type: 'ovtrein-gast-cam', stand: 'rit', cam: true, binnen: true, oog: true, lx: -3, lz: 0, boven: 1.6, half: 8.5 }, { type: 'ovtrein-gast-rit', maxM: 900, bleefIn: true }, { type: 'ovtrein-gast-uit', aan: false }],
  };
  assert.deepEqual(keurOvTrein(treinGoed), []);
  assert.ok(heeft(keurOvTrein({ ...treinGoed, gast: [{ type: 'ovtrein-gast-in', aan: false }] }), /stapte niet met E in de trein/));
  assert.ok(heeft(keurOvTrein({ ...treinGoed, host: treinGoed.host.map((e) => (e.type === 'ovtrein-rit' ? { ...e, gastM: 0 } : e)) }), /reed bij de host niet mee/));
  assert.ok(heeft(keurOvTrein({ ...treinGoed, host: treinGoed.host.map((e) => (e.type === 'ovtrein-uit' ? { ...e, water: true } : e)) }), /niet naast de wagen/));
  // F4e: de camera van de gast tegen de buitenkant, of zijn figuur op de grond onder de vloer, is rood
  const camBuiten = { ...treinGoed, gast: treinGoed.gast.map((e) => (e.type === 'ovtrein-gast-cam' && e.stand === 'binnen' ? { ...e, binnen: false, oog: false } : e)) };
  assert.ok(heeft(keurOvTrein(camBuiten), /geen camera binnen/));
  const naastRomp = { ...treinGoed, gast: treinGoed.gast.map((e) => (e.type === 'ovtrein-gast-cam' && e.stand === 'binnen' ? { ...e, lz: 2.4 } : e)) };
  assert.ok(heeft(keurOvTrein(naastRomp), /niet binnen de romp/));
  const onderVloer = { ...treinGoed, host: treinGoed.host.map((e) => (e.type === 'ovtrein-host-ziet' ? { ...e, z: 0 } : e)) };
  assert.ok(heeft(keurOvTrein(onderVloer), /niet op de vloer/));
  const nietInBeeld = { ...treinGoed, host: treinGoed.host.map((e) => (e.type === 'ovtrein-host-ziet' ? { ...e, inBeeldGraden: 120 } : e)) };
  assert.ok(heeft(keurOvTrein(nietInBeeld), /ziet de gast niet/));
  assert.ok(heeft(keurOvTrein({ ...treinGoed, gast: treinGoed.gast.filter((e) => e.type !== 'ovtrein-gast-cam') }), /logde zijn camera/));
  // de grijze Spel starten met en zonder uitleg; een oude run zonder hint-veld keurt alleen de tekst
  assert.deepEqual(keurStartAlleen({ host: [{ type: 'start-alleen', knop: true, uit: true, hint: 'Wacht op een medespeler: starten kan met minstens twee spelers.' }] }), []);
  assert.ok(heeft(keurStartAlleen({ host: [{ type: 'start-alleen', knop: true, uit: true, hint: null, tekst: 'Wachten op spelers…' }] }), /zegt niet waarom/), 'de hub van voor F3z faalt');
  assert.deepEqual(keurStartAlleen({ host: [{ type: 'start-alleen', knop: true, uit: true, tekst: 'Wachten op spelers…' }] }), [], 'oude fixture zonder hint-veld');
  assert.ok(keurSuite('ovgast', { host: [], gast: [] }).length > 0, 'ovgast zonder events faalt');
  console.log('samen_check_test: ovgast ok');
}

// ---- treinrit (F4n): een echte rit Groningen - Zuidhorn met twee gasten; een schokkende figuur, een camera buiten de romp, gast 2 in
// de motorwagen of het vertrekbord over het beeld is rood. De wachtkamer: de regel Spelers (n van m) naast de plakkende code is rood.
{
  const { keurTreinRit, keurWachtkamerScroll } = await import('./samen_check.mjs');
  const meting = { n: 4000, buitenRomp: 0, maxOogDrift: 0, maxLijfDrift: 0.02, maxCamDrift: 0.01, maxSprong: 0, sprongen: 0, wagenWissel: 2, geenCam: 0, hapering: 3, maxGapMs: 140, uitTrein: 0 };
  const gastEv = (slot, wagen) => [fase('treinrit'),
    { type: 'treinrit-gast-in', slot, aan: true, rol: slot === 1 ? 'conducteur' : 'passagier', cam: { cam: true, binnen: true, oog: true, wagen }, bord: false },
    { type: 'treinrit-gast-cam', slot, stand: 'buiten-perron', cam: true, binnen: false, oog: false, bord: false },
    { type: 'treinrit-gast-cam', slot, stand: 'rit', cam: true, binnen: true, oog: true, lx: 0, lz: 0, boven: 1.6, half: 8.75 },
    { type: 'treinrit-gast-cam', slot, stand: 'buiten-rit', cam: true, binnen: false, oog: false },
    { type: 'treinrit-gast-cam', slot, stand: 'terug', cam: true, binnen: true, oog: true },
    { type: 'treinrit-gast-rit', slot, maxM: 10400, bleefIn: true, meting },
    { type: 'treinrit-gast-uit', slot, aan: false, totZuidhorn: 12, water: false }];
  const fig = (slot, wagen) => ({ slot, wagen, soortWagen: 'car', gangpad: true, z: 0.75, vloer: 0.75, rol: slot === 1 ? 'conducteur' : 'passagier' });
  const goed = {
    host: [fase('treinrit'),
      { type: 'wachtkamer-scroll', waar: 'wachtkamer', gevonden: { inner: true, code: true, regel: true, band: true, plakt: 'sticky' }, venster: [1920, 1080], max: 220, res: [{ y: 0, door: 0, punten: 0 }, { y: 60, door: 0, punten: 40 }] },
      { type: 'treinrit-start', trein: true, ingestapt: true, dienst: true, afstand: 10450, van: 'Groningen Hoofdstation', naar: 'Zuidhorn' },
      { type: 'treinrit-in', cabineWagen: 0, figuren: [fig(1, 0), fig(2, 2)] },
      { type: 'treinrit-host-ziet', zie: [{ slot: 1, loopt: true, inBeeldGraden: 3, afstand: 4 }, { slot: 2, loopt: true, inBeeldGraden: 2, afstand: 4 }] },
      { type: 'treinrit-rit', meters: 10430, stil: true, totPerron: 2.1, vMax: 21.5, bordRit: 0, figuren: { s1: { n: 2500, uit: 0, maxDrift: 0.01, maxZ: 0, wagens: [0] }, s2: { n: 2500, uit: 0, maxDrift: 0.01, maxZ: 0, wagens: [2] } } },
      { type: 'treinrit-uit', gasten: [{ slot: 1, uit: true, naastWagen: 3.5, water: false }, { slot: 2, uit: true, naastWagen: 3.4, water: false }] }],
    gast: gastEv(1, 0), gast2: gastEv(2, 2),
  };
  assert.deepEqual(keurTreinRit(goed), []);
  assert.deepEqual(keurWachtkamerScroll(goed), []);
  assert.deepEqual(keurSuite('treinrit', goed), []);
  const zet = (E, n, type, f) => ({ ...E, [n]: E[n].map((e) => (e.type === type ? f(e) : e)) });
  // ovgast-stijl: de trein langs het spoor verplaatst (geen echte rit), of niet bij het perron
  assert.ok(heeft(keurTreinRit(zet(goed, 'host', 'treinrit-rit', (e) => ({ ...e, meters: 900 }))), /geen echte rit/));
  assert.ok(heeft(keurTreinRit(zet(goed, 'host', 'treinrit-rit', (e) => ({ ...e, totPerron: 300 }))), /niet stil bij het perron/));
  // gast 2 in de motorwagen of in dezelfde wagen als gast 1
  assert.ok(heeft(keurTreinRit(zet(goed, 'host', 'treinrit-in', (e) => ({ ...e, figuren: [fig(1, 0), { ...fig(2, 1), soortWagen: 'power' }] }))), /gangpad van een rijtuig/));
  assert.ok(heeft(keurTreinRit(zet(goed, 'host', 'treinrit-in', (e) => ({ ...e, figuren: [fig(1, 0), fig(2, 0)] }))), /dezelfde wagen/));
  // schokken en sprongen
  const schok = (veld, waarde) => zet(goed, 'gast2', 'treinrit-gast-rit', (e) => ({ ...e, meting: { ...e.meting, [veld]: waarde } }));
  assert.ok(heeft(keurTreinRit(schok('maxLijfDrift', 1.2)), /eigen figuur van gast2 schokt/));
  assert.ok(heeft(keurTreinRit(schok('buitenRomp', 30)), /buiten de romp/));
  assert.ok(heeft(keurTreinRit(schok('sprongen', 12)), /sprong 12 keer/));
  assert.ok(heeft(keurTreinRit(schok('uitTrein', 4)), /niet de hele rit/));
  assert.ok(heeft(keurTreinRit(zet(goed, 'host', 'treinrit-rit', (e) => ({ ...e, figuren: { ...e.figuren, s1: { ...e.figuren.s1, maxDrift: 2.5 } } }))), /figuur van gast schokt bij de host/));
  // het vertrekbord over de buitencamera (C) op het perron
  assert.ok(heeft(keurTreinRit(zet(goed, 'gast', 'treinrit-gast-cam', (e) => (e.stand === 'buiten-perron' ? { ...e, bord: true } : e))), /vertrekbord ligt over de buitencamera/));
  assert.ok(heeft(keurTreinRit(zet(goed, 'gast', 'treinrit-gast-uit', (e) => ({ ...e, aan: true }))), /niet uit met E/));
  assert.ok(keurSuite('treinrit', { host: [], gast: [] }).length > 0, 'treinrit zonder events faalt');
  // de wachtkamer van voor F4n: de regel stond naast en onder de plakkende bon
  assert.ok(heeft(keurWachtkamerScroll(zet(goed, 'host', 'wachtkamer-scroll', (e) => ({ ...e, res: [{ y: 60, door: 18, punten: 40 }] }))), /naast of onder de plakkende kamercode/));
  assert.ok(heeft(keurWachtkamerScroll(zet(goed, 'host', 'wachtkamer-scroll', (e) => ({ ...e, max: 0 }))), /scrolde niet/));
  assert.deepEqual(keurWachtkamerScroll({ host: [] }), [], 'een oude run zonder meting');
  // de wizard (run 11-12, 1904x993): de code plakt niet en er valt niets te scrollen: goed
  assert.deepEqual(keurWachtkamerScroll({ host: [{ type: 'wachtkamer-scroll', waar: 'wachtkamer', gevonden: { inner: true, code: true, regel: true, band: false, wizard: true, plakt: 'static' }, max: 0, res: [{ y: 0, door: 0, punten: 0 }] }] }), []);
  assert.ok(heeft(keurWachtkamerScroll({ host: [{ type: 'wachtkamer-scroll', waar: 'wachtkamer', gevonden: { inner: true, code: true, regel: false } }] }), /in geen enkele meting/));
  console.log('samen_check_test: treinrit ok');
}
// ---- F4j: de radio in een gedeeld voertuig (samenradio) en Beppe's huis met twee spelers (samenbeppe)
{
  const { keurSamenRadio, keurSamenBeppe } = await import('./samen_check.mjs');
  // een tijdlijn: de host doet een stap op t (ms), de gast volgt 2 s later met de kaart "de bestuurder kiest"
  const kaartB = (naam) => ({ boven: '98,3 FM · de bestuurder kiest', naam });
  const st = (wall, z, extra = {}) => ({ type: 'radio-st', wall, st: z, on: true, kaart: null, ...extra });
  const hStap = (stap, wall, z, extra = {}) => ({ type: 'radio-stap', stap, wall, st: z, on: true, ...extra });
  const gStap = (stap, wall, z, extra = {}) => ({ type: 'radio-stap', stap, wall, st: z, on: true, ...extra });
  const M = ['De bestuurder kiest de zender.'];
  const radioGoed = {
    host: [{ type: 'radio-host-in', in: true, on: true }, { type: 'radio-host-ziet-gast', gastIn: true },
      st(1000, 'gmusic'), hStap('n', 10000, 'nachtstreek', { voor: 'gmusic' }), st(10000, 'nachtstreek'),
      hStap('doortikken', 20000, 'gmusic', { voor: 'nachtstreek', tussen: ['wierde', 'noordkust', 'tokkie', 'gmusic'] }), st(20000, 'gmusic'),
      hStap('alt', 30000, 'tokkie', { voor: 'gmusic' }), st(30000, 'tokkie'),
      hStap('wiel', 40000, 'wierde', { voor: 'tokkie', open: true, slow: 1, keuze: 'wierde' }), st(40000, 'wierde'),
      hStap('n-gast-uit', 52000, 'noordkust', { voor: 'wierde' }), st(52000, 'noordkust'),
      hStap('host-uit', 64000, 'noordkust', { on: false }), st(64000, 'noordkust', { on: false }), hStap('host-aan', 68000, 'noordkust'), st(68000, 'noordkust'),
      hStap('stuur-gast', 73000, 'noordkust', { wiel: 1 }), st(79000, 'gmusic', { kaart: kaartB('G-Music') }),
      hStap('n-host-meerijder', 83000, 'gmusic', { voor: 'gmusic', meldingen: M }),
      hStap('n-terug', 97000, 'nachtstreek', { voor: 'gmusic' }), st(97000, 'nachtstreek')],
    gast: [{ type: 'radio-gast-in', inV: true }, st(1000, 'gmusic'), st(12000, 'nachtstreek', { kaart: kaartB('Nachtstreek') }),
      st(22200, 'gmusic', { kaart: kaartB('G-Music') }), st(32000, 'tokkie', { kaart: kaartB('Tokkie Beats') }), st(42100, 'wierde', { kaart: kaartB('Wierde Radio') }),
      gStap('gast-n', 44000, 'wierde', { voor: 'wierde', meldingen: M }), gStap('gast-alt', 47000, 'wierde', { voor: 'wierde', meldingen: M }), gStap('gast-wiel', 50000, 'wierde', { voor: 'wierde', open: false, meldingen: M }),
      gStap('gast-uit', 51000, 'wierde', { on: false }), st(51000, 'wierde', { on: false }), gStap('gast-aan', 59000, 'wierde'), st(59000, 'wierde'), st(60000, 'noordkust', { kaart: kaartB('Radio Noordkust') }),
      gStap('gast-bestuurder-n', 77000, 'gmusic', { voor: 'noordkust', wiel: true }), st(77000, 'gmusic'),
      gStap('gast-stuur-terug', 91000, 'gmusic', { wiel: false }), st(99000, 'nachtstreek', { kaart: kaartB('Nachtstreek') }),
      gStap('gast-uitgestapt', 106000, 'gmusic', { eigen: 'gmusic', inVoertuig: false })],
  };
  assert.deepEqual(keurSamenRadio(radioGoed), []);
  const zet = (n, type, pred, ch) => ({ ...radioGoed, [n]: radioGoed[n].map((e) => (e.type === type && pred(e) ? { ...e, ...ch } : e)) });
  // de meerijder volgt niet (de zinnen-opt-in hield de zender van de bestuurder tegen): rood
  const volgtNiet = { ...radioGoed, gast: radioGoed.gast.filter((e) => !(e.type === 'radio-st' && e.wall >= 12000 && e.wall < 50000)) };
  assert.ok(heeft(keurSamenRadio(volgtNiet), /radio n: de meerijder kreeg nachtstreek niet/));
  // de meerijder wisselt meteen (geen rust na de laatste tik) en hangt op een tussenzender
  assert.ok(heeft(keurSamenRadio({ ...radioGoed, gast: [...radioGoed.gast, st(10200, 'nachtstreek')].sort((a, b) => (a.wall || 0) - (b.wall || 0)) }), /wisselde al na/));
  assert.ok(heeft(keurSamenRadio({ ...radioGoed, gast: [...radioGoed.gast, st(19500, 'noordkust')] }), /tussenzender/));
  // geen kaart, de N van de meerijder wisselt, het wiel opent bij hem, de wereld vertraagt
  assert.ok(heeft(keurSamenRadio({ ...radioGoed, gast: radioGoed.gast.map((e) => (e.type === 'radio-st' ? { ...e, kaart: null } : e)) }), /geen zenderkaart/));
  assert.ok(heeft(keurSamenRadio(zet('gast', 'radio-stap', (e) => e.stap === 'gast-n', { st: 'gmusic' })), /N van de meerijder wisselde/));
  assert.ok(heeft(keurSamenRadio(zet('gast', 'radio-stap', (e) => e.stap === 'gast-wiel', { open: true })), /zenderwiel ging open bij de meerijder/));
  assert.ok(heeft(keurSamenRadio(zet('gast', 'radio-stap', (e) => e.stap === 'gast-alt', { meldingen: [] })), /las niet dat de bestuurder kiest/));
  assert.ok(heeft(keurSamenRadio(zet('host', 'radio-stap', (e) => e.stap === 'wiel', { slow: 0.35 })), /vertraagde de wereld/));
  // aan/uit per speler: Shift+N van de gast zet de host uit, of de keuze van de bestuurder zet de gast weer aan
  assert.ok(heeft(keurSamenRadio({ ...radioGoed, host: [...radioGoed.host, st(51500, 'wierde', { on: false })].sort((a, b) => (a.wall || 0) - (b.wall || 0)) }), /zette ook de radio van de host uit/));
  assert.ok(heeft(keurSamenRadio({ ...radioGoed, gast: [...radioGoed.gast, st(54000, 'noordkust', { on: true })] }), /zette de uitgezette radio van de gast aan/));
  assert.ok(heeft(keurSamenRadio({ ...radioGoed, gast: [...radioGoed.gast, st(65000, 'noordkust', { on: false })] }), /van de host zette ook de radio van de gast uit/));
  // bestuurderswissel: de host volgt de gast niet, of springt na het stuur terug naar zijn eigen radio
  assert.ok(heeft(keurSamenRadio({ ...radioGoed, host: radioGoed.host.filter((e) => !(e.type === 'radio-st' && e.wall === 79000)) }), /host \(meerijder\) kreeg de zender van de gast/));
  assert.ok(heeft(keurSamenRadio(zet('host', 'radio-stap', (e) => e.stap === 'n-terug', { voor: 'noordkust' })), /hield zijn zender niet/));
  assert.ok(heeft(keurSamenRadio(zet('host', 'radio-stap', (e) => e.stap === 'n-host-meerijder', { st: 'wierde' })), /N van de host als meerijder wisselde/));
  // uitstappen: de eigen radio komt niet terug
  assert.ok(heeft(keurSamenRadio(zet('gast', 'radio-stap', (e) => e.stap === 'gast-uitgestapt', { st: 'nachtstreek' })), /niet zijn eigen zender/));
  assert.ok(heeft(keurSamenRadio({ host: [{ type: 'radio-host-in', in: true }], gast: [] }), /stapte niet in/));
  assert.ok(keurSuite('samenradio', { host: [], gast: [] }).length > 0, 'samenradio zonder events faalt');
  console.log('samen_check_test: samenradio ok');

  const bs = (stap, x) => ({ type: 'beppe-stap', stap, binnen: false, kamer: false, cam: null, prompt: null, soep: false, gesprek: false, ...x });
  const fig = (binnen) => ({ lx: binnen ? 1.4 : 4.4, lz: 0, binnen });
  const beppeGoed = {
    host: [{ type: 'beppe-plek', site: true, gebouwd: true, open: true }, bs('bij-de-deur', { prompt: 'beppe-deur', gastFig: fig(false) }),
      bs('host-binnen', { binnen: true, kamer: true, cam: 'beppe-huis', gastFig: fig(false) }), bs('beiden-binnen', { binnen: true, kamer: true, cam: 'beppe-huis', gastFig: fig(true) }),
      { type: 'beppe-host-ziet-gast', lx: 1.4, lz: 0, binnen: true }, bs('na-soep-gast', { binnen: true, kamer: true, cam: 'beppe-huis' }),
      bs('host-soep', { binnen: true, kamer: true, cam: 'beppe-huis', soep: true }), bs('gast-praat', { binnen: true, kamer: true, cam: 'beppe-huis', gastFig: fig(true) }),
      bs('host-buiten-gast-binnen', { gastFig: fig(true) }), bs('gast-buiten', { gastFig: fig(false) })],
    gast: [{ type: 'beppe-plek', site: true, gebouwd: true, open: true }, bs('bij-de-deur', { prompt: 'beppe-deur' }), bs('host-binnen-gast-buiten', { prompt: 'beppe-deur' }),
      bs('gast-binnen', { binnen: true, seenIn: true, kamer: true, cam: 'beppe-huis', promptVoor: 'beppe-deur' }),
      bs('gast-soep', { binnen: true, seenIn: true, kamer: true, cam: 'beppe-huis', soep: true, voor: { soep: false, prompt: 'beppe-soep' } }),
      bs('gast-gesprek', { binnen: true, kamer: true, cam: 'beppe-huis', gesprek: true, promptVoor: 'beppe-praten' }),
      bs('host-buiten-gast-binnen', { binnen: true, kamer: true, cam: 'beppe-huis' }), bs('gast-buiten', { promptVoor: 'beppe-uit' })],
  };
  assert.deepEqual(keurSamenBeppe(beppeGoed), []);
  const bz = (n, stap, ch) => ({ ...beppeGoed, [n]: beppeGoed[n].map((e) => ((e.stap === stap || e.type === stap) ? { ...e, ...ch } : e)) });
  // het huis stond niet bij de gast (de gast draaide de plek niet): rood
  assert.ok(heeft(keurSamenBeppe(bz('gast', 'beppe-plek', { gebouwd: false })), /gast ziet het huis van Beppe niet/));
  assert.ok(heeft(keurSamenBeppe(bz('gast', 'bij-de-deur', { prompt: null })), /gast krijgt bij de voordeur geen E-prompt/));
  assert.ok(heeft(keurSamenBeppe(bz('gast', 'host-binnen-gast-buiten', { kamer: true })), /opgedrongen/));
  assert.ok(heeft(keurSamenBeppe(bz('gast', 'gast-binnen', { binnen: false, seenIn: false })), /gast kwam niet binnen/));
  assert.ok(heeft(keurSamenBeppe(bz('host', 'beppe-host-ziet-gast', { binnen: false })), /lichaam van de gast niet in de kamer/));
  assert.ok(heeft(keurSamenBeppe(bz('host', 'na-soep-gast', { soep: true })), /telde ook voor de host/));
  assert.ok(heeft(keurSamenBeppe(bz('gast', 'gast-soep', { soep: false })), /gast at geen soep/));
  assert.ok(heeft(keurSamenBeppe(bz('host', 'gast-praat', { gesprek: true })), /liep ook bij de host/));
  assert.ok(heeft(keurSamenBeppe(bz('gast', 'host-buiten-gast-binnen', { binnen: false, kamer: false })), /moest mee naar buiten/));
  assert.ok(heeft(keurSamenBeppe(bz('host', 'gast-buiten', { gastFig: fig(true) })), /na het naar buiten gaan nog binnen/));
  assert.ok(keurSuite('samenbeppe', { host: [], gast: [] }).length > 0, 'samenbeppe zonder events faalt');
  console.log('samen_check_test: samenbeppe ok');
}
