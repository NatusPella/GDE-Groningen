// Samen spelen (#1569, ADR 0069): kicken is een stemming van de anderen, geen hostrecht. De volledige koppeling (coopnet.js, hub, sessies) op een
// nep-wereld per speler over een geheugentransport: host plus gasten, ook op een koploze (dedicated) host. Geen DOM, geen Electron.
//   node scripts/coop/kickstem_test.mjs
import assert from 'node:assert/strict';
import { createLink } from '../../game/js/net/memtransport.js';
import * as N from '../../game/js/coopnet.js';
import { koplozeWereld } from '../../game/js/net/koploos.js';
import * as K from '../../game/js/multiplayerkick.js';
let n = 0;
const t = (name, f) => { f(); n++; };
const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const toets = () => { const s = new Set(); return { s, wasPressed: (k) => s.delete(k), isDown: () => false, axis: () => [0, 0] }; };
const mkWorld = (extra = {}) => ({ player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, money: 0, wanted: 0, camYaw: 0, time: 0, clock: 12, messages: [], addMessage(m) { this.messages.push(m); }, input: toets(), ...extra });
const tekstIn = (w, re) => w.messages.some((m) => re.test(m));

// een sessie met een host en `gasten` (elk met eigen wereld en eigen link)
function sessie(gasten = 1, { koploos = false, vers = false } = {}) {
  const hw = koploos ? koplozeWereld() : mkWorld(), gs = [];
  N.startHost(hw, INFO, { seed: 5, max: 6, ...(koploos ? { koploos: true } : {}) });
  for (let i = 0; i < gasten; i++) {
    const link = createLink({ latency: 0.03, jitter: 0.01, seed: 2 + i });
    N.addGuest(hw, link.a);
    const gw = mkWorld({ player: { x: 0, y: 0, angle: 0, character: 'anita', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'tammo' } });
    N.startClient(gw, link.b, INFO, {});
    gs.push({ gw, link });
  }
  const step = (secs, f) => { for (let k = 0; k < 60 * secs; k++) { if (f) f(k); N.tickCoopNet(hw, 1 / 60); for (const g of gs) { if (g.gw.coopNet) N.tickCoopNet(g.gw, 1 / 60); g.link.advance(1 / 60); g.gw.time += 1 / 60; } hw.time += 1 / 60; } };
  // Verblijfstijd (audit 13-12): met twee spelers mag een stemming pas na twee minuten. De gewone tests gaan uit van een sessie die al even loopt;
  // de tests voor de nieuwe regel maken er een met { vers: true }.
  if (!vers) { step(1); const nn = hw.coopNet; nn.hubTijd = 1000; for (const k of Object.keys(nn.sindsTijd || {})) nn.sindsTijd[k] = 0; }
  return { hw, gs, step };
}


const slotVan = (s, i) => s.gs[i].gw.coopNet.session.slot;
const roster = (s) => s.hw.coopNet.hub.roster.spelers.map((p) => p.slot).sort();
const stap = (s, secs = 1) => s.step(secs);
const verboden = (s) => s.hw.coopNet.hub.cfg.verboden;

