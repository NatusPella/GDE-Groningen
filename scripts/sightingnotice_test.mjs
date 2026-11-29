// The one discovery notice (#1415, game/js/sightingnotice.js): de pure helft (soorten, normalisering, duur, ontdubbeling) en de koppeling met de
// meldingenwachtrij met een nagebootst element: een rij bij meerdere meldingen, wachten tijdens cutscene en open menu, dubbelen stil, vervallen
// als de speler er niet meer staat.
import assert from 'node:assert/strict';
import { registerNoticeHold, unregisterNoticeHold, noticeQueue } from '../game/js/notifyqueue.js';
import {
  SIGHTING_KINDS, SIGHTING_MIN_S, SIGHTING_MAX_S, MAX_NAME, MAX_LINE, makeSighting, sightingDuration, sightingSpeech, makeSightingMemory,
  bindSighting, sightingShowing, announceSighting, resetSighting,
} from '../game/js/sightingnotice.js';

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };

// --- pure helft ------------------------------------------------------------------------------------------------------------------
t('elke soort heeft een Nederlands kopje en een groep; geen Engels woord in het spel', () => {
  for (const [soort, d] of Object.entries(SIGHTING_KINDS)) {
    assert.ok(d.kick && /^[A-Z]/.test(d.kick), `${soort}: kopje met hoofdletter`);
    assert.ok(d.group, `${soort}: groep`);
    assert.ok(!/\b(new|discovered|area|district)\b/i.test(d.kick), `${soort}: ${d.kick} is Nederlands`);
  }
  for (const s of ['district', 'region', 'area', 'village', 'place', 'sight', 'viewpoint', 'garage']) assert.ok(SIGHTING_KINDS[s], s);
});

t('makeSighting: zonder naam of met een onbekende soort valt er niets te melden', () => {
  assert.equal(makeSighting(null), null);
  assert.equal(makeSighting({ kind: 'district' }), null);
  assert.equal(makeSighting({ kind: 'district', name: '   ' }), null);
  assert.equal(makeSighting({ kind: 'dragon', name: 'Paddepoel' }), null);
});

t('makeSighting: kopje van de soort, eigen kopje wint, lange tekst wordt afgekapt', () => {
  const a = makeSighting({ kind: 'district', name: 'Paddepoel', line: 'Studenten, fietsen en een heleboel verhalen.' });
  assert.equal(a.kick, 'Nieuwe buurt');
  assert.equal(a.name, 'Paddepoel');
  assert.equal(a.key, 'place:paddepoel');
  assert.equal(makeSighting({ kind: 'place', name: 'Martinitoren', kick: 'Binnenstad' }).kick, 'Binnenstad');
  assert.equal(makeSighting({ kind: 'village', name: 'Winsum', kick: '' }).kick, '', 'een leeg kopje blijft leeg');
  const lang = makeSighting({ kind: 'area', name: 'X'.repeat(200), line: 'y '.repeat(200) });
  assert.ok(lang.name.length <= MAX_NAME && lang.line.length <= MAX_LINE, 'afgekapt');
  assert.ok(lang.name.endsWith('…'));
});

t('plek en bezienswaardigheid delen een sleutel: dezelfde plek via twee bronnen is een melding', () => {
  const a = makeSighting({ kind: 'place', name: 'Martinitoren' });
  const b = makeSighting({ kind: 'sight', name: 'MARTINITOREN' });
  assert.equal(a.key, b.key);
  assert.notEqual(makeSighting({ kind: 'viewpoint', name: 'Martinitoren' }).key, a.key, 'een uitkijkpunt is een ander ding');
});

t('sightingDuration: tussen 4,6 en 7 s, langer bij meer tekst, nooit buiten de grenzen', () => {
  const kort = sightingDuration(makeSighting({ kind: 'place', name: 'Hoogkerk' }));
  const lang = sightingDuration(makeSighting({ kind: 'district', name: 'Paddepoel', line: 'Een heel lange regel over studenten en fietsen en een tentamenweek die nooit voorbij gaat.', extra: 'Te zien: Zernike · Noorderplantsoen · Martinikerk' }));
  assert.equal(kort, SIGHTING_MIN_S);
  assert.ok(lang > kort && lang <= SIGHTING_MAX_S, `lang ${lang}`);
  assert.equal(sightingDuration(null), SIGHTING_MIN_S);
});

t('sightingSpeech: kopje en naam, zonder kopje alleen de naam', () => {
  assert.equal(sightingSpeech(makeSighting({ kind: 'region', name: 'Oldambt' })), 'Nieuwe streek. Oldambt');
  assert.equal(sightingSpeech(makeSighting({ kind: 'village', name: 'Winsum', kick: '' })), 'Winsum');
});

