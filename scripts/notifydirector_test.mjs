// De meldingsregie (game/js/notifydirector.js, 29-11): categorieen, ritme per categorie, limiet per minuut, samenvoegen, stilte tijdens
// cutscene en achtervolging, vervallen naar het logboek, het niveau (Veel/Normaal/Weinig/Alleen belangrijk), kritiek nooit onderdrukt,
// en de verdeling voor en na op een gesynthetiseerde speelsessie (scripts/notifydirector_sim.mjs).
//   node scripts/notifydirector_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDirector, categoryOf, PROFILES, LEVELS, missedNoticeLines, validLevel } from '../game/js/notifydirector.js';
import { createNoticeQueue, ignoreFor, noticeDirector } from '../game/js/notifyqueue.js';
import { report } from './notifydirector_sim.mjs';
import { isValidSetting, defaultSettings } from '../game/js/settings.js';
import { TAB_KEYS } from '../game/js/settingsrules.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FOUT ${name}${info !== '' ? ` (${JSON.stringify(info)})` : ''}`); } };

// een wachtrij met director, schakelbare holds en een logboek van wat er getoond werd (met tijdstip)
function make(level = 'normaal') {
  const st = { cutscene: false, intensity: false, mission: false, dialogue: false };
  const names = () => Object.entries(st).filter(([, v]) => v).map(([k]) => k);
  const state = { level };
  const director = createDirector({ levelOf: () => state.level });
  const q = createNoticeQueue({ held: (ignore = []) => names().filter((k) => !ignore.includes(k)), director });
  const shown = [];
  let t = 0;
  const item = (text, extra = {}) => ({ key: text, text, duration: 4, show: () => shown.push({ text, t }), ...extra });
  const run = (s, step = 0.25) => { for (let x = 0; x < s; x += step) { t += step; q.tick(step); } };
  return { st, q, director, shown, item, run, state, now: () => t };
}
const texts = (m) => m.shown.map((s) => s.text);

// ---- categorieen ----
{
  ok(categoryOf({ kind: 'danger' }) === 'critical' && categoryOf({ kind: 'police' }) === 'critical' && categoryOf({ kind: 'wanted' }) === 'critical', 'gevaar, politie en wanted zijn kritiek');
  ok(['mission', 'sidejob', 'goal', 'money'].every((k) => categoryOf({ kind: k }) === 'important'), 'missie, bijbaan, doel en beloning zijn belangrijk');
  ok(['achievement', 'sighted', 'discovery', 'area', 'vehicle', 'unlock', 'tip'].every((k) => categoryOf({ kind: k }) === 'informational'), 'ontdekking, prestatie en stadsnieuws zijn informatief');
  ok(categoryOf({ kind: 'radio' }) === 'ambience' && categoryOf({ kind: 'phone' }) === 'ambience', 'radio en gewone telefoonberichten zijn sfeer');
  ok(categoryOf({ kind: 'phone', prio: 6 }) === 'important', 'een verhaalbericht op de telefoon is belangrijk');
  ok(categoryOf({ kind: 'tip', keep: true }) === 'important', 'een tip die niet gemist mag worden is belangrijk');
  ok(categoryOf({ kind: 'tip', category: 'ambience' }) === 'ambience', 'de bron mag zijn categorie zelf zeggen');
  ok(categoryOf({ kind: 'menu' }) === 'system' && categoryOf({ kind: 'namecard' }) === 'system', 'menumelding en naamkaart staan buiten het ritme');
  ok(categoryOf({ kind: 'onbekend' }) === 'informational', 'een onbekende soort is informatief');
}

// ---- ritme: informatief minstens 20 s, sfeer minstens 60 s (Normaal) ----
{
  const m = make();
  m.q.push('achievement', m.item('P1', { keep: true }));
  m.q.push('achievement', m.item('P2', { keep: true }));
  m.run(15);
  ok(texts(m).join() === 'P1', 'informatief: de tweede wacht binnen 20 s', texts(m));
  m.run(8);
  ok(texts(m).join() === 'P1,P2' && m.shown[1].t - m.shown[0].t >= 20, 'informatief: de tweede komt na minstens 20 s', m.shown);
  const r = make();
  r.q.push('radio', r.item('R1'));
  r.run(12);
  r.q.push('radio', r.item('R2', { maxAge: 200 }));
  r.run(40);
  ok(texts(r).join() === 'R1', 'sfeer: de tweede radiomelding wacht binnen 60 s', texts(r));
  r.run(30);
  ok(texts(r).join() === 'R1,R2' && r.shown[1].t - r.shown[0].t >= 60, 'sfeer: de tweede komt na minstens 60 s', r.shown);
}

