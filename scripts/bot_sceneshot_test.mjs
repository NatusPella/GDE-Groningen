// F3t (#1485): de spelbot fotografeert een cutscene pas als de cutscenepoort (cutsceneready.js, #1354) het beeld niet meer zwart houdt.
// Op een vaste 1,2 s na de start leken "De kruitkelder" en "De ophaalbrug" (Bourtange) zwart: dat was de bewuste zwarte duik terwijl de
// wereld rond het shotpad laadde. Puur: de functie uit bot.page.js met een nepklok en een nepwereld.
//   node scripts/bot_sceneshot_test.mjs
import fs from 'node:fs';
const src = fs.readFileSync(new URL('./bot/bot.page.js', import.meta.url), 'utf8');
const m = /async function sceneShotWhenVisible\(fn\) \{[\s\S]*?\n\}\n/.exec(src);
let n = 0, bad = 0;
const ok = (c, msg, info = '') => { n++; if (!c) { bad++; console.log('FAIL ' + msg + (info ? ' (' + info + ')' : '')); } };
ok(!!m, 'bot.page.js heeft sceneShotWhenVisible');
ok(/sceneShotWhenVisible\(\(\) => \{ shot\(`\$\{id\}-scene\$\{n\}`\)/.test(src), 'de scèneshot gaat via sceneShotWhenVisible (niet meer op een vaste 1,2 s)');
async function run(blackUntil) {
  let now = 0, at = null;
  const w = { get cineJumpLoading() { return now < blackUntil; } };
  const window = { __debug: { world: w } };
  const sleep = async (ms) => { now += ms; };
  const f = new Function('window', 'sleep', m[0] + '\nreturn sceneShotWhenVisible;')(window, sleep);
  await f(() => { at = now; });
  return at;
}
if (m) {
  const a = await run(0);
  ok(a === 1200, 'zonder zwarte duik: de shot op 1,2 s (zoals voorheen)', String(a));
  const b = await run(3270);
  ok(b >= 3270 + 500 && b <= 4500, 'een poort van 3,3 s zwart: de shot pas na het zwart en de fade terug', String(b));
  const c = await run(1e9);
  ok(c <= 1200 + 44 * 200 + 500, 'een poort die niet opengaat: hoogstens ca. 10 s wachten', String(c));
}
console.log(`${n - bad}/${n} checks passed`);
process.exit(bad ? 1 : 0);
