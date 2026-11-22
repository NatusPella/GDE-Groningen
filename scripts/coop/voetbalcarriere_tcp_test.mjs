// Samen spelen-testbank (22-11, #1157): de voetbalcarrière samen over ECHTE TCP-verbindingen op 127.0.0.1, zonder Electron.
// De gastheer en drie gasten draaien elk een echte wereld met de echte koppeling (coopnet.js) en de echte multiplayerwedstrijd.js en voetbalmatch.js.
//   - de uitnodiging komt bij elke gast; wie J zegt stuurt zijn ratings als kort hexblok mee, wie N zegt niets; rommel in het blok wordt onderweg geweigerd;
//   - de host bouwt het team met wie J zei (de host eerst), klemt de ratings op het niveau van de wereld en de klasse, en een gast zonder blok speelt met de standaard;
//   - een gast die midden in de wedstrijd weggaat krijgt niets, de computer neemt zijn plek en het team wordt nooit leeg; wie later aansluit doet niet mee;
//   - de uitbetaling gaat per speler naar zijn eigen portemonnee (vak buiten) en een gast krijgt in zijn eigen carrière het verschil en 60% ervaring, nooit competitiepunten.
//   node scripts/coop/voetbalcarriere_tcp_test.mjs
// Niet getest: de gastbeloning in een echt venster en een uitwedstrijd als reis (niet gebouwd); sponsorpanden wachten op Bezit.
import assert from 'node:assert/strict';
import { installeerOpslag, startTcp, sleep, until } from './netsessie.mjs';

installeerOpslag();
const W = await import('../../game/js/multiplayerwedstrijd.js');
const V = await import('../../game/js/voetbalmatch.js');
const VS = await import('../../game/js/voetbalsamen.js');

let n = 0;
const t = async (naam, f) => { await f(); n++; console.log('  ok ' + naam); };
const DT = 1 / 30;
const op = {}; const gezien = []; const betaald = [];
const blokVan = (f) => VS.encodeRatings([{ slot: 0, f: { sprint: f, schot: f, aanname: f, verd: f, uit: f } }]);
const RATING = new Map(); // wereld -> blok dat die gast bij J meestuurt (zijn eigen carrière)

W.registreerWedstrijd('voetbal', {
  naam: 'Voetbal Euroborg', soort: 'live', live: V.liveVoetbal, minSpelers: 2,
  maak: (deeln) => { gezien.push(deeln.map((d) => ({ slot: d.slot, r: d.r }))); return V.makeMatch(deeln, { duur: 'kort', seed: 5, tegenstander: 1 }); },
  start: (w, sim) => { op.sim = sim; return true; }, plek: () => ({ x: 50, y: 60 }), extra: () => ({ v: 'k.s.1.k.2-2.e' }), solo: () => 'solo',
});
const gastHaak = { ratings: (w) => RATING.get(w) || '', spiegel: (st, mijn) => V.makeFootballMirror(st, mijn, { duur: 'kort', stand: 'standaard', tegenstander: 1 }), voerIn: V.voerInVoetbal, start: () => true, eind: () => {}, tik: () => true };
W.zetWedGastHaken('voetbal', gastHaak);

const s = await startTcp({ gasten: 3, max: 6, wereld: { map: {}, onRespawn: [], stats: {}, pedestrians: [], wildlife: [], meldingen: [] } });
const { host: hw, gasten: [g1, g2, g3] } = s;
const slotVan = (w) => w.coopNet.session.slot;
// het echte betaalpad van de host (payGuest in coopnet.js): we kijken mee welke beloningen er over de lijn gaan
const ann = hw.coopNet.hub.announce.bind(hw.coopNet.hub);
hw.coopNet.hub.announce = (b, slot) => { if (b && b.k === 'beloning') betaald.push([slot, b.geld, { vak: b.vak, xp: b.xp }]); return ann(b, slot); };
const uitnodiging = (w) => !!(w.coopWedGast && w.coopWedGast.uitn);