// ---- een andere categorie gaat voor op wat wacht (prioriteit en doorlaten) ----
{
  const m = make();
  m.q.push('achievement', m.item('A1', { keep: true }));
  m.run(11);
  m.q.push('achievement', m.item('A2', { keep: true }));  // informatief wacht op zijn 20 s
  m.q.push('money', m.item('Geld'));                       // belangrijk heeft een eigen, kortere tussentijd
  m.run(1);
  ok(texts(m).join() === 'A1,Geld', 'een belangrijke melding gaat voorbij aan een wachtende informatieve', texts(m));
  m.run(30);
  ok(texts(m).join() === 'A1,Geld,A2', 'de informatieve komt daarna alsnog', texts(m));
}

// ---- globale limiet: hooguit 4 niet-kritieke meldingen per minuut (Normaal), op elk venster van 60 s ----
{
  const m = make();
  for (let i = 0; i < 60; i++) { m.q.push(['achievement', 'sighted', 'money', 'radio', 'phone', 'vehicle'][i % 6], m.item(`E${i}`, { keep: true, key: `E${i}` })); m.run(3); }
  m.run(300);
  const ts = m.shown.map((s) => s.t);
  let worst = 0;
  for (let a = 0; a < ts.length; a++) worst = Math.max(worst, ts.filter((x) => x >= ts[a] && x < ts[a] + 60).length);
  ok(worst <= PROFILES.normaal.perMinute, 'nooit meer dan 4 niet-kritieke meldingen in een minuut', { worst, aantal: ts.length });
  ok(ts.every((x, i) => i === 0 || x - ts[i - 1] >= PROFILES.normaal.gap.any - 0.01), 'minstens 10 s tussen twee niet-kritieke meldingen', ts);
}

// ---- kritiek wordt nooit onderdrukt, ook niet bij Alleen belangrijk of tijdens de limiet, en kapt een lopende af ----
{
  for (const level of LEVELS) {
    const m = make(level);
    for (let i = 0; i < 8; i++) m.q.push('achievement', m.item(`x${i}`, { keep: true, cut: () => {}, until: () => false }));
    const r = m.q.push('danger', m.item('Gevaar!'));
    ok(r === 'shown' && texts(m).includes('Gevaar!'), `${level}: gevaar komt altijd`, { r, t: texts(m) });
    m.q.push('police', m.item('Politie!'));
    m.run(5);
    ok(texts(m).includes('Politie!'), `${level}: politie komt altijd, direct na het gevaar`, texts(m));
    ok(m.director.getLog().every((e) => e.category !== 'critical'), `${level}: kritiek staat nooit als gemist in het logboek`);
  }
  const m = make();
  m.q.push('hint', m.item('Hint', { cut: () => { m.cut = true; }, until: () => false }));
  m.q.push('danger', m.item('Gevaar'));
  ok(m.cut === true && m.shown.at(-1).text === 'Gevaar', 'gevaar kapt een lopende lagere melding af');
}

// ---- stilte tijdens cutscene, achtervolging en missiefase; daarna gespreid ----
{
  for (const hold of ['cutscene', 'intensity', 'mission', 'dialogue']) {
    const m = make();
    m.st[hold] = true;
    for (let i = 0; i < 4; i++) m.q.push('achievement', m.item(`${hold}${i}`, { keep: true }));
    m.q.push('money', m.item('Geld', { keep: true }));
    m.run(90);
    ok(m.shown.length === 0, `${hold}: geen niet-kritieke melding`, texts(m));
    const d = m.q.push('danger', m.item('Gevaar'));
    ok(['cutscene', 'mission'].includes(hold) ? d === 'waiting' : d === 'shown', `${hold}: gevaar gaat door (alleen een film of resultaatkaart houdt het vast)`, d);
    m.st[hold] = false;
    m.run(120);
    const ts = m.shown.filter((s) => s.text !== 'Gevaar').map((s) => s.t);
    ok(ts.length >= 3, `${hold}: na de rust komen ze`, ts);
    ok(ts.every((x, i) => i === 0 || x - ts[i - 1] >= 10 - 0.01), `${hold}: ... gespreid, niet allemaal tegelijk`, ts);
  }
  ok(ignoreFor('danger').includes('intensity') && ignoreFor('police').includes('intensity') && ignoreFor('mission').includes('intensity'), 'gevaar, politie en missie negeren de rust van een achtervolging');
  ok(!ignoreFor('achievement').includes('intensity') && !ignoreFor('radio').includes('intensity'), 'prestaties en radio wachten tijdens een achtervolging');
}

