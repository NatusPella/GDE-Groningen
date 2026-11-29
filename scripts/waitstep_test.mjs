// Wachtstappen met uitleg (bugmelding eigenaar 29-11: wachten tot het donker, "je moet eigenlijk naar huis, dat is niet duidelijk").
//   node scripts/waitstep_test.mjs
// - elke stap die op de klok wacht (eis night in een missie, of doel night) staat in waitstep.js en heeft een Nederlandse uitleg,
//   een korte opdracht, een plek (thuis) en een weg naar voren (wachten, slapen, overslaan)
// - nieuwe tijdvoorwaarden in de bron zonder uitleg worden gevonden
// - de bedrading: de gids, de herinnering, de doelbalk, slapen en de groepskeuze
// - Meneer Veldkamp (flatscène M06.0) staat niet vooraf in de flat: hij komt door de voordeur
import fs from 'node:fs';
import { STEPS } from '../game/js/storyarc.js';
import { STEP_DOEL, MAX_DOEL } from '../game/js/stepdoel.js';
import { destinationTitle } from '../game/js/goaltext.js';
import { skipBlockers } from '../game/js/storyskip.js';
import { WAIT_KEYS, WAIT_STEPS, waitInfo, waitProblems, hoursUntilDark, clockLabel, isWaitKey } from '../game/js/waitstep.js';
import { flatScene } from '../game/js/cutscenes.js';
import { compileScene, validateScene } from '../game/js/cutscript.js';

let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (info ? ' (' + info + ')' : '')); } };
const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const byId = new Map(STEPS.map((s) => [s.id, s]));

// --- 1. de registers kloppen met de stappen
const ids = new Set(STEPS.map((s) => s.id));
ok(waitProblems(ids).length === 0, 'elke wachtstap heeft doel en plek', JSON.stringify(waitProblems(ids)));
for (const [id, key] of Object.entries(WAIT_STEPS)) {
  const s = byId.get(id);
  ok(!!s, `${id} is een verhaalstap`);
  ok(isWaitKey(key), `${id}: eis ${key} is een wachteis`);
  ok(s && (s.kind === 'mission' || (s.goal && s.goal.type === 'night')), `${id}: een missiestap of een doel night`);
  ok(s && s.homeScene && s.homeScene.id, `${id}: de wachtavond heeft een eigen scène (weg naar voren)`);
  ok(s && skipBlockers(s).length === 0, `${id}: de stap kan worden overgeslagen (uitweg bij vastlopen)`, s && skipBlockers(s).join('|'));
}

