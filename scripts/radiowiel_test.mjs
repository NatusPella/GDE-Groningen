// Het radiowiel (30-11): de pure regels (game/js/radiowiel.js), de markup (radiowielview.js), loslaten-bevestigt in actionradial.js en de hintregels.
// Geen browser, geen Electron, geen audio.
//
//   node scripts/radiowiel_test.mjs
import { readFileSync } from 'node:fs';
import * as R from '../game/js/radiowiel.js';
import { wheelHtml } from '../game/js/radiowielview.js';
import * as W from '../game/js/actionradial.js';
import { CHANNELS } from '../game/js/radiochannels.js';
import { HINTS, parseSeen } from '../game/js/hintkit.js';

let fails = 0, n = 0;
const ok = (c, name, extra) => { n++; if (!c) { fails++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };
const src = (f) => readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
const zenders = (k) => Array.from({ length: k }, (_, i) => ({ id: 'z' + i, name: 'Zender ' + i, dj: 'DJ ' + i, sub: 'Omschrijving ' + i, status: 'open', frequency: String(90 + i) + ',1' }));

// --- 1. hoek naar vak ------------------------------------------------------------------------------------------------------------------
ok(R.angleToSegment(0, -1, 8) === 0, 'omhoog is vak 0');
ok(R.angleToSegment(1, 0, 8) === 2 && R.angleToSegment(0, 1, 8) === 4 && R.angleToSegment(-1, 0, 8) === 6, 'met de klok mee: rechts 2, omlaag 4, links 6 (bij 8 vakken)');
ok(R.angleToSegment(0.1, -0.1, 8) === -1, 'binnen de dode zone van de stick: geen keuze');
ok(R.angleToSegment(0.3, -0.3, 8, 0.2) === 1, 'met een kleinere dode zone telt het wel (schuin rechtsboven is vak 1)');
ok(R.angleToSegment(-0.01, -1, 8) === 0 && R.angleToSegment(-0.6, -1, 8) === 7, 'net links van boven blijft vak 0, verder links is het laatste vak');
ok(R.angleToSegment(1, 0, 0) === -1 && R.angleToSegment(NaN, 1, 4) === -1, 'zonder vakken of met onzin: geen keuze');
for (const k of [2, 3, 4, 5, 6, 8, 9, 12]) {
  let goed = true;
  for (let i = 0; i < k; i++) { const a = (Math.PI * 2 / k) * i; if (R.angleToSegment(Math.sin(a), -Math.cos(a), k) !== i) goed = false; }
  ok(goed, `bij ${k} vakken kiest de richting van vak i precies vak i`);
}

// --- 2. de vakken uit de zenderlijst ---------------------------------------------------------------------------------------------------
const lijst = [...zenders(3), { id: 'soon', name: 'Straks', dj: 'x', sub: 'x', status: 'soon' }, { id: 'geheim', name: 'Geheim', dj: 'x', sub: 'x', status: 'hidden' }];
const seg = R.segmentsFromList(lijst, { currentId: 'z1', on: true });
ok(seg.length === 4 && seg[3].radio === R.OFF_ID, 'drie open zenders en Uit; een zender die niet open is staat er niet in', seg.map((s) => s.radio));
ok(!seg.some((s) => s.disabled) && !JSON.stringify(seg).includes('Binnenkort'), 'er is geen Binnenkort-vak en niets is grijs');
ok(seg.every((s) => s.icon && s.label), 'elk vak heeft een icoon en een naam');
ok(seg[1].freq === '91,1 FM' && seg[1].dj === 'DJ 1', 'het vak heeft de frequentie en de DJ');
ok(seg.filter((s) => s.active).length === 1 && seg[1].active, 'precies de huidige zender is gemarkeerd');
const uit = R.segmentsFromList(lijst, { currentId: 'z1', on: false });
ok(uit.filter((s) => s.active).length === 1 && uit[3].active, 'staat de radio uit, dan is Uit gemarkeerd');
ok(R.startSegment(seg) === 1 && R.startSegment(uit) === 3 && R.startSegment([]) === -1, 'het wiel opent op de huidige zender (of Uit)');
ok(JSON.stringify(R.segmentResult(seg[0])) === JSON.stringify({ type: 'zender', channel: 'z0' }) && R.segmentResult(seg[3]).type === 'uit' && R.segmentResult(null) === null, 'een vak kiezen geeft zijn zender of Uit');
for (const k of [3, 4, 6, 9, 12, 13, 20]) {
  const s = R.segmentsFromList(zenders(k), { currentId: 'z0' });
  ok(s.length === Math.min(k, R.MAX_SEGMENTS - 1) + 1 && s[s.length - 1].radio === R.OFF_ID, `${k} zenders geven een wiel met Uit als laatste vak (begrensd op ${R.MAX_SEGMENTS})`, s.length);
}
const echt = R.segmentsFromList(CHANNELS.map((c) => ({ id: c.id, name: c.name, dj: c.dj, sub: c.sub, status: 'open', frequency: c.frequency })), { currentId: 'gmusic' });
ok(echt.length === CHANNELS.length + 1 && echt.every((s) => s.radio === R.OFF_ID || s.freq.endsWith(' FM')), 'de echte zenders hebben elk een frequentie (radiochannels.js)');

// --- 3. stappen, loslaten, midden ----------------------------------------------------------------------------------------------------
ok(R.stepSegment(0, 'right', 4) === 1 && R.stepSegment(3, 'down', 4) === 0 && R.stepSegment(0, 'up', 4) === 3 && R.stepSegment(2, 'left', 4) === 1, 'pijlen lopen rond');
ok(R.stepSegment(-1, 'right', 4) === 0 && R.stepSegment(-1, 'left', 4) === 3 && R.stepSegment(0, 'right', 0) === -1, 'zonder keuze begint het vooraan of achteraan');
ok(R.releaseDecision({ moved: true, sel: 2, count: 4 }) === 'choose', 'loslaten na een andere keuze bevestigt (zoals GTA)');
ok(R.releaseDecision({ moved: false, sel: 1, count: 4 }) === 'close' && R.releaseDecision({ moved: true, sel: -1, count: 4 }) === 'close', 'loslaten zonder nieuwe keuze sluit alleen');
ok(R.nowLabel({ kind: 'praatje' }) === 'Praatje' && R.nowLabel({ kind: 'reclame' }) === 'Reclame', 'de DJ praat: Praatje; reclame: Reclame');
ok(R.nowLabel({ kind: 'muziek', title: 'Zon op de gracht', artist: 'Grunn Gang' }) === 'Zon op de gracht · Grunn Gang', 'muziek: titel en artiest');
ok(R.nowLabel({ kind: 'uit' }) === 'Radio uit' && R.nowLabel({ kind: 'stil' }) === 'Even stilte' && R.nowLabel(null) === '', 'uit, stilte en niets');
const ci = R.centerInfo(seg[1], { kind: 'muziek', title: 'Titel', artist: 'Artiest' });
ok(ci.title === 'Zender 1' && ci.line1 === '91,1 FM · DJ 1' && ci.line2 === 'Titel · Artiest', 'het midden: naam, frequentie en DJ, en wat er nu draait', ci);
ok(R.centerInfo(seg[0], { kind: 'muziek', title: 'Titel', artist: 'Artiest' }).line2 === 'Omschrijving 0', 'een andere zender dan die speelt laat zijn omschrijving zien, niet wat nu draait');
ok(R.centerInfo(seg[3], null).title === 'Radio uit' && R.centerInfo(null, null).title === 'Radio', 'het midden bij Uit en bij niets');
ok(R.centerInfo(seg[1], { kind: 'praatje' }).line2 === 'Praatje', 'een praatje staat in het midden');

// --- 4. de meetkunde en de markup -----------------------------------------------------------------------------------------------------
for (const k of [2, 3, 5, 8, 12, 14]) {
  const g = R.wheelGeometry(k);
  ok(g.length === k && g.every((v) => v.path.startsWith('M') && v.path.endsWith('Z') && Number.isFinite(v.lx) && Number.isFinite(v.ly) && v.arc > 40), `meetkunde bij ${k} vakken: een vorm en een midden per vak`, g[0]);
  ok(Math.abs(g[0].lx - 300) < 0.5 && g[0].ly < 300, `vak 0 staat bovenaan bij ${k} vakken`);
}
ok(R.wheelGeometry(1)[0].path.includes('A') && R.wheelGeometry(0).length === 0, 'een wiel van één vak of geen vakken geeft geen fout');
for (const k of [3, 6, 11]) {
  const items = R.segmentsFromList(zenders(k), { currentId: 'z1' });
  const html = wheelHtml({ items, sel: 1, now: { kind: 'reclame' } });
  ok((html.match(/data-pw="/g) || []).length === items.length, `de markup heeft een vak per item (${k + 1})`);
  ok(html.includes('rw-sel') && html.includes('rw-actief') && html.includes('Reclame') && html.includes('rw-midden'), 'de markup markeert gekozen en huidige, en toont Reclame in het midden');
}
ok(wheelHtml({ items: R.segmentsFromList([{ id: 'a', name: '<b>x</b>', dj: 'd', sub: 's', status: 'open', frequency: '1,1' }]), sel: 0, now: null }).includes('&lt;b&gt;'), 'namen worden geëscaped');

// --- 5. loslaten bevestigt in het wiel -----------------------------------------------------------------------------------------------------
{
  const gedaan = [];
  const pages = R.wheelPages(zenders(3), { currentId: 'z1', on: true });
  W.openRadialPages('radio', pages, { sel: R.startSegment(pages[0].items), runner: (it) => gedaan.push(it.radio), now: () => ({ kind: 'praatje' }) });
  ok(W.radialModel().now.kind === 'praatje' && W.radialModel().layout === 'wiel' && W.radialModel().moved === false, 'het model heeft wat er draait en het wiel-uiterlijk');
  ok(W.radialRelease() === null && !W.radialIsOpen() && gedaan.length === 0, 'loslaten zonder een andere keuze sluit alleen (de radio verandert niet)');
  W.openRadialPages('radio', pages, { sel: 1, runner: (it) => gedaan.push(it.radio) });
  W.radialAim(0, -1, 0.5, 0);
  ok(W.radialRelease() && !W.radialIsOpen() && gedaan.join() === 'z0', 'stick omhoog en loslaten kiest de zender bovenaan', gedaan);
  W.openRadialPages('radio', pages, { sel: 1, runner: (it) => gedaan.push(it.radio) });
  W.radialStep('right'); W.radialRelease();
  ok(gedaan.join() === 'z0,z2', 'een pijl en loslaten kiest het volgende vak', gedaan);
  W.openRadialPages('radio', pages, { sel: 1, runner: (it) => gedaan.push('FOUT ' + it.radio) });
  W.radialAim(0, 1, 0.5, 0); W.closeRadial();
  ok(W.radialRelease() === null && gedaan.length === 2, 'Esc sluit zonder te kiezen');
  W.openRadialPages('radio', pages, { sel: 1, runner: (it) => gedaan.push(it.radio) });
  W.radialAim(0, 0.1, 0.5, 0);
  ok(W.radialModel().sel === 1, 'de muis of stick in het midden verandert de keuze niet');
  ok(W.radialPick(0).radio === 'z0' && gedaan.length === 3, 'een klik of tik op een vak kiest dat vak');
  W.closeRadial();
}

// --- 6. de hint: wat staat er, voor welk apparaat, hoe vaak ----------------------------------------------------------------------------------
{
  const leeg = new Set();
  ok(R.hintText('kb') === 'Houd {N} vast: radiowiel', 'toetsenbord: Houd N vast: radiowiel');
  ok(R.hintText('pad', { routeViaWheel: true }) === 'Houd {N} vast, kies Radio' && R.hintText('pad', { routeViaWheel: false }) === 'Houd {N} vast: radiowiel', 'controller: de knop, of de weg via het acties-wiel');
  ok(/tik/i.test(R.hintText('touch')) && !R.hintText('touch').includes('{'), 'aanraking: een tik op het icoon, geen toetsnaam');
  const basis = { enabled: true, blocked: false, inVehicle: true, strongLeft: 0, device: 'kb', routeViaWheel: false };
  ok(R.hintPlan({ ...basis, strongLeft: 5 }, leeg).mode === 'groot', 'tijdens een grote vertoning is de hint groot');
  ok(R.hintPlan(basis, leeg) === null, 'de eerste keer, zonder lopende vertoning, is er niets (de vertoning moet eerst beginnen)');
  const drie = new Set(R.HINT_IDS.shows);
  ok(R.hintPlan(basis, drie).mode === 'klein' && R.hintPlan({ ...basis, inVehicle: false }, drie) === null, 'na drie keer: een kleine chip in een voertuig, te voet niets');
  ok(R.hintPlan({ ...basis, strongLeft: 5 }, new Set([R.HINT_IDS.used])) === null && R.hintPlan(basis, new Set([...drie, R.HINT_IDS.used])) === null, 'na het eerste gebruik van het wiel is de hint weg');
  ok(R.hintPlan({ ...basis, enabled: false, strongLeft: 5 }, leeg) === null, 'uitgezet in Instellingen: nooit');
  ok(R.hintPlan({ ...basis, blocked: true, strongLeft: 5 }, leeg) === null, 'tijdens een menu, filmpje of open wiel: niet');
  ok(R.hintShouldStart({ enabled: true, blocked: false, moment: true }, leeg) === 'w-radiowiel-1', 'de eerste vertoning begint op een radio-moment');
  ok(R.hintShouldStart({ enabled: true, blocked: false, moment: true }, new Set(['w-radiowiel-1'])) === 'w-radiowiel-2', 'de tweede is de volgende');
  ok(R.hintShouldStart({ enabled: true, blocked: false, moment: true }, drie) === null && R.hintShouldStart({ enabled: true, blocked: false, moment: false }, leeg) === null, 'na drie, of zonder moment: geen nieuwe vertoning');
  ok(R.hintShouldStart({ enabled: true, blocked: false, moment: true }, new Set([R.HINT_IDS.used])) === null, 'na gebruik begint er geen vertoning meer');
  ok(R.hintProgress(new Set(['w-radiowiel-1', 'w-radiowiel-3'])).shows === 2, 'de teller telt de gezien-ids');
  // de ids staan in de gezien-lijst (hintkit.js): geen nieuwe opslagsleutel, een bewaarde lijst blijft heel
  const ids = [...R.HINT_IDS.shows, R.HINT_IDS.used];
  ok(ids.every((id) => HINTS.some((h) => h.id === id && h.kind === 'widget')), 'de hint-ids staan als widget in hintkit.js');
  ok(parseSeen(JSON.stringify(ids)).size === ids.length, 'parseSeen bewaart ze (gde-hints-gezien)');
  // de tekst gaat door de toetstokens, geen losse letters
  const hint = src('radiowielhint.js');
  ok(hint.includes('braceKeysHtml') && !/'Houd N/.test(hint), 'de hint loopt via braceKeysHtml, geen losse letter');
  ok(/onboardingTips !== false && s\.showHints !== false/.test(hint), 'Instellingen (Toetshints en Uitleg voor nieuwe spelers) zetten de hint uit');
  ok(/openRadioWheel\(\)/.test(hint), 'op aanraking opent een tik op de chip het wiel');
}

// --- 7. de verbinding ------------------------------------------------------------------------------------------------------------------------
{
  const radio = src('radio.js'), ui = src('actionradialui.js'), pad = src('gamepad.js'), main = src('main.js');
  ok(/openRadio?Wheel\(\{ byKey: true \}\)/.test(radio) && /radialRelease\(\)/.test(radio), 'N vasthouden opent het wiel en loslaten bevestigt');
  ok(/export function radioNowInfo/.test(radio) && /R\.kind/.test(radio), 'radio.js kent Praatje en Reclame');
  ok(/layout === 'wiel'/.test(ui) && /pointermove/.test(ui) && /closeRadial\(\); \/\/ een tik naast/.test(ui), 'het scherm tekent het wiel, volgt de muis en sluit bij een tik ernaast');
  ok(/ax\[2\]/.test(pad), 'de rechterstick kiest ook');
  ok(/updateRadioHint\(dt, world\)/.test(main), 'main.js roept de hint elk beeld aan');
}

console.log(`radiowiel_test: ${n} controles, ${fails} mislukt`);
process.exit(fails ? 1 : 0);