try {
  await t('de uitnodiging komt over TCP bij elke gast; J met een ratingblok, N zonder, rommel wordt geweigerd', async () => {
    RATING.set(g1, blokVan(9)); RATING.set(g2, '');
    assert.equal(W.wedNodigUit(hw, 'voetbal').ok, true);
    await until(() => [g1, g2, g3].every(uitnodiging), 8000, 'alle gasten kregen de uitnodiging');
    assert.equal(W.wedNodigUit(hw, 'voetbal').reden, 'wacht', 'de uitnodiging loopt al: geen tweede');
    // een gast die het protocol omzeilt met een rommelblok: de host leest het als J zonder ratings
    assert.equal(W.wedGastStuur(g1, 'ja'), true);
    assert.equal(W.wedGastStuur(g2, 'ja'), true);
    assert.equal(W.wedGastStuur(g3, 'nee'), true);
    assert.equal(W.wedGastStuur(g3, 'nee'), false, 'een tweede antwoord op dezelfde uitnodiging kan niet');
    assert.equal(W.leesGast({ k: 'wedgast', a: 'ja', r: '<script>alert(1)</script>' }).r, undefined, 'rommel valt weg in de lezer');
    assert.equal(W.leesGast({ k: 'wedgast', a: 'ja', r: 'a'.repeat(200) }).r, undefined, 'een te lang blok ook');
    await sleep(500);
  });

  await t('de host start met wie J zei (de host eerst); de ratings van de gast komen intact bij de maak van het team, een gast zonder blok krijgt niets', async () => {
    W.wedHostTik(hw, 11); // het instapvenster is voorbij
    assert.ok(op.sim, 'de wedstrijd is gestart');
    assert.equal(W.wedNodigUit(hw, 'voetbal').reden, 'bezig', 'een tweede wedstrijd tegelijk kan niet');
    const slots = op.sim.mensen.map((m) => m.slot);
    assert.equal(slots[0], 0, 'de host eerst');
    assert.ok(slots.includes(slotVan(g1)) && slots.includes(slotVan(g2)) && !slots.includes(slotVan(g3)), 'wie nee zei doet niet mee: ' + slots);
    const d = gezien[0];
    assert.equal(d.find((x) => x.slot === slotVan(g1)).r, blokVan(9), 'het blok van gast 1 kwam intact over TCP');
    assert.equal(d.find((x) => x.slot === slotVan(g2)).r, undefined, 'gast 2 stuurde niets');
    assert.equal(d.find((x) => x.slot === 0).r, undefined, 'de host stuurt zijn ratings niet over het net');
    // de host klemt wat er binnenkomt: een gast kan zich niet sterker maken dan de klasse toelaat
    for (const level of Object.keys(VS.LEVEL_CAP)) {
      const f = VS.decodeRatings(d.find((x) => x.slot === slotVan(g1)).r, level)[0].f;
      assert.ok(Object.values(f).every((v) => v <= VS.capFactor(level) + 0.0006), 'geklemd op klasse ' + level);
    }
    assert.equal(hw.coopFigures[slotVan(g1)].coopWedstrijd, true, 'zijn lichaam staat stil bij het veld');
    assert.equal(!!hw.coopFigures[slotVan(g3)].coopWedstrijd, false, 'wie nee zei loopt gewoon rond');
  });

  await t('een gast die midden in de wedstrijd weggaat krijgt niets; de computer neemt zijn plek en het team wordt nooit leeg', async () => {
    const sim = op.sim, inv = (slot) => (hw.coopFigures[slot] || {}).input || { mx: 0, my: 0, buttons: 0 };
    const slot2 = slotVan(g2);
    for (let i = 0; i < 90; i++) { W.wedLiveTik(hw, sim, DT, () => ({ mx: 0, my: 0, buttons: 0 })); if (i % 15 === 14) await sleep(20); } // de lijn krijgt tijd om te leeglopen, zoals in het spel (30 ticks per seconde)
    // gast 2 stopt: kabel eruit
    await s.valWeg(g2, { netjes: false });
    await until(() => (hw.coopRoster || []).some((r) => r.slot === slot2 && r.verbinding === 'lost'), 12000, 'de host ziet hem weg');
    for (let i = 0; i < 5; i++) W.wedLiveTik(hw, sim, DT, () => ({ mx: 0, my: 0, buttons: 0 }));
    const m2 = sim.mensen.find((m) => m.slot === slot2);
    assert.ok(m2.weg && sim.spelers[m2.ctl].slot === null, 'de computer neemt zijn speler over');
    assert.equal(hw.coopFigures[slot2].coopWedstrijd, false, 'zijn lichaam is vrij');
    assert.ok(sim.mensen.some((m) => !m.weg), 'er speelt nog een mens');
    void inv;
  });

  await t('de uitslag en de beloning: per speler naar zijn eigen portemonnee; wie wegviel krijgt niets; de gast krijgt zijn carrièreverschil en 60% ervaring', async () => {
    const sim = op.sim; let tik = 0;
    while (sim.fase !== 'klaar' && tik < 30 * 400) { W.wedLiveTik(hw, sim, DT, () => ({ mx: Math.sin(sim.tijd), my: -Math.cos(sim.tijd * 0.8), buttons: 0 })); if (++tik % 10 === 0) await sleep(15); }
    assert.equal(sim.fase, 'klaar');
    const res = W.wedHostLiveEind(hw, sim);
    assert.ok(res && res.jij && res.jij.xp > 0, 'de host krijgt zijn eigen uitslag');
    await until(() => !!(g1.coopWedGast && g1.coopWedGast.uitslag), 8000, 'gast 1 kreeg zijn uitslag over TCP');
    const rij = g1.coopWedGast.uitslag.jij;
    assert.ok(rij && rij.plek >= 1, 'gast 1 heeft zijn eigen regel');
    const slots = betaald.map(([sl]) => sl);
    assert.ok(slots.includes(slotVan(g1)), 'gast 1 wordt betaald: ' + JSON.stringify(betaald));
    await until(() => (g1.coopVerdiend || 0) === betaald.find(([sl]) => sl === slotVan(g1))[1], 5000, 'het geld staat in de eigen save van gast 1');
    assert.equal(g3.coopVerdiend || 0, 0, 'gast 3 kreeg niets');
    assert.ok(!slots.includes(slotVan(g2)), 'gast 2 (weggevallen) niet');
    assert.ok(!slots.includes(slotVan(g3)), 'gast 3 (nee) niet');
    assert.ok(betaald.every(([, geld, x]) => geld >= 0 && x && typeof x.vak === 'string'), 'elke beloning noemt zijn vak: ' + JSON.stringify(betaald));
    const extra = VS.guestCareerExtra({ plek: rij.plek, tijd: rij.tijd | 0 }, 'talent', (betaald.find(([sl]) => sl === slotVan(g1)) || [0, 0])[1]);
    assert.ok(extra.geld >= 0 && extra.xp > 0 && extra.xp <= Math.round(VS.guestReward({ outcome: 'winst' }).xp * VS.guestXpFactor), 'het carrièreverschil is nooit negatief: ' + JSON.stringify(extra));
    assert.equal(VS.guestReward({ outcome: 'winst', weg: true }).competitiepunten, 0);
    assert.equal(VS.guestReward({ outcome: 'winst' }).competitiepunten, 0, 'nooit competitiepunten van een ander');
    assert.deepEqual(VS.guestCareerExtra({ plek: 1, weg: true }, 'terp', 0), { geld: 0, xp: 0 });
  });

  await t('later aansluiten: een speler die na de start binnenkomt doet niet mee aan deze wedstrijd; de volgende uitnodiging krijgt hij wel', async () => {
    const laat = await s.nieuweGast('sanne');
    assert.equal(!!(laat.coopWedGast && laat.coopWedGast.spiegel), false, 'geen scherm van een afgelopen wedstrijd');
    assert.equal(W.wedNodigUit(hw, 'voetbal').ok, true, 'een nieuwe wedstrijd kan');
    await until(() => uitnodiging(laat), 8000, 'de late speler krijgt de nieuwe uitnodiging');
  });
  console.log(`voetbalcarriere_tcp_test: ${n} ok`);
} catch (e) {
  console.error('voetbalcarriere_tcp_test MISLUKT:', e && e.stack || e);
  process.exitCode = 1;
} finally {
  await s.stop();
}
process.exit(process.exitCode || 0);
