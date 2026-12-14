// Samen spelen (#95): uitnodigscherm als toestandsmachine (game/js/lobby.js).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as L from '../game/js/lobby.js';
import * as G from '../game/js/coopgate.js';
import { REASON_TEXT } from '../game/js/net/protocol.js';
import { makeCode } from '../game/js/net/pairing.js';

let n = 0;
const t = (name, f) => { f(); n++; };
const run = (caps, ...evs) => evs.reduce((s, e) => L.reduce(s, e), L.createLobby(caps));
const APP = { direct: true, rtc: true };
const WEB = { direct: false, rtc: true };
const DIRECT_CODE = makeCode({ ip: '84.12.34.56', port: 41000, key: 'ABCDEFGH' });

t('start: twee keuzes, geen keuze per save of bij het starten', () => {
  const v = L.view(L.createLobby(APP));
  assert.deepEqual(v.buttons.map((b) => b.act), ['kies-host', 'kies-gast', 'lijst', 'diag']);
  assert.deepEqual(v.buttons.map((b) => b.label), ['Iemand uitnodigen', 'Ik heb een kamercode gekregen', 'Openbare sessies', 'Verbinding testen']);
  assert.match(v.lines[0], /eigen voortgang/); assert.match(v.lines[1], /Tammo/);
  // #1223: één regel in beeld, de uitleg in de vouw Meer uitleg
  assert.equal(v.kern, 1); assert.ok(v.lines[0].length < 80, 'de eerste regel is kort');
});
t('methode: kamercode altijd, IP-adres alleen in de desktop-app', () => {
  assert.deepEqual(L.view(run(APP, { t: 'kies', rol: 'host' })).buttons.map((b) => b.act), ['route-kamer', 'route-direct', 'diag', 'terug']);
  assert.deepEqual(L.view(run(WEB, { t: 'kies', rol: 'host' })).buttons.map((b) => b.act), ['route-kamer', 'diag', 'terug']);
  const s = run(WEB, { t: 'kies', rol: 'host' }, { t: 'route', route: 'direct' });
  assert.equal(s.step, 'methode'); assert.match(s.error, /desktop-app/);
});
t('nooit stilzwijgend verbinden: de toestemming komt eerst, met de vaste tekst', () => {
  const s = run(APP, { t: 'kies', rol: 'host' }, { t: 'route', route: 'kamer' });
  assert.equal(s.step, 'toestemming');
  const v = L.view(s);
  assert.equal(v.lines[0], L.CONSENT_TEXT);
  assert.match(v.lines[0], /IP-adres/); assert.match(v.lines[0], /openbare servers/); assert.match(v.lines[0], /niet naar een server van ons|Naar een server van ons gaat er niets/);
  assert.deepEqual(v.buttons.map((b) => b.label), ['Akkoord en verbinden', 'Annuleren']);
  assert.equal(v.consent.remember, false, 'het vinkje "Niet meer vragen" staat er en begint uit');
  // de directe route is de enige die zijn poort noemt; de kamercode-route zegt hetzelfde in één regel
  const direct = L.view(run(APP, { t: 'kies', rol: 'host' }, { t: 'route', route: 'direct' }));
  assert.equal(direct.lines[0], L.CONSENT_TEXT, 'één uitleg voor elke route (#526)');
  assert.match(direct.lines[1], /poort/); assert.match(direct.lines[1], /geen servers van anderen/);
  assert.equal(direct.lines.length, 2, 'en alleen de directe route voegt iets toe');
  assert.equal(L.reduce(s, { t: 'code', code: 'x' }).step, 'host-wacht', 'code zonder akkoord komt niet voor in de UI: akkoord vooraf');
  assert.equal(L.reduce(run(APP, { t: 'kies', rol: 'host' }), { t: 'akkoord' }).step, 'methode', 'akkoord werkt alleen op het toestemmingsscherm');
  assert.equal(L.hasConsent(s), false, 'zonder akkoord is er geen toestemming');
});
t('één toestemming per sessie: na het akkoord vraagt geen enkele route het nog een keer (#526)', () => {
  // host: akkoord op de kamercode-route, daarna de test, een tweede route en een terugkeer naar het beginscherm
  const akkoord = run(APP, { t: 'kies', rol: 'host' }, { t: 'route', route: 'kamer' }, { t: 'akkoord' });
  assert.equal(akkoord.step, 'host-maakt-code'); assert.equal(L.hasConsent(akkoord), true);
  let s = L.reduce(akkoord, { t: 'code', code: 'K3J9D-8F2MN' });
  s = L.reduce(s, { t: 'status', status: 'ok' }); assert.equal(s.step, 'verbonden');
  assert.equal(L.reduce(s, { t: 'terug' }).step, 'verbonden', 'terug uit een lopende sessie laat je zitten');
  // de test: geen vraag meer, meteen meten
  assert.equal(L.reduce(s, { t: 'diag' }).step, 'diag-bezig');
  // een andere route in dezelfde sessie: ook meteen door
  assert.equal(L.reduce(s, { t: 'route', route: 'direct' }).step, 'host-maakt-code');
  // terug naar het beginscherm houdt de toestemming van deze sessie
  const start = L.reduce(s, { t: 'verbreek' });
  assert.equal(start.step, 'start'); assert.equal(L.hasConsent(start), true, 'dezelfde sessie: het akkoord blijft');
  assert.equal(L.reduce(start, { t: 'lijst-vraag' }).step, 'lijst', 'de lijst zonder tweede scherm');
  assert.equal(L.reduce(L.reduce(start, { t: 'kies', rol: 'gast' }), { t: 'invoer', text: 'K3J9D-8F2MN' }).step, 'verbinden', 'de kamercode zonder tweede scherm');
  // een nieuwe sessie (een nieuwe lobby) vraagt het weer: het akkoord is per sessie, niet voor altijd
  assert.equal(L.view(L.createLobby(APP)).consent, null);
  assert.equal(run(APP, { t: 'kies', rol: 'host' }, { t: 'route', route: 'kamer' }).step, 'toestemming', 'een nieuwe sessie begint weer bij de vraag');
});
t('"Niet meer vragen" op dit apparaat: het vinkje bewaart de keuze, ook voor een volgende sessie (#526)', () => {
  const gevraagd = run(APP, { t: 'kies', rol: 'host' }, { t: 'route', route: 'kamer' });
  const gevinkt = L.reduce(gevraagd, { t: 'consent-vink', aan: true });
  assert.equal(gevinkt.consentRemember, true);
  assert.equal(L.view(gevinkt).consent.remember, true, 'het vinkje staat aan op het scherm');
  assert.equal(L.hasConsent(gevinkt), false, 'het vinkje alleen is nog geen toestemming');
  const akkoord = L.reduce(gevinkt, { t: 'akkoord' });
  assert.equal(akkoord.consentSaved, true, 'akkoord met het vinkje bewaart de keuze voor dit apparaat');
  // een volgende sessie op dit apparaat slaat het scherm over, ook voor de lijst uit het hoofdmenu
  assert.equal(L.hasConsent(L.createLobby({ ...APP, consentSaved: true })), true);
  assert.equal(run({ ...APP, consentSaved: true }, { t: 'kies', rol: 'host' }, { t: 'route', route: 'kamer' }).step, 'host-maakt-code');
  assert.equal(L.createLobby({ ...APP, consentSaved: true, keuze: 'gast', lijst: true }).step, 'lijst');
  // wie het vinkje niet zet, houdt alleen het akkoord van deze sessie: het apparaat onthoudt niets
  assert.equal(L.reduce(L.reduce(gevraagd, { t: 'consent-vink', aan: false }), { t: 'akkoord' }).consentSaved, false);
  assert.equal(L.hasConsent(L.createLobby(APP)), false, 'een nieuwe sessie zonder vinkje vraagt het weer');
  // de keuze zit niet vast: op het beginscherm staat Toestemming intrekken, en daarna vraagt het weer
  const bewaard = L.createLobby({ ...APP, consentSaved: true });
  const startKnop = L.view(bewaard).buttons.find((b) => b.act === 'consent-vergeet');
  assert.ok(startKnop && startKnop.label === 'Toestemming intrekken');
  assert.match(L.view(bewaard).lines.join(' '), /vraagt het daarom niet meer/);
  const terug = L.reduce(bewaard, { t: 'consent-vergeet' });
  assert.equal(terug.consentSaved, false); assert.equal(L.hasConsent(terug), false);
  assert.equal(L.view(terug).buttons.some((b) => b.act === 'consent-vergeet'), false, 'de knop is weer weg');
  assert.equal(L.reduce(terug, { t: 'route', route: 'kamer' }).step, 'toestemming', 'en het scherm komt terug');
});
// (#526) Het vinkje hoort bij het scherm waarop het staat: annuleren op de lijst of de test mag het akkoord op
// een route daarna niet stilzwijgend "Niet meer vragen" laten betekenen. De speler koos dat daar niet.
t('een vinkje van een geannuleerd scherm telt niet mee op een ander scherm (#526)', () => {
  const naarLijst = run(APP, { t: 'kies', rol: 'gast' }, { t: 'lijst-vraag' });
  assert.equal(naarLijst.step, 'lijst-vraag');
  const gevinktOpLijst = L.reduce(naarLijst, { t: 'consent-vink', aan: true });
  const geannuleerd = L.reduce(gevinktOpLijst, { t: 'lijst-terug' });
  assert.equal(geannuleerd.consentRemember, false, 'annuleren laat het vinkje vallen');
  assert.equal(geannuleerd.consentSaved, false);
  const akkoord = L.reduce(L.reduce(L.reduce(geannuleerd, { t: 'kies', rol: 'host' }), { t: 'route', route: 'kamer' }), { t: 'akkoord' });
  assert.equal(akkoord.consented, true, 'het akkoord geldt wel voor deze sessie');
  assert.equal(akkoord.consentSaved, false, 'maar bewaart het apparaat niet: dat vinkje was van een ander scherm');
  assert.equal(L.hasConsent(L.createLobby(APP)), false, 'een nieuwe sessie vraagt het dus weer');
  // hetzelfde voor de test: annuleren na het vinkje laat de keuze vallen
  const diagGevinkt = L.reduce(run(APP, { t: 'diag' }), { t: 'consent-vink', aan: true });
  assert.equal(diagGevinkt.consentRemember, true);
  const diagTerug = L.reduce(diagGevinkt, { t: 'diag-terug' });
  assert.equal(diagTerug.consentRemember, false);
  assert.equal(diagTerug.consentSaved, false);
});
t('host-pad (kamercode): akkoord, code tonen, gast verbindt, je medespeler naast je', () => {
  let s = run(APP, { t: 'kies', rol: 'host' }, { t: 'route', route: 'kamer' }, { t: 'akkoord' });
  assert.equal(s.step, 'host-maakt-code');
  s = L.reduce(s, { t: 'code', code: 'K3J9D-8F2MN' });
  const v = L.view(s); assert.equal(v.code, 'K3J9D-8F2MN'); assert.match(v.lines[0], /medespeler naast je/);
  s = L.reduce(s, { t: 'status', status: 'ok' });
  assert.equal(s.step, 'verbonden'); assert.match(L.view(s).lines[0], /medespeler/);
  assert.equal(L.view(s).buttons.at(-1).label, 'Iedereen stoppen');
});
t('host-pad (IP-adres): zonder UPnP de melding en de lokale code in beeld, niet dubbel', () => {
  const s = run(APP, { t: 'kies', rol: 'host' }, { t: 'route', route: 'direct' }, { t: 'akkoord' },
    { t: 'code', code: 'GDE2-192.168.1.5:41000-ABCDEFGH-3C4D', lanCode: 'GDE2-192.168.1.5:41000-ABCDEFGH-3C4D', note: 'Je router antwoordt niet op automatisch poorten openen.' });
  const lines = L.view(s).lines.join(' ');
  assert.match(lines, /router antwoordt niet/); assert.doesNotMatch(lines, /lokale code:/);
});
t('constitutie 10 (G14): de gastheer van de directe route ziet nooit een IP-adres, ook niet in de wachtkamer; kopiëren kan wel', () => {
  const IP = /d{1,3}(?:.d{1,3}){3}/;
  const s = run(APP, { t: 'kies', rol: 'host' }, { t: 'route', route: 'direct' }, { t: 'akkoord' },
    { t: 'code', code: 'GDE2-84.12.34.56:41000-ABCDEFGH-3C4D', lanCode: 'GDE2-192.168.1.5:41000-ABCDEFGH-9F9F', note: '' });
  const v = L.view(s);
  assert.equal(s.step, 'host-wacht');
  assert.equal(s.code, 'GDE2-84.12.34.56:41000-ABCDEFGH-3C4D', 'de echte code blijft in de staat, voor het klembord');
  assert.doesNotMatch(String(v.code), IP, 'de code op het scherm draagt geen adres');
  assert.equal(v.code, L.IP_VERBORGEN);
  assert.doesNotMatch(v.lines.join(' '), IP, 'geen regel noemt het adres, ook de lokale code niet');
  assert.ok(v.buttons.some((b) => b.act === 'kopieer') && v.buttons.some((b) => b.act === 'kopieer-lan'), 'de code en de lokale code gaan via een knop');
  const w = L.reduce(s, { t: 'spelers', lijst: [{ slot: 0, naam: 'Jij' }, { slot: 1, naam: 'Gast' }], max: 8 });
  assert.equal(w.step, 'verbonden'); assert.ok(L.view(w).code, 'er is nog plek: de (afgeschermde) code staat er');
  const vw = L.view(w);
  assert.doesNotMatch(JSON.stringify(vw), IP, 'ook verbonden: nergens een adres in beeld');
  const k = run(APP, { t: 'kies', rol: 'host' }, { t: 'route', route: 'kamer' }, { t: 'akkoord' }, { t: 'code', code: 'K3J9D-8F2MN' });
  assert.equal(L.view(k).code, 'K3J9D-8F2MN', 'een kamercode staat gewoon in beeld');
  assert.equal(L.codeOpScherm('K3J9D-8F2MN'), 'K3J9D-8F2MN'); assert.equal(L.codeOpScherm('gde2-1.2.3.4:1-AAAAAAAA-0000'), L.IP_VERBORGEN); assert.equal(L.codeOpScherm(''), '');
});
t('gast typt: kamercode of koppelcode wordt herkend, rommel krijgt een Nederlandse melding', () => {
  assert.deepEqual(L.classifyInput('k3j9d-8f2mn'), { ok: true, route: 'kamer', room: 'K3J9D8F2MN' });
  assert.equal(L.classifyInput(DIRECT_CODE).route, 'direct');
  assert.match(L.classifyInput('').reason, /niets/);
  assert.match(L.classifyInput('hallo wereld').reason, /geen kamercode/);
  assert.match(L.classifyInput('GDE2-1.2.3.4:41000-ABCDEFGH-0000').reason, /klopt niet/);
});
t('het kamercodeveld houdt wat je typt vast als het scherm opnieuw tekent (review 0.63)', () => {
  let s = run(WEB, { t: 'kies', rol: 'gast' });
  assert.equal(L.view(s).input.label, 'Kamercode of koppelcode', 'het veld heeft een eigen label voor de schermlezer');
  s = L.reduce(s, { t: 'invoer-typ', tekst: 'K3J9' });
  assert.equal(s.step, 'gast-typt', 'typen keurt de code nog niet');
  assert.equal(L.view(s).input.value, 'K3J9', 'de getypte tekst staat in de staat, niet alleen in het veld');
  assert.equal(L.view(s).error, '', 'tijdens het typen geen foutmelding');
  // elke nieuwe tekening leest dezelfde staat: de tekst blijft staan
  assert.equal(L.view(s).input.value, 'K3J9', 'opnieuw tekenen verliest de tekst niet');
  // Verder keurt hem; ook een fout bewaart wat er stond
  let fout = L.reduce(s, { t: 'invoer', text: 'K3J9' });
  assert.match(fout.error, /geen kamercode/);
  assert.equal(L.view(fout).input.value, 'K3J9', 'ook bij een fout blijft de invoer staan');
  assert.equal(L.view(L.reduce(fout, { t: 'invoer-typ', tekst: 'K3J9D' })).error, '', 'opnieuw typen wist de oude foutmelding');
  s = L.reduce(s, { t: 'invoer', text: 'K3J9D-8F2MN' });
  assert.equal(s.invoerDraft, 'K3J9D-8F2MN', 'de gekeurde code blijft als invoer bewaard');
  assert.equal(s.step, 'toestemming');
  // zonder eigen invoer toont het veld de laatst gebruikte code; de ruwe invoer is begrensd
  assert.equal(L.view(run({ ...WEB, laatsteCode: 'K3J9D-8F2MN' }, { t: 'kies', rol: 'gast' })).input.value, 'K3J9D-8F2MN');
  const lang = L.reduce(run(WEB, { t: 'kies', rol: 'gast' }), { t: 'invoer-typ', tekst: 'x'.repeat(300) });
  assert.equal(L.view(lang).input.value.length, L.INVOER_MAX);
});
t('gast-pad: invoer, toestemming, akkoord, verbinden, verbonden', () => {
  let s = run(WEB, { t: 'kies', rol: 'gast' });
  assert.ok(L.view(s).input);
  s = L.reduce(s, { t: 'invoer', text: 'K3J9D-8F2MN' });
  assert.equal(s.step, 'toestemming'); assert.equal(s.invoer.room, 'K3J9D8F2MN');
  s = L.reduce(s, { t: 'akkoord' }); assert.equal(s.step, 'verbinden');
  s = L.reduce(s, { t: 'status', status: 'ok' });
  assert.equal(s.step, 'verbonden'); assert.equal(L.view(s).buttons[0].label, 'Spel verlaten');
  assert.match(L.view(s).lines.join(' '), /terug waar je was/);
});
t('gast in de browser kan geen adres van de directe route gebruiken', () => {
  const s = run(WEB, { t: 'kies', rol: 'gast' }, { t: 'invoer', text: DIRECT_CODE });
  assert.equal(s.step, 'gast-typt'); assert.match(s.error, /desktop-app/);
});
t('de laatste code staat alvast ingevuld; geweigerd toont de reden en terug gaat naar start', () => {
  let s = run({ ...APP, laatsteCode: 'K3J9D-8F2MN' }, { t: 'kies', rol: 'gast' });
  assert.equal(L.view(s).input.value, 'K3J9D-8F2MN');
  s = L.reduce(L.reduce(s, { t: 'verbinden' }), { t: 'status', status: 'geweigerd', reason: 'versie' });
  assert.equal(L.view(s).title, 'Andere versie'); assert.match(L.view(s).lines[0], /niet dezelfde versie/); assert.match(L.view(s).lines[1], /nieuwste versie/);
  assert.equal(L.reduce(s, { t: 'terug' }).step, 'start');
});
t('Verbinden… toont de kamer en zegt na een halve minuut wat er aan de hand kan zijn (#985)', () => {
  let s = run(WEB, { t: 'kies', rol: 'gast' });
  s = L.reduce(L.reduce(s, { t: 'invoer', text: 'K3J9D-8F2MN' }), { t: 'akkoord' });
  assert.equal(s.step, 'verbinden');
  assert.match(L.view(s).lines[0], /kamer K3J9D-8F2MN/);
  assert.doesNotMatch(L.view(s).lines.join(' '), /typefout/);
  s = L.reduce(s, { t: 'verbind-tik', n: 3 });
  assert.match(L.view(s).lines[0], /nog niet geantwoord/);
  s = L.reduce(s, { t: 'verbind-tik', n: 6 });
  assert.match(L.view(s).lines.join(' '), /typefout/);
  assert.equal(L.reduce(L.reduce(s, { t: 'status', status: 'ok' }), { t: 'verbind-tik', n: 9 }).wachtTik, 6, 'een tik na het verbinden verandert niets');
});
t('wachtscherm van de gast: de wereld van de ander staat stil tot je terug bent (#985)', () => {
  const g = run(APP, { t: 'kies', rol: 'gast' }, { t: 'status', status: 'lost' });
  assert.match(L.view(g).lines[0], /wereld van .* staat stil tot jij weer verbonden bent/);
  const h = run(APP, { t: 'kies', rol: 'host' }, { t: 'status', status: 'ok' }, { t: 'status', status: 'lost' });
  assert.match(L.view(h).lines[0], /Het spel staat stil/);
});
t('wegvallen: spel pauzeert en wacht; host kan Alleen verder, gast Stoppen; hervatten per rol', () => {
  let h = run(APP, { t: 'kies', rol: 'host' }, { t: 'status', status: 'ok' }, { t: 'status', status: 'lag' });
  assert.match(L.view(h).lines.join(' '), /haperde/);
  h = L.reduce(h, { t: 'status', status: 'lost' });
  assert.match(L.view(h).lines[0], /staat stil/);
  assert.deepEqual(L.view(h).buttons.map((b) => b.label), ['Opnieuw verbinden', 'Nu zonder de ander verder', 'Verbinding testen']);
  assert.equal(L.reduce(h, { t: 'hervat' }).step, 'host-maakt-code');
  const g = run(APP, { t: 'kies', rol: 'gast' }, { t: 'status', status: 'lost' });
  assert.deepEqual(L.view(g).buttons.map((b) => b.label), ['Opnieuw verbinden', 'Stoppen', 'Verbinding testen']);
  assert.equal(L.reduce(g, { t: 'hervat' }).step, 'gast-typt');
});
t('het wacht-scherm tijdens het spel start direct op "verbroken"', () => {
  const s = L.createLobby({ direct: true, start: 'verbroken', rol: 'host' });
  assert.equal(L.view(s).buttons[1].label, 'Nu zonder de ander verder');
});
t('uit een lopende sessie ga je alleen met verbreken; de ander weg zet alles terug', () => {
  const s = run(APP, { t: 'kies', rol: 'host' }, { t: 'status', status: 'ok' });
  assert.equal(L.reduce(s, { t: 'terug' }).step, 'verbonden');
  assert.equal(L.reduce(s, { t: 'verbreek' }).step, 'start');
  assert.equal(L.reduce(s, { t: 'status', status: 'weg' }).step, 'start');
});
t('#811: de wachtkamer en het samenscherm noemen 1+1=3 precies één keer', () => {
  const eenmaal = (lines) => lines.filter((x) => x.includes('1+1=3')).length;
  const wacht = L.view(run(APP, { t: 'kies', rol: 'host' }, { t: 'route', route: 'kamer' }, { t: 'akkoord' }, { t: 'code', code: 'ABC' }));
  assert.equal(eenmaal(wacht.lines), 1, 'Iemand uitnodigen: één uitleg');
  for (const rol of ['host', 'gast']) {
    const s = L.reduce(run(APP, { t: 'kies', rol }, { t: 'status', status: 'ok' }), { t: 'spelers', lijst: [{ slot: 0, char: 'tammo', naam: 'Tammo' }, { slot: 1, char: 'rik', naam: 'Rik' }, { slot: 2, char: 'bram', naam: 'Bram' }], max: 4 });
    const v = L.view(s);
    assert.equal(eenmaal(v.lines), 1, 'Je speelt samen (' + rol + '): één uitleg');
    assert.match(v.lines.join(' '), /met een tweede speler krijgt iedereen 50% meer loon, nooit meer dan 1,5×/, 'dezelfde formulering als de bonus');
  }
});