// ---- wachtrij verloopt: te oude meldingen vervallen en staan in het logboek ----
{
  const m = make();
  m.st.cutscene = true;
  m.q.push('radio', m.item('Radio oud'));
  m.q.push('sighted', m.item('Plaats oud'));
  m.q.push('sighted', m.item('Eerste keer', { keep: true }));
  m.run(40);
  m.st.cutscene = false;
  m.run(60);
  const log = m.director.getLog();
  ok(!texts(m).includes('Radio oud') && !texts(m).includes('Plaats oud'), 'een verouderde melding komt niet meer', texts(m));
  ok(texts(m).includes('Eerste keer'), 'een eerste keer (keep) vervalt niet', texts(m));
  ok(log.some((e) => e.text === 'Radio oud' && e.reason === 'verlopen') && log.some((e) => e.text === 'Plaats oud'), 'vervallen meldingen staan in het logboek', log);
  ok(missedNoticeLines(log).some((l) => l.startsWith('Radio oud (te laat)')), 'het logboek heeft een Nederlandse regel met de reden', missedNoticeLines(log));
}

// ---- samenvoegen: drie wachtende ontdekkingen worden een melding "3 nieuwe ..." ----
{
  const m = make();
  m.st.mission = true;
  const folded = [];
  const summary = (nr, items) => ({ key: 'samen', text: `${nr} nieuwe ontdekkingen`, keep: true, duration: 4, show: (it) => m.shown.push({ text: `${nr} nieuwe ontdekkingen`, t: m.now() }), folded: () => folded.push(items.length) });
  for (const w of ['Oldambt', 'Hunsingo', 'Winsum']) m.q.push('sighted', m.item(w, { keep: true, summary }));
  m.st.mission = false;
  m.run(5);
  ok(texts(m).join() === '3 nieuwe ontdekkingen', 'meer dan twee wachtende ontdekkingen worden een melding met het aantal', texts(m));
}

// ---- het niveau schaalt ----
{
  const counts = {};
  for (const level of LEVELS) {
    const m = make(level);
    for (let i = 0; i < 40; i++) { m.q.push(['achievement', 'sighted', 'radio', 'money', 'phone'][i % 5], m.item(`${level}${i}`, { keep: true, key: `${level}${i}` })); m.run(4); }
    m.run(200);
    counts[level] = m.shown.length;
  }
  ok(counts.veel > counts.normaal && counts.normaal > counts.weinig && counts.weinig > counts.belangrijk, 'Veel > Normaal > Weinig > Alleen belangrijk', counts);
  const m = make('belangrijk');
  m.q.push('radio', m.item('Radio'));
  m.q.push('tip', m.item('Tip'));
  m.q.push('money', m.item('Geld'));
  m.run(5);
  ok(texts(m).join() === 'Geld', 'Alleen belangrijk: radio en tip komen niet, een beloning wel', texts(m));
  ok(m.director.getLog().some((e) => e.text === 'Radio' && e.reason === 'onderdrukt'), 'wat het niveau weghoudt staat in het logboek');
  const live = make('veel');
  live.q.push('achievement', live.item('A', { keep: true }));
  live.run(2);
  live.state.level = 'belangrijk';
  live.q.push('radio', live.item('Nu uit'));
  ok(!texts(live).includes('Nu uit'), 'een wijziging van het niveau geldt direct');
  ok(validLevel('rommel') === 'normaal' && validLevel('weinig') === 'weinig', 'een onbekend niveau valt terug op Normaal');
}

