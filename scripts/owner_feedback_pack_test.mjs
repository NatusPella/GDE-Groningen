// Pure tests for scripts/owner_feedback_pack.mjs: unique stable ids, the four buttons on every card, the
// summary format, no external URLs in the page, size under 60 MB and the text audit rules on the card text.
// The size check builds a real pack in a temp folder when headless Chrome is available (about half a minute).
//   node scripts/owner_feedback_pack_test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildItems, buildSummary, buildPack, renderPage, parseHumor, parseSfx, STORAGE_KEY } from './owner_feedback_pack.mjs';
import { checkText } from './text_audit.mjs';

let n = 0;
const ok = (c, m, info = '') => { n++; if (!c) { console.log('FAIL ' + m + (info ? ' (' + info + ')' : '')); process.exitCode = 1; } };

const items = await buildItems();

// 1. ids: unique, stable pattern, both tabs, not too many
const ids = items.map((i) => i.id);
ok(new Set(ids).size === ids.length, 'item-ID\'s zijn uniek');
ok(ids.every((i) => /^(UI|VH)-[a-z0-9]+(-[A-Za-z0-9]+)*$/.test(i)), 'item-ID\'s hebben het vaste patroon', ids.filter((i) => !/^(UI|VH)-[a-z0-9]+(-[A-Za-z0-9]+)*$/.test(i)).join(', '));
ok(items.filter((i) => i.tab === 'UI').every((i) => i.id.startsWith('UI-')), 'UI-items beginnen met UI-');
ok(items.filter((i) => i.tab === 'VERHAAL').every((i) => i.id.startsWith('VH-')), 'verhaal-items beginnen met VH-');
ok(items.some((i) => i.tab === 'UI') && items.some((i) => i.tab === 'VERHAAL'), 'twee secties: UI en VERHAAL');
ok(items.length >= 40 && items.length <= 70, 'ongeveer zestig items', String(items.length));
ok(items[0].id === 'UI-start-01', 'prioriteit: de start-keuzekaart staat vooraan');

// 2. every card has four choice buttons with unique values and a label; story cards have short text
for (const it of items) {
  ok(Array.isArray(it.options) && it.options.length === 4, `${it.id}: vier keuzeknoppen`);
  ok(new Set((it.options || []).map((o) => o.v)).size === 4 && (it.options || []).every((o) => o.l), `${it.id}: unieke waarden en labels`);
  ok(it.title && it.ask, `${it.id}: titel en een vraag`);
  if (it.tab === 'VERHAAL' && it.kind !== 'sfx') ok(it.lines && it.lines.length >= 1 && it.lines.length <= 5, `${it.id}: 1 tot 5 korte regels`, String((it.lines || []).length));
  if (it.kind === 'humor') ok(it.options.map((o) => o.l).join('|') === 'Behouden|Variant B|Variant C|Neutraal', `${it.id}: Behouden / Variant B / Variant C / Neutraal`);
  if (it.kind === 'beeld') ok(it.images.length >= 1 && it.images.every((m) => m.kind === 'echt' || m.kind === 'mock'), `${it.id}: beelden zijn echt of mock`);
}
ok(items.filter((i) => i.kind === 'cast').length >= 4, 'castingkaarten aanwezig');
ok(items.filter((i) => i.kind === 'sfx').every((i) => i.clips.length >= 1), 'geluidskaarten hebben clips');
ok(items.some((i) => i.id === 'UI-meer-01') && items.some((i) => i.id === 'VH-meer-01'), 'beide secties hebben een "meer"-kaart');

// 3. parsers
const md = [
  '- **H9-01** (M01.1, TAMMO): gekozen "x"; paneelsplit 1-1-1, zekerheid laag. y', '', '## Lage zekerheid', '',
  '## De alternatieven per beat', '', '**H9-01** (M01.1): Een scène.', '- variant 1: een', '- variant 2 (gekozen): twee', '- variant 3: drie', '- neutraal: nul', '',
].join('\n');
const hb = parseHumor(md);
ok(hb.length === 1 && hb[0].chosen === 1 && hb[0].vars.length === 3 && hb[0].neutral === 'nul' && hb[0].speaker === 'TAMMO', 'parseHumor leest varianten en de gekozen');
const sx = parseSfx('<h2>Menu en meldingen</h2><table><tr><td><code>a_0</code></td><td><audio controls src="../game/audio/sfx/a_0.ogg"></audio></td><td>Klik<div>x</div></td></tr><tr><td><code>a_1</code></td><td><audio controls src="../game/audio/sfx/a_1.ogg"></audio></td><td>Klik<div>x</div></td></tr></table>');
ok(sx.length === 1 && sx[0].clips.length === 1 && sx[0].clips[0].file === 'a_0.ogg', 'parseSfx neemt een clip per gebeurtenis');

