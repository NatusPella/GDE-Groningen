// De ene ontdekmelding (#1415, game/js/ontdekmelding.js): de pure helft (soorten, normalisering, duur, ontdubbeling) en de koppeling met de
// meldingenwachtrij met een nagebootst element: een rij bij meerdere meldingen, wachten tijdens cutscene en open menu, dubbelen stil, vervallen
// als de speler er niet meer staat.
import assert from 'node:assert/strict';
import { registerNoticeHold, unregisterNoticeHold, noticeQueue } from '../game/js/notifyqueue.js';
import {
  ONTDEK_SOORTEN, ONTDEK_MIN_S, ONTDEK_MAX_S, MAX_NAAM, MAX_REGEL, maakOntdekking, ontdekDuur, ontdekVoorlezen, maakOntdekGeheugen,
  koppelOntdekking, ontdekAan, meldOntdekking, resetOntdekking,
} from '../game/js/ontdekmelding.js';

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };

// --- pure helft ------------------------------------------------------------------------------------------------------------------
t('elke soort heeft een Nederlands kopje en een groep; geen Engels woord in het spel', () => {
  for (const [soort, d] of Object.entries(ONTDEK_SOORTEN)) {
    assert.ok(d.kick && /^[A-Z]/.test(d.kick), `${soort}: kopje met hoofdletter`);
    assert.ok(d.groep, `${soort}: groep`);
    assert.ok(!/\b(new|discovered|area|district)\b/i.test(d.kick), `${soort}: ${d.kick} is Nederlands`);
  }
  for (const s of ['buurt', 'streek', 'gebied', 'dorp', 'plek', 'bezienswaardigheid', 'uitkijkpunt', 'garage']) assert.ok(ONTDEK_SOORTEN[s], s);
});

t('maakOntdekking: zonder naam of met een onbekende soort valt er niets te melden', () => {
  assert.equal(maakOntdekking(null), null);
  assert.equal(maakOntdekking({ soort: 'buurt' }), null);
  assert.equal(maakOntdekking({ soort: 'buurt', naam: '   ' }), null);
  assert.equal(maakOntdekking({ soort: 'draak', naam: 'Paddepoel' }), null);
});

t('maakOntdekking: kopje van de soort, eigen kopje wint, lange tekst wordt afgekapt', () => {
  const a = maakOntdekking({ soort: 'buurt', naam: 'Paddepoel', regel: 'Studenten, fietsen en een heleboel verhalen.' });
  assert.equal(a.kick, 'Nieuwe buurt');
  assert.equal(a.naam, 'Paddepoel');
  assert.equal(a.sleutel, 'plaats:paddepoel');
  assert.equal(maakOntdekking({ soort: 'plek', naam: 'Martinitoren', kick: 'Binnenstad' }).kick, 'Binnenstad');
  assert.equal(maakOntdekking({ soort: 'dorp', naam: 'Winsum', kick: '' }).kick, '', 'een leeg kopje blijft leeg');
  const lang = maakOntdekking({ soort: 'gebied', naam: 'X'.repeat(200), regel: 'y '.repeat(200) });
  assert.ok(lang.naam.length <= MAX_NAAM && lang.regel.length <= MAX_REGEL, 'afgekapt');
  assert.ok(lang.naam.endsWith('…'));
});

t('plek en bezienswaardigheid delen een sleutel: dezelfde plek via twee bronnen is een melding', () => {
  const a = maakOntdekking({ soort: 'plek', naam: 'Martinitoren' });
  const b = maakOntdekking({ soort: 'bezienswaardigheid', naam: 'MARTINITOREN' });
  assert.equal(a.sleutel, b.sleutel);
  assert.notEqual(maakOntdekking({ soort: 'uitkijkpunt', naam: 'Martinitoren' }).sleutel, a.sleutel, 'een uitkijkpunt is een ander ding');
});