t('twee spelers: de host stelt voor en de ander beslist niet mee: de gast wordt direct verwijderd, met een duidelijke melding en zonder verlies', () => {
  const s = sessie(1); stap(s, 1);
  const g = s.gs[0].gw; g.money = 777;
  assert.equal(N.kickVoorstel(s.hw, 1), true);
  stap(s, 2);
  assert.ok(!g.coopNet || g.coopNet.status === 'verbroken' || !g.coopNet.joined, 'de gast zit niet meer in de sessie');
  assert.ok(tekstIn(g, /andere spelers hebben gestemd/), 'de gast hoort wat er gebeurde: ' + g.messages.join(' | '));
  assert.equal(g.money, 777, 'hij verliest niets');
  assert.equal(verboden(s).size, 1, 'zijn token staat tijdelijk op de verbodenlijst');
});
t('ook wie de sessie draait kan worden weggestemd: de host stemt niet mee; zonder bekende opvolger stopt de sessie voor de gasten en de oude host speelt weer solo', () => {
  const s = sessie(2); stap(s, 1);
  s.hw.money = 4321;
  assert.equal(N.kickVoorstel(s.gs[0].gw, 0), true); stap(s, 0.5);
  const st = s.hw.coopNet.kick.st;
  assert.equal(st.doel, 0); assert.ok(!(0 in st.keuze), 'het doel stemt niet mee'); assert.ok(!s.hw.coopStem, 'geen stemvraag voor de host');
  assert.equal(st.keuze[1], 'ja'); assert.equal(st.keuze[2], 'wacht');
  assert.equal(N.gastStem(s.gs[1].gw, true), true); stap(s, 3);
  assert.equal(s.hw.coopNet, null, 'de oude host is uit de sessie'); assert.ok(tekstIn(s.hw, /je bent uit deze sessie gezet/));
  assert.equal(s.hw.money, 4321, 'hij verliest niets');
  assert.ok(tekstIn(s.gs[1].gw, /Er is geen opvolger bereikbaar|spel gestopt|weggestemd/), s.gs[1].gw.messages.join(' | ')); // de echte overname staat in hostwissel_test.mjs
});
t('niemand kan zichzelf wegstemmen, ook de host niet', () => {
  const s = sessie(2); stap(s, 1);
  assert.equal(N.kickVoorstel(s.hw, 0), false); assert.equal(N.kickVoorstel(s.gs[0].gw, slotVan(s, 0)), true, 'het verzoek gaat weg');
  stap(s, 1); assert.ok(tekstIn(s.gs[0].gw, /jezelf niet verwijderen/), s.gs[0].gw.messages.join('|')); assert.ok(!s.hw.coopNet.kick);
});
t('drie spelers, de host stelt voor: de derde moet instemmen; een nee houdt iedereen in de sessie, het doel krijgt geen stemvraag', () => {
  const s = sessie(2); stap(s, 1);
  N.kickVoorstel(s.hw, 2); stap(s, 0.5);
  assert.ok(s.hw.coopNet.kick, 'de stemming loopt');
  assert.ok(s.gs[0].gw.coopStem && s.gs[0].gw.coopStem.soort === 'kick', 'gast 1 stemt');
  assert.ok(!s.gs[1].gw.coopStem, 'het doel stemt niet mee en krijgt geen vraag');
  assert.equal(N.gastStem(s.gs[0].gw, false), true); stap(s, 1);
  assert.ok(!s.hw.coopNet.kick); assert.deepEqual(roster(s), [0, 1, 2], 'niemand verwijderd');
  assert.ok(tekstIn(s.hw, /Alles blijft zoals het was/));
});
t('drie spelers, een gast stelt voor en de host stemt ja: twee van twee, het doel gaat eruit', () => {
  const s = sessie(2); stap(s, 1);
  N.kickVoorstel(s.gs[0].gw, slotVan(s, 1)); stap(s, 0.5);
  const st = s.hw.coopNet.kick.st;
  assert.equal(st.keuze[1], 'ja', 'de voorsteller telt als ja'); assert.equal(st.keuze[0], 'wacht', 'de host stemt mee, hij beslist niet alleen');
  assert.ok(!s.gs[0].gw.coopStem, 'de voorsteller krijgt geen vraag');
  assert.equal(N.hostStem(s.hw, true), true); stap(s, 1.5);
  assert.deepEqual(roster(s), [0, 1]); assert.ok(tekstIn(s.gs[1].gw, /andere spelers hebben gestemd/));
  assert.ok(tekstIn(s.gs[0].gw, /uit de sessie gezet/), 'de voorsteller hoort de uitslag');
});
t('vier spelers: twee van de drie is genoeg en een nee van een derde houdt hem niet tegen', () => {
  const s = sessie(3); stap(s, 1);
  N.kickVoorstel(s.hw, 3); stap(s, 0.5);
  N.gastStem(s.gs[0].gw, false); stap(s, 0.2);
  assert.ok(s.hw.coopNet.kick, 'een nee is nog geen einde');
  N.gastStem(s.gs[1].gw, true); stap(s, 1.5);
  assert.deepEqual(roster(s), [0, 1, 2], 'de host en gast 2 stemden ja, gast 1 nee: twee van drie');
});
t('een stemmer valt weg tijdens de stemming: hij telt niet meer mee', () => {
  const s = sessie(3); stap(s, 1);
  N.kickVoorstel(s.hw, 3); stap(s, 0.5);
  N.stopCoopNet(s.gs[1].gw); stap(s, 1.5);
  assert.ok(s.hw.coopNet.kick, 'de stemming loopt nog: gast 1 beslist met de host');
  N.gastStem(s.gs[0].gw, true); stap(s, 1.5);
  assert.ok(!roster(s).includes(3), 'het doel is verwijderd');
});
t('het doel valt weg tijdens de stemming: het voorstel vervalt en niemand anders gaat eruit', () => {
  const s = sessie(3); stap(s, 1);
  N.kickVoorstel(s.hw, 3); stap(s, 0.5);
  N.stopCoopNet(s.gs[2].gw); stap(s, 1.5);
  assert.ok(!s.hw.coopNet.kick); assert.deepEqual(roster(s).filter((x) => x !== 3), [0, 1, 2]);
  assert.ok(tekstIn(s.hw, /stemming is vervallen/));
  assert.ok(!s.gs[0].gw.coopStem, 'de stemvraag is weg bij de stemmers');
});
t('geen antwoord is nee: na tien seconden blijft het doel', () => {
  const s = sessie(2); stap(s, 1);
  N.kickVoorstel(s.hw, 2); stap(s, K.KICK_SEC + 1);
  assert.ok(!s.hw.coopNet.kick); assert.deepEqual(roster(s), [0, 1, 2]);
  assert.ok(tekstIn(s.hw, /te weinig antwoord/));
});
t('dubbel voorstel: tijdens een lopende stemming komt er geen tweede, en de cooldown houdt een nieuw voorstel tegen tot er drie minuten voorbij zijn', () => {
  const s = sessie(3); stap(s, 1);
  N.kickVoorstel(s.hw, 3); stap(s, 0.3);
  const eerste = s.hw.coopNet.kick.st.id;
  N.kickVoorstel(s.gs[0].gw, 2); stap(s, 0.5);
  assert.equal(s.hw.coopNet.kick.st.id, eerste, 'een tweede voorstel start niets'); assert.ok(tekstIn(s.gs[0].gw, /loopt al een stemming/), s.gs[0].gw.messages.join('|'));
  stap(s, K.KICK_SEC + 1); // de eerste vervalt als nee
  assert.ok(!s.hw.coopNet.kick);
  N.kickVoorstel(s.hw, 3); stap(s, 0.3);
  assert.equal(s.hw.coopNet.kick, null, 'de host zit in zijn cooldown'); assert.ok(tekstIn(s.hw, /Je deed net een voorstel/));
  s.hw.coopNet.kickStaat.laatste.h0 -= K.KICK_COOLDOWN_MS + 1000; // drie minuten later
  N.kickVoorstel(s.hw, 3); stap(s, 0.3);
  assert.ok(s.hw.coopNet.kick, 'weer een voorstel mogelijk');
});
t('de cooldown geldt ook voor een gast en telt per voorsteller, niet voor iedereen samen', () => {
  const s = sessie(3); stap(s, 1);
  N.kickVoorstel(s.gs[0].gw, 3); stap(s, 0.5); N.hostStem(s.hw, false); N.gastStem(s.gs[1].gw, false); stap(s, 1);
  assert.ok(!s.hw.coopNet.kick);
  N.kickVoorstel(s.gs[0].gw, 2); stap(s, 0.5);
  assert.ok(!s.hw.coopNet.kick); assert.ok(tekstIn(s.gs[0].gw, /Je deed net een voorstel/), s.gs[0].gw.messages.join('|'));
  N.kickVoorstel(s.gs[1].gw, 3); stap(s, 0.5);
  assert.ok(s.hw.coopNet.kick, 'gast 2 mag wel');
});
t('hostwissel of stoppen tijdens een stemming: de stemming verdwijnt met de oude hub en een late stem doet niets', () => {
  const s = sessie(3); stap(s, 1);
  N.kickVoorstel(s.hw, 3); stap(s, 0.3);
  const id = s.hw.coopNet.kick.st.id;
  N.stopCoopNet(s.hw);
  assert.equal(s.hw.coopNet, null, 'de oude host stopt');
  // een nieuwe host begint zonder stemming: een antwoord op het oude id doet niets
  const nw = mkWorld(); N.startHost(nw, INFO, { seed: 5, max: 6 });
  assert.equal(nw.coopNet.kick, undefined);
  assert.equal(N.hostStem(nw, true), false);
});
t('een koploze (dedicated) host: gasten kiezen zelf, er is geen speler op plek 0 om te stemmen of te beslissen', () => {
  const s = sessie(3, { koploos: true }); stap(s, 1);
  assert.deepEqual(roster(s).filter((x) => x >= 1), [1, 2, 3]);
  N.kickVoorstel(s.gs[0].gw, 3); stap(s, 0.5);
  const st = s.hw.coopNet.kick.st;
  assert.ok(!(0 in st.keuze), 'geen stem van een speler die er niet is'); assert.equal(st.keuze[1], 'ja'); assert.equal(st.keuze[2], 'wacht');
  assert.ok(!s.gs[2].gw.coopStem, 'het doel stemt niet mee');
  N.gastStem(s.gs[1].gw, true); stap(s, 1.5);
  assert.deepEqual(roster(s).filter((x) => x >= 1), [1, 2], 'twee van twee overigen: het doel is weg');
});
t('een koploze host met twee gasten: de voorsteller beslist alleen', () => {
  const s = sessie(2, { koploos: true }); stap(s, 1);
  N.kickVoorstel(s.gs[0].gw, 2); stap(s, 2);
  assert.deepEqual(roster(s).filter((x) => x >= 1), [1]);
});
t('de beheerder van een server houdt kick en verbied buiten het spel om; verbied blijft de hele sessie, een stemming tien minuten', () => {
  const s = sessie(2, { koploos: true }); stap(s, 1);
  const tok = (i) => s.gs[i].gw.coopNet.session.guest ? null : null; void tok;
  assert.equal(N.removeGuest(s.hw, 1), true); assert.equal(N.verbiedGast(s.hw, 2), true); stap(s, 2);
  assert.deepEqual(roster(s).filter((x) => x >= 1), []);
  assert.equal(verboden(s).size, 2);
});

