// Stadion FM (#1496): de automatische zenderkeuze bij het voetbal. Automatisch, overrulen, terugkeren, migratie (radio uit blijft uit).
import assert from 'node:assert/strict';
import { createStadionAuto } from '../game/js/footballradio.js';
import { channelById, channelStatus, listChannels, openChannels, nextChannel, validChannel } from '../game/js/radiochannels.js';
import { FOOTBALL_AVAILABLE, STADION_CHANNEL } from '../game/js/footballmusic.js';

const OPEN = ['gmusic', 'tokkie', 'stadion'];
const f = (inFootball, channel, on = true, open = OPEN) => ({ inFootball, channel, on, open });
let ok = 0;
const t = (naam, fn) => { fn(); ok++; };

t('begin van het voetbal: de radio schakelt vanzelf naar Stadion FM', () => {
  const a = createStadionAuto();
  assert.equal(a.step(f(false, 'tokkie')), null);
  assert.deepEqual(a.step(f(true, 'tokkie')), { select: STADION_CHANNEL });
  assert.equal(a.step(f(true, STADION_CHANNEL)), null, 'daarna niets meer doen');
});
t('na afloop terug naar de zender van voor de wedstrijd', () => {
  const a = createStadionAuto();
  a.step(f(true, 'tokkie')); a.step(f(true, STADION_CHANNEL));
  assert.deepEqual(a.step(f(false, STADION_CHANNEL)), { select: 'tokkie' });
  assert.equal(a.step(f(false, 'tokkie')), null, 'één keer');
  assert.equal(a.state(), null);
});
t('een eigen andere zender tijdens het voetbal blijft staan, ook na afloop', () => {
  const a = createStadionAuto();
  a.step(f(true, 'gmusic')); a.step(f(true, STADION_CHANNEL));
  assert.equal(a.step(f(true, 'tokkie')), null, 'de speler kiest zelf: niet terugzetten');
  assert.equal(a.step(f(true, 'tokkie')), null, 'ook niet bij het volgende beeld');
  assert.equal(a.step(f(false, 'tokkie')), null, 'na afloop blijft zijn keuze');
});
t('radio uit tijdens het voetbal blijft uit; na afloop niet vanzelf weer aan of terug', () => {
  const a = createStadionAuto();
  a.step(f(true, 'gmusic')); a.step(f(true, STADION_CHANNEL));
  assert.equal(a.step(f(true, STADION_CHANNEL, false)), null);
  assert.equal(a.step(f(false, STADION_CHANNEL, false)), null);
});
t('migratie: stond de radio uit bij het begin, dan krijgt de speler de zender niet vanzelf', () => {
  const a = createStadionAuto();
  assert.equal(a.step(f(true, 'gmusic', false)), null);
  assert.equal(a.step(f(false, 'gmusic', false)), null);
});
t('stond de speler al op Stadion FM, dan blijft hij daar na afloop', () => {
  const a = createStadionAuto();
  assert.equal(a.step(f(true, STADION_CHANNEL)), null);
  assert.equal(a.step(f(false, STADION_CHANNEL)), null);
});
t('zonder open Stadion FM (geen bestanden) verandert er niets', () => {
  const a = createStadionAuto();
  assert.equal(a.step(f(true, 'gmusic', true, ['gmusic', 'tokkie'])), null);
  assert.equal(a.step(f(false, 'gmusic', true, ['gmusic', 'tokkie'])), null);
});
t('de zender van voor de wedstrijd is intussen dicht: niet terugzetten naar iets onbestaands', () => {
  const a = createStadionAuto();
  a.step(f(true, 'tokkie')); a.step(f(true, STADION_CHANNEL));
  assert.equal(a.step(f(false, STADION_CHANNEL, true, ['gmusic', 'stadion'])), null);
});
t('twee wedstrijden achter elkaar: elke keer opnieuw', () => {
  const a = createStadionAuto();
  a.step(f(true, 'tokkie')); a.step(f(true, STADION_CHANNEL)); a.step(f(false, STADION_CHANNEL));
  assert.deepEqual(a.step(f(true, 'tokkie')), { select: STADION_CHANNEL });
});

// de zender zelf: in de lijst, in het wiel, geen leen van G-Music
t('Stadion FM staat in de zenderlijst zodra er voetbalmuziek is, verzonnen naam en frequentie', () => {
  const z = channelById(STADION_CHANNEL);
  assert.ok(z && z.scenario && z.name === 'Stadion FM' && /^\d+,\d$/.test(z.frequency));
  assert.ok(!/radio\s*538|qmusic|sky radio/i.test(JSON.stringify(z)), 'geen echte zender');
  const tracks = [];
  const st = channelStatus(tracks, { found: [] }).find((c) => c.id === STADION_CHANNEL);
  assert.equal(st.status, FOOTBALL_AVAILABLE.length >= 1 ? 'open' : 'closed');
  assert.equal(st.tracks, FOOTBALL_AVAILABLE.length);
  if (FOOTBALL_AVAILABLE.length) {
    assert.ok(listChannels(tracks, {}).some((c) => c.id === STADION_CHANNEL));
    assert.ok(openChannels(tracks, {}).includes(STADION_CHANNEL));
  }
});
t('een bewaarde keuze voor Stadion FM zonder bestanden valt terug op G-Music', () => {
  assert.equal(validChannel(STADION_CHANNEL, ['gmusic', 'tokkie']), 'gmusic');
  assert.equal(nextChannel('gmusic', ['gmusic', STADION_CHANNEL], 1), STADION_CHANNEL);
});

console.log(`footballradio_test ok: ${ok} groepen`);