t('ontdekDuur: tussen 4,6 en 7 s, langer bij meer tekst, nooit buiten de grenzen', () => {
  const kort = ontdekDuur(maakOntdekking({ soort: 'plek', naam: 'Hoogkerk' }));
  const lang = ontdekDuur(maakOntdekking({ soort: 'buurt', naam: 'Paddepoel', regel: 'Een heel lange regel over studenten en fietsen en een tentamenweek die nooit voorbij gaat.', extra: 'Te zien: Zernike · Noorderplantsoen · Martinikerk' }));
  assert.equal(kort, ONTDEK_MIN_S);
  assert.ok(lang > kort && lang <= ONTDEK_MAX_S, `lang ${lang}`);
  assert.equal(ontdekDuur(null), ONTDEK_MIN_S);
});

t('ontdekVoorlezen: kopje en naam, zonder kopje alleen de naam', () => {
  assert.equal(ontdekVoorlezen(maakOntdekking({ soort: 'streek', naam: 'Oldambt' })), 'Nieuwe streek. Oldambt');
  assert.equal(ontdekVoorlezen(maakOntdekking({ soort: 'dorp', naam: 'Winsum', kick: '' })), 'Winsum');
});

t('geheugen: binnen het venster dubbel, daarna weer welkom', () => {
  const g = maakOntdekGeheugen(600);
  const m = maakOntdekking({ soort: 'dorp', naam: 'Winsum' });
  assert.equal(g.dubbel(m, 0), false);
  g.onthoud(m, 0);
  assert.equal(g.dubbel(m, 599), true);
  assert.equal(g.dubbel(m, 600), false);
  assert.equal(g.dubbel(null, 0), true);
});

// --- met de wachtrij en een nagebootst element -------------------------------------------------------------------------------------
const nep = () => {
  const cls = new Set();
  const el = { classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c) }, style: { props: {}, setProperty(k, v) { this.props[k] = v; } } };
  const deel = () => ({ textContent: '' });
  const e = { el, kick: deel(), naam: deel(), regel: deel(), extra: deel(), gezegd: [], voorlezen(t) { this.gezegd.push(t); } };
  return e;
};
const e = nep();
const stand = () => ({ naam: e.naam.textContent, kick: e.kick.textContent, regel: e.regel.textContent, extra: e.extra.textContent, aan: ontdekAan(), klasse: e.el.classList.contains('on') });
// de tijd: tik de wachtrij (de verbergtimer van de module loopt op de wandklok en doet in deze test niet mee)
const tik = (s) => { for (let i = 0; i < s * 4; i++) noticeQueue.tick(0.25); };
const schoon = () => { noticeQueue.reset(); resetOntdekking(); koppelOntdekking(e); e.gezegd.length = 0; };

t('een ontdekking verschijnt als tekst in het element, voorgelezen, met de duur als CSS-variabele', () => {
  schoon();
  koppelOntdekking(e);
  const r = meldOntdekking({ soort: 'buurt', naam: 'Paddepoel', regel: 'Studenten en fietsen.', extra: 'Te zien: Zernike' });
  assert.equal(r, 'shown');
  const s = stand();
  assert.deepEqual([s.naam, s.kick, s.regel, s.extra, s.aan, s.klasse], ['Paddepoel', 'Nieuwe buurt', 'Studenten en fietsen.', 'Te zien: Zernike', true, true]);
  assert.deepEqual(e.gezegd, ['Nieuwe buurt. Paddepoel']);
  assert.match(e.el.style.props['--pl-dur'], /^\d(\.\d)?s$/);
});

t('dezelfde plek binnen het venster krijgt geen tweede melding, ook niet via een andere bron', () => {
  schoon();
  assert.equal(meldOntdekking({ soort: 'plek', naam: 'Martinitoren', regel: 'd’Olle Grieze.' }), 'shown');
  assert.equal(meldOntdekking({ soort: 'bezienswaardigheid', naam: 'Martinitoren', regel: 'Weer een stukje Grunn.' }), 'dubbel');
  assert.equal(meldOntdekking({ soort: 'plek', naam: 'Martinitoren' }), 'dubbel');
});

t('een bron die ontdubbeld wordt hoort dat (na(false)) en kan zijn eigen markering zetten', () => {
  schoon();
  meldOntdekking({ soort: 'dorp', naam: 'Winsum' });
  let getoond = null;
  meldOntdekking({ soort: 'dorp', naam: 'Winsum' }, { na: (g) => { getoond = g; } });
  assert.equal(getoond, false);
});

