// Geluidsondertitels: labels, wachttijd en afstand (#200).  node scripts/soundcaptions_test.mjs
import { SOUND_LABELS, labelFor, createCaptions, pushCaption, visibleCaptions } from '../game/js/soundcaptions.js';
let fails = 0;
const ok = (c, n, x) => { if (!c) { fails++; console.log('FAIL', n, x !== undefined ? JSON.stringify(x) : ''); } };
ok(labelFor('weapon', 'shot') === 'schot' && labelFor('horn') === 'claxon', 'labels via soort en subsoort');
ok(labelFor('door_open') === null, 'deurgeluid krijgt geen ondertitel');
for (const [k, v] of Object.entries(SOUND_LABELS)) ok(/^[a-zà-ÿ' ]+$/.test(v), 'label in kleine letters, Nederlands: ' + k);
// #985 punt 36: de trein, de brug, de kermis en de andere weggebruikers hadden geen ondertitel,
// terwijl juist die dingen zijn die je niet ziet aankomen als je niets hoort.
for (const k of ['train', 'trein_vertrek', 'brug', 'bridge', 'bridge_clunk', 'kermis', 'kermis_ding', 'car_pass', 'ambulance', 'police', 'step']) {
  ok(labelFor(k) != null, 'ondertitel voor ' + k, labelFor(k));
}
ok(labelFor('fx', 'car_pass') === 'auto rijdt langs', 'een fx-soort werkt ook via de subsoort');
// en de eigen motor blijft er expres buiten: anders kreeg je elke paar seconden een regel
ok(labelFor('car') === null && labelFor('boat') === null && labelFor('bike') === null, 'je eigen voertuig krijgt geen ondertitel');
const s = createCaptions();
ok(pushCaption(s, 'horn', { now: 0 }) === '[claxon]', 'eerste claxon');
ok(pushCaption(s, 'horn', { now: 1 }) === null, 'zelfde geluid binnen de wachttijd telt niet dubbel');
ok(pushCaption(s, 'horn', { now: 3 }) === '[claxon]', 'na de wachttijd weer');
ok(pushCaption(s, 'alarm', { dist: 100, now: 3 }) === '[alarm, in de verte]', 'ver weg');
ok(pushCaption(s, 'alarm', { dist: 400, now: 9 }) === null, 'te ver om te horen');
const t = createCaptions();
for (const [i, k] of ['horn', 'alarm', 'bell', 'splash', 'shout'].entries()) pushCaption(t, k, { now: i * 0.1 });
ok(visibleCaptions(t, 0.5).length === 3, 'hooguit drie tegelijk', visibleCaptions(t, 0.5));
ok(visibleCaptions(t, 10).length === 0, 'verdwijnt vanzelf');
if (fails) { console.log(fails + ' mislukt'); process.exit(1); }
console.log('soundcaptions_test: ok');