// 4. summary format
const fake = [
  { id: 'UI-a', tab: 'UI', title: 'Een', options: [{ v: 'akkoord', l: 'Akkoord' }, { v: 'aanpassen', l: 'Aanpassen' }] },
  { id: 'UI-b', tab: 'UI', title: 'Twee', options: [{ v: 'akkoord', l: 'Akkoord' }] },
  { id: 'VH-c', tab: 'VERHAAL', title: 'Drie', options: [{ v: 'behouden', l: 'Behouden', t: 'oud' }, { v: 'b', l: 'Variant B', t: 'nieuw  met\nregel' }] },
  { id: 'VH-d', tab: 'VERHAAL', title: 'Vier', options: [{ v: 'akkoord', l: 'Akkoord' }] },
];
const sum = buildSummary(fake, { c: { 'UI-a': { c: 'aanpassen', n: ' kleiner  ', k: {} }, 'VH-c': { c: 'b', n: '', k: {} }, 'VH-d': { c: '', n: 'alleen een notitie', k: { x: 'anders', y: 'behouden' } } } });
const sl = sum.split('\n');
ok(sl[0].startsWith('# Feedback'), 'samenvatting: kop');
ok(/^Beoordeeld: 2 van 4 \(UI 1 van 2, VERHAAL 1 van 2\)\.$/.test(sl[2]), 'samenvatting: voortgangsregel', sl[2]);
ok(sl.includes('## UI') && sl.includes('## VERHAAL') && sl.indexOf('## UI') < sl.indexOf('## VERHAAL'), 'samenvatting: gegroepeerd UI dan VERHAAL');
ok(sl.includes('- UI-a Een: Aanpassen. Opmerking: kleiner'), 'samenvatting: keuze en opmerking op één regel');
ok(!sum.includes('UI-b'), 'samenvatting: alleen items met een keuze');
ok(sl.includes('- VH-c Drie: Variant B ("nieuw met regel")'), 'samenvatting: de gekozen variant met zijn tekst');
ok(sl.some((l) => l.startsWith('- VH-d Vier: geen keuze. Opmerking: alleen een notitie. Geluiden anders: x')), 'samenvatting: notitie en geluiden zonder keuze');
ok(buildSummary(fake, { c: {} }).split('\n').length === 3, 'samenvatting zonder keuzes is alleen kop en voortgang');

// 5. the page: no external URLs, four buttons rendered by the page script, own storage key, summary builder spliced in
const html = renderPage(items.map((i) => ({ ...i, images: (i.images || []).map((m) => ({ file: 'img/x.jpg', cap: m.cap, kind: m.kind })), clips: (i.clips || []).map((c) => ({ ...c, file: 'audio/x.ogg' })) })));
ok(!/https?:\/\//i.test(html) && !/\/\/[a-z0-9.-]+\.[a-z]{2,}\//i.test(html.replace(/<script type="application\/json"[\s\S]*?<\/script>/, '')), 'de pagina bevat geen externe URL\'s');
ok(!/<(link|script)[^>]+(src|href)=["']https?:/i.test(html) && !/fetch\(|XMLHttpRequest|WebSocket|sendBeacon/.test(html), 'de pagina doet geen netwerkaanroepen');
ok(html.includes(STORAGE_KEY) && STORAGE_KEY === 'gde-feedbackpakket-v1', 'eigen opslagsleutel gde-feedbackpakket-v1');
ok(html.includes('function buildSummary') && html.includes('Kopieer mijn feedback') && html.includes('navigator.clipboard'), 'kopieerknop met klembord en terugval');
ok(html.includes('execCommand(\'copy\')') && html.includes('id="sumText"'), 'terugval op een tekstvak');
ok(/alleen onbeoordeeld/.test(html) && /van ' \+ ITEMS\.length \+ ' beoordeeld/.test(html), 'voortgang en filter aanwezig');
ok(/1\.4|font:\s*18px/.test(html) && !/font-size:\s*1[0-4]px/.test(html.replace(/\.keys kbd\{[^}]*\}/, '')), 'tekst is minstens 15 px (behalve toetsplaatjes)');

// 6. text audit on all visible text (no real brands or people, Dutch, summer)
const seen = [];
for (const it of items) {
  const texts = [it.title, it.ask, ...(it.lines || []), ...(it.options || []).flatMap((o) => [o.l, o.t || '']), ...(it.images || []).map((m) => m.cap), ...(it.clips || []).map((c) => c.event)];
  for (const t of texts) {
    if (!t) continue;
    for (const f of checkText(t) || []) seen.push(`${it.id}: ${JSON.stringify(f)} in "${t.slice(0, 60)}"`);
  }
}
ok(seen.length === 0, 'text_audit-regels op de kaartteksten', seen.slice(0, 5).join(' | '));

// 7. size and idempotency (real build into a temp folder)
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-fbp-test-'));
try {
  const r1 = await buildPack({ out: tmp, quiet: true });
  ok(r1.bytes < 60 * 1024 * 1024, 'het pakket is kleiner dan 60 MB', (r1.bytes / 1048576).toFixed(1) + ' MB');
  const html1 = fs.readFileSync(path.join(tmp, 'index.html'), 'utf8');
  const imgs = fs.readdirSync(path.join(tmp, 'img'));
  ok(imgs.length > 20 && imgs.every((f) => f.endsWith('.jpg')), 'beelden zijn verkleind tot jpg', String(imgs.length));
  const refd = [...html1.matchAll(/"file":"((?:img|audio)\/[^"]+)"/g)].map((m) => m[1]);
  ok(refd.length > 20 && refd.every((f) => fs.existsSync(path.join(tmp, f))), 'elk verwezen beeld of geluid bestaat');
  ok(!/https?:\/\//i.test(html1.replace(/<script type="application\/json"[\s\S]*?<\/script>/, '')), 'gebouwde pagina: geen externe URL\'s');
  const r2 = await buildPack({ out: tmp, quiet: true });
  const html2 = fs.readFileSync(path.join(tmp, 'index.html'), 'utf8');
  ok(html1 === html2 && r2.bytes === r1.bytes, 'opnieuw draaien geeft hetzelfde pakket (idempotent)');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log(process.exitCode ? 'owner_feedback_pack_test: FAIL' : `owner_feedback_pack_test: ${n} controles ok`);