t('geheugen: binnen het venster dubbel, daarna weer welkom', () => {
  const g = makeSightingMemory(600);
  const m = makeSighting({ kind: 'village', name: 'Winsum' });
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
const stand = () => ({ name: e.name.textContent, kick: e.kick.textContent, line: e.line.textContent, extra: e.extra.textContent, aan: sightingShowing(), klasse: e.el.classList.contains('on') });
// de tijd: tik de wachtrij (de verbergtimer van de module loopt op de wandklok en doet in deze test niet mee)
const tik = (s) => { for (let i = 0; i < s * 4; i++) noticeQueue.tick(0.25); };
const schoon = () => { noticeQueue.reset(); resetSighting(); bindSighting(e); e.gezegd.length = 0; };

t('een ontdekking verschijnt als tekst in het element, voorgelezen, met de duur als CSS-variabele', () => {
  schoon();
  bindSighting(e);
  const r = announceSighting({ kind: 'district', name: 'Paddepoel', line: 'Studenten en fietsen.', extra: 'Te zien: Zernike' });
  assert.equal(r, 'shown');
  const s = stand();
  assert.deepEqual([s.name, s.kick, s.line, s.extra, s.aan, s.klasse], ['Paddepoel', 'Nieuwe buurt', 'Studenten en fietsen.', 'Te zien: Zernike', true, true]);
  assert.deepEqual(e.gezegd, ['Nieuwe buurt. Paddepoel']);
  assert.match(e.el.style.props['--pl-dur'], /^\d(\.\d)?s$/);
});

t('dezelfde plek binnen het venster krijgt geen tweede melding, ook niet via een andere bron', () => {
  schoon();
  assert.equal(announceSighting({ kind: 'place', name: 'Martinitoren', line: 'd’Olle Grieze.' }), 'shown');
  assert.equal(announceSighting({ kind: 'sight', name: 'Martinitoren', line: 'Weer een stukje Grunn.' }), 'repeated');
  assert.equal(announceSighting({ kind: 'place', name: 'Martinitoren' }), 'repeated');
});

t('een bron die ontdubbeld wordt hoort dat (na(false)) en kan zijn eigen markering zetten', () => {
  schoon();
  announceSighting({ kind: 'village', name: 'Winsum' });
  let getoond = null;
  announceSighting({ kind: 'village', name: 'Winsum' }, { after: (g) => { getoond = g; } });
  assert.equal(getoond, false);
});

t('meerdere ontdekkingen komen als een rij: een tegelijk, de volgende na de vorige, op volgorde', () => {
  schoon();
  assert.equal(announceSighting({ kind: 'region', name: 'Oldambt' }), 'shown');
  assert.equal(announceSighting({ kind: 'viewpoint', name: 'Hunsingo' }), 'waiting');
  assert.equal(announceSighting({ kind: 'area', name: 'Winsum' }), 'waiting');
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
    assert.equal(announceSighting({ kind: 'region', name: 'Westerwolde' }), 'waiting', `${hold}: wacht`);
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
  announceSighting({ kind: 'region', name: 'Hunsingo' });     // bewaar
  announceSighting({ kind: 'village', name: 'Zuidbroek' });      // geen bewaar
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
  announceSighting({ kind: 'district', name: 'Oosterpoort' }, { before: () => false, onDrop: () => { weg++; }, after: () => { after++; } });
  assert.equal(stand().aan, false);
  assert.equal(weg, 1);
  assert.equal(after, 0);
});

t('ready() houdt de melding vast tot de bron klaar is (de film of de missie is voorbij)', () => {
  schoon();
  let klaarNu = false;
  assert.equal(announceSighting({ kind: 'outskirts', name: 'De Ommelanden' }, { ready: () => klaarNu }), 'waiting');
  tik(2);
  assert.equal(stand().aan, false);
  klaarNu = true;
  tik(1);
  assert.equal(stand().name, 'De Ommelanden');
});

t('de HUD-regels (route, klok, filmpje, kaart) houden een eerste ontdekking vast tot de plaatsnaam echt getoond wordt', () => {
  schoon();
  let toegestaan = false;
  bindSighting({ ...e, visible: () => toegestaan });
  assert.equal(announceSighting({ kind: 'region', name: 'Westerwolde' }), 'waiting');
  tik(30);
  assert.equal(sightingShowing(), false, 'onder een route of klok blijft hij wachten');
  assert.ok(noticeQueue.state().waiting.some((w) => w.key === 'place:westerwolde'), 'een eerste keer vervalt niet');
  toegestaan = true;
  tik(1);
  assert.equal(stand().name, 'Westerwolde');
  bindSighting(e);
});

t('wegdrukken (dismiss) haalt de melding weg en de volgende komt', () => {
  schoon();
  announceSighting({ kind: 'region', name: 'Oldambt' });
  announceSighting({ kind: 'area', name: 'Winsum' });
  assert.equal(noticeQueue.dismiss(), true);
  assert.equal(stand().klasse, false, 'de tekst is weg');
  tik(21); // de director (notifydirector.js): tussen twee ontdekkingen zit minstens 20 s (Normaal)
  assert.equal(stand().name, 'Winsum', 'na de rust tussen twee meldingen komt de volgende');
});

t('zonder gekoppeld element (een test of een gast zonder HUD) gebeurt er niets en crasht niets', () => {
  schoon();
  bindSighting(null);
  assert.doesNotThrow(() => announceSighting({ kind: 'region', name: 'Oldambt' }));
  tik(2);
  assert.equal(sightingShowing(), false);
  bindSighting(e);
});

console.log(`\nsightingnotice_test: ${n}/${n} ok`);
process.exit(0);
