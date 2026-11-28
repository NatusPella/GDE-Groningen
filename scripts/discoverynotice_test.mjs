// The one discovery notice (#1415, game/js/discoverynotice.js): de pure helft (soorten, normalisering, duur, ontdubbeling) en de koppeling met de
// meldingenwachtrij met een nagebootst element: een rij bij meerdere meldingen, wachten tijdens cutscene en open menu, dubbelen stil, vervallen
// als de speler er niet meer staat.
import assert from 'node:assert/strict';
import { registerNoticeHold, unregisterNoticeHold, noticeQueue } from '../game/js/notifyqueue.js';
import {
  DISCOVERY_KINDS, DISCOVERY_MIN_S, DISCOVERY_MAX_S, MAX_NAME, MAX_LINE, makeDiscovery, discoveryDuration, discoverySpeech, makeDiscoveryMemory,
  bindDiscovery, discoveryShowing, announceDiscovery, resetDiscovery,
} from '../game/js/discoverynotice.js';

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };

// --- pure helft ------------------------------------------------------------------------------------------------------------------
t('elke soort heeft een Nederlands kopje en een groep; geen Engels woord in het spel', () => {
  for (const [soort, d] of Object.entries(DISCOVERY_KINDS)) {
    assert.ok(d.kick && /^[A-Z]/.test(d.kick), `${soort}: kopje met hoofdletter`);
    assert.ok(d.group, `${soort}: groep`);
    assert.ok(!/\b(new|discovered|area|district)\b/i.test(d.kick), `${soort}: ${d.kick} is Nederlands`);
  }
  for (const s of ['district', 'region', 'area', 'village', 'place', 'sight', 'viewpoint', 'garage']) assert.ok(DISCOVERY_KINDS[s], s);
});

t('makeDiscovery: zonder naam of met een onbekende soort valt er niets te melden', () => {
  assert.equal(makeDiscovery(null), null);
  assert.equal(makeDiscovery({ kind: 'district' }), null);
  assert.equal(makeDiscovery({ kind: 'district', name: '   ' }), null);
  assert.equal(makeDiscovery({ kind: 'dragon', name: 'Paddepoel' }), null);
});

t('makeDiscovery: kopje van de soort, eigen kopje wint, lange tekst wordt afgekapt', () => {
  const a = makeDiscovery({ kind: 'district', name: 'Paddepoel', line: 'Studenten, fietsen en een heleboel verhalen.' });
  assert.equal(a.kick, 'Nieuwe buurt');
  assert.equal(a.name, 'Paddepoel');
  assert.equal(a.key, 'place:paddepoel');
  assert.equal(makeDiscovery({ kind: 'place', name: 'Martinitoren', kick: 'Binnenstad' }).kick, 'Binnenstad');
  assert.equal(makeDiscovery({ kind: 'village', name: 'Winsum', kick: '' }).kick, '', 'een leeg kopje blijft leeg');
  const lang = makeDiscovery({ kind: 'area', name: 'X'.repeat(200), line: 'y '.repeat(200) });
  assert.ok(lang.name.length <= MAX_NAME && lang.line.length <= MAX_LINE, 'afgekapt');
  assert.ok(lang.name.endsWith('…'));
});

t('plek en bezienswaardigheid delen een sleutel: dezelfde plek via twee bronnen is een melding', () => {
  const a = makeDiscovery({ kind: 'place', name: 'Martinitoren' });
  const b = makeDiscovery({ kind: 'sight', name: 'MARTINITOREN' });
  assert.equal(a.key, b.key);
  assert.notEqual(makeDiscovery({ kind: 'viewpoint', name: 'Martinitoren' }).key, a.key, 'een uitkijkpunt is een ander ding');
});

t('discoveryDuration: tussen 4,6 en 7 s, langer bij meer tekst, nooit buiten de grenzen', () => {
  const kort = discoveryDuration(makeDiscovery({ kind: 'place', name: 'Hoogkerk' }));
  const lang = discoveryDuration(makeDiscovery({ kind: 'district', name: 'Paddepoel', line: 'Een heel lange regel over studenten en fietsen en een tentamenweek die nooit voorbij gaat.', extra: 'Te zien: Zernike · Noorderplantsoen · Martinikerk' }));
  assert.equal(kort, DISCOVERY_MIN_S);
  assert.ok(lang > kort && lang <= DISCOVERY_MAX_S, `lang ${lang}`);
  assert.equal(discoveryDuration(null), DISCOVERY_MIN_S);
});

