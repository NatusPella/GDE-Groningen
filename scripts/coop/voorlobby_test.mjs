// Samen spelen (#1709): de wachtkamer vóór het laden, over een nagebootst transport (net/memtransport.js, geen echte brokers of sockets).
// Dekt: de lobbystaat (ready, savegame en moeilijkheid per speler), joinen terwijl de host laadt, laden voor iedereen met voortgang en
// "wachten op", de overdracht van dezelfde hub aan de wereld (zelfde token, zelfde plek), late join zonder blokkade, een host die wegvalt
// tijdens het laden, een gast die wegvalt, en dat een gast niet in een half geladen wereld valt.   node scripts/coop/voorlobby_test.mjs
import assert from 'node:assert/strict';
import { createLink, makeRng } from '../../game/js/net/memtransport.js';
import { ClientSession } from '../../game/js/net/session.js';
import { maakVoorLobby, maakVoorLobbyGast, FASE, HOST_WEG_S, schoonSavegame } from '../../game/js/multiplayerprelobby.js';

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.stack || e.message).split('\n').slice(0, 6).join('\n  ')); } };
const INFO = { game: 'gde', proto: 2, version: 'x', tiles: '-', story: 'oud' };

function kamer({ max = 4 } = {}) {
  let klok = 0;
  const lobby = maakVoorLobby({ info: INFO, seed: 7, max, rand: makeRng(9), naam: 'Anne', nu: () => klok });
  const gasten = [], links = [];
  const sluitAan = (naam = 'Bram', seed = gasten.length + 20) => {
    const l = createLink({ latency: 0.03, loss: 0, seed });
    lobby.accept(l.a);
    const g = maakVoorLobbyGast({ info: { ...INFO, avatar: { naam } }, transport: l.b, rand: makeRng(seed) });
    gasten.push(g); links.push(l); return g;
  };
  const stap = (sec, dt = 1 / 30) => { for (let i = 0; i < sec / dt; i++) { klok += dt; lobby.tick(dt); for (const g of gasten) g.tick(dt); for (const l of links) l.advance(dt); } };
  return { lobby, gasten, links, sluitAan, stap, klok: () => klok };
}

