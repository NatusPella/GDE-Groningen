// Gezichten uit de regeltekst (#1659): node scripts/cutface_test.mjs
import { lineMood, moodEvents, MOOD_TAIL } from '../game/js/cutface.js';
import { compileScene, CUE_MOODS } from '../game/js/cutscript.js';
import { loadUnits } from './lib/cutscene_data.mjs';

let fails = 0;
const ok = (c, n) => { if (!c) { fails++; console.log('FAIL ' + n); } };

ok(lineMood('Sorry, dat was mijn schuld.') === 'verdrietig', 'verontschuldiging');
ok(lineMood('Belachelijk! Nu is het genoeg.') === 'boos', 'boosheid');
ok(lineMood('Meen je dat?') === 'verbaasd', 'verbazing');
ok(lineMood('Haha, gelukt!') === 'blij', 'blijdschap');
ok(lineMood('De bus komt om vier uur.') === null && lineMood('') === null, 'gewone regel blijft neutraal');

const regels = [{ speaker: 'a', at: 1, dur: 2, text: 'Gelukt!' }, { speaker: 'b', at: 3.1, dur: 1, text: 'Sorry.' }, { speaker: 'a', at: 5, dur: 1, text: 'Goed.' }];
const ev = moodEvents([regels[0], regels[2]]);
ok(ev.length === 2 && ev[0].v === 'blij' && ev[1].t === 3 + MOOD_TAIL && ev[1].v === 'neutraal', 'aan en weer uit');
ok(moodEvents([regels[0], { at: 3.1, dur: 1, text: 'Sorry.' }]).every((e, i, a) => !i || e.t >= a[i - 1].t), 'op volgorde bij overlap met de staart');

const def = { id: 't', actors: { a: { look: 'x', at: [0, 0], face: 0, speaker: 'a' }, b: { look: 'x', at: [2, 0], face: 180, speaker: 'b', mood: 'boos' } }, shots: [{ t: 0, shot: 'close', target: 'a' }] };
const s = compileScene(def, { lines: regels, duration: 8, skipValidate: true });
const bij = (t) => s.sample(t, { x: 0, y: 0, a: 0, z: 0 }).actors;
ok(bij(2).a.mood === 'blij' && bij(7).a.mood === 'neutraal', 'gezicht volgt de regel');
ok(bij(3.5).b.mood === 'boos', 'een eigen mood van de scène wint');

const { units } = await loadUnits();
const met = units.filter((u) => (u.lines || []).some((l) => lineMood(l.text))).length;
ok(met >= 40, `genoeg scènes krijgen een gezicht (${met}/${units.length})`);
ok((units.flatMap((u) => u.lines || []).map((l) => lineMood(l.text)).filter(Boolean)).every((m) => CUE_MOODS.includes(m)), 'alleen bekende stemmingen');
console.log(`${met} van ${units.length} scènes met minstens één stemming uit de tekst`);
console.log(fails ? `${fails} gefaald` : 'cutface_test OK');
process.exit(fails ? 1 : 0);
