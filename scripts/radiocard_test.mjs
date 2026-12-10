// De zenderkaart, de beeldmerken, het afstemgeluid en de vertraging achter het radiowiel (kwaliteitsronde 0.70, F3q): puur, zonder DOM
// of audio-uitvoer. Plus een paar bronregels: het spel gebruikt dit echt (de toets, het wiel, Samen spelen).
//   node scripts/radiocard_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHANNELS, listChannels } from '../game/js/radiochannels.js';
import { EMBLEMS, OFF_EMBLEM, SHAPES, emblemSvg, emblemFor, emblemColor, shapePath } from '../game/js/channelemblems.js';
import {
  cardModel, nowLine, parseFreq, dialPct, dialMarks, createSettle, tapAction, cardTiming, extendFor, wheelSlowStep,
  CARD_SHOW_S, CARD_TITLE_EXTRA_S, IDENT_SETTLE_S, SHARE_SETTLE_S, WHEEL_SLOW, NOW_MAX,
} from '../game/js/radiocard.js';
import { tuneParams, TUNE_S } from '../game/js/sfx/radiotune.js';
import { TUNE_COOLDOWN } from '../game/js/radiogroup.js';
import { ALLOWED_COLORS } from './release/design_rules.mjs';
import { createNKey } from '../game/js/radiocontrol.js';
import { wheelHtml, wheelCenterHtml } from '../game/js/radiowielview.js';
import { segmentsFromList } from '../game/js/radiowiel.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let n = 0, fails = 0;
const ok = (c, name, info) => { n++; if (!c) { fails++; console.log('FAIL', name, info !== undefined ? JSON.stringify(info) : ''); } };

