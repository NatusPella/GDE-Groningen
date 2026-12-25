// The translation table of the pause menu (menutabs.js, ADR 0096) and the small pure parts around it.
//   node scripts/menutabs_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TABS, PARTS, ALBUM, locate, partOf, visibleParts, step } from '../game/js/menutabs.js';
import { activeSession } from '../game/js/menusession.js';
import { nuModel, nuHtml } from '../game/js/nutab.js';

let n = 0;
const t = (naam, f) => {
  try {
    f();
    n++;
  } catch (e) {
    console.log('FAIL ' + naam);
    throw e;
  }
};
const pm = fs.readFileSync(new URL('../game/js/pausemenu.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const secties = new Function(
  'return ' +
    pm.slice(
      pm.indexOf('const SECTIONS = [') + 'const SECTIONS = '.length,
      pm.indexOf('];', pm.indexOf('const SECTIONS = [')) + 1,
    ),
)().map((x) => x[0]);

t('zeven tabs in de vaste volgorde', () =>
  assert.deepEqual(
    TABS.map((x) => x[1]),
    ['Nu', 'Kaart', 'Spelen', 'Bedrijven', 'Spullen', 'Samen', 'Systeem'],
  ),
);
t('elke sectie van het menu heeft een plek die bestaat', () => {
  for (const id of secties) {
    const l = locate(id);
    assert.ok(partOf(l.tab, l.part), `${id} -> ${l.tab}/${l.part}`);
  }
});
t('elk onderdeel wijst naar een bestaande sectie en komt op zijn eigen plek terug', () => {
  for (const [tab, parts] of Object.entries(PARTS))
    for (const p of parts) {
      assert.ok(secties.includes(p.section), p.section);
      if (p.id !== 'album')
        assert.deepEqual(locate(p.section, p.sub, { deel: p.deel }), { tab, part: p.id }, `${tab}/${p.id}`);
    }
});
t('sub-tabbladen van Spel, Verhaal en Boerderij', () => {
  assert.deepEqual(locate('spel', 'overzicht'), { tab: 'nu', part: 'nu' });
  assert.deepEqual(locate('spel', 'thuis'), { tab: 'nu', part: 'nu' });
  assert.deepEqual(locate('spel', 'acties'), { tab: 'systeem', part: 'opslaan' });
  assert.deepEqual(locate('spel', 'spelers'), { tab: 'samen', part: 'spelers' });
  assert.deepEqual(locate('verhaal', 'personages'), { tab: 'spelen', part: 'verhaal' });
  assert.deepEqual(locate('verhaal', 'dagboek'), { tab: 'spelen', part: 'album' });
  assert.deepEqual(locate('boerderij', 'bedrijven'), { tab: 'bedrijven', part: 'winkels' });
  assert.deepEqual(locate('spullen', null, { deel: 'kleding' }), { tab: 'bezit', part: 'kleding' });
  for (const [sec, , sub] of ALBUM) assert.equal(locate(sec, sub).part, 'album', sec);
});
t('Bedrijven: alleen wat je bezit, plus Te koop', () => {
  const ids = (owned) => visibleParts('bedrijven', { sections: secties, owned }).map((p) => p.id);
  assert.deepEqual(ids({}), ['tekoop']);
  assert.deepEqual(ids({ woningen: true }), ['overzicht', 'woningen', 'tekoop']);
  assert.deepEqual(ids({ boerderij: true, winkels: true, snack: true, woningen: true, club: true }), [
    'overzicht',
    'boerderij',
    'horeca',
    'winkels',
    'woningen',
    'club',
    'tekoop',
  ]);
  assert.deepEqual(
    visibleParts('bedrijven', { sections: secties.filter((s) => s !== 'boerderij'), owned: { club: true } }),
    [],
    'verborgen door het verhaal',
  );
});
t('Samen: zonder sessie de uitnodiging, in een sessie de drie onderdelen', () => {
  assert.deepEqual(
    visibleParts('samen', { sections: secties }).map((p) => p.id),
    ['samen'],
  );
  assert.deepEqual(
    visibleParts('samen', { sections: secties, coop: true }).map((p) => p.id),
    ['spelers', 'uitnodigen', 'sessie'],
  );
});
t('voor de start blijft alleen Systeem over', () => {
  const s = ['settings', 'controls'];
  assert.deepEqual(
    TABS.map((x) => x[0]).filter((id) => visibleParts(id, { sections: s }).length),
    ['systeem'],
  );
});
t('stappen loopt rond', () => {
  assert.equal(step(['a', 'b', 'c'], 'c', 1), 'a');
  assert.equal(step(['a', 'b', 'c'], 'a', -1), 'c');
  assert.equal(step([], 'a', 1), null);
});

t('pauzeblad: een dienst stopt met de bestaande stopfunctie', () => {
  let gestopt = 0;
  const s = activeSession({ sideJobActions: { active: () => true, name: () => 'Taxi', stop: () => gestopt++ } });
  assert.equal(s.title, 'Taxi');
  assert.ok(s.canStop);
  assert.match(s.note, /verdiende, houd je/);
  s.stop();
  assert.equal(gestopt, 1);
});
t('pauzeblad: uit een rijdende trein stap je niet', () => {
  assert.equal(activeSession({ trainDriving: { v: 12 } }).canStop, false);
  assert.equal(activeSession({ trainDriving: { v: 0 } }).canStop, true);
});
t('pauzeblad: niets bezig is niets', () => assert.equal(activeSession({}), null));

t('Nu: de stopvraag hoort bij een lopende missie, opnieuw beginnen bij een mislukte', () => {
  const m = nuModel({ stop: { title: 'Papieren wapens', herstart: false }, step: { title: 'x', key: 'm:12' } });
  const html = nuHtml(m, {});
  assert.ok(
    html.includes('data-ov-verder="m:12"') &&
      html.includes('data-action="mission-stop"') &&
      html.includes('data-stop-confirm') &&
      html.includes('data-action="mission-stop-go"'),
  );
  assert.ok(nuHtml(nuModel({ stop: { title: 'x', herstart: true } }), {}).includes('data-action="mission-retry"'));
});
t('Nu: namen uit de wereld worden niet als markup gelezen', () =>
  assert.ok(!nuHtml(nuModel({ guest: '<b>x' }), {}).includes('<b>x')),
);

console.log(`menutabs_test: ${n}/${n} ok`);
