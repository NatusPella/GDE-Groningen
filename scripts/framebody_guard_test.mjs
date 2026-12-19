// P28 (B4): elke aanroep op het hoogste niveau van frameBody (main.js) loopt via fg/frameGuard.run. Eén fout in een onbeschermd systeem
// legde anders het hele beeld stil (update3D en updateHud bleven weg) terwijl de kaart zei "Het spel loopt door".
//   node scripts/framebody_guard_test.mjs
import { readFileSync } from 'node:fs';
let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (i !== '' ? ' (' + JSON.stringify(i) + ')' : '')); } };
const src = readFileSync(new URL('../game/js/main.js', import.meta.url), 'utf8');
const a = src.indexOf('  function frameBody(dt) {');
const b = src.indexOf('  // samen spelen, spelers uit elkaar (#429): verkeer rond');
ok(a > 0 && b > a, 'frameBody gevonden');
const body = src.slice(a, b).split('\n');

// bewuste uitzonderingen: toestandsregels die niet mogen ontbreken of die zelf de bewaking zijn
// runLoop (#1652): het systeemregister; elk frame-systeem loopt daarbinnen zelf via fg (errors: 'guard', framesystems.js)
const TOEGESTAAN = new Set(['beginVehicleFrame', 'setMenuCover', 'fg', 'runLoop']);
function parenEnd(t, i) { let d = 0, q = null; for (; i < t.length; i++) { const c = t[i]; if (q) { if (c.charCodeAt(0) === 92) i++; else if (c === q) q = null; } else if ('\'"`'.includes(c)) q = c; else if (c === '(') d++; else if (c === ')') { d--; if (d === 0) return i; } } return -1; }
const kaal = [];
body.forEach((l, i) => {
  const m = l.match(/^ {4}(\S.*)$/);
  if (!m) return;
  let r = m[1];
  if (/^(\/\/|\/\*|\*|probe\.|input\.|world\.|window\.|planner\.|const |let |var |return|\}|else \{|else if \(world\.heliRun)/.test(r)) return;
  if (r.startsWith('if (') || r.startsWith('else if (')) { const c = parenEnd(r, r.indexOf('(')); if (c < 0) return; r = r.slice(c + 1).trim(); }
  else if (r.startsWith('else ')) r = r.slice(5);
  if (r.startsWith('{') || r.startsWith('for (') || r.startsWith('frameGuard.')) return;
  const call = r.match(/^([A-Za-z_]\w*)\(/);
  if (call && !TOEGESTAAN.has(call[1])) kaal.push(`${a ? src.slice(0, a).split('\n').length + i : i}: ${call[1]}`);
});
ok(kaal.length === 0, 'geen kale systeemaanroep op het hoogste niveau van frameBody', kaal);
const geborgd = (src.slice(a, b).match(/\bfg\('/g) || []).length;
ok(geborgd >= 40, 'minstens 40 aanroepen lopen via fg', geborgd);
ok(/const fg = \(naam, fn\) => frameGuard\.run\(naam, fn\);/.test(src), 'fg is frameGuard.run');
// het gedrag: een fout in een systeem laat de rest doorlopen
const { createFrameGuard } = await import('../game/js/framesafe.js');
const g = createFrameGuard(); const log = [];
const fg = (naam, fn) => g.run(naam, fn);
fg('updateAudio', () => { throw new Error('audioknoop weg'); }); fg('update3D', () => log.push('3d')); fg('updateHud', () => log.push('hud'));
ok(log.join() === '3d,hud' && g.snapshot().total === 1, 'een fout in updateAudio laat update3D en updateHud draaien');
console.log(fails ? `${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
