// #1297: een scène, missie of de fotomodus die de klok zelf zet (world.klokGezet) is geen nacht; echte nachten tellen nog.
//   node scripts/kalenderklok_test.mjs
import fs from 'node:fs';
import './node3d.mjs';

let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (i !== '' ? ' (' + i + ')' : '')); } };
const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

const doc = globalThis.document;
const cl = { s: new Set(), contains(c) { return this.s.has(c); }, add(c) { this.s.add(c); }, remove(c) { this.s.delete(c); }, toggle() {} };
if (doc) doc.body = doc.body || { classList: cl };
const C = await import('../game/js/calendarday.js');

const w = { clock: 12, time: 1000, calendar: { day: 5, seen: [] }, addMessage() {}, player: { x: 0, y: 0 } };
C.initCalendar(w);
const tik = (uur, via = false) => { w.clock = uur; if (via) w.klokGezet = true; C.updateCalendar(0.016, w); };

tik(12); tik(22);
const dag0 = w.calendar.day;
tik(12, true);            // een scène zet de klok terug naar 12: geen nacht
ok(w.calendar.day === dag0, 'een scene die de klok 10 uur terugzet telt niet als nacht', `${w.calendar.day} tegen ${dag0}`);
tik(12.1);
ok(w.calendar.day === dag0 && !w.klokGezet, 'de vlag is verbruikt en de dag blijft');
tik(23.9); tik(0.1);      // echt middernacht
ok(w.calendar.day >= dag0, 'de dag gaat nooit terug');
const dagNa = w.calendar.day;
tik(22);
tik(6.5);                 // de klok springt zonder vlag terug (slapen, laatste trein): een nacht
ok(w.calendar.day >= dagNa, 'zonder vlag blijft een nachtsprong gelden (de kalender kan door het verhaal begrensd zijn)');

// de plekken die de klok scripten zetten de vlag
for (const [f, re] of [['game/js/story.js', /world\.clock = h; world\.klokGezet = true/], ['game/js/missions.js', /world\.klokGezet = true/], ['game/js/fotomodusui.js', /klokGezet = true/], ['game/js/storyfun.js', /klokGezet = true/], ['game/js/carbid.js', /klokGezet = true/], ['game/js/cheats.js', /klokGezet = true/]]) {
  ok(re.test(read(f)), f + ' markeert een gezette klok');
}
// slapen en onderduiken zetten de vlag niet: ze melden zich via noteSleep
ok(!/klokGezet/.test(read('game/js/home.js')) && !/klokGezet/.test(read('game/js/safehuizen.js')), 'slapen thuis en in een safehuis tellen via noteSleep, niet via de vlag');

console.log(`kalenderklok_test: ${n} controles, ${fails} mislukt`);
process.exit(fails ? 1 : 0);