// ---- het logboek: de laatste 30, nieuwste eerst, niets zonder tekst ----
{
  const d = createDirector();
  for (let i = 0; i < 45; i++) d.missed({ kind: 'radio', text: `Gemist ${i}` }, 'verlopen');
  d.missed({ kind: 'menu', text: 'Menu' }, 'verlopen');
  d.missed({ kind: 'radio', text: '' }, 'verlopen');
  const log = d.getLog();
  ok(log.length === 30 && log[0].text === 'Gemist 44' && log[29].text === 'Gemist 15', 'het logboek houdt de laatste 30 vast, nieuwste eerst', log.length);
  ok(missedNoticeLines(log).length === 30 && missedNoticeLines(null).length === 0, 'de regels voor het menu: 30 en niets bij een leeg logboek');
  d.clearLog();
  ok(d.getLog().length === 0, 'het logboek is te wissen');
}

// ---- zonder director gedraagt de wachtrij zich als voorheen ----
{
  const q = createNoticeQueue({ held: () => [] });
  const got = [];
  for (let i = 0; i < 2; i++) q.push('achievement', { key: `a${i}`, text: `a${i}`, duration: 4, show: () => got.push(i) });
  for (let i = 0; i < 10; i++) q.tick(1);
  ok(got.length === 2, 'zonder director komt de tweede na de rust van 4 s, zoals voorheen', got);
}

// ---- de verdeling voor en na op een gesynthetiseerde speelsessie ----
{
  const rep = report();
  const { voor, normaal, veel, weinig } = rep;
  ok(voor.cluster10 >= 3, 'voor: er zijn clusters van drie of meer meldingen binnen 10 s', voor);
  ok(normaal.cluster10 <= 1, 'na (Normaal): hooguit een melding per 10 s', normaal);
  ok(normaal.cluster10 < voor.cluster10 && veel.cluster10 < voor.cluster10, 'na: de grootste cluster is kleiner dan voor');
  ok(normaal.stilteOpen <= voor.stilteOpen, 'na (Normaal): de langste stilte in open tijd is niet langer dan voor', { voor: voor.stilteOpen, na: normaal.stilteOpen });
  ok(normaal.perMinuut <= 4 && normaal.perMinuut < voor.perMinuut, 'na (Normaal): gemiddeld minder meldingen per minuut, binnen de limiet', normaal.perMinuut);
  ok(normaal.gezien > weinig.gezien && weinig.cluster10 <= 1, 'Weinig laat nog minder zien');
}

// ---- de bedrading ----
{
  const nq = read('game/js/notifyqueue.js');
  ok(/director: noticeDirector/.test(nq) && /export const missedNotices/.test(nq), 'de ene wachtrij heeft de director en geeft het logboek vrij');
  ok(/registerNoticeHold\('intensity'/.test(read('game/js/hud_panel.js')), 'hud_panel.js meldt de rust bij achtervolging, gevecht en race (hold intensity)');
  ok(/category: 'informational'/.test(read('game/js/cityday.js')), 'stadsnieuws zegt zelf dat het informatief is');
  ok(/category: card\.spec\.category/.test(read('game/js/hudcards.js')), 'de kaartlaag geeft de categorie van de bron door');
  ok(/data-missed-notices/.test(read('game/js/pausemenu.js')) && /missedNotices\(\)/.test(read('game/js/pausemenu.js')), 'het menu toont de gemiste meldingen');
  ok(defaultSettings().notifyLevel === 'normaal', 'de instelling Meldingen staat standaard op Normaal');
  ok(TAB_KEYS.display.includes('notifyLevel') && /picker\('notifyLevel'/.test(read('game/js/pausemenu.js')), 'de instelling heeft een rij onder Interface & hints');
  ok(isValidSetting('notifyLevel', 'weinig') && !isValidSetting('notifyLevel', 'heel veel'), 'de instelling kent vier standen');
  ok(noticeDirector.level === 'normaal' && read('game/js/hudcards.js').includes('setNoticeLevelSource(() => getSettings().notifyLevel)'), 'de globale director leest de instelling (hudcards.js zet de bron)');
}

// De logregel knipt alleen witruimte (een s in de tekst blijft staan: 'Tessa' werd 'Te a', AI-review 30-11)
{
  const regels = missedNoticeLines([{ id: 1, kind: 'mission', category: 'important', text: 'Tessa  belt:\n  brug opent over 8 s', reason: 'verlopen' }]);
  ok(regels.length === 1 && regels[0] === 'Tessa belt: brug opent over 8 s (te laat)', 'de logregel bewaart de letter s en vouwt alleen witruimte', regels);
}

if (fails) { console.log(`${fails} van ${n} fout`); process.exit(1); }
console.log(`notifydirector_test: ${n} controles ok`);
