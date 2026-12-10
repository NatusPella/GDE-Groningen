// De verhaalpraat wacht op een gesprek met een eigen paneel (F3j, kwaliteitsronde 0.70): bij Beppe thuis liep een overgangsscène
// (O1 "Het kaartje") die al speelde bij haar deur gewoon door, met ondertitels over haar paneel en stemmen tussen haar regels.
// Puur: talkhold.js (de vasthoud-regel en het terugspoelen van de regel die liep), plus de bedrading in storytalk.js,
// beppe_gesprek.js, storybridgerun.js en storybridge.js (een nieuwe scène start niet tijdens zo'n gesprek).
//   node scripts/talkhold_test.mjs
import fs from 'node:fs';
import { createTalkHold, rewindHeldLine } from '../game/js/talkhold.js';
import { bridgeBlockers } from '../game/js/storybridge.js';

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log('FAIL', name, info); } else console.log('ok  ', name); };

// de vasthoud-regel
{
  const h = createTalkHold();
  ok(!h.held(), 'zonder gesprek houdt niets de praat vast');
  let open = false;
  const off = h.add(() => open);
  ok(!h.held(), 'een gesprek dat dicht is houdt niets vast');
  open = true;
  ok(h.held(), 'een open gesprek houdt de praat vast');
  h.add(() => { throw new Error('stuk'); });
  open = false;
  ok(!h.held(), 'een kapotte probe houdt niets vast');
  open = true; off();
  ok(!h.held(), 'een afgemelde probe telt niet meer');
}

// de regel die liep, wordt gestopt en speelt daarna opnieuw (geen regel kwijt, geen regel dubbel)
{
  const stopped = [];
  const el = { id: 'stem-3' };
  const c = { i: 3, t: 1.2, until: 4.1, el, shownLine: { text: 'Wat is dat voor kaartje?' } };
  ok(rewindHeldLine(c, (e) => stopped.push(e), 0.25) === true, 'de regel die liep wordt teruggespoeld');
  ok(stopped.length === 1 && stopped[0] === el, 'zijn stem stopt (niet onder het gesprek door)');
  ok(c.i === 2 && c.t === 0 && c.until === 0.25 && c.el === null && c.shownLine === null && c.quiet === true, 'de volgende stap speelt dezelfde regel opnieuw, zonder ondertitel tot dan', JSON.stringify(c));
  ok(rewindHeldLine(c, (e) => stopped.push(e)) === false && c.i === 2 && stopped.length === 1, 'één keer per vasthouden: elk beeld daarna laat hem staan');
  c.rewound = false; // het gesprek is voorbij (storytalk.js zet dit terug)
  c.i = 4; c.el = { id: 'stem-4' };
  ok(rewindHeldLine(c, (e) => stopped.push(e)) === true && c.i === 3 && stopped.length === 2, 'een volgend gesprek spoelt de dan lopende regel terug');
  const wacht = { i: -1, t: 0.4, until: 1.2, el: null };
  ok(rewindHeldLine(wacht, () => stopped.push('x')) === false && wacht.i === -1 && stopped.length === 2, 'nog in de wachttijd voor de eerste regel: niets terug te nemen');
  ok(rewindHeldLine(null) === false, 'zonder praat niets');
}

// geen nieuwe overgangsscène tijdens zo'n gesprek
{
  const calm = { started: true, loading: false, client: false, session: false, openingDue: false, missionActive: false, cinematicActive: false, sinceCinematicS: 99, pigeon: false, activity: false, respawn: false, wanted: 0, sinceDeathS: 99, menuOpen: false, recapOpen: false, dataReady: true, inVehicle: false };
  ok(bridgeBlockers(calm).length === 0, 'rustig: de scène mag');
  ok(bridgeBlockers({ ...calm, talkHeld: true }).includes('gesprek in beeld'), 'tijdens het gesprek bij Beppe start geen scène');
}

// de bedrading
const src = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
const talk = src('storytalk.js'), gesprek = src('beppe_gesprek.js'), run = src('storybridgerun.js'), audio = src('audio.js');
ok(/if \(talkHeld\(\)\) \{ if \(cur\) rewindHeldLine\(cur, stopVoiceEl, LINE_GAP\); if \(shown\) show\(null\); return; \}/.test(talk), 'storytalk.js houdt de praat vast en spoelt de lopende regel terug');
ok(talk.indexOf('if (talkHeld())') < talk.indexOf('if (cur.t >= cur.until) nextLine(world)'), 'vasthouden gaat voor het doorschuiven');
ok(/cur\.el = v \? playCallVoice\(v\.src\) : null;/.test(talk) && /!cur\.quiet && shown !== line/.test(talk), 'storytalk.js onthoudt zijn stem en toont een teruggespoelde regel pas als hij terugkomt');
ok(/return playVoice\(src, \{ cls: 'call', owner: 'call', dur: 3, onEnd \}\) \|\| null;/.test(audio) && /export function stopVoiceEl\(el\)/.test(audio), 'audio.js: playCallVoice geeft het element, stopVoiceEl stopt het');
ok(/holdTalkWhile\(gesprekActive\)/.test(gesprek) && gesprek.indexOf('holdTalkWhile(gesprekActive)') < gesprek.indexOf('run = createRunner(script)'), 'beppe_gesprek.js meldt het gesprek aan voor het eerste opent');
ok(/talkHeld: talkHeld\(\)/.test(run), 'storybridgerun.js geeft het gesprek mee aan de blokkades');
ok(/!playing \|\| choice \|\| e\.repeat \|\| talkHeld\(\)/.test(run), 'Backspace in het gesprek slaat Beppe over, niet de wachtende scène');

console.log(`${n - bad}/${n} talkhold`);
process.exit(bad ? 1 : 0);
