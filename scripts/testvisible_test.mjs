// desktop/testvisible.cjs: GDE_TEST_VISIBLE=1, een testrun waar je naar kunt kijken (alleen met het debugharnas)
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { visibleTestMode, visibleWindowOptions, visibleSwitches } = createRequire(import.meta.url)('../desktop/testvisible.cjs');

let fail = 0;
const ok = (name, cond, extra = '') => { if (!cond) fail++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${cond ? '' : ' ' + extra}`); };

ok('uit zonder de variabele', !visibleTestMode({}, true) && !visibleTestMode({ GDE_TEST_VISIBLE: '0' }, true) && !visibleTestMode({ GDE_TEST_VISIBLE: '' }, true));
ok('aan met 1 of true', visibleTestMode({ GDE_TEST_VISIBLE: '1' }, true) && visibleTestMode({ GDE_TEST_VISIBLE: 'true' }, true));
ok('nooit zonder debugharnas (gepackagede spelersbuild)', !visibleTestMode({ GDE_TEST_VISIBLE: '1' }, false));

const o = visibleWindowOptions();
ok('venster direct zichtbaar, linksboven, 1280x720 in contentpixels, windowed, bovenop',
  o.show === true && o.x === 0 && o.y === 0 && o.width === 1280 && o.height === 720 && o.useContentSize === true && o.fullscreen === false && o.alwaysOnTop === true, JSON.stringify(o));
const sized = visibleWindowOptions({ sized: true, frameless: true });
ok('een eigen --window-size/--clip-maat blijft staan, een clip zonder frame krijgt geen x/y', sized.width === undefined && sized.x === undefined && sized.show === true, JSON.stringify(sized));
ok('geen throttling van achtergrond, afdekking of timers', visibleSwitches().map(([n]) => n).sort().join() === 'disable-background-timer-throttling,disable-backgrounding-occluded-windows,disable-renderer-backgrounding');

const main = fs.readFileSync(new URL('../desktop/main.js', import.meta.url), 'utf8');
const pkg = fs.readFileSync(new URL('../desktop/package.json', import.meta.url), 'utf8');
ok('main.js past het toe (achter devtools) en de build levert testvisible.cjs mee',
  /visibleTestMode\(process\.env, !!devtools\)/.test(main) && /TEST_VISIBLE \? visibleWindowOptions/.test(main) && /"testvisible\.cjs"/.test(pkg));

console.log(fail ? `${fail} FAILED` : 'all ok');
process.exit(fail ? 1 : 0);
