// Kaartsignalen (29-11, game/js/mapsignals.js): elk signaal rond de minikaart heeft een tekst en een legenda-regel, elk geluid hoort bij
// één betekenis, de tekst verschijnt bij de gebeurtenis, de eerste-keer-uitleg komt één keer, en met Beweging beperken is er geen animatie.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SIGNALS, SIGNAL_MS, signal, signalText, signalNotice, signalProblems, firstTimeLine, legendHtml, FIRST_TIME_ID } from '../game/js/mapsignals.js';
import { toastGeluid } from '../game/js/sfx/uitaal.js';
import { MM_ONTDEK_MS } from '../game/js/kaartontdekking.js';
import { HELP_TOPICS, helpPlain } from '../game/js/helpoverview.js';
import { iconBekend } from '../game/js/icons.js';

const lees = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };

t('het register is zonder fouten: tekst, legenda, vorm en plek overal; geen geluid of kleur+vorm dubbel voor iets anders', () => {
  assert.deepEqual(signalProblems(), []);
});

t('elk signaal heeft een tekst in het Nederlands, een legenda-regel en een bestaand icoon (nooit alleen kleur)', () => {
  assert.ok(SIGNALS.length >= 6);
  for (const s of SIGNALS) {
    assert.ok(signalText(s.id, 'Hogeland').length > 4, s.id);
    assert.ok(s.legenda.length > 30 && /^[A-Z]/.test(s.legenda), `${s.id}: legenda`);
    assert.ok(iconBekend(s.icoon), `${s.id}: icoon ${s.icoon}`);
    assert.ok(s.vorm && s.plek, `${s.id}: vorm en plek`);
    assert.ok(!/\b(discover|new|alert)\b/i.test(s.titel + s.legenda), `${s.id}: geen Engels`);
  }
});

t('de streekmelding noemt de naam en valt terug op een duidelijke tekst zonder naam', () => {
  assert.equal(signalText('streek', 'Hunsingo'), 'Nieuwe streek ontdekt: Hunsingo');
  assert.equal(signalText('streek', ''), 'Nieuwe streek ontdekt');
  assert.equal(signalText('onbekend', 'x'), null);
  assert.ok(signalText('streek', 'x'.repeat(200)).length < 70, 'een lange naam wordt ingekort');
});

t('elk geluid hoort bij een betekenis: verschillende signalen delen geen geluid, behalve in één groep', () => {
  const per = new Map();
  for (const s of SIGNALS.filter((x) => x.geluid)) {
    const k = per.get(s.geluid) || new Set();
    k.add(s.groep || s.id);
    per.set(s.geluid, k);
  }
  for (const [g, k] of per) assert.equal(k.size, 1, `${g} hoort bij ${[...k]}`);
  assert.ok(per.size >= 3, 'ontdekking, uitkijkpunt en politie klinken elk anders');
  // en de echte koppeling van meldingen aan geluiden (sfx/uitaal.js) volgt het register
  assert.equal(toastGeluid({ text: 'Nieuwe streek ontdekt: Hunsingo', kicker: 'Nieuwe streek', kind: 'prestatie' }), signal('streek').geluid);
  assert.equal(toastGeluid({ text: 'Je kijkt uit', kicker: 'Uitkijkpunt', kind: 'prestatie' }), signal('uitkijk').geluid);
  assert.equal(toastGeluid({ text: 'De politie zoekt je', kind: 'politie' }), signal('wanted').geluid);
  assert.notEqual(signal('streek').geluid, signal('uitkijk').geluid);
});

t('de tekst verschijnt bij de gebeurtenis, vier seconden, net zo lang als de gloed', () => {
  const m = signalNotice('streek', 'Hogeland', null);
  assert.equal(m.text, 'Nieuwe streek ontdekt: Hogeland');
  assert.equal(m.ms, 4000);
  assert.equal(SIGNAL_MS, MM_ONTDEK_MS, 'tekst en gloed gelijk');
  const css = lees('game/js/hud_panel.css');
  assert.ok(/hud-minimap-wrap\.ontdek:not\(\.wanted\)[^}]*animation: hud-ontdek 4s/.test(css), 'de animatie duurt 4 s');
  const js = lees('game/js/hud_panel.js');
  assert.ok(js.includes("signalNotice('streek'") && js.includes('hud-mm-signaal') && js.includes('SIGNAL_MS'), 'hud_panel toont de tekst bij onStreekOntdekt');
});

t('de eerste-keer-uitleg komt één keer en daarna nooit meer; per speler (de uitleg-opslag)', () => {
  const gezien = new Set();
  const store = { gezien: (id) => gezien.has(id), zet: (id) => gezien.add(id) };
  const een = signalNotice('streek', 'A', store);
  assert.ok(een.extra.includes('Gele rand') && een.extra.includes('Hints & uitleg'), een.extra);
  assert.ok(gezien.has(FIRST_TIME_ID('streek')));
  const twee = signalNotice('streek', 'B', store);
  assert.equal(twee.extra, '');
  assert.equal(signalNotice('streek', 'C', store).extra, '');
  assert.equal(firstTimeLine('uitkijk'), '', 'een signaal zonder kleur heeft geen kleuruitleg nodig');
  const js = lees('game/js/hud_panel.js');
  assert.ok(js.includes('uitlegNietMeer(id)') && js.includes('zetUitlegNietMeer(id)'), 'de bestaande uitleg-opslag; "Uitleg opnieuw tonen" wist hem');
});

t('Beweging beperken: de gele rand blijft staan zonder animatie, de tekst blijft', () => {
  const css = lees('game/js/hud_panel.css');
  assert.ok(/prefers-reduced-motion: reduce\) \{ #hud \.hud-minimap-wrap\.ontdek \{ animation: none/.test(css));
  assert.ok(/html\.reduce-motion #hud \.hud-minimap-wrap\.ontdek \{ animation: none/.test(css));
  assert.ok(/\.hud-mm-signaal[^}]*border-left: 6px solid/.test(css), 'de tekst heeft zelf een gele balk: rand en tekst horen bij elkaar');
});

t('de legenda: elk signaal een rij met titel, uitleg, plek en geluid in woorden; en in de Hulp en in Hints & uitleg', () => {
  const html = legendHtml((nm) => `<i>${nm}</i>`);
  for (const s of SIGNALS) {
    assert.ok(html.includes(`data-signaal="${s.id}"`), s.id);
    assert.ok(html.includes(s.titel.replace(/&/g, '&amp;')), `${s.id}: titel`);
  }
  assert.ok(html.includes('Geen geluid') && html.includes('Geluid: zacht pling'), 'ook het geluid in woorden');
  assert.ok(html.includes('Beweging beperken'), 'de legenda zegt wat Beweging beperken doet');
  assert.ok(!/undefined|NaN/.test(html));
  const pm = lees('game/js/pausemenu.js');
  assert.ok(pm.includes('data-kaartsignalen') && pm.includes('legendHtml('), 'pausemenu: Hints & uitleg > Kaartsignalen');
  assert.ok(HELP_TOPICS.some((x) => x.id === 'kaartsignalen') && /nieuwe streek ontdekt/.test(helpPlain()), 'ook de Hulp noemt de rand en het pling');
});

console.log(`${n} tests ok`);