t('meerdere ontdekkingen komen als een rij: een tegelijk, de volgende na de vorige, op volgorde', () => {
  schoon();
  assert.equal(meldOntdekking({ soort: 'streek', naam: 'Oldambt' }), 'shown');
  assert.equal(meldOntdekking({ soort: 'uitkijkpunt', naam: 'Hunsingo' }), 'waiting');
  assert.equal(meldOntdekking({ soort: 'gebied', naam: 'Winsum' }), 'waiting');
  assert.equal(stand().naam, 'Oldambt', 'de eerste staat nog');
  tik(1);
  assert.equal(stand().naam, 'Oldambt', 'er verschijnt niets over de eerste heen');
  const wachtend = noticeQueue.state().waiting.map((w) => w.key);
  assert.deepEqual(wachtend, ['uitkijkpunt:hunsingo', 'plaats:winsum']);
});

t('nooit tijdens een cutscene, laadscherm of open menu: de melding wacht en komt erna', () => {
  for (const hold of ['cutscene', 'loading', 'screen', 'dialogue']) {
    schoon();
    let vast = true;
    registerNoticeHold(hold, () => vast);
    assert.equal(meldOntdekking({ soort: 'streek', naam: 'Westerwolde' }), 'waiting', `${hold}: wacht`);
    assert.equal(stand().aan, false, `${hold}: niets in beeld`);
    tik(3);
    assert.equal(stand().aan, false, `${hold}: nog steeds niets`);
    vast = false;
    tik(1);
    assert.equal(stand().naam, 'Westerwolde', `${hold}: erna wel`);
    unregisterNoticeHold(hold);
  }
});

t('een eerste ontdekking (bewaar) vervalt niet als hij lang moet wachten; een plaatsnaam wel', () => {
  schoon();
  let vast = true;
  registerNoticeHold('mission', () => vast);
  meldOntdekking({ soort: 'streek', naam: 'Hunsingo' });     // bewaar
  meldOntdekking({ soort: 'dorp', naam: 'Zuidbroek' });      // geen bewaar
  tik(40);
  const sleutels = noticeQueue.state().waiting.map((w) => w.key);
  assert.ok(sleutels.includes('plaats:hunsingo'), 'de eerste keer blijft wachten');
  assert.ok(!sleutels.includes('plaats:zuidbroek'), 'een plaatsnaam die te laat komt vervalt');
  vast = false;
  unregisterNoticeHold('mission');
});

t('voor() = false: de speler staat er niet meer; de melding komt niet en de bron hoort het (onDrop)', () => {
  schoon();
  let weg = 0, na = 0;
  meldOntdekking({ soort: 'buurt', naam: 'Oosterpoort' }, { voor: () => false, onDrop: () => { weg++; }, na: () => { na++; } });
  assert.equal(stand().aan, false);
  assert.equal(weg, 1);
  assert.equal(na, 0);
});

t('ready() houdt de melding vast tot de bron klaar is (de film of de missie is voorbij)', () => {
  schoon();
  let klaarNu = false;
  assert.equal(meldOntdekking({ soort: 'ommelanden', naam: 'De Ommelanden' }, { ready: () => klaarNu }), 'waiting');
  tik(2);
  assert.equal(stand().aan, false);
  klaarNu = true;
  tik(1);
  assert.equal(stand().naam, 'De Ommelanden');
});

t('wegdrukken (dismiss) haalt de melding weg en de volgende komt', () => {
  schoon();
  meldOntdekking({ soort: 'streek', naam: 'Oldambt' });
  meldOntdekking({ soort: 'gebied', naam: 'Winsum' });
  assert.equal(noticeQueue.dismiss(), true);
  assert.equal(stand().klasse, false, 'de tekst is weg');
  tik(5);
  assert.equal(stand().naam, 'Winsum', 'na de rust tussen twee meldingen komt de volgende');
});

t('zonder gekoppeld element (een test of een gast zonder HUD) gebeurt er niets en crasht niets', () => {
  schoon();
  koppelOntdekking(null);
  assert.doesNotThrow(() => meldOntdekking({ soort: 'streek', naam: 'Oldambt' }));
  tik(2);
  assert.equal(ontdekAan(), false);
  koppelOntdekking(e);
});

console.log(`\nontdekmelding_test: ${n}/${n} ok`);
process.exit(0);
