// Keurt het voorbeeldpakket (docs/voorbeeld/, gebouwd door scripts/voorbeeld/bouw_pakket.mjs): alle bestanden bestaan, de bouw is deterministisch,
// er zijn geen netwerkverzoeken behalve de three.js-CDN, geen echte persoonsnamen of merken, de feedbackknoppen zitten erin, de feedback gebruikt
// alleen de eigen sleutel en elke pagina blijft onder de groottelimiet. Geen netwerk, geen Electron.
//   node scripts/voorbeeld_pakket_test.mjs            snel: bestaande bestanden plus de lichte pagina's twee keer opnieuw gebouwd
//   node scripts/voorbeeld_pakket_test.mjs --diep     alle pagina's twee keer opnieuw gebouwd (pakt de branches uit, enkele minuten)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { bouwPakket, VOLGORDE } from './voorbeeld/bouw_pakket.mjs';
import { feedbackScript, FEEDBACK_SLEUTEL, EERLIJK } from './voorbeeld/schil.mjs';
import { mdNaarHtml } from './voorbeeld/md.mjs';
import { git } from './voorbeeld/bron.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAP = path.join(ROOT, 'docs', 'voorbeeld');
const LIMIET = 5 * 1024 * 1024, TOTAAL = 15 * 1024 * 1024;
let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };
const hash = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

// 1. de bestanden
ok(fs.existsSync(path.join(MAP, 'README.md')), 'docs/voorbeeld/README.md bestaat');
const bestanden = ['index.html', ...VOLGORDE.map((id) => id + '.html')];
for (const b of bestanden) ok(fs.existsSync(path.join(MAP, b)), `${b} bestaat`, 'draai node scripts/voorbeeld/bouw_pakket.mjs');
const aanwezig = bestanden.filter((b) => fs.existsSync(path.join(MAP, b)));

// 2. groottelimiet
let totaal = 0;
for (const b of aanwezig) { const s = fs.statSync(path.join(MAP, b)).size; totaal += s; ok(s < LIMIET, `${b} onder 5 MB`, `${(s / 1048576).toFixed(2)} MB`); }
ok(totaal < TOTAAL, 'het pakket is samen onder 15 MB (anders hoort het niet in git)', `${(totaal / 1048576).toFixed(1)} MB`);