t('discoverySpeech: kopje en naam, zonder kopje alleen de naam', () => {
  assert.equal(discoverySpeech(makeDiscovery({ kind: 'region', name: 'Oldambt' })), 'Nieuwe streek. Oldambt');
  assert.equal(discoverySpeech(makeDiscovery({ kind: 'village', name: 'Winsum', kick: '' })), 'Winsum');
});

t('geheugen: binnen het venster dubbel, daarna weer welkom', () => {
  const g = makeDiscoveryMemory(600);
  const m = makeDiscovery({ kind: 'village', name: 'Winsum' });
  assert.equal(g.repeated(m, 0), false);
  g.remember(m, 0);
  assert.equal(g.repeated(m, 599), true);
  assert.equal(g.repeated(m, 600), false);
  assert.equal(g.repeated(null, 0), true);
});

// --- met de wachtrij en een nagebootst element -------------------------------------------------------------------------------------
const nep = () => {
  const cls = new Set();
  const el = { classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c) }, style: { props: {}, setProperty(k, v) { this.props[k] = v; } } };
  const deel = () => ({ textContent: '' });
  const e = { el, kick: deel(), name: deel(), line: deel(), extra: deel(), gezegd: [], speak(t) { this.gezegd.push(t); } };
  return e;
};
const e = nep();
const stand = () => ({ name: e.name.textContent, kick: e.kick.textContent, line: e.line.textContent, extra: e.extra.textContent, aan: discoveryShowing(), klasse: e.el.classList.contains('on') });
// de tijd: tik de wachtrij (de verbergtimer van de module loopt op de wandklok en doet in deze test niet mee)
const tik = (s) => { for (let i = 0; i < s * 4; i++) noticeQueue.tick(0.25); };
const schoon = () => { noticeQueue.reset(); resetDiscovery(); bindDiscovery(e); e.gezegd.length = 0; };

t('een ontdekking verschijnt als tekst in het element, voorgelezen, met de duur als CSS-variabele', () => {
  schoon();
  bindDiscovery(e);
  const r = announceDiscovery({ kind: 'district', name: 'Paddepoel', line: 'Studenten en fietsen.', extra: 'Te zien: Zernike' });
  assert.equal(r, 'shown');
  const s = stand();
  assert.deepEqual([s.name, s.kick, s.line, s.extra, s.aan, s.klasse], ['Paddepoel', 'Nieuwe buurt', 'Studenten en fietsen.', 'Te zien: Zernike', true, true]);
  assert.deepEqual(e.gezegd, ['Nieuwe buurt. Paddepoel']);
  assert.match(e.el.style.props['--pl-dur'], /^\d(\.\d)?s$/);
});

t('dezelfde plek binnen het venster krijgt geen tweede melding, ook niet via een andere bron', () => {
  schoon();
  assert.equal(announceDiscovery({ kind: 'place', name: 'Martinitoren', line: 'd’Olle Grieze.' }), 'shown');
  assert.equal(announceDiscovery({ kind: 'sight', name: 'Martinitoren', line: 'Weer een stukje Grunn.' }), 'repeated');
  assert.equal(announceDiscovery({ kind: 'place', name: 'Martinitoren' }), 'repeated');
});

t('een bron die ontdubbeld wordt hoort dat (na(false)) en kan zijn eigen markering zetten', () => {
  schoon();
  announceDiscovery({ kind: 'village', name: 'Winsum' });
  let getoond = null;
  announceDiscovery({ kind: 'village', name: 'Winsum' }, { after: (g) => { getoond = g; } });
  assert.equal(getoond, false);
});

t('meerdere ontdekkingen komen als een rij: een tegelijk, de volgende na de vorige, op volgorde', () => {
  schoon();
  assert.equal(announceDiscovery({ kind: 'region', name: 'Oldambt' }), 'shown');
  assert.equal(announceDiscovery({ kind: 'viewpoint', name: 'Hunsingo' }), 'waiting');
  assert.equal(announceDiscovery({ kind: 'area', name: 'Winsum' }), 'waiting');
  assert.equal(stand().name, 'Oldambt', 'de eerste staat nog');
  tik(1);
  assert.equal(stand().name, 'Oldambt', 'er verschijnt niets over de eerste heen');
  const wachtend = noticeQueue.state().waiting.map((w) => w.key);
  assert.deepEqual(wachtend, ['viewpoint:hunsingo', 'place:winsum']);
});