t('elke stap heeft een weergave met Nederlandse knoppen', () => {
  for (const step of ['start', 'methode', 'toestemming', 'host-maakt-code', 'host-wacht', 'gast-typt', 'verbinden', 'verbonden', 'verbroken', 'geweigerd']) {
    const v = L.view({ ...L.createLobby(APP), step, route: 'kamer', rol: 'host', reason: 'tegels' });
    assert.ok(v.title && v.buttons.length >= 1, step);
    for (const b of v.buttons) assert.ok(/^[A-Z]/.test(b.label), b.label);
  }
});
t('statusbadge en lagbeleid (na 5 s wacht het spel)', () => {
  assert.deepEqual(L.statusBadge('ok', 0.05), { level: 'goed', text: 'Verbonden' });
  assert.equal(L.statusBadge('ok', 0.4).level, 'traag'); assert.equal(L.statusBadge('lost').text, 'Verbinding weg');
  assert.deepEqual(L.lagPolicy(0.1), { freezeRemote: false, badge: false, hold: false });
  assert.equal(L.lagPolicy(6).hold, true);
});
const LIJST = (n, extra = {}) => [{ slot: 0, char: 'tammo', naam: 'Tammo' }, { slot: 1, char: 'anita', naam: 'Tessa' }, { slot: 2, char: 'bram', naam: 'Bram' }, { slot: 3, char: 'lotte', naam: 'Lotte', ...extra }].slice(0, n);
t('N spelers: de host ziet de telling en het maximum; het beheer per speler staat op het tabblad Spelers (#874)', () => {
  let s = run(APP, { t: 'kies', rol: 'host' }, { t: 'route', route: 'kamer' }, { t: 'akkoord' }, { t: 'code', code: 'K3J9D-8F2MN' });
  s = L.reduce(s, { t: 'spelers', lijst: LIJST(4), max: 4 });
  assert.equal(s.step, 'verbonden');
  const v = L.view(s);
  assert.equal(v.lines[0], 'Spelers (4 van 4).', 'de telling is kort; de namen staan als chips in de spelerslijst');
  assert.deepEqual(v.spelers.map((p) => p.naam), ['Tammo', 'Tessa', 'Bram', 'Lotte'], 'de namen gaan naar de chips');
  assert.deepEqual(v.buttons.filter((b) => b.act.startsWith('kick-')), [], 'geen losse kick-knop per speler meer (#874)');
  assert.deepEqual(v.buttons.filter((b) => b.act.startsWith('max-')).map((b) => b.act), ['max-8'], 'één limietknop, geen rij van vier (#434)');
  assert.equal(L.volgendeMax(4, 4), 8); assert.equal(L.volgendeMax(16, 3), 4); assert.equal(L.volgendeMax(8, 9), 12); assert.equal(L.volgendeMax(16, 16), 16);
  assert.equal(v.code, null, 'vol: de code hoeft niet meer getoond');
  const s6 = L.reduce(s, { t: 'spelers', lijst: LIJST(4), max: 8 });
  assert.equal(L.view(s6).code, 'K3J9D-8F2MN', 'er is weer plek: de code blijft zichtbaar');
  assert.match(L.view(s6).lines.join(' '), /nog plek/);
});
t('#874: met 16 spelers blijven de telling en de knoppen kort; de namen gaan naar de chips', () => {
  const veel = Array.from({ length: 16 }, (_, i) => ({ slot: i, char: i ? 'rik' : 'tammo', naam: i ? `Speler ${i}` : 'Tammo' }));
  let s = run(APP, { t: 'kies', rol: 'host' }, { t: 'route', route: 'kamer' }, { t: 'akkoord' }, { t: 'code', code: 'K3J9D-8F2MN' });
  s = L.reduce(s, { t: 'spelers', lijst: veel, max: 16 });
  const v = L.view(s);
  assert.equal(v.lines[0], 'Spelers (16 van 16).');
  assert.ok(v.lines[0].length < 30, 'geen namenzin van 250 tekens');
  assert.equal(v.spelers.length, 16, 'alle namen gaan naar de chips');
  assert.equal(v.buttons.filter((b) => b.act.startsWith('kick-')).length, 0, 'geen vijftien kick-knoppen');
  assert.ok(v.buttons.length <= 6, `de wachtkamer houdt hooguit een handvol knoppen: ${v.buttons.length}`);
});
t('N spelers: iedereen weg terwijl de uitnodiging openstaat: terug naar wachten op de code', () => {
  let s = run(APP, { t: 'kies', rol: 'host' }, { t: 'route', route: 'kamer' }, { t: 'akkoord' }, { t: 'code', code: 'K3J9D-8F2MN' });
  s = L.reduce(s, { t: 'spelers', lijst: LIJST(3), max: 4 }); assert.equal(s.step, 'verbonden');
  s = L.reduce(s, { t: 'spelers', lijst: LIJST(1), max: 4 }); assert.equal(s.step, 'host-wacht');
});
t('N spelers: een verbroken speler staat in de lijst; de pauze noemt de naam', () => {
  const s = L.reduce(run(APP, { t: 'kies', rol: 'host' }, { t: 'status', status: 'ok' }), { t: 'spelers', lijst: LIJST(3, {}).map((p) => (p.slot === 2 ? { ...p, verbinding: 'lost' } : p)), max: 4 });
  const v = L.view(s);
  assert.equal(v.lines[0], 'Spelers (3 van 4).');
  assert.equal(v.spelers.find((p) => p.slot === 2).verbinding, 'lost', 'de chips lezen de verbindingsstand per speler');
  const h = L.reduce(L.reduce(s, { t: 'hold', slot: 2, naam: 'Bram' }), { t: 'status', status: 'lost' });
  assert.match(L.view(h).lines[0], /Bram is niet meer bereikbaar/); assert.match(L.view(h).lines[1], /zonder Bram.*er wordt niemand verwijderd/);
});
t('N spelers: de gast ziet de lijst en kiest zijn figuur: Tammo, Tessa of een eigen figuur uit de lijst (G48)', () => {
  let s = run(APP, { t: 'kies', rol: 'gast' });
  // (#516) elke gast, ook plek 1, kiest een eigen figuur: de lijst heeft er nu 16 (Roos erbij voor 16 spelers, Wout voor de gastheer zonder eigen keuze, #1474).
  // G48 (besluit eigenaar 11-12): Tammo en Tessa staan er nu voor (wie het spel opende geeft een vrije als ze bezet zijn): 2 + 16.
  assert.equal(L.view(s).wensen.length, 18);
  assert.deepEqual(L.view(s).wensen.slice(0, 2).map((w) => w.id), ['tammo', 'anita'], 'Tammo en Tessa eerst');
  s = L.reduce(s, { t: 'wens', char: 'bram' }); assert.equal(s.wens, 'bram'); assert.equal(L.view(s).wensen.find((w) => w.id === 'bram').gekozen, true);
  assert.equal(L.reduce(s, { t: 'wens', char: 'tammo' }).wens, 'tammo');
  assert.equal(L.reduce(s, { t: 'wens', char: 'bestaatniet' }).wens, null);
  // G48: Tessa gevraagd, maar die was van een ander: de gast leest wat hij kreeg
  const sT = L.reduce(s, { t: 'wens', char: 'anita' });
  assert.match(L.jijRegel(sT, [{ slot: 1, char: 'sanne', naam: 'Sanne', avatar: { fig: 'tammo' } }], 1), /Tessa.*bezet.*Tammo/);
  assert.equal(L.jijRegel(sT, [{ slot: 1, char: 'sanne', naam: 'Sanne', avatar: { fig: 'anita' } }], 1), '');
  const v = L.reduce(L.reduce(s, { t: 'status', status: 'ok' }), { t: 'spelers', lijst: LIJST(3), max: 4 });
  assert.match(L.view(v).lines[0], /Spelers \(3 van 4\)/);
  // #642: een gast kan het spel ook verlaten én iedereen stoppen voorstellen
  assert.equal(L.view(v).buttons.length, 2);
  assert.deepEqual(L.view(v).buttons.map((b) => b.act), ['verbreek', 'stop-iedereen']);
});
t('#642: de gast ziet Spel starten in de wachtkamer en vraagt het de opener', () => {
  const s = L.reduce(run(APP, { t: 'kies', rol: 'gast' }, { t: 'status', status: 'ok' }, { t: 'spelers', lijst: LIJST(3), max: 4 }), { t: 'gate', aan: true });
  const acts = L.view(s).buttons.map((b) => b.act);
  assert.ok(acts.includes('start-spel'), 'ook een gast mag de wachtkamer starten', acts);
  assert.match(L.view(s).lines.join(' '), /druk zelf op 'Spel starten'/);
});
t('advies bij meer dan 4 spelers: prestaties, en voor de host uploadbandbreedte; niet bij 4 of minder', () => {
  const lijst = (n) => Array.from({ length: n }, (_, i) => ({ slot: i, char: i ? 'rik' : 'tammo', naam: i ? 'Rik' : 'Tammo' }));
  const host = (n) => L.view(L.reduce(run(APP, { t: 'kies', rol: 'host' }, { t: 'status', status: 'ok' }), { t: 'spelers', lijst: lijst(n), max: 16 })).lines.join(' ');
  assert.doesNotMatch(host(4), /trager/);
  assert.match(host(5), /Met 5 spelers kan het spel trager worden/); assert.match(host(5), /uploaden/);
  const gast = L.view(L.reduce(run(APP, { t: 'kies', rol: 'gast' }, { t: 'status', status: 'ok' }), { t: 'spelers', lijst: lijst(9), max: 16 })).lines.join(' ');
  assert.match(gast, /Met 9 spelers/); assert.doesNotMatch(gast, /uploaden/);
});
t('het maximum is standaard 8 en blijft tussen 4 en 16', () => {
  assert.equal(L.createLobby(APP).max, 8);
  const s = L.reduce(L.createLobby(APP), { t: 'spelers', lijst: [], max: 99 }); assert.equal(s.max, 16);
  assert.equal(L.reduce(L.createLobby(APP), { t: 'spelers', lijst: [], max: 2 }).max, 4);
});
t('Spel starten: uit zolang je alleen bent, aan met minstens twee spelers; een gast leest dat hij wacht', () => {
  const lijst = (n) => Array.from({ length: n }, (_, i) => ({ slot: i, char: i ? 'rik' : 'tammo', naam: i ? 'Rik' : 'Tammo', verbinding: 'ok' }));
  const GATE = { ...APP, startGate: true };
  const wacht = L.view(run(GATE, { t: 'kies', rol: 'host' }, { t: 'route', route: 'kamer' }, { t: 'akkoord' }, { t: 'code', code: 'ABC' }));
  const startWacht = wacht.buttons.find((b) => b.act === 'start-spel');
  assert.ok(startWacht && startWacht.disabled, 'alleen jij: Spel starten staat uit');
  // F3z (#1460): de uitleg staat bij de grijze knop (startInfo, de regel naast de knop) en op de knop zelf, niet alleen achter Meer info
  assert.match((wacht.startInfo || {}).hint || '', /minstens twee spelers/, 'alleen jij: de regel bij de knop zegt waarom hij grijs is');
  assert.match(startWacht.uitleg || '', /minstens twee spelers/, 'alleen jij: de grijze knop draagt zijn uitleg (tooltip en voorlezer)');
  assert.ok(wacht.startInfo.hint.length <= 70, 'de hint past in het tekstbudget van de wizard (HINT_MAX)');
  assert.equal(wacht.lines.filter((l) => /minstens twee spelers/.test(l)).length, 0, 'niet twee keer dezelfde uitleg');
  assert.equal(L.view(run({ ...APP, startGate: false }, { t: 'kies', rol: 'host' }, { t: 'route', route: 'kamer' }, { t: 'akkoord' }, { t: 'code', code: 'ABC' })).startInfo, null, 'zonder starthek geen hint');
  const host = (n) => L.view(L.reduce(run(GATE, { t: 'kies', rol: 'host' }, { t: 'status', status: 'ok' }), { t: 'spelers', lijst: lijst(n), max: 8 }));
  assert.equal(host(1).buttons.find((b) => b.act === 'start-spel').disabled, true);
  assert.match(host(1).buttons.find((b) => b.act === 'start-spel').uitleg, /minstens twee spelers/, 'ook in de wachtkamer met één speler zegt de knop waarom');
  assert.equal(host(2).buttons.find((b) => b.act === 'start-spel').uitleg, '', 'een knop die aan staat heeft geen uitleg-tooltip');
  assert.equal(host(2).buttons.find((b) => b.act === 'start-spel').disabled, false);
  const verloren = L.view(L.reduce(run(GATE, { t: 'kies', rol: 'host' }, { t: 'status', status: 'ok' }), { t: 'spelers', lijst: lijst(2).map((p) => ({ ...p, verbinding: p.slot ? 'lost' : 'ok' })), max: 8 }));
  assert.equal(verloren.buttons.find((b) => b.act === 'start-spel').disabled, true, 'een weggevallen speler telt niet mee');
  const gast = L.view(L.reduce(run(GATE, { t: 'kies', rol: 'gast' }, { t: 'status', status: 'ok' }), { t: 'spelers', lijst: lijst(2), max: 8 }));
  assert.match(gast.lines.join(' '), /Wacht op de anderen, of druk zelf op 'Spel starten'/); assert.match(gast.lines.join(' '), /Tammo heeft het spel geopend/); assert.doesNotMatch(gast.lines.join(' '), /gastheer|gastgever/i); assert.equal(gast.buttons.some((b) => b.act === 'start-spel'), true, 'een gast mag ook starten (#642)'); // #642: de gast vraagt het de opener
  const open = L.view(L.reduce(L.reduce(run(GATE, { t: 'kies', rol: 'gast' }, { t: 'status', status: 'ok' }), { t: 'spelers', lijst: lijst(2), max: 8 }), { t: 'gate', aan: false }));
  assert.doesNotMatch(open.lines.join(' '), /Wacht tot/, 'na het starten staat de wachttekst er niet meer');
});
t('jouw figuur (#455): geen vaste rol per plek; je leest wat je kreeg als je wens bezet was', () => {
  const lijst = (chars) => chars.map((c, i) => ({ slot: i, char: c, naam: { tammo: 'Tammo', anita: 'Tessa', bram: 'Bram', rik: 'Rik' }[c] }));
  const gast = (wens, chars, slot) => L.view(L.reduce(L.reduce(run(APP, { t: 'kies', rol: 'gast' }, ...(wens ? [{ t: 'wens', char: wens }] : []), { t: 'status', status: 'ok', partner: { slot } }), { t: 'spelers', lijst: lijst(chars), max: 8 }), { t: 'status', status: 'ok', partner: { slot } })).lines.join(' ');
  assert.match(gast(null, ['tammo', 'anita'], 1), /Anderen zien je als je figuur/);
  assert.doesNotMatch(gast(null, ['tammo', 'anita'], 1), /Jij speelt|eerste gast|plek 1/, 'geen vaste rol per plek meer');
  assert.match(gast('bram', ['tammo', 'anita'], 1), /Je koos Bram, maar die was al bezet: je kreeg Tessa/);
  assert.doesNotMatch(gast('bram', ['tammo', 'anita', 'bram'], 2), /Je koos/);
  assert.match(gast('bram', ['tammo', 'anita', 'bram', 'rik'], 3), /Je koos Bram, maar die was al bezet: je kreeg Rik/);
  const invoer = L.view(run(APP, { t: 'kies', rol: 'gast' })).lines.join(' ');
  assert.match(invoer, /Tammo, Tessa of een eigen figuur/); assert.match(invoer, /vrije figuur/); // G48: elke speler kiest zijn figuur
});
t('in een sessie lees je hoe anderen je zien en dat je op passief staat (#455, #447)', () => {
  const v = L.view(L.reduce(run(APP, { t: 'kies', rol: 'host' }, { t: 'status', status: 'ok' }), { t: 'spelers', lijst: [{ slot: 0, char: 'tammo', naam: 'Tammo' }, { slot: 1, char: 'anita', naam: 'Tessa' }], max: 8 }));
  const tekst = v.lines.join(' ');
  assert.match(tekst, /Anderen zien je als je figuur \(Blauw\)/);
  assert.match(tekst, /standaard op passief/); assert.match(tekst, /pauzemenu/i);
  assert.ok(v.lines.includes(L.PASSIEF_REGEL));
});
t('online-avatar (#455): naam hoogstens 16 tekens door het naamfilter, kleur uit de vaste set, bewaard per apparaat', () => {
  // leeg mag: dan geldt de naam van je figuur; de kleur is altijd een kleur uit de set
  assert.deepEqual(L.profielNaam(''), { ok: true, naam: '' });
  assert.equal(L.profielKleur('#5BD6A0'), '#5bd6a0');
  assert.equal(L.profielKleur('rood'), L.STANDAARD_KLEUR, 'alleen kleuren uit de vaste set');
  assert.equal(L.PROFIEL_KLEUREN.length, 8);
  // hetzelfde filter als een sessienaam (constitution 10) en geen verhaalnaam
  assert.equal(L.profielNaam('Bouwer').naam, 'Bouwer');
  assert.equal(L.profielNaam('kanker').ok, false);
  assert.equal(L.profielNaam('Tessa').ok, false);
  assert.match(L.profielNaam('x'.repeat(17)).reason, /16 tekens/);
  assert.equal(L.profielNaam('  een   naam  ').naam, 'een naam');
  // het formulier: beginwaarde uit de instellingen, en de view toont het op de schermen waar je samen gaat spelen
  const s = L.createLobby({ ...APP, onlineNaam: 'Bouwer', onlineKleur: '#e86a6a' });
  assert.deepEqual(s.profiel, { naam: 'Bouwer', kleur: '#e86a6a' });
  const v = L.view(s);
  assert.equal(v.profiel.naam, 'Bouwer'); assert.equal(v.profiel.kleur, '#e86a6a'); assert.equal(v.profiel.maxLength, 16);
  assert.match(v.profiel.tekst, /Anderen zien je als Bouwer \(Rood\)/);
  const kleur = L.reduce(s, { t: 'profiel', kleur: '#123456' });
  assert.equal(kleur.profiel.kleur, L.STANDAARD_KLEUR, 'een kleur buiten de set valt terug');
  const lang = L.reduce(s, { t: 'profiel', naam: 'x'.repeat(40) });
  assert.equal(lang.profiel.naam.length, 16, 'het veld kapt af op 16');
  const fout = L.reduce(L.reduce(s, { t: 'profiel', naam: 'kanker' }), { t: 'profiel-klaar' });
  assert.match(fout.profielFout, /kies een andere/); assert.equal(fout.profiel.naam, 'kanker', 'de invoer blijft staan; de UI bewaart hem niet');
  const goed = L.reduce(L.reduce(s, { t: 'profiel', naam: '  Sanne  ' }), { t: 'profiel-klaar' });
  assert.equal(goed.profiel.naam, 'Sanne'); assert.equal(goed.profielFout, '');
  assert.deepEqual(L.avatarUitProfiel({ naam: 'Tessa', kleur: '#5bd6a0' }), { naam: '', kleur: '#5bd6a0' });
});
t('hekBericht: een gast die midden in een spel aansluit bij een gastheer in de wachtkamer wacht ook (en gaat mee open)', () => {
  const w = {};
  G.setGate(false);
  assert.equal(G.hekBericht(w, true), true); assert.equal(G.gateOn(), true); assert.equal(w.coopHekMenu, true, 'main.js opent het menu');
  w.coopHekMenu = false; assert.equal(G.hekBericht(w, true), true); assert.equal(w.coopHekMenu, false, 'al in de wachtkamer: niet nogmaals openen');
  assert.equal(G.hekBericht(w, false), false); assert.equal(G.gateOn(), false); assert.equal(w.coopHek, false);
  assert.equal(G.hekBericht(w, false), false, 'geen hek meer: er verandert niets');
});
t('vaste sessie (#450): naam en vast id van een lopende sessie overleven een hertekend paneel en een overname', () => {
  // de hub gaf het paneel de openbare regel; een gast kreeg het id in het welkom
  const s = L.createLobby({ ...APP, openbaar: { naam: 'Zomeravond', id: 'abcdefghij' } });
  assert.equal(s.openbaar, true); assert.equal(s.openbaarNaam, 'Zomeravond'); assert.equal(s.sessieId, 'abcdefghij');
  assert.deepEqual(s.sessie, { id: 'abcdefghij', naam: 'Zomeravond' });
  // het paneel opent opnieuw (of een nieuwe gastheer neemt over): dezelfde regel, geen nieuwe
  const over = L.reduce(L.createLobby(APP), { t: 'adopteer', rol: 'host', route: 'kamer', code: 'K3J9D-8F2MN', lijst: [{ slot: 0, naam: 'Tammo' }], max: 4, slot: 0, openbaar: { naam: 'Zomeravond', id: 'abcdefghij' } });
  assert.equal(over.step, 'verbonden'); assert.equal(over.openbaar, true); assert.equal(over.openbaarNaam, 'Zomeravond'); assert.equal(over.sessieId, 'abcdefghij');
  assert.equal(L.view(over).buttons.some((b) => b.act === 'privaat'), true, 'het paneel zegt nog steeds dat hij openbaar is');
  // de gast die terugkomt: het id uit het welkom, ook na het einde van de verbinding
  const gast = L.reduce(L.createLobby({ ...APP, rtc: true }), { t: 'sessie', sessie: { id: 'abcdefghij', naam: 'Zomeravond' } });
  const weg = L.reduce(gast, { t: 'status', status: 'verbroken' });
  assert.deepEqual(weg.sessie, { id: 'abcdefghij', naam: 'Zomeravond' }, 'je onthoudt bij welke sessie je zat');
  // in de lijst is jouw sessie herkenbaar: je was hier (en een andere niet)
  const lijst = L.reduce(L.reduce(L.reduce(weg, { t: 'lijst-vraag' }), { t: 'lijst-go' }), { t: 'lijst-data', lijst: [
    { id: 'abcdefghij', naam: 'Zomeravond', spelers: 2, max: 4, versie: '0.46.0', room: 'K3J9D8F2MN', anders: false, vol: false, kan: true },
    { id: 'zzzzzzzzzz', naam: 'Ander spel', spelers: 1, max: 4, versie: '0.46.0', room: 'A2B3C4D5E6', anders: false, vol: false, kan: true },
  ] });
  const v = L.view(lijst);
  assert.equal(v.sessies[0].mijn, true); assert.match(v.sessies[0].tekst, /je was hier$/);
  assert.equal(v.sessies[1].mijn, false); assert.ok(!/je was hier/.test(v.sessies[1].tekst));
  // akkoord met een openbare naam onthoudt het id dat de hub maakte; zonder id blijft het oude staan
  let h = L.reduce(L.reduce(L.createLobby(APP), { t: 'kies', rol: 'host' }), { t: 'route', route: 'kamer' });
  h = L.reduce(h, { t: 'akkoord' }); h = L.reduce(h, { t: 'code', code: 'K3J9D-8F2MN' });
  h = L.reduce(L.reduce(h, { t: 'openbaar-vraag' }), { t: 'openbaar-ja', naam: 'Zomeravond', id: 'abcdefghij' });
  assert.equal(h.sessieId, 'abcdefghij'); assert.deepEqual(h.sessie, { id: 'abcdefghij', naam: 'Zomeravond' });
  assert.equal(L.reduce(L.reduce(L.reduce(h, { t: 'openbaar-vraag' }), { t: 'openbaar-ja', naam: 'Nieuwe naam' }), {}).sessieId, 'abcdefghij', 'zonder id blijft het vaste id staan');
  // helemaal privé blijft privé: niemand wordt zomaar openbaar
  assert.equal(L.createLobby(APP).openbaar, false); assert.equal(L.createLobby(APP).sessie, null);
});
t('spel overdragen (#439): de host kiest een speler in de wachtkamer; een gast, een IP-adres en een speler die weg is niet', () => {
  const host = (route = 'kamer') => L.reduce(run(APP, { t: 'kies', rol: 'host' }, { t: 'route', route }, { t: 'akkoord' }, { t: 'code', code: 'K3J9D-8F2MN' }), { t: 'spelers', lijst: LIJST(3), max: 4 });
  const s = host();
  const knop = L.view(s).buttons.find((b) => b.act === 'overdragen');
  assert.ok(knop && knop.label.startsWith('Spel overdragen'), 'de knop staat er bij de host met een kamercode');
  assert.equal(L.view(host('direct')).buttons.some((b) => b.act === 'overdragen'), false, 'met een IP-adres kan het niet');
  assert.equal(L.view(L.reduce(s, { t: 'spelers', lijst: LIJST(1), max: 4 })).buttons.some((b) => b.act === 'overdragen'), false, 'alleen kun je niets overdragen');
  const gast = L.reduce(run(APP, { t: 'kies', rol: 'gast' }, { t: 'status', status: 'ok' }), { t: 'spelers', lijst: LIJST(3), max: 4 });
  assert.equal(L.view(gast).buttons.some((b) => b.act === 'overdragen'), false, 'een gast draagt niets over');
  assert.deepEqual(L.overdrachtKandidaten('host', 'kamer', LIJST(3)).map((p) => p.slot), [1, 2], 'nooit jezelf');
  assert.deepEqual(L.overdrachtKandidaten('gast', 'kamer', LIJST(3)), []);
  assert.deepEqual(L.overdrachtKandidaten('host', 'direct', LIJST(3)), []);
});
t('spel overdragen (#439): de kandidaten staan in een eigen stap, met een weg terug en een melding als het niet kan', () => {
  let s = L.reduce(run(APP, { t: 'kies', rol: 'host' }, { t: 'route', route: 'kamer' }, { t: 'akkoord' }, { t: 'code', code: 'K3J9D-8F2MN' }), { t: 'spelers', lijst: LIJST(4).map((p) => (p.slot === 2 ? { ...p, verbinding: 'lost' } : p)), max: 8 });
  s = L.reduce(s, { t: 'overdragen' });
  assert.equal(s.step, 'overdragen-kies');
  const v = L.view(s);
  assert.deepEqual(v.buttons.filter((b) => b.act.startsWith('overdragen-') && b.act !== 'overdragen-terug').map((b) => b.act), ['overdragen-1', 'overdragen-3'], 'de speler die weg is doet niet mee');
  assert.deepEqual(v.buttons.filter((b) => b.act.startsWith('overdragen-') && b.act !== 'overdragen-terug').map((b) => b.label), ['Aan Tessa overdragen', 'Aan Lotte overdragen']);
  assert.match(v.lines.join(' '), /de wereld gaat mee/i); assert.match(v.lines.join(' '), /je geld/i);
  // een weigering of een speler die wegvalt: je blijft in de keuze, met de reden erbij, en Terug gaat naar de lijst
  assert.equal(L.reduce(s, { t: 'fout', msg: 'Die speler is nu niet goed bereikbaar. Jij houdt het spel.' }).step, 'overdragen-kies');
  assert.match(L.view(L.reduce(s, { t: 'fout', msg: 'Die speler is nu niet goed bereikbaar. Jij houdt het spel.' })).error, /niet goed bereikbaar/);
  assert.equal(L.reduce(s, { t: 'spelers', lijst: LIJST(2).map((p) => (p.slot === 1 ? { ...p, verbinding: 'lost' } : p)), max: 8 }).step, 'verbonden', 'de speler valt weg: terug naar de lijst, zonder kandidaten');
  assert.equal(L.reduce(s, { t: 'spelers', lijst: LIJST(1), max: 8 }).step, 'host-wacht', 'iedereen weg: terug naar wachten');
  assert.equal(L.reduce(L.reduce(s, { t: 'overdragen-terug' }), { t: 'terug' }).step, 'verbonden');
  // en de stap zelf kun je niet openen zonder kandidaten
  assert.equal(L.reduce(L.reduce(s, { t: 'overdragen-terug' }), { t: 'overdragen' }).step, 'overdragen-kies');
});
// #779: een kick ("kamer rouleert") of "weer privé" tijdens een aanbod dat nog onderweg is, mag dat oude
// aanbod geen gast meer laten toelaten. lobbyui.js nummert elk aanbod en laat een laat antwoord vallen.
t('#779: een kick of nieuwe kamer ongeldigt een aanbod dat nog onderweg is', () => {
  const src = fs.readFileSync(new URL('../game/js/lobbyui.js', import.meta.url), 'utf8');
  assert.match(src, /let roomGen = 0;/, 'de lobby kent een generatienummer');
  assert.match(src, /const gen = \+\+roomGen;/, 'elk aanbod krijgt een eigen generatie');
  assert.match(src, /if \(gen !== roomGen\) return; \/\/ een ouder aanbod/, 'een ouder aanbod doet niets meer met het scherm of de hub');
  assert.match(src, /if \(gen !== roomGen\) \{ try \{ if \(volgende && volgende\.cancel\) volgende\.cancel\(\); \} catch \(e\) \{ (?:\/\* al weg \*\/|devWarn\([^)]+\);) \} return; \}/, 'een laat antwoord wordt geannuleerd en niet toegevoegd');
  assert.equal((src.match(/roomGen\+\+; \/\/ #779: een aanbod dat nog onderweg is/g) || []).length, 2, 'zowel een nieuwe kamer als de kamerrotatie na een kick ongeldigt het oude aanbod');
});
t('de knop voor het maximum is kort genoeg om niet af te kappen (#1001)', () => {
  const akkoord = run(APP, { t: 'kies', rol: 'host' }, { t: 'route', route: 'kamer' }, { t: 'akkoord' });
  let s = L.reduce(akkoord, { t: 'code', code: 'K3J9D-8F2MN' });
  s = L.reduce(s, { t: 'status', status: 'ok' });
  const knop = L.view(s).buttons.find((b) => /^max-/.test(b.act));
  if (knop) { assert.ok(knop.label.length <= 20, `kort: ${knop.label}`); assert.match(knop.label, /^Spelers: \d+ \(wijzig\)$/); }
});

console.log(`lobby_test: ${n}/${n} ok`);