// 3. netwerk, merken, namen, sleutels, knoppen
const TOEGESTAAN = ['https://cdn.jsdelivr.net/npm/three@0.160.0/'];
const VERBODEN_WOORDEN = ['Volkswagen', 'Toyota', 'Peugeot', 'Renault', 'Mercedes', 'Opel', 'Tesla', 'Albert Heijn', 'Jumbo', 'Coca-Cola', 'McDonald', 'Facebook', 'Google', 'Amazon', 'Adidas', 'Nike', 'Alexander', 'Buist', 'NatusPella', 'abuis'];
for (const b of aanwezig) {
  const t = fs.readFileSync(path.join(MAP, b), 'utf8');
  for (const m of t.matchAll(/https?:\/\/[^\s"'<>)]+/g)) {
    const u = m[0];
    if (u.startsWith('http://www.w3.org/')) continue; // een naamruimte, geen verzoek
    ok(TOEGESTAAN.some((a) => u.startsWith(a)), `${b}: externe verwijzing ${u.slice(0, 70)} is niet toegestaan`);
  }
  ok(!/\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource)\s*\(/.test(t), `${b}: geen netwerkaanroepen`);
  const buiten = new RegExp('(src|href)=["\']((?!#|index\\.html|[a-z]+\\.html|\\.\\./kleding-3d\\.html|data:|mailto' + (b === 'index.html' ? '|\\.\\./' : '') + ')[^"\']+)', 'g');
  ok(!buiten.test(t.replace(/<svg[\s\S]*?<\/svg>/g, '')), `${b}: geen verwijzing naar bestanden buiten het pakket`);
  ok(!/url\((?!data:)['"]?(\.\.|\/|https?)/.test(t), `${b}: geen CSS-url naar buiten`);
  if (b !== 'index.html') ok(!/file:\/\//.test(t), `${b}: geen file-verwijzing`);
  for (const w of VERBODEN_WOORDEN) ok(!new RegExp(`\\b${w}\\b`).test(t), `${b}: bevat "${w}" (echt merk of naam)`);
  ok(!/[\w.+-]+@[\w-]+\.[\w.]+/.test(t.replace(/three@0\.160\.0/g, 'three')), `${b}: geen e-mailadres`);
  const sleutels = [...t.matchAll(/localStorage\.(?:get|set|remove)Item\(([^)]*)\)/g)].map((m) => m[1]);
  ok(sleutels.every((s) => /^(K|'gde-voorbeeld-feedback')/.test(s.trim())), `${b}: alleen de eigen feedbacksleutel in localStorage`, sleutels.join(' '));
  ok(!/gde-save|gde-settings|gde-prestaties|gte-/.test(t), `${b}: geen spelsleutels`);
  ok(/Dit is een voorbeeld, niet het echte spel/.test(t), `${b}: de eerlijke regel staat erin`);
  ok(/lang="nl"/.test(t), `${b}: Nederlandstalig`);
  if (b !== 'index.html') {
    ok(t.includes('id="vb-kopieer"') && t.includes('Kopieer mijn feedback'), `${b}: de knop Kopieer mijn feedback`);
    ok(t.includes(FEEDBACK_SLEUTEL) && /Aanpassen/.test(t) && /goed:'Goed'/.test(t) && /weg:'Weg'/.test(t), `${b}: Goed, Aanpassen en Weg in het feedbackscript`);
    const cfg = JSON.parse(t.match(/var CFG=(\{.*?\}),K=/)[1]);
    const aantal = cfg.item.split(',').map((q) => q.trim()).reduce((a, q) => a + (t.match(new RegExp(q.includes('.') ? 'class="[^"]*' + q.split('.').pop() + '[" ]' : '<' + q + '[ >]', 'g')) || []).length, 0);
    ok(aantal >= 1, `${b}: minstens een onderdeel met feedback (${cfg.item})`, String(aantal));
    ok(/<style>[^<]*--ds-c-papier/.test(t), `${b}: DS3-tokens aanwezig`);
  } else {
    ok(t.includes('Alle feedback') && t.includes('id="vb-alle-knop"') && t.includes(FEEDBACK_SLEUTEL), 'index: de knop Alle feedback en de eigen sleutel');
    for (const id of VOLGORDE) ok(t.includes(`href="${id}.html"`) || /OVERGESLAGEN|Niet gebouwd/.test(t), `index: verwijzing naar ${id}.html`);
    ok(t.includes('docs/kleding-3d.html') || t.includes('kleding-3d.html'), 'index: verwijzing naar kleding-3d.html');
  }
  // de klassieke scripts moeten parsen
  for (const m of t.matchAll(/<script>([\s\S]*?)<\/script>/g)) { try { new vm.Script(m[1]); ok(true, ''); n--; } catch (e) { ok(false, `${b}: een script parst niet`, e.message); } }
  const mod = t.match(/<script type="module">([\s\S]*?)<\/script>/);
  if (mod) { const tmp = path.join(os.tmpdir(), `vb-mod-${process.pid}.mjs`); fs.writeFileSync(tmp, mod[1]); const r = await import('node:child_process').then((c) => c.spawnSync(process.execPath, ['--check', tmp], { encoding: 'utf8' })); fs.rmSync(tmp, { force: true }); ok(r.status === 0, `${b}: het modulescript parst`, (r.stderr || '').slice(0, 200)); }
}

// 4. pure stukken
ok(/function\(\)/.test(feedbackScript({ pagina: 'x', item: '.a', naam: 'h2' })), 'feedbackScript geeft een functie terug');
new vm.Script(feedbackScript({ pagina: 'x', item: '.a', naam: 'h2' }));
ok(EERLIJK.includes('niet het echte spel'), 'de eerlijke regel noemt het echte spel');
const h = mdNaarHtml('# Titel\n\nTekst met `code` en **vet** en [link](x.md).\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n- een\n- twee\n  vervolg\n');
ok(h.includes('<h2>Titel</h2>') && h.includes('<code>code</code>') && h.includes('<b>vet</b>') && !h.includes('x.md') && h.includes('<th>a</th>') && h.includes('<li>twee vervolg</li>'), 'md.mjs zet kopjes, tabellen en lijsten om');
ok(!mdNaarHtml('<script>x</script>').includes('<script>'), 'md.mjs escapet HTML');

// 5. deterministisch: dezelfde bron geeft byte voor byte dezelfde pagina
const diep = process.argv.includes('--diep');
const kandidaten = diep ? VOLGORDE : ['wereld'];
let beschikbaar = true;
try { for (const r of ['v077-g-grond', 'v077-g-bomen', 'v077-g-wegen']) git(['rev-parse', '--verify', r]); } catch { beschikbaar = false; console.log('LET OP: de v077-branches zijn niet aanwezig, de determinismetest is overgeslagen'); }
if (beschikbaar) {
  const A = fs.mkdtempSync(path.join(os.tmpdir(), 'vb-a-')), B = fs.mkdtempSync(path.join(os.tmpdir(), 'vb-b-'));
  const log = () => {};
  await bouwPakket({ uit: A, alleen: kandidaten, log });
  await bouwPakket({ uit: B, alleen: kandidaten, log });
  for (const id of kandidaten) if (fs.existsSync(path.join(A, id + '.html'))) ok(hash(path.join(A, id + '.html')) === hash(path.join(B, id + '.html')), `${id}.html is deterministisch`);
  fs.rmSync(A, { recursive: true, force: true }); fs.rmSync(B, { recursive: true, force: true });
}

console.log(bad ? `${bad} van ${n} controles gefaald` : `voorbeeld_pakket_test: alle ${n} controles gehaald`);
process.exit(bad ? 1 : 0);