// --- 1. de beeldmerken -----------------------------------------------------------------------------------------------------------
for (const c of CHANNELS) {
  ok(!!EMBLEMS[c.id], `${c.id}: heeft een eigen beeldmerk (geen terugval)`);
  const svg = emblemSvg(c.id, { size: 64 });
  ok(/^<svg [^>]*viewBox="-2 -2 70 70"[^>]*aria-hidden="true"/.test(svg) && svg.endsWith('</svg>'), `${c.id}: een los, decoratief SVG-element`);
  ok((svg.match(/<svg/g) || []).length === 1 && !/(href|src|url\()/i.test(svg), `${c.id}: geen bestand, geen download, geen verwijzing naar buiten`);
  ok(!/NaN|undefined/.test(svg), `${c.id}: geen kapotte getallen in de tekening`);
  ok(/style="fill:none;stroke:none/.test(svg), `${c.id}: erft geen fill of stroke van de omliggende stijl (HUD-iconen kleuren hun svg)`);
}
for (const [id, e] of Object.entries(EMBLEMS)) {
  ok(SHAPES.includes(e.shape), `${id}: bekende vorm`, e.shape);
  for (const k of ['bg', 'fg', 'accent']) ok(ALLOWED_COLORS.has(e[k].toLowerCase()), `${id}.${k}: kleur uit het designsysteem`, e[k]);
  ok(!e.mono || /^[A-Z]{1,2}$/.test(e.mono), `${id}: hooguit twee letters, geen woord of merknaam`, e.mono);
}
// elk beeldmerk is te onderscheiden: geen twee zenders met dezelfde vorm en dezelfde achtergrond
{
  const keys = CHANNELS.map((c) => EMBLEMS[c.id].shape + EMBLEMS[c.id].bg);
  ok(new Set(keys).size === keys.length, 'geen twee zenders met dezelfde vorm en kleur', keys);
  const bgs = CHANNELS.map((c) => EMBLEMS[c.id].bg);
  ok(new Set(bgs).size === bgs.length, 'elke zender heeft zijn eigen kleur', bgs);
}
ok(!!EMBLEMS[OFF_EMBLEM] && /<svg/.test(emblemSvg(OFF_EMBLEM)), 'Uit heeft een eigen beeld');
ok(emblemFor('bestaatniet').shape === 'rond' && /<svg/.test(emblemSvg('bestaatniet')), 'een onbekende zender krijgt een eenvoudige schijf, geen fout');
ok(emblemColor('gmusic') === EMBLEMS.gmusic.bg, 'de kaartkleur is de achtergrond van het beeldmerk');
ok(/data-zb="gmusic"/.test(emblemSvg('gmusic')) && !/[<>"]/.test(emblemSvg('a"<b>').match(/data-zb="([^"]*)"/)[1]), 'het id in de markup is opgeschoond');
ok(/ x="10" y="20"/.test(emblemSvg('wierde', { x: 10, y: 20, size: 40 })) && !/ x="/.test(emblemSvg('wierde')), 'plaatsing in het wiel alleen als x en y er zijn');
for (const s of SHAPES) ok(/^M[\d. ]+.*Z$/.test(shapePath(s)) && !/NaN/.test(shapePath(s, 0.84)), `vorm ${s}: een gesloten pad, ook verkleind`);

// --- 2. de kaart -------------------------------------------------------------------------------------------------------------------
const tracks = JSON.parse(read('game/audio/gmusic/manifest.json')).tracks;
const list = listChannels(tracks.map((t) => ({ id: t.file.replace(/\.[^.]+$/, ''), stations: t.stations || ['gmusic'] })), { found: [] });
ok(parseFreq('98,3') === 98.3 && Number.isNaN(parseFreq('')) && Number.isNaN(parseFreq(null)), 'frequentie lezen met een komma');
ok(dialPct('87,5') === 0 && dialPct('108,5') === 100 && dialPct('98') === 50 && dialPct('') === null, 'de schaal loopt van 87,5 tot 108,5');
ok(dialPct('120') === 100 && dialPct('50') === 0, 'een frequentie buiten de band blijft op de schaal');
{
  const m = cardModel({ channelId: 'wierde', on: true, now: null, list });
  ok(m.kind === 'zender' && m.title === 'Wierde Radio' && m.emblem === 'wierde', 'kaart: naam en beeldmerk', m);
  ok(m.eyebrow === '93,1 FM · met Boer Harm', 'kaart: frequentie en dj boven de naam', m.eyebrow);
  ok(cardModel({ channelId: 'tokkie', list }).eyebrow === '96,8 FM · met DJ Bonkie', 'een dj die zelf DJ heet krijgt het woord niet dubbel');
  ok(m.genre === 'Streekmuziek vanaf de terp', 'kaart: het genre van de zender', m.genre);
  ok(m.nowLabel === 'Zender' && m.now.startsWith('Wierde Radio: de terp op'), 'zonder titel staat het DJ-fragment (de ident) er', m);
  ok(m.dial > 20 && m.dial < 35 && m.marks.some((k) => k.id === 'wierde'), 'de naald staat op 93,1 en de zender heeft een merkje', m.dial);
  ok(/Wierde Radio, 93,1 FM\./.test(m.label), 'een zin voor een schermlezer', m.label);
}
{
  const m = cardModel({ channelId: 'tokkie', on: true, now: { kind: 'muziek', title: 'Kroket in de zon', artist: 'De Frietzakken' }, list });
  ok(m.nowLabel === 'Nu op' && m.now === 'Kroket in de zon · De Frietzakken', 'met een titel: Nu op, titel en artiest', m);
  ok(/Nu op: Kroket in de zon/.test(m.label), 'de schermlezer hoort wat er draait', m.label);
}
ok(cardModel({ channelId: 'gmusic', now: { kind: 'muziek', title: 'x'.repeat(80), artist: 'y' } }).now.length <= NOW_MAX, 'een lange titel wordt netjes afgekapt');
ok(cardModel({ channelId: 'gmusic', now: { kind: 'praatje' } }).now === 'Geesje aan het woord', 'een praatje noemt de DJ');
ok(cardModel({ channelId: 'gmusic', now: { kind: 'reclame' } }).now === 'Reclame', 'reclame heet reclame');
ok(cardModel({ channelId: 'bestaatniet' }).id === CHANNELS[0].id, 'een onbekende zender valt terug op de eerste, nooit een fout');
{
  const m = cardModel({ on: false, channelId: 'tokkie', list });
  ok(m.kind === 'uit' && m.title === 'Radio uit' && m.emblem === OFF_EMBLEM && m.dial === null, 'radio uit: een eigen kaart zonder naald', m);
}
{
  const m = cardModel({ channelId: 'noordkust', source: 'bestuurder', list });
  ok(/de bestuurder kiest/.test(m.eyebrow), 'Samen spelen: een meerijder ziet dat de bestuurder koos', m.eyebrow);
}
ok(dialMarks([{ id: 'gmusic', status: 'open', frequency: '98,3' }, { id: 'ruis', status: 'hidden' }]).length === 1, 'een geheime zender krijgt geen merkje op de schaal');
ok(nowLine(null, null) === '', 'niets bekend: een lege regel, geen fout');
// alle spelerstekst is Nederlands en kort
for (const c of CHANNELS) {
  const m = cardModel({ channelId: c.id, list });
  ok(m.title.length <= 22 && m.eyebrow.length <= 40, `${c.id}: kop en bovenregel passen op de kaart`, [m.title, m.eyebrow]);
}

// --- 3. de tijden --------------------------------------------------------------------------------------------------------------------
ok(cardTiming({ visible: false, now: 10 }).fresh === true && cardTiming({ visible: true, now: 10 }).fresh === false, 'nieuw schuift in, een volgende tik ververst dezelfde kaart');
ok(cardTiming({ now: 10 }).hideAt === 10 + CARD_SHOW_S && CARD_SHOW_S >= 3.5 && CARD_SHOW_S <= 6, 'de kaart blijft lang genoeg om te lezen en niet langer');
ok(extendFor(12, 11) === 11 + CARD_TITLE_EXTRA_S && extendFor(20, 11) === 20, 'een titel die later komt verlengt, maar korter wordt het nooit');
{
  const s = createSettle(IDENT_SETTLE_S);
  s.note('wierde', 0); s.note('tokkie', 0.3); s.note('noordkust', 0.6);
  ok(s.due(1.0) === null, 'snel doortikken: nog geen ident');
  ok(s.due(0.6 + IDENT_SETTLE_S) === 'noordkust' && s.due(5) === null, 'de ident komt één keer, van de zender waar de speler bleef');
  s.note('gmusic', 6); s.cancel(); ok(s.due(20) === null, 'radio uit: geen ident meer');
}
ok(SHARE_SETTLE_S >= TUNE_COOLDOWN, 'Samen spelen: de keuze gaat pas weg als de rate limit hem zeker doorlaat', { SHARE_SETTLE_S, TUNE_COOLDOWN });
{
  const s = createSettle(SHARE_SETTLE_S);
  const sent = [];
  for (let i = 0; i < 4; i++) { s.note(['wierde', 'tokkie', 'noordkust', 'veenvuur'][i], i * 0.25); const d = s.due(i * 0.25); if (d) sent.push(d); }
  for (let t = 1; t < 5; t += 0.1) { const d = s.due(t); if (d) sent.push(d); }
  ok(sent.join() === 'veenvuur', 'vier tikken van de bestuurder: één bericht, met de zender waar hij bleef', sent);
}

// --- 4. de toets -----------------------------------------------------------------------------------------------------------------------
ok(tapAction('next', true) === 'volgende' && tapAction('next', false) === 'aan', 'N kort: de volgende zender, of aan als de radio uit stond');
ok(tapAction('toggle', true) === 'uit' && tapAction('toggle', false) === 'aan', 'Shift+N: aan of uit');
ok(tapAction('prev', true) === 'vorige' && tapAction('wheel', true) === 'wiel' && tapAction(null, true) === null, 'Alt+N vorige, vasthouden het wiel');
{
  const k = createNKey();
  const out = [k.step({ pressed: true, down: true, dt: 0.016 }), k.step({ down: false, dt: 0.016 })];
  ok(out.filter(Boolean).join() === 'next', 'een tik op N is de volgende zender (radiocontrol.js)', out);
}

// --- 5. de vertraging achter het wiel ---------------------------------------------------------------------------------------------------
{
  let v = 1;
  for (let i = 0; i < 60; i++) v = wheelSlowStep(v, { open: true, dt: 1 / 60 });
  ok(v === WHEEL_SLOW && WHEEL_SLOW >= 0.25 && WHEEL_SLOW <= 0.5, 'wiel open: het spel loopt vertraagd (binnen een seconde)', v);
  for (let i = 0; i < 60; i++) v = wheelSlowStep(v, { open: false, dt: 1 / 60 });
  ok(v === 1, 'wiel dicht: weer gewoon', v);
  ok(wheelSlowStep(1, { open: true, shared: true, dt: 1 }) === 1, 'Samen spelen: geen vertraging (de wereld is gedeeld)');
  ok(wheelSlowStep(NaN, { open: false, dt: 0.1 }) === 1 && wheelSlowStep(1, { open: true, dt: -5 }) === 1, 'een kapotte stand of tijd geeft nooit een vastgelopen spel');
}

// --- 6. het afstemgeluid --------------------------------------------------------------------------------------------------------------
for (const r of [() => 0, () => 0.5, () => 0.999, () => NaN]) {
  const p = tuneParams(r);
  ok(p.dur >= TUNE_S && p.dur <= 0.3, 'de zwiep duurt 0,22 tot 0,3 s (geen harde knip, geen lange ruis)', p.dur);
  ok(p.f0 > 0 && p.f1 > 0 && p.whistle0 > 0 && p.whistle1 > 0, 'alle frequenties positief (exponentiële rampen)', p);
  ok(p.gain > 0 && p.gain <= 0.12 && p.whistleGain < p.gain, 'zacht onder de muziek (F4i: op de echte uitgang 6 tot 8 dB onder de muziek), de fluittoon nog zachter', p);
}
ok(tuneParams(() => 0.1).f1 > tuneParams(() => 0.1).f0 && tuneParams(() => 0.9).f1 < tuneParams(() => 0.9).f0, 'de zwiep gaat soms omhoog en soms omlaag');

// --- 7. het wiel met beeldmerken -------------------------------------------------------------------------------------------------------
{
  const items = segmentsFromList(list.map((z) => ({ ...z, frequency: (CHANNELS.find((c) => c.id === z.id) || {}).frequency })), { currentId: 'gmusic', on: true });
  const html = wheelHtml({ items, sel: 1, now: { kind: 'muziek', title: 'Zunne op de Ring', artist: 'X' } });
  ok((html.match(/class="zb/g) || []).length === items.length + 1, 'elk vak en het midden hebben een beeldmerk', (html.match(/class="zb/g) || []).length);
  ok(/data-zb="__uit"/.test(html), 'het vak Uit heeft zijn eigen beeld');
  ok(/--dx:[-\d.]+px;--dy:[-\d.]+px/.test(html), 'elk vak weet welke kant het op schuift als het gekozen is');
  ok(/rw-speelt/.test(html) && (html.match(/rw-speelt/g) || []).length === 1, 'alleen de zender die speelt heeft het balkje');
  const mid = wheelCenterHtml({ items, sel: 1, now: null });
  ok(/^<div class="rw-midden"/.test(mid) && mid.includes(items[1].label), 'het midden is los te tekenen (het wiel ververst alleen het midden)');
}

// --- 8. de bron: het spel gebruikt dit --------------------------------------------------------------------------------------------------
const radio = read('game/js/radio.js');
ok(/const act = tapAction\(nk, on\)/.test(radio) && /act === 'volgende'\) stepChannel\(1\)/.test(radio), 'radio.js: N kort is de volgende zender');
ok(/presentChannel\('speler'\); identSettle\.note\(id, world\.time\)/.test(radio), 'radio.js: een eigen keuze toont meteen de kaart en plant de ident');
ok(/presentChannel\('bestuurder'\)/.test(radio), 'radio.js: een meerijder ziet de kaart als de bestuurder kiest');
ok(/shareSettle\.note\(id/.test(radio) && /groupHook\.deel\(share\)/.test(radio) && !/groupHook\.deel\(id\)/.test(radio), 'radio.js: de keuze van de bestuurder gaat pas na het doortikken over het net');
ok(!/playerBusy\(w, \['cinematic'\]\)\.busy\) hideRadioCard/.test(radio) && /const film = typeof document[^;]*contains\('cine-hide-hud'\);\s*if \(film\) hideRadioCard\('film'\)/.test(radio), 'radio.js: alleen een film die de HUD verbergt neemt de kaart weg, een gesprek in de auto niet');
ok(/w\.radioWheelSlow = wheelSlowStep\(/.test(radio) && /coopNet && !w\.coopSolo/.test(radio), 'radio.js: de vertraging achter het wiel, niet in een sessie');
ok(/world\.radioWheelSlow \?\? 1/.test(read('game/js/main.js')), 'main.js: de speltijd volgt de vertraging');
const audioRadio = read('game/js/audio/radio.js');
ok(/playTune\(ctx, musicBus\)/.test(audioRadio) && /liveStart\(t, Math\.random, el\.duration\)/.test(audioRadio), 'audio/radio.js: afstemgeluid door de muziekbus en een nummer dat al liep');
ok(/announceSink\(pendingTrackAnnounce/.test(audioRadio), 'audio/radio.js: de titel gaat in de kaart als die nog staat');
const ui = read('game/js/radiocardui.js');
ok(/zones\.occupy\('E', OWNER, P2\)/.test(ui) && /o\.owner !== OWNER\) \{ hideRadioCard\('zone:'/.test(ui), 'radiocardui.js: de kaart neemt zone E alleen als die vrij is en wijkt voor een prestatie');
ok(/html\.reduce-motion #radio-kaart/.test(ui) && /var\(--ds-m-lang\)/.test(ui) && !/\d+ms/.test(ui.replace(/\/\/.*$/gm, '')), 'radiocardui.js: alleen de bewegingstokens, en Beweging beperken zet alles stil');
ok(/zenderkaart: \{ files: \['radiocardui\.js'\]/.test(read('game/js/hudbus.js')), 'hudbus.js: de zenderkaart staat in SURFACES');
const wheelUi = read('game/js/actionradialui.js');
// DS3 (ds3_ratel_test): geen glas achter het wiel (geen backdrop-filter of verloop), wel een vlak inktfilter dat de wereld dimt
ok(!/backdrop-filter\s*:\s*(?!none)/.test(wheelUi) && /#radio-wiel \{[^}]*background: color-mix\(/.test(wheelUi) && /rw-open/.test(wheelUi) && /\.rw-vak > path/.test(wheelUi), 'actionradialui.js: gedimde wereld zonder glas, openstempel, en de vakstijl raakt de beeldmerken niet');

console.log(fails ? `radiocard_test: ${fails} van ${n} mislukt` : `radiocard_test: ${n}/${n} ok`);
process.exitCode = fails ? 1 : 0;