// ---- audit 13-12: bescherming tegen misbruik door één vreemde
t('twee spelers: een net aangesloten vreemde kan de host niet wegstemmen; pas als beiden twee minuten in de sessie zijn', () => {
  const s = sessie(1, { vers: true }); stap(s, 2);
  const slot = slotVan(s, 0), host = s.hw;
  // de gast stelt voor de host te verwijderen: te vroeg
  assert.equal(N.kickVoorstel(s.gs[0].gw, 0), true, 'het verzoek gaat naar de host'); stap(s, 1);
  assert.ok(host.coopNet && host.coopNet.role === 'host' && !host.coopNet.kick, 'er loopt geen stemming: te kort in de sessie');
  assert.ok(s.gs[0].gw.messages.some((m) => /allebei al twee minuten/.test(m)), 'de voorsteller hoort waarom: ' + s.gs[0].gw.messages.join(' | '));
  assert.ok(host.coopNet.hub.sessions.has(slot), 'de gast zit er nog');
  // na twee minuten mag het wel
  host.coopNet.hubTijd += 130; stap(s, 1);
  assert.equal(N.kickVoorstel(s.hw, slot), true); stap(s, 2);
  assert.ok(!host.coopNet.hub.sessions.has(slot), 'na twee minuten werkt de stemming zoals voorheen');
});
t('drie spelers: een meerderheid mag meteen, ook als iedereen net is aangesloten', () => {
  const s = sessie(2, { vers: true }); stap(s, 2);
  assert.equal(N.kickVoorstel(s.hw, slotVan(s, 1)), true); stap(s, 2);
  assert.ok(!s.hw.coopNet.hub.sessions.has(slotVan(s, 1)) || s.hw.coopNet.kick, 'de stemming loopt of is uitgevoerd');
});
t('de afkoeling overleeft opnieuw aansluiten: dezelfde plek met een nieuw token begint niet schoon', () => {
  const s = sessie(2); stap(s, 1);
  const nn = s.hw.coopNet, g1 = slotVan(s, 0), g2 = slotVan(s, 1);
  const sl1 = N.kickVoorstel(s.gs[0].gw, g2); stap(s, 1); // gast 1 doet een voorstel (het mislukt of slaagt, de afkoeling telt)
  const staat = nn.kickStaat; assert.ok(staat && Object.keys(staat.laatste).some((k) => k === 's' + g1), 'de plek heeft een afkoeling: ' + JSON.stringify(Object.keys(staat.laatste)));
  assert.ok(Object.keys(staat.laatste).some((k) => k[0] === 't'), 'en het token ook');
  // een andere speler op dezelfde plek (nieuw token) wordt door de plekafkoeling gestopt
  const mag = K.kickMag({ staat, sleutel: ['tNIEUW', 's' + g1], voorsteller: g1, doel: g2, spelers: [0, g1, g2] });
  assert.equal(mag.reden, 'cooldown', 'een nieuw token op dezelfde plek mag nog niet');
  assert.equal(K.kickMag({ staat, sleutel: ['tANDER', 's99'], voorsteller: g1, doel: g2, spelers: [0, g1, g2, 99] }).ok, true, 'een echt andere speler wel');
  void sl1;
});
t('twee verbindingen met hetzelfde token zijn één stem (kiezers per token)', () => {
  const s = sessie(3); stap(s, 1);
  const nn = s.hw.coopNet, a = slotVan(s, 0), b = slotVan(s, 1), doel = slotVan(s, 2);
  nn.hub.sessions.get(b).guest.token = nn.hub.sessions.get(a).guest.token; // dezelfde vreemde, twee verbindingen
  assert.equal(N.kickVoorstel(s.gs[0].gw, doel), true); stap(s, 1);
  assert.ok(nn.kick, 'er loopt een stemming (de voorsteller alleen is geen meerderheid)');
  const kz = Object.keys(nn.kick.st.keuze).map(Number);
  assert.ok(kz.includes(a) && !kz.includes(b), 'de twee verbindingen met één token tellen één keer: ' + kz.join(','));
});
// audit toestandsmachines 13-12, nr. 4: een gast die laadt of in een scène zit telt niet mee, maar de uitslag geldt ook voor hem
t('de host wordt weggestemd terwijl een gast laadt: ook die gast hoort de uitslag en maakt de overgang mee (geen stille val uit de sessie)', () => {
  const s = sessie(3); stap(s, 1);
  const laadt = s.gs[2].gw; laadt.coopLaadt = true;
  assert.equal(N.kickVoorstel(s.gs[0].gw, 0), true); stap(s, 0.5);
  const st = s.hw.coopNet.kick.st;
  assert.ok(!(3 in st.keuze), 'wie laadt telt niet mee');
  assert.equal(laadt.coopStemBeantwoord, st.id, 'maar hij onthoudt de stemming'); assert.equal(laadt.coopStemDoel, 0); assert.ok(!laadt.coopStem, 'zonder J/N-vraag');
  assert.equal(N.gastStem(s.gs[1].gw, true), true); stap(s, 3);
  assert.ok(tekstIn(laadt, /Er is geen opvolger bereikbaar|weggestemd/), laadt.messages.join(' | '));
  assert.equal(laadt.coopStemBeantwoord, null, 'de stemming is afgehandeld');
});
// audit nr. 3: de laatste gast vertrekt midden in een stemming; de host tikte de stemming dan niet meer
t('de laatste gast vertrekt midden in een stemming: de stemming loopt af, de vraag verdwijnt en een nieuwe stemming kan weer', () => {
  const s = sessie(1); stap(s, 1);
  let ja = 0, nee = 0;
  assert.equal(s.hw.coopVraag('slapen', 'Tammo wil slapen.', () => ja++, () => nee++), true);
  assert.ok(s.hw.coopNet.stem, 'de stemming loopt');
  N.stopCoopNet(s.gs[0].gw); stap(s, 2); // hij verlaat het spel zelf: zijn plek is meteen vrij
  assert.deepEqual(roster(s), [0]);
  assert.equal(s.hw.coopNet.stem, null, 'de stemming is voorbij'); assert.equal(ja + nee, 1, 'met een uitslag');
  assert.ok(!s.hw.coopStem, 'geen vraag meer in beeld');
  let alleen = 0; assert.equal(s.hw.coopVraag('slapen', 'x', () => alleen++, null), true); assert.equal(alleen, 1, 'wie alleen is beslist zelf');
});
t('de laatste gasten vertrekken midden in een kickstemming: ook die blijft niet staan', () => {
  const s = sessie(2); stap(s, 1);
  N.kickVoorstel(s.hw, 2); stap(s, 0.5);
  assert.ok(s.hw.coopNet.kick, 'de kickstemming loopt');
  N.stopCoopNet(s.gs[0].gw); N.stopCoopNet(s.gs[1].gw); stap(s, 2);
  assert.deepEqual(roster(s), [0]);
  assert.equal(s.hw.coopNet.kick, null);
});
// audit nr. 28: wat bij de sessie hoort gaat met de sessie weg
t('het einde van de sessie wist de kaart "Wachten op" en een open vraag van een gast', () => {
  const s = sessie(1); stap(s, 1);
  Object.assign(s.hw, { coopWachtOp: { slot: 1, naam: 'x' }, coopGastVraag: { soort: 'slapen' }, coopStemSoort: 'kick', coopStemDoel: 0 });
  N.stopCoopNet(s.hw);
  for (const k of ['coopWachtOp', 'coopGastVraag', 'coopStemSoort', 'coopStemDoel']) assert.equal(s.hw[k], null, k);
});
t('de host wordt weggestemd tijdens een wedstrijd: de uitslag wacht tot de wedstrijd voorbij is, de deelnemers verliezen niets (#1607)', () => {
  const s = sessie(2); stap(s, 1);
  const nn = s.hw.coopNet; nn.wed = { r: { id: 'race' } };
  assert.equal(N.kickVoorstel(s.gs[0].gw, 0), true); stap(s, 0.5);
  assert.equal(N.gastStem(s.gs[1].gw, true), true); stap(s, 3);
  assert.ok(s.hw.coopNet, 'de host blijft zolang de wedstrijd loopt'); assert.ok(nn.hostWegWacht, 'de uitslag wacht');
  assert.ok(tekstIn(s.hw, /Er loopt nog een wedstrijd/));
  assert.ok(!s.gs[1].gw.messages.some((m) => /spel gaat over|Er is geen opvolger/.test(m)), 'de gasten starten de overname nog niet');
  nn.wed = null; stap(s, 3);
  assert.equal(s.hw.coopNet, null, 'na de wedstrijd stopt de hub van de oude host'); assert.ok(tekstIn(s.hw, /je bent uit deze sessie gezet/));
});
console.log(`kickstem_test: ${n}/${n} ok`);