// --- 2. de bron: elke tijdvoorwaarde is bekend
const jsDir = new URL('../game/js/', import.meta.url);
const files = fs.readdirSync(jsDir).filter((f) => f.endsWith('.js'));
const found = [];
for (const f of files) {
  const t = fs.readFileSync(new URL(f, jsDir), 'utf8');
  for (const m of t.matchAll(/(requires\s*[:=]\s*\[[^\]]*'night'[^\]]*\])/g)) found.push({ f, kind: 'requires', text: m[1] });
  for (const m of t.matchAll(/goal:\s*\{\s*type:\s*'night'|\{ type: 'night'[^}]*\}\s*,\s*\{/g)) found.push({ f, kind: 'goal', text: m[0] });
}
// requires: 'night' staat in de definitie (missions.js) en in de override van het museum (missions_nieuw.js): samen één stap, M06
const requiresFiles = found.filter((x) => x.kind === 'requires').map((x) => x.f).sort();
ok(JSON.stringify(requiresFiles) === JSON.stringify(['missions.js', 'missions_nieuw.js']), 'de eis night staat alleen in de kraak van het museum (M06)', requiresFiles.join(','));
ok(found.filter((x) => x.kind === 'goal' && x.f.startsWith('storyarc')).length === 0 || STEPS.filter((s) => s.goal && s.goal.type === 'night').every((s) => WAIT_STEPS[s.id]), 'elk doel night staat in WAIT_STEPS');
for (const s of STEPS.filter((x) => x.goal && x.goal.type === 'night')) ok(!!WAIT_STEPS[s.id], `${s.id}: doel night heeft uitleg`);
// een eis in REQUIREMENTS die de klok leest, moet een wachteis zijn
const req = read('game/js/missionrequirements.js');
for (const m of req.matchAll(/^ {2}(\w+): \{\n((?:(?! {2}\},\n)[^\n]*\n)*)/gm)) {
  if (/isNight|clock|hour/.test(m[2])) ok(WAIT_KEYS.includes(m[1]), `eis ${m[1]} leest de klok maar staat niet in WAIT_KEYS`);
}
ok(/night: \{[^}]*garage: true, home: true/.test(req.replace(/\n/g, ' ')), 'de eis night wijst naar huis (home) en anders de garage');
const nightText = (req.match(/night: \{[\s\S]*?text: \(\) => '([^']+)'/) || [])[1] || '';
ok(/huis/.test(nightText) && /flat/.test(nightText) && /slaap/.test(nightText), 'de eistekst zegt: naar huis, flat, slapen', nightText);
ok(/andere dingen/.test(nightText), 'de eistekst zegt dat je intussen vrij kunt spelen');

// --- 3. de uitleg: elk uur, elke plek
const DUTCH = /\b(het|de|je|naar|tot|wacht|slaap|ga|flat|huis|donker)\b/i;
for (const key of WAIT_KEYS) {
  for (let h = 0; h < 24; h += 0.5) {
    for (const ctx of [{}, { atHome: true }, { inFlat: true, atHome: true }]) {
      const r = waitInfo(key, { hour: h, ...ctx });
      const tag = `${key} ${h}u ${JSON.stringify(ctx)}`;
      ok(r && r.doel && r.doel.length <= MAX_DOEL, `${tag}: doel past in de balk`, r && r.doel);
      ok(r && destinationTitle(r.doel) === r.doel, `${tag}: doel begint met een werkwoord`, r && r.doel);
      ok(r && !/[.!?]$/.test(r.doel), `${tag}: doel eindigt niet op een leesteken`);
      ok(r && DUTCH.test(r.doel + ' ' + r.hint + ' ' + r.sub), `${tag}: Nederlands`);
      ok(r && r.plek === 'home' && r.wacht && r.slaap && r.vrij, `${tag}: thuis, wachten, slapen en vrij spelen`);
      ok(r && /huis|flat/.test(r.doel), `${tag}: het doel zegt waar (huis of flat)`, r && r.doel);
      ok(r && !/[A-Za-z]{3,} (the|is not|wait)\b/.test(r.hint), `${tag}: geen Engels in de uitleg`);
      if (r && r.hoursLeft > 0) ok(/\d\d:\d\d/.test(r.hint) && /nog/.test(r.hint), `${tag}: de verwachte tijd staat erin`, r.hint);
      if (r && r.hoursLeft === 0) ok(/donker/.test(r.hint), `${tag}: al donker: de hint zegt het`);
    }
  }
}
ok(hoursUntilDark(23.5) === 0 && hoursUntilDark(12) > 0 && hoursUntilDark(NaN) === null, 'hoursUntilDark: al donker, nog niet, geen klok');
ok(clockLabel(21) === '21:00' && clockLabel(21.76) === '21:45' && clockLabel(25) === '01:00', 'clockLabel rondt af op vijf minuten', clockLabel(21.76));
ok(waitInfo('weapon', { hour: 12 }) === null, 'een eis zonder klok krijgt geen wachtuitleg');

// --- 4. de bedrading
const story = read('game/js/story.js'), hud = read('game/js/hud_panel.js'), home = read('game/js/home.js');
ok(/waitInfo\(gate, \{ hour: world\.clock/.test(story) && /why = wacht\.doel/.test(story), 'story.js: de gids zegt het wachtdoel');
ok(/wait: true, sub: waitSub/.test(story), 'story.js: de gids draagt de wachtregel');
ok(/explainWait\(step, wacht\)/.test(story) && /rt\.waitExplained === step\.id/.test(story), 'story.js: één keer per stap de uitleg als melding');
ok(/isWaitKey\(rt\.gate\) \? waitInfo\(rt\.gate/.test(story), 'story.js: de herinnering zegt ga naar huis, niet pak de bal');
ok(/groepAkkoord\(world, 'slapen', null, \(\) => playHomeWait/.test(story), 'story.js: de wachtscène zet de klok pas na akkoord van de groep');
ok(/g\.wait && g\.sub \? g\.sub/.test(hud), 'hud_panel.js: de balk toont de wachtregel');
ok(/w\.storyGuide && w\.storyGuide\.wait/.test(home), 'home.js: slapen loopt tot de avond als de verhaalstap op het donker wacht');
ok(/function gateLabel\(key\) \{\r?\n  if \(isWaitKey\(key\)\) return 'ga naar huis en wacht tot het donker is'/.test(story), 'story.js: het gate-label zegt ga naar huis');

// --- 5. Veldkamp komt door de voordeur (geen onbekende man in de flat)
{
  const sc = JSON.parse(read('game/storydata/script.json')).scenes.find((s) => s.id === 'M06.0');
  let t = 2.2;
  const lines = sc.lines.map((l) => { const dur = 2.4; const o = { speaker: l.speaker, text: l.text, at: t, dur }; t += dur + 0.25; return o; });
  const def = flatScene('wachten', lines);
  ok(def.actors.veldkamp, 'M06.0: Veldkamp is een rol in de scène (zijn regels staan in het script)');
  const issues = validateScene(def, { lines, duration: t + 0.4 });
  ok(issues.length === 0, 'M06.0 valideert', issues.join(' | '));
  const comp = compileScene(def, { lines, duration: t + 0.4 });
  const A0 = { x: 0, y: 0, facing: 0, z: 0 };
  const first = lines.findIndex((l) => l.speaker === 'Meneer Veldkamp');
  ok(first > 0, 'M06.0: Veldkamp komt pas later aan het woord', String(first));
  const before = comp.sample(0.5, A0).actors.veldkamp;
  ok(before && before.visible === false, 'M06.0: bij het begin staat Veldkamp niet in de flat', JSON.stringify(before));
  const mid = comp.sample(lines[first - 2].at + 0.2, A0).actors.veldkamp;
  ok(mid && mid.visible === false, 'M06.0: tijdens de telefoonregels van Henk is hij er nog niet');
  const at = comp.sample(lines[first].at + 1.5, A0).actors.veldkamp;
  ok(at && at.visible === true, 'M06.0: bij zijn eerste regel is hij er');
  // de flat is 11 x 9 (flatplan.js); scène-coördinaten f = x - 3,4, s = z - 2,8; de voordeur zit op x = 1,7 in de achterwand (z = 9)
  const inFlat = (p) => p.x >= -3.4 && p.x <= 7.6 && p.y >= -2.8 && p.y <= 6.2;
  const door = comp.sample(lines[first - 1].at, A0).actors.veldkamp;
  ok(door && inFlat(door) && Math.abs(door.x - (1.7 - 3.4)) < 0.5 && door.y > 4.5, 'M06.0: hij begint bij de voordeur (achterwand, x 1,7)', JSON.stringify(door && { x: door.x, y: door.y }));
  const end = comp.sample(lines[first].at + 6, A0).actors.veldkamp;
  ok(end && inFlat(end), 'M06.0: hij blijft binnen de muren van de flat', JSON.stringify(end && { x: end.x, y: end.y }));
  ok(end && Math.abs(end.x - (1.7 - 3.4)) < 0.6 && end.y < door.y, 'M06.0: hij loopt van de voordeur naar de deuropening van de woonkamer');
}

console.log(`waitstep_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
