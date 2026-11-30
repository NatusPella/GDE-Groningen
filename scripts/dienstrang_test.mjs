// Het rangmoment van een dienst (game/js/dienstrang.js): wachten tot het kalm is, één keer spelen, dan af.   node scripts/dienstrang_test.mjs
import { dienstRang } from '../game/js/dienstrang.js';

let n = 0, fails = 0;
const ok = (c, msg, info = '') => { n++; if (!c) { fails++; console.log('FAIL', msg, info); } };

// druk op het moment dat de rondes af zijn: de scene wacht en speelt daarna precies één keer
{
  const b = {}, g = { rang: 'h6d-x.2' }, gespeeld = [];
  const speel = (id) => gespeeld.push(id);
  ok(dienstRang(b, g, true, speel) === false && gespeeld.length === 0, 'druk: de stap is niet af en de scene is nog niet gespeeld');
  ok(dienstRang(b, g, true, speel) === false && gespeeld.length === 0, 'nog steeds druk: blijft wachten');
  ok(dienstRang(b, g, false, speel) === false && gespeeld.join() === 'h6d-x.2', 'kalm: de rangscene start, de stap is nog niet af');
  ok(dienstRang(b, g, true, speel) === false, 'de scene loopt (druk): de stap wacht');
  ok(dienstRang(b, g, false, speel) === true && gespeeld.length === 1, 'na de scene is de stap af en de scene speelde één keer');
}
// kalm vanaf het begin
{
  const b = {}, gespeeld = [];
  ok(dienstRang(b, { rang: 'r' }, false, (id) => gespeeld.push(id)) === false && gespeeld.length === 1, 'kalm: speelt meteen');
}
// een dienst zonder rangscene is af zodra het kalm is
{
  const b = {};
  ok(dienstRang(b, {}, true, () => { throw new Error('geen scene'); }) === false, 'zonder rangscene en druk: wachten');
  ok(dienstRang(b, {}, false, () => { throw new Error('geen scene'); }) === true, 'zonder rangscene en kalm: af');
}
if (fails) { console.log(`${fails} van ${n} fout`); process.exit(1); }
console.log(`dienstrang_test: ${n} controles ok`);