t('nooit tijdens een cutscene, laadscherm of open menu: de melding wacht en komt erna', () => {
  for (const hold of ['cutscene', 'loading', 'screen', 'dialogue']) {
    schoon();
    let vast = true;
    registerNoticeHold(hold, () => vast);
    assert.equal(announceDiscovery({ kind: 'region', name: 'Westerwolde' }), 'waiting', `${hold}: wacht`);
    assert.equal(stand().aan, false, `${hold}: niets in beeld`);
    tik(3);
    assert.equal(stand().aan, false, `${hold}: nog steeds niets`);
    vast = false;
    tik(1);
    assert.equal(stand().name, 'Westerwolde', `${hold}: erna wel`);
    unregisterNoticeHold(hold);
  }
});

t('een eerste ontdekking (bewaar) vervalt niet als hij lang moet wachten; een plaatsnaam wel', () => {
  schoon();
  let vast = true;
  registerNoticeHold('mission', () => vast);
  announceDiscovery({ kind: 'region', name: 'Hunsingo' });     // bewaar
  announceDiscovery({ kind: 'village', name: 'Zuidbroek' });      // geen bewaar
  tik(40);
  const sleutels = noticeQueue.state().waiting.map((w) => w.key);
  assert.ok(sleutels.includes('place:hunsingo'), 'de eerste keer blijft wachten');
  assert.ok(!sleutels.includes('place:zuidbroek'), 'een plaatsnaam die te laat komt vervalt');
  vast = false;
  unregisterNoticeHold('mission');
});

t('voor() = false: de speler staat er niet meer; de melding komt niet en de bron hoort het (onDrop)', () => {
  schoon();
  let weg = 0, after = 0;
  announceDiscovery({ kind: 'district', name: 'Oosterpoort' }, { before: () => false, onDrop: () => { weg++; }, after: () => { after++; } });
  assert.equal(stand().aan, false);
  assert.equal(weg, 1);
  assert.equal(after, 0);
});

t('ready() houdt de melding vast tot de bron klaar is (de film of de missie is voorbij)', () => {
  schoon();
  let klaarNu = false;
  assert.equal(announceDiscovery({ kind: 'outskirts', name: 'De Ommelanden' }, { ready: () => klaarNu }), 'waiting');
  tik(2);
  assert.equal(stand().aan, false);
  klaarNu = true;
  tik(1);
  assert.equal(stand().name, 'De Ommelanden');
});

t('de HUD-regels (route, klok, filmpje, kaart) houden een eerste ontdekking vast tot de plaatsnaam echt getoond wordt', () => {
  schoon();
  let toegestaan = false;
  bindDiscovery({ ...e, visible: () => toegestaan });
  assert.equal(announceDiscovery({ kind: 'region', name: 'Westerwolde' }), 'waiting');
  tik(30);
  assert.equal(discoveryShowing(), false, 'onder een route of klok blijft hij wachten');
  assert.ok(noticeQueue.state().waiting.some((w) => w.key === 'place:westerwolde'), 'een eerste keer vervalt niet');
  toegestaan = true;
  tik(1);
  assert.equal(stand().name, 'Westerwolde');
  bindDiscovery(e);
});

t('wegdrukken (dismiss) haalt de melding weg en de volgende komt', () => {
  schoon();
  announceDiscovery({ kind: 'region', name: 'Oldambt' });
  announceDiscovery({ kind: 'area', name: 'Winsum' });
  assert.equal(noticeQueue.dismiss(), true);
  assert.equal(stand().klasse, false, 'de tekst is weg');
  tik(5);
  assert.equal(stand().name, 'Winsum', 'na de rust tussen twee meldingen komt de volgende');
});

t('zonder gekoppeld element (een test of een gast zonder HUD) gebeurt er niets en crasht niets', () => {
  schoon();
  bindDiscovery(null);
  assert.doesNotThrow(() => announceDiscovery({ kind: 'region', name: 'Oldambt' }));
  tik(2);
  assert.equal(discoveryShowing(), false);
  bindDiscovery(e);
});

console.log(`\ndiscoverynotice_test: ${n}/${n} ok`);
process.exit(0);
