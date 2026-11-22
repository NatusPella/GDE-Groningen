// Samen spelen-testbank (22-11): de spelregels van pings, vaste zinnen, een doel delen, de radio in een gedeeld voertuig, de claims van Bezit,
// een bezorgde auto met tuning en wegvallen en later aansluiten, over ECHTE TCP-verbindingen op 127.0.0.1 en zonder Electron.
// Elke speler draait een echte wereld met de echte koppeling (coopnet.js); de gastheer en de gasten praten via coopcore.cjs, zoals in de app.
// Wat hier bewezen wordt is wat de ontvangstkant ziet (meldingen, bakens, voorstellen, claims), niet alleen wat er over de lijn gaat.
//   node scripts/coop/spelregels_tcp_test.mjs
// Niet getest: een echt venster (beeld, wiel, kaart); dat doen de testbankstappen in scripts/coop/coop.page.js (suite alles) later met drie instanties.
import assert from 'node:assert/strict';
import { installeerOpslag, startTcp, sleep, until } from './netsessie.mjs';

installeerOpslag();
const S = await import('../../game/js/settings.js');
const RC = await import('../../game/js/radiochannels.js');
const { zetDeelHaken } = await import('../../game/js/coopbezit.js');
const { occupancyOf, roleInVehicle } = await import('../../game/js/multiplayergoal.js');

let n = 0;
const t = async (naam, f) => { await f(); n++; console.log('  ok ' + naam); };
const s = await startTcp({ gasten: 2 });
const { N, host: hw, gasten: [g1, g2] } = s;
const slotVan = (w) => (w === hw ? 0 : w.coopNet.session.slot);
const regels = (w, re) => w.messages.filter((m) => re.test(m));
const spoel = (sec) => { for (const w of s.werelden) w.time += sec; }; // de wereldklok vooruit: afkoelen van pings, zinnen en doelen zonder echt te wachten