t('de sessie bestaat zodra er gehost wordt: kamer, id en een lege spelerslijst met alleen de host, standaard privé', () => {
  const r = kamer();
  const s = r.lobby.staat();
  assert.equal(s.fase, FASE.WACHT); assert.equal(s.spelers.length, 1); assert.equal(s.spelers[0].naam, 'Anne');
  assert.equal(r.lobby.hub.openbaar, null, 'standaard privé (constitution 10)');
  assert.ok(s.id && s.id.length >= 6);
  assert.ok(!JSON.stringify(s).match(/\d+\.\d+\.\d+\.\d+/), 'geen IP-adres in de staat');
});
t('een gast sluit aan terwijl de host nog niets geladen heeft; beide kanten zien de spelerslijst', () => {
  const r = kamer(); const g = r.sluitAan('Bram'); r.stap(2);
  assert.equal(g.ses.status, 'ok'); assert.equal(g.slot(), 1);
  assert.deepEqual(r.lobby.staat().spelers.map((x) => x.slot), [0, 1]);
  assert.ok(g.staat, 'de gast kreeg de staat'); assert.deepEqual(g.staat.sp.map((x) => x.s), [0, 1]);
});
t('ready, savegame en moeilijkheid zijn per speler en komen bij iedereen aan', () => {
  const r = kamer(); const g = r.sluitAan(); r.stap(1);
  g.kiesSavegame('slot2'); g.zetNiveau('uitdagend'); g.zetReady(true);
  r.lobby.zet(0, { sg: 'nieuw', niv: 'ontspannen' }); r.stap(1);
  const sp = r.lobby.staat().spelers;
  assert.equal(sp[1].savegame, 'slot2'); assert.equal(sp[1].niveau, 'uitdagend'); assert.equal(sp[1].ready, true);
  assert.equal(sp[0].savegame, 'nieuw'); assert.equal(sp[0].niveau, 'ontspannen'); assert.equal(sp[0].ready, false);
  assert.equal(g.staat.sp.find((x) => x.s === 1).sg, 'slot2', 'ook de gast ziet zijn eigen keuze terug');
  assert.equal(g.staat.sp.find((x) => x.s === 0).n, 'ontspannen', 'en die van de ander');
});
t('rommel wordt genegeerd: een pad als savegame, een onbekend niveau, een kapot bericht', () => {
  assert.equal(schoonSavegame('../../etc/passwd'), null); assert.equal(schoonSavegame('slot1'), 'slot1'); assert.equal(schoonSavegame('nieuw'), 'nieuw');
  const r = kamer(); const g = r.sluitAan(); r.stap(1);
  g.kiesSavegame('C:/x/y'); g.zetNiveau('onmogelijk'); r.lobby.ontvang(1, null); r.lobby.ontvang(1, { k: 'vlzet', sg: 5, niv: {} }); r.stap(1);
  const e = r.lobby.staat().spelers[1]; assert.equal(e.savegame, null); assert.equal(e.niveau, null);
});
t('laden begint pas als iedereen klaar is; iedereen kan starten, niet alleen de host', () => {
  const r = kamer(); const g = r.sluitAan(); r.stap(1);
  assert.equal(r.lobby.startMag(), false);
  g.vraagStart(); r.stap(1);
  assert.equal(r.lobby.staat().fase, FASE.WACHT, 'de host is nog niet klaar');
  r.lobby.zet(0, { ready: true }); r.stap(1); assert.equal(r.lobby.startMag(), true);
  g.vraagStart(); r.stap(1);
  assert.equal(r.lobby.staat().fase, FASE.LADEN); assert.equal(g.fase, FASE.LADEN); assert.equal(g.moetLaden(), true);
});
t('een gast die laadt mag niet in een half geladen wereld: magWereldIn pas na eigen geladen én een spelende sessie', () => {
  const r = kamer(); const g = r.sluitAan(); r.stap(1); g.zetReady(true); r.lobby.zet(0, { ready: true }); r.stap(1); r.lobby.vraagStart(0); r.stap(1);
  assert.equal(r.lobby.staat().fase, FASE.LADEN);
  assert.equal(g.magWereldIn(), false);
  r.lobby.meldGeladen(0); r.lobby.overdragen(); r.stap(1);
  assert.equal(g.fase, FASE.SPELEN); assert.equal(g.magWereldIn(), false, 'de sessie speelt, maar zijn eigen wereld is nog niet klaar');
  g.meldGeladen(); r.stap(1); assert.equal(g.magWereldIn(), true);
});
t('voortgang per speler en "wachten op ..." verdwijnt als iedereen geladen is', () => {
  const r = kamer(); const a = r.sluitAan('Bram'); const b = r.sluitAan('Cas'); r.stap(1);
  r.lobby.zet(0, { ready: true }); a.zetReady(true); b.zetReady(true); r.stap(1); r.lobby.vraagStart(0); r.stap(1);
  assert.equal(r.lobby.staat().fase, FASE.LADEN);
  r.lobby.meldVoortgang(0, 60); a.meldVoortgang(40); r.stap(1);
  const s = r.lobby.staat(); assert.equal(s.spelers.find((x) => x.slot === 0).pct, 60); assert.equal(s.spelers.find((x) => x.slot === 1).pct, 40);
  assert.match(s.wachtRegel, /^Wachten op /); assert.match(s.wachtRegel, /Bram \(40%\)/); assert.ok(b.staat.wacht.length >= 1, 'ook gasten zien op wie er gewacht wordt');
  r.lobby.meldGeladen(0); a.meldGeladen(); b.meldGeladen(); r.stap(1);
  assert.equal(r.lobby.staat().wachtRegel, ''); assert.deepEqual(b.staat.wacht, []);
});
t('de hub gaat naar de wereld: dezelfde sessie, dezelfde plek, de gast hervat met zijn token (geen nieuwe join)', () => {
  const r = kamer(); const g = r.sluitAan('Bram'); r.stap(1); g.zetReady(true); r.lobby.zet(0, { ready: true }); r.stap(1); r.lobby.vraagStart(0); r.stap(1);
  const idVoor = r.lobby.staat().id, tok = g.token(), slot = g.slot();
  r.lobby.meldGeladen(0); const over = r.lobby.overdragen();
  assert.ok(over && over.hub === r.lobby.hub);
  // startHost neemt over: de wereld krijgt de eigen sim en terugroepers; seed, info en caps blijven
  const joins = [];
  const echt = { applyInput() {}, snapshot: () => ({ players: [], shared: { money: 0, wanted: 0, clock: 0 }, mission: { stage: 0, state: 'none', present: 0 }, entities: [] }), fullState: () => ({ echt: 1 }) };
  assert.equal(over.hub.neemOver({ sim: echt, info: { ...INFO, versie: 'nieuw' }, seed: 99, onJoin: (s) => joins.push(s) }), 1);
  assert.equal(over.hub.cfg.seed, 7, 'de seed van de wachtkamer blijft'); assert.equal(over.hub.cfg.info.version, 'x');
  over.hub.meldBestaandeGasten(); assert.deepEqual(joins, [1], 'de gast krijgt zijn figuur in de wereld');
  // de gast start zijn wereld en hervat op een nieuwe ClientSession (zoals startClient met opts.voorToken)
  const l2 = createLink({ latency: 0.03, seed: 77 }); over.hub.accept(l2.a);
  const ses2 = new ClientSession(l2.b, { token: tok, info: { ...INFO }, caps: [] }, makeRng(5));
  for (let i = 0; i < 90; i++) { over.hub.tick(1 / 30); ses2.tick(1 / 30); l2.advance(1 / 30); }
  assert.equal(ses2.joined, true); assert.equal(ses2.slot, slot, 'dezelfde plek'); assert.equal(ses2.token, tok); assert.equal(ses2.welcome.resumed, true);
  assert.equal(over.hub.id, idVoor, 'dezelfde sessie'); assert.equal(over.hub.roster.spelers.length, 2, 'geen tweede plek voor dezelfde gast');
});
t('joinen kan ook tijdens het laden en na de start (late join) zonder iemand te blokkeren', () => {
  const r = kamer(); const a = r.sluitAan('Bram'); r.stap(1); a.zetReady(true); r.lobby.zet(0, { ready: true }); r.stap(1); r.lobby.vraagStart(0); r.stap(1);
  assert.equal(r.lobby.staat().fase, FASE.LADEN);
  const laat = r.sluitAan('Dirk'); r.stap(2);
  assert.equal(laat.ses.status, 'ok', 'de nieuwe speler kwam binnen terwijl er geladen wordt'); assert.equal(laat.fase, FASE.LADEN);
  r.lobby.meldGeladen(0); a.meldGeladen(); r.stap(1);
  assert.equal(r.lobby.sync.stand(r.klok()).wachtOp.map((w) => w.slot).join(), '2', 'wie net aansloot wordt wel afgewacht voor het laden, nooit voor altijd');
  r.lobby.overdragen(); const nog = r.sluitAan('Eef'); r.stap(2);
  assert.equal(nog.ses.status, 'ok'); assert.equal(nog.fase, FASE.SPELEN, 'late join in een spelende sessie'); assert.equal(nog.moetLaden(), true);
});
t('een gast die wegvalt tijdens het laden houdt de rest niet tegen; hij kan terugkomen met zijn token', () => {
  const r = kamer(); const a = r.sluitAan('Bram'); const b = r.sluitAan('Cas'); r.stap(1);
  r.lobby.zet(0, { ready: true }); a.zetReady(true); b.zetReady(true); r.stap(1); r.lobby.vraagStart(0); r.stap(1);
  r.lobby.meldGeladen(0); a.meldGeladen(); r.stap(1);
  assert.equal(r.lobby.sync.stand(r.klok()).wachtOp.length, 1);
  r.links[1].cut(); r.stap(8); // Cas valt weg
  assert.equal(r.lobby.sync.stand(r.klok()).klaar, true, 'wie wegvalt telt niet meer mee');
  assert.equal(r.lobby.staat().spelers.find((x) => x.slot === 2).verbinding, 'lost');
});
t('de host valt weg tijdens het laden: de gasten merken het binnen HOST_WEG_S en gaan terug (de sessie is voorbij)', () => {
  const r = kamer(); const a = r.sluitAan('Bram'); r.stap(1); a.zetReady(true); r.lobby.zet(0, { ready: true }); r.stap(1); r.lobby.vraagStart(0); r.stap(1);
  assert.equal(a.hostWeg(), false);
  r.links[0].cut(); // de host-kant is weg
  r.stap(HOST_WEG_S - 5, 1 / 10); assert.equal(a.hostWeg(), false, 'nog niet te vroeg opgeven');
  r.stap(20, 1 / 10); assert.equal(a.hostWeg(), true);
  assert.equal(a.magWereldIn(), false, 'nooit een wereld in zonder host');
});
t('stoppen sluit de sessie: de lijst is leeg en niemand kan meer joinen', () => {
  const r = kamer(); r.sluitAan(); r.stap(1); r.lobby.stop();
  assert.equal(r.lobby.staat().fase, FASE.GESTOPT); assert.equal(r.lobby.hub.sessions.size, 0);
});
t('een oudere ontvanger (zonder v of k) negeert de berichten; de gast negeert een vlstaat zonder lijst', () => {
  const r = kamer(); const g = r.sluitAan(); r.stap(1);
  const voor = g.staat; g.ses.onevent({ k: 'vlstaat', fase: 'x' }); g.ses.onevent({ k: 'onbekend' }); g.ses.onevent(null);
  assert.equal(g.staat, voor);
});
t('de spelersgrens: een volle wachtkamer weigert de vijfde speler zoals een gewone sessie', () => {
  const r = kamer({ max: 4 }); for (let i = 0; i < 4; i++) r.sluitAan('S' + i); r.stap(3);
  assert.equal(r.gasten.filter((g) => g.ses.status === 'ok').length, 3);
});
console.log(`voorlobby_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
