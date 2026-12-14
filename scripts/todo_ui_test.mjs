// Te doen / Activiteiten (#607): één selectiemodel (een rij opent het detail), Dichtbij als
// filter boven dezelfde lijst in plaats van een eigen weergave met eigen klikgedrag, een vaste
// opmaak voor cijfers en de medaille als icoon plus woord. De DOM-glue van todoui.js heeft
// THREE nodig en is hier daarom een broncheck, zoals spelmenu_test doet.
//   node scripts/todo_ui_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

let n = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { console.log('FAIL', naam, '\n  ', String(e.message || e).split('\n').slice(0, 4).join('\n  ')); process.exitCode = 1; } };
const lees = (f) => fs.readFileSync(new URL(`../game/js/${f}`, import.meta.url), 'utf8');

t('Activiteiten heeft één lijst: Dichtbij is een filter, geen eigen weergave', () => {
  const td = lees('todoui.js'), pm = lees('pausemenu.js');
  assert.match(td, /export function setTodoFilter\(near\)/, 'de filterstand is van buiten te zetten');
  assert.match(td, /data-todo-near/, 'er is een filterknop boven de lijst');
  assert.match(td, /ui\.near = !ui\.near/, 'die knop zet de filter aan of uit');
  assert.match(pm, /setTodoFilter\(view === 'dichtbij'\)/, 'de telefoonroute opent dezelfde lijst met de filter aan');
  assert.ok(!/data-sub="dichtbij"/.test(pm), 'er is geen tweede weergave meer in de sectie');
  assert.ok(!/function nearHtml\(/.test(td), 'de oude Dichtbij-weergave is weg');
  assert.ok(!/data-todo-sort/.test(td + pm), 'de losse sorteerstand is weg');
});

t('een rij doet overal hetzelfde: hij opent het detail', () => {
  const td = lees('todoui.js');
  const click = td.slice(td.indexOf('export function todoClick('), td.indexOf('export function setTodoFilter') > 0 ? td.length : td.length);
  const rij = click.slice(click.indexOf("const c = t.closest('[data-todo]');"));
  assert.match(rij, /if \(!panel\.querySelector\('\.td-detail'\)\) \{ ui\.sel = c\.dataset\.todo; api\.showView\('dichtbij'\); return true; \}/, 'zonder detailpaneel opent de rij hetzelfde detail in Activiteiten');
  assert.match(rij, /select\(panel, world, c\.dataset\.todo\);/, 'met een detailpaneel opent de rij het detail meteen');
});

t('geen opmaak die van de lengte van een cijfer afhangt', () => {
  const td = lees('todoui.js');
  const fact = td.slice(td.indexOf('function factHtml('), td.indexOf('function detailHtml('));
  assert.ok(!/\.length >/.test(fact), 'factHtml kiest niet meer op tekstlengte');
  assert.match(fact, /class="m-fact td-fact"/, 'elk feit heeft dezelfde opmaak');
  assert.match(fact, /class="m-num"/, 'de waarde staat in de vaste cijferstijl');
});

t('de medaille is een icoon plus het woord, geen tooltip', () => {
  const td = lees('todoui.js');
  const dot = td.slice(td.indexOf('const medalDot ='), td.indexOf('// the right-hand end of a row'));
  assert.match(dot, /MEDALS\[m\]/, 'de naam van de medaille staat in de HTML');
  assert.match(dot, /m-medal-t/, 'met een eigen tekststijl naast het icoon');
  assert.ok(!/title="/.test(dot), 'geen tooltip meer als enige aanwijzing');
});

t('de catalogus heeft een eigen taal: een pictogram per activiteit', () => {
  const td = lees('todoui.js');
  const r = td.slice(td.indexOf('function row(it, extra'), td.indexOf('// --- Overzicht'));
  assert.match(r, /mapIconUrl\(it\.icon, 22\)/, 'de activiteit draagt het pictogram van de kaart');
  assert.match(r, /it\.group !== 'missies' && it\.group !== 'verhaal'/, 'de verhaalmissies houden hun eigen regel zonder pictogram');
});

t('de opmaak ervoor staat in de menustijlen', () => {
  const css = lees('pausemenu.css');
  assert.match(css, /#pause-menu \.m-facts \.td-fact \{[^}]*flex-direction: row/);
  assert.match(css, /#pause-menu \.m-medal-t \{/);
  assert.match(css, /#pause-menu \.m-li \.td-ico \{/);
});

t('#821 (Spel-UI 24-11): het voortgangsblok van Overzicht is één percentage met vier regels; de drie lussen staan bij Loopbanen en Veroverd', () => {
  const td = lees('todoui.js');
  assert.match(td, /function voortgangBlokHtml\(/, 'de functie bestaat');
  assert.match(td, /gameProgress\(\)/, 'één bron voor het cijfer');
  assert.match(td, /sp-voortgang__pct/, 'één groot percentage');
  assert.ok(!/function voortgangHtml\(|loopbaanSamenvatting|rij\('Loopbaan'/.test(td), 'de drie lussen staan niet meer in Overzicht');
  const blok = td.slice(td.indexOf('function voortgangBlokHtml'), td.indexOf('function voetHtml'));
  assert.ok(!/localStorage|sessionStorage/.test(blok), 'geen nieuwe opslag in het blok');
});

t('#907: Activiteiten begint met een kop en houdt de tellingen bij elkaar', () => {
  const td = lees('todoui.js');
  assert.match(td, /function activiteitenHero\(/, 'de kop is een eigen functie');
  assert.match(td, /td-acthero/, 'de kop heeft een eigen opmaak');
  assert.match(td, /td-passport/, 'het Ommeland-paspoort is een eigen blok');
  assert.match(td, /td-begin-nr/, 'Begin hier is genummerd');
  assert.match(td, /standChip/, 'de stand van een detail staat als chip met pictogram en woord naast de titel');
  const css = lees('pausemenu.css');
  assert.match(css, /#pause-menu \.td-acthero/);
  assert.match(css, /#pause-menu \.td-passport-row/);
});

// audit menu-meta 09-12: de minigames bewaren hun record per stand (difficultyRecordKey); Te doen leest dezelfde sleutel
t('Te doen leest minigamerecords per moeilijkheidsstand', () => {
  const td = lees('todo.js');
  assert.match(td, /const standRec = \(id\) => getChallengeRecord\(difficultyRecordKey\(stand, id\)\)/, 'één helper met de sleutel per stand');
  for (const id of ['carbid', 'botsauto']) assert.ok(td.includes(`standRec('${id}')`), `${id} leest per stand`);
  assert.match(td, /const r = standRec\(recId\)/, 'de mg()-rijen lezen per stand');
  assert.match(td, /LES_IDS\.map\(\(id\) => standRec\('vlieg-' \+ id\)\)/, 'de vliegschool leest per stand');
  // wie zijn record zonder stand bewaart, blijft de kale sleutel lezen
  for (const f of ['padel.js', 'helirun.js']) assert.ok(!/difficultyRecordKey/.test(lees(f).match(/recordChallengeResult\([^;]*/)[0]), `${f} bewaart zonder stand`);
});

t('geen doodlopende rij: Loopbanen en het spaardoel hebben een knop naar hun scherm (menu-meta 0.70)', () => {
  const td = lees('todo.js'), ui = lees('todoui.js'), pm = lees('pausemenu.js');
  assert.ok(!/in het pauzemenu/.test(td), 'Te doen verwijst niet naar het menu waar je al in staat');
  assert.match(td, /goto: \{ tab: 'loopbaan', label: 'Naar Loopbanen' \}/, 'de loopbaanrij heeft een knop naar Loopbanen');
  assert.match(td, /goto: snack \|\| voertuig \|\| thuis \? null : \{ tab: 'boerderij', label: 'Naar Land en bedrijf' \}/, 'het boerderij-spaardoel heeft een knop naar Land en bedrijf');
  assert.match(ui, /if \(it\.goto && it\.goto\.tab\) more \+= `<button[^`]*data-goto="\$\{esc\(it\.goto\.tab\)\}"/, 'het detail tekent die knop met data-goto');
  // de tabbladen bestaan echt in het pauzemenu, en data-goto gaat vóór de klik van Te doen
  for (const tab of ['loopbaan', 'boerderij']) assert.ok(pm.includes(`['${tab}', '`), `tabblad ${tab} bestaat`);
  assert.ok(pm.indexOf("e.target.closest('[data-goto]')") < pm.indexOf("tab === 'todo' && todoClick("), 'data-goto wordt eerst afgehandeld');
});

if (process.exitCode) console.log(`todo_ui_test: ${n} tests, mislukt`);
else console.log(`todo_ui_test: ${n}/${n} ok`);