try {
  await t('start: host en twee gasten zien elkaar op echte TCP-verbindingen', async () => {
    for (const w of s.werelden) assert.equal((w.coopRoster || []).length, 3, 'drie spelers in de lijst');
    assert.deepEqual([slotVan(g1), slotVan(g2)].sort(), [1, 2]);
  });

  // ------------------------------------------------------------ pings
  await t('ping: een ping van een gast staat bij de host en de andere gast, op de plek die de afzender koos', async () => {
    assert.equal(N.sendPing(g1, 50, 60, 'gevaar'), true);
    await until(() => [hw, g2].every((w) => (w.coopPingMarks || []).some((m) => m.soort === 'gevaar')), 5000, 'baken bij de anderen');
    for (const w of [hw, g2]) { const m = w.coopPingMarks.find((x) => x.soort === 'gevaar'); assert.deepEqual([Math.round(m.x), Math.round(m.y)], [50, 60]); }
    assert.ok(regels(hw, /Help!/).length >= 1, 'de host krijgt de regel "Help!"');
  });
  await t('ping op een gekozen kaartpunt (pingGoal): elke speler ziet de ster "Kijk daar" op dat punt', async () => {
    spoel(10);
    assert.equal(N.pingGoal(g2, { x: 321, y: -123 }), true);
    await until(() => [hw, g1].every((w) => (w.coopPingMarks || []).some((m) => m.soort === 'doel' && Math.round(m.x) === 321)), 5000, 'doelping bij de anderen');
    assert.equal(N.pingGoal(g2, { x: NaN, y: 1 }), false, 'een onzinpunt gaat nergens heen');
    assert.equal(N.pingGoal(g2, { x: 1e12, y: 1 }), false, 'een punt buiten de wereld ook niet');
  });
  await t('ping van een geblokkeerde speler: wie blokkeert ziet het baken niet, de rest wel; gedempt laat pings nog door', async () => {
    spoel(10);
    N.setPlayerMuteState(g2, slotVan(g1), 'geblokkeerd');
    assert.equal(N.sendPing(g1, -40, 12, 'hier'), true);
    await until(() => (hw.coopPingMarks || []).some((m) => Math.round(m.x) === -40), 5000, 'de host ziet hem wel');
    await sleep(300);
    assert.equal((g2.coopPingMarks || []).filter((m) => Math.round(m.x) === -40).length, 0, 'de blokkerende gast ziet niets');
    assert.equal(N.playerMuteState(g2, slotVan(g1)), 'geblokkeerd');
    N.setPlayerMuteState(g2, slotVan(g1), 'geblokkeerd'); // een tweede keer zet hem terug
    assert.equal(N.playerMuteState(g2, slotVan(g1)), 'gewoon');
    N.setPlayerMuteState(g2, slotVan(g1), 'gedempt');
    spoel(10);
    assert.equal(N.sendPing(g1, -41, 13, 'hier'), true);
    await until(() => (g2.coopPingMarks || []).some((m) => Math.round(m.x) === -41), 5000, 'gedempt laat een ping door');
    N.setPlayerMuteState(g2, slotVan(g1), 'gedempt'); // weer gewoon
  });

  // ------------------------------------------------------------ vaste zinnen
  await t('vaste zinnen: zonder opt-in gaat er niets heen; met opt-in zien de anderen de zin met de naam van de afzender', async () => {
    S.setSetting('samenZinnen', false);
    assert.equal(N.sayPhrase(g1, 'dank'), false, 'zonder opt-in verstuurt niemand iets');
    S.setSetting('samenZinnen', true);
    const vH = hw.messages.length, vG = g2.messages.length;
    assert.equal(N.sayPhrase(g1, 'dank'), true);
    await until(() => regels(hw, /"Dank je!"/).length >= 1 && regels(g2, /"Dank je!"/).length >= 1, 5000, 'zin bij host en tweede gast');
    assert.ok(hw.messages.slice(vH).some((m) => /: "Dank je!"/.test(m)), 'de host ziet de naam van de afzender');
    assert.equal(regels(g1, /^(?!Je zegt).*"Dank je!"/).length, 0, 'de afzender krijgt alleen zijn eigen regel (Je zegt), geen echo van de host');
    assert.equal(regels(g1, /^Je zegt: "Dank je!"/).length, 1);
    assert.equal(g2.messages.slice(vG).filter((m) => /"Dank je!"/.test(m)).length, 1, 'niet dubbel');
  });
  await t('vaste zinnen: alleen een bekend id (geen vrije tekst, geen kaartactie), en een emote is een handeling', async () => {
    spoel(5);
    assert.equal(N.sayPhrase(g1, 'tekst van mij'), false);
    assert.equal(N.sayPhrase(g1, 'doel-deel'), false, 'een kaartactie gaat nooit als zin over het net');
    // een gast die het protocol omzeilt met vrije tekst: de ontvangers tonen niets
    const v = hw.messages.length;
    g1.coopNet.session.sendEvent({ k: 'zin', z: 'dank', tekst: 'Vrije tekst van de gast' });
    g1.coopNet.session.sendEvent({ k: 'zin', z: 'Kom maar op!' });
    await sleep(600);
    assert.equal(hw.messages.slice(v).some((m) => /Vrije tekst|Kom maar op/.test(m)), false, 'vrije tekst komt nooit door');
    spoel(5);
    assert.equal(N.sayPhrase(g2, 'zwaai'), true);
    await until(() => regels(g1, /zwaait/).length >= 1, 5000, 'emote bij de gast');
  });
  await t('vaste zinnen: geblokkeerd en gedempt (per ontvanger), en de snelheidsgrens per afzender', async () => {
    spoel(10);
    N.setPlayerMuteState(hw, slotVan(g1), 'gedempt');
    const v = hw.messages.length, v2 = g2.messages.length;
    assert.equal(N.sayPhrase(g1, 'hallo'), true);
    await until(() => regels(g2, /"Hallo!"/).length >= 1, 5000, 'de ander ziet hem wel');
    assert.equal(hw.messages.slice(v).some((m) => /"Hallo!"/.test(m)), false, 'gedempt: de host ziet de zin niet');
    assert.ok(g2.messages.slice(v2).some((m) => /"Hallo!"/.test(m)));
    N.setPlayerMuteState(hw, slotVan(g1), 'gedempt'); // terug naar gewoon
    assert.equal(N.sayPhrase(g1, 'hulp'), false, 'binnen 1,5 s een tweede zin kan niet');
  });

  // ------------------------------------------------------------ doel delen
  await t('doel delen met iedereen: de anderen krijgen een voorstel (J of N), het eigen doel van de afzender verandert niet', async () => {
    spoel(10);
    assert.equal(N.goalProposal(g1), null);
    assert.equal(N.shareGoal(g1, { x: 120, y: 340 }, 'iedereen'), true);
    await until(() => N.goalProposal(hw) && N.goalProposal(g2), 5000, 'voorstel bij host en tweede gast');
    assert.deepEqual([Math.round(N.goalProposal(hw).x), Math.round(N.goalProposal(hw).y)], [120, 340]);
    assert.equal(N.goalProposal(g1), null, 'de afzender krijgt geen voorstel van zichzelf');
    assert.equal(N.answerSharedGoal(hw, false).actie, 'negeer');
    assert.equal(N.goalProposal(hw), null, 'N sluit het voorstel');
    const volg = N.answerSharedGoal(g2, true);
    assert.deepEqual([volg.actie, Math.round(volg.x), Math.round(volg.y)], ['volg', 120, 340]);
    assert.equal(N.answerSharedGoal(g2, true), null, 'één antwoord per voorstel');
  });
  // een voertuig van de host met beide gasten als passagier: de bezetting zoals de host hem uit zijn eigen lichaam en de figuren leest
  const zitIn = (auto) => { hw.player.inVehicle = auto; for (const g of [g1, g2]) Object.assign(hw.coopFigures[slotVan(g)], { inVeh: auto, coopBestuurt: false }); };
  const stapUit = () => { hw.player.inVehicle = null; for (const g of [g1, g2]) Object.assign(hw.coopFigures[slotVan(g)], { inVeh: null, coopBestuurt: false }); };
  await t('doel delen in een voertuig: een passagier deelt met de bestuurder, niet met de hele wagen; de bestuurder met wie meerijdt; te voet met niemand', async () => {
    assert.ok(hw.coopFigures[slotVan(g1)] && hw.coopFigures[slotVan(g2)], 'de host heeft een figuur per gast');
    spoel(10);
    assert.equal(N.shareGoal(g2, { x: 7, y: 8 }, 'voertuig'), true, 'het bericht gaat naar de host');
    await sleep(500);
    assert.deepEqual([N.goalProposal(g1), N.goalProposal(hw)], [null, null], 'te voet: geen voertuig, dus geen ontvangers');
    zitIn({ x: 5, y: 5, angle: 0, vx: 0, vy: 0, speed: 0, id: 'testauto' });
    try {
      const bez = occupancyOf(hw);
      assert.deepEqual([roleInVehicle(0, bez), roleInVehicle(slotVan(g1), bez), roleInVehicle(slotVan(g2), bez)], ['bestuurder', 'navigator', 'navigator']);
      spoel(10);
      assert.equal(N.shareGoal(g2, { x: 70, y: 80 }, 'voertuig'), true);
      await until(() => N.goalProposal(hw), 5000, 'de bestuurder (de host) krijgt het doel van de passagier');
      assert.equal(N.goalProposal(hw).rol, 'navigator', 'het voorstel noemt de rol');
      assert.equal(N.goalProposal(g1), null, 'de andere passagier krijgt niets');
      N.answerSharedGoal(hw, false);
      spoel(10);
      assert.equal(N.shareGoal(hw, { x: 90, y: 91 }, 'voertuig'), true, 'de bestuurder deelt met wie meerijdt');
      await until(() => N.goalProposal(g1) && N.goalProposal(g2), 5000, 'beide passagiers krijgen het doel van de bestuurder');
      assert.equal(N.goalProposal(g1).rol, 'bestuurder');
      N.answerSharedGoal(g1, false); N.answerSharedGoal(g2, false);
    } finally { stapUit(); }
  });

  // ------------------------------------------------------------ radio in een gedeeld voertuig
  await t('radio in een gedeeld voertuig: de bestuurder kiest, een passagier volgt of kiest voor zichzelf; er gaat geen radiobericht over de lijn', async () => {
    const soorten = new Set();
    for (const g of [g1, g2]) { const o = g.coopNet.session.onevent; g.coopNet.session.onevent = (b) => { if (b && b.k) soorten.add(b.k); return o && o(b); }; } // alles wat een gast van de host krijgt
    zitIn({ x: 5, y: 5, angle: 0, vx: 0, vy: 0, speed: 0, id: 'radioauto' });
    try {
      const bez = occupancyOf(hw);
      const bestuurder = bez.find((b) => b.bestuurder && b.voertuig).slot, passagier = slotVan(g1);
      assert.equal(bestuurder, 0); assert.equal(roleInVehicle(passagier, bez), 'navigator');
      const open = ['gmusic', 'nachtstreek', 'wierde'];
      // de bestuurder zet Wierde Radio op; de passagier volgt (standaard) of heeft zijn eigen zender
      assert.equal(RC.channelForPlayer({ driverChannel: 'wierde', follows: true, own: 'nachtstreek' }), 'wierde', 'volgen = de zender van de bestuurder');
      assert.equal(RC.channelForPlayer({ driverChannel: 'wierde', follows: false, own: 'nachtstreek' }), 'nachtstreek', 'zelf kiezen kan');
      // een stem is een suggestie, nooit een bevel; de bestuurder kan niet stemmen en wie uitstapt neemt zijn stem mee
      let stemmen = RC.voteForChannel({}, { player: passagier, driver: bestuurder, channel: 'nachtstreek' }, open);
      assert.equal(RC.tallyVotes(stemmen, open).suggestion, 'nachtstreek');
      assert.deepEqual(RC.voteForChannel(stemmen, { player: bestuurder, driver: bestuurder, channel: 'gmusic' }, open), stemmen, 'de bestuurder stemt niet, hij kiest');
      assert.equal(RC.channelForPlayer({ driverChannel: 'wierde', follows: true }), 'wierde', 'een suggestie verandert de zender van het voertuig niet');
      stemmen = RC.dropVote(stemmen, passagier);
      assert.equal(RC.tallyVotes(stemmen, open).suggestion, null, 'uitgestapt: de stem is weg');
      // wie de geheime zender niet heeft valt terug op G-Music
      assert.equal(RC.validChannel('ruis', open), 'gmusic', 'een dichte (geheime) zender valt terug op G-Music');
      // de zender is lokaal: tijdens dit alles ging er geen radiobericht over de lijn (het bericht dat de keuze van de bestuurder naar de passagiers brengt is nog niet gebouwd)
      await sleep(300);
      assert.equal([...soorten].some((k) => /radio|zender|muziek/i.test(k)), false, 'geen radio-, zender- of muziekbericht op de lijn: ' + [...soorten].join(','));
    } finally { stapUit(); }
  });

  // ------------------------------------------------------------ bezit-claims
  await t('bezit-claims: een claim van een gast komt bij de host en de andere gast; een tweede claim op hetzelfde perceel verliest', async () => {
    assert.ok(hw.bezitNet && g1.bezitNet && g2.bezitNet, 'de claimlaag staat er vanaf het begin van de sessie');
    const ID = 'p0000000000a1', ID2 = 'p0000000000a2';
    g1.bezitNet.net.announce({ id: ID, action: 'claim' });
    await until(() => hw.bezitNet.net.claims.has(ID) && g2.bezitNet.net.claims.has(ID), 5000, 'claim bij de host en de andere gast');
    assert.equal(g2.bezitNet.net.claims.lookup(ID).name.length > 0, true, 'de ander ziet wie het is');
    const eigenaar = hw.bezitNet.net.claims.ownerOf(ID);
    assert.ok(eigenaar, 'de host kent de eigenaar');
    g2.bezitNet.net.announce({ id: ID, action: 'claim' }); // te laat: de host beslist op aankomst
    await sleep(700);
    assert.equal(hw.bezitNet.net.claims.ownerOf(ID), eigenaar, 'de eerste claim blijft van de eerste speler');
    assert.equal(g2.bezitNet.net.claims.lookup(ID) && g2.bezitNet.net.claims.lookup(ID).playerId, eigenaar, 'de verliezer ziet de winnaar');
    g2.bezitNet.net.announce({ id: ID2, action: 'claim' });
    await until(() => hw.bezitNet.net.claims.has(ID2) && g1.bezitNet.net.claims.has(ID2), 5000, 'een andere claim');
  });
  await t('bezit-claims: een gast die later aansluit krijgt de claims van de sessie; wie wegvalt laat zijn claims los bij iedereen', async () => {
    const g3 = await s.nieuweGast('rik');
    await until(() => g3.bezitNet && g3.bezitNet.net.claims.has('p0000000000a1') && g3.bezitNet.net.claims.has('p0000000000a2'), 8000, 'de late gast kent de claims');
    g3.bezitNet.net.announce({ id: 'p0000000000a3', action: 'claim' });
    await until(() => hw.bezitNet.net.claims.has('p0000000000a3') && g1.bezitNet.net.claims.has('p0000000000a3'), 5000, 'claim van de late gast');
    await s.valWeg(g2, { netjes: true });
    await until(() => !hw.bezitNet.net.claims.has('p0000000000a2') && !g1.bezitNet.net.claims.has('p0000000000a2') && !g3.bezitNet.net.claims.has('p0000000000a2'), 8000, 'claims van de weggevallen gast zijn los');
    assert.equal(hw.bezitNet.net.claims.has('p0000000000a1'), true, 'wat van anderen was blijft staan');
    assert.equal(hw.bezitNet.net.claims.has('p0000000000a3'), true);
  });

  // ------------------------------------------------------------ tuning
  await t('tuning: een bezorgde auto komt met gesaneerde tuning bij de host; onzin in het bericht verandert niets; een late gast ziet de auto', async () => {
    const gemaakt = [];
    zetDeelHaken({
      spec: (id) => (id === 'hero' ? { kind: 'car', model: 'hero', label: 'Proefauto', color: '#a11f1f' } : null),
      plek: (w, x, y) => ({ x: x + 5, y, angle: 0 }),
      maak: (w, gegevens, x, y) => { const v = { x, y, ...gegevens }; gemaakt.push(v); w.vehicles.push(v); return v; },
    });
    const { lookCode } = await import('../../game/js/vehiclelook.js');
    const code = lookCode({ spoiler: 'wing', glow: '#6fd3e0' });
    const r = g1.coopBezitVraag({ id: 'hero', color: '#a11f1f', upgrades: [], dents: [], health: 90, flat: false, tuning: { look: code, parts: { banden: 'b-race', evil: 'x' } } });
    assert.equal(r.ok, true, r.tekst);
    await until(() => gemaakt.length === 1, 5000, 'de host maakt de auto');
    assert.equal(gemaakt[0].tuning.look, code, 'de look-code reist mee');
    assert.deepEqual(gemaakt[0].tuning.parts, { banden: 'b-race' }, 'alleen echte onderdelen; het verzonnen onderdeel valt weg');
    assert.deepEqual([hw.vehicles.length, hw.vehicles[0].coopBezit.slot], [1, slotVan(g1)], 'de kopie hoort bij de gast');
    // een gast die rommel als tuning stuurt: de auto komt er wel, zonder tuning
    g1.coopNet.session.sendEvent({ k: 'bezorg', soort: 'voertuig', id: 'hero', color: '#a11f1f', upgrades: [], dents: [], health: 90, flat: false, tuning: { look: 'x'.repeat(500), parts: { banden: { x: 1 } } } });
    await sleep(500);
    const vorig = gemaakt.length;
    assert.ok(vorig <= 2, 'de tweede kopie wordt geweigerd of zonder tuning gemaakt');
    if (vorig === 2) assert.equal(gemaakt[1].tuning, null);
    // wie later aansluit krijgt de bezorgde auto met de momentopname van de wereld van de host
    const laat = await s.nieuweGast('sanne');
    await until(() => ((laat.coopHost && laat.coopHost.voertuigen) || []).length >= 1, 8000, 'de late gast ziet de bezorgde auto');
  });

  // ------------------------------------------------------------ wegvallen en later aansluiten
  await t('wegvallen zonder te groeten (kabel eruit): de plek blijft gereserveerd, er gaat niets verloren en de host zegt het', async () => {
    const laatste = s.werelden[s.werelden.length - 1], slot = slotVan(laatste), geld = laatste.money;
    assert.notEqual(laatste, g1);
    const v = hw.messages.length;
    await s.valWeg(laatste, { netjes: false });
    await until(() => (hw.coopRoster || []).some((r) => r.slot === slot && r.verbinding === 'lost'), 12000, 'de host ziet hem als weggevallen');
    assert.ok(hw.messages.slice(v).some((m) => /is weggevallen/.test(m)), 'de host meldt het');
    assert.equal(laatste.money, geld, 'zijn eigen geld is van hemzelf en verandert niet');
    assert.equal(hw.vehicles.length, 1, 'zijn bezorgde auto blijft staan zolang de plek gereserveerd is');
  });
  await t('verlaten via het menu: de bezorgde auto van de gast gaat mee terug en hij staat niet meer in de lijst', async () => {
    assert.equal(hw.vehicles.length, 1);
    const slot1 = slotVan(g1);
    await s.valWeg(g1, { netjes: true });
    await until(() => hw.vehicles.length === 0, 12000, 'zijn bezorgde auto is weg');
    await until(() => !(hw.coopRoster || []).some((r) => r.slot === slot1 && r.verbinding !== 'lost'), 5000, 'hij staat niet meer in de lijst');
  });
  console.log(`spelregels_tcp_test: ${n} ok`);
} catch (e) {
  console.error('spelregels_tcp_test MISLUKT:', e && e.stack || e);
  process.exitCode = 1;
} finally {
  S.setSetting('samenZinnen', false);
  await s.stop();
}
process.exit(process.exitCode || 0);
