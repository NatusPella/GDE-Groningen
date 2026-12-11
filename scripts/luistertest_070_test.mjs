// Test van de luistertestpagina 0.70 (docs/kwaliteit-0.70/luistertest.html, #1460): elk audiopad bestaat (relatief vanaf de pagina,
// dus ook in een andere worktree), de oordelen gaan naar de eigen opslagsleutel en nooit naar de save- of instellingensleutels, elk
// item heeft een unieke id en de verplichte groepen staan erop. Puur: leest alleen de pagina en de bestanden.
//   node scripts/luistertest_070_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = path.join(ROOT, 'docs', 'kwaliteit-0.70', 'luistertest.html');
let fouten = 0, ok = 0;
const check = (cond, msg) => { if (cond) ok++; else { fouten++; console.log('FOUT: ' + msg); } };

const html = fs.readFileSync(PAGE, 'utf8');
const srcs = [...html.matchAll(/<audio[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'));
check(srcs.length > 200, `te weinig spelers op de pagina (${srcs.length})`);
const uniek = [...new Set(srcs.map((s) => s.split('#')[0]))];
for (const s of uniek) {
  check(!/^[a-z]+:|^\//i.test(s), `pad is niet relatief: ${s}`);
  check(fs.existsSync(path.join(path.dirname(PAGE), decodeURI(s))), `bestand ontbreekt: ${s}`);
}
// fragmenten (#t=van,tot) zijn geldig
for (const s of srcs.filter((x) => x.includes('#'))) check(/#t=\d+(\.\d+)?,\d+(\.\d+)?$/.test(s), `fragment ongeldig: ${s}`);

// opslag: alleen de eigen sleutel
const data = JSON.parse(html.match(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
check(data.key === 'gde-luistertest-070', `opslagsleutel is ${data.key}`);
for (const k of ['gde-save-v1', 'gde-settings', 'gde-prestaties-v1']) check(!html.includes(k), `pagina noemt ${k}`);
check((html.match(/localStorage\.setItem\(/g) || []).length === 1 && html.includes('localStorage.setItem(KEY'), 'localStorage alleen via KEY');

// ids uniek, en elk item in de data staat ook als element op de pagina
const ids = data.groepen.flatMap((g) => g.items.map((it) => it.id));
check(new Set(ids).size === ids.length, 'item-ids zijn niet uniek');
const elIds = [...html.matchAll(/class="item[^"]*" data-id="([^"]+)"/g)].map((m) => m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'));
check(elIds.length === ids.length, `aantal items op de pagina (${elIds.length}) tegen de data (${ids.length})`);

// de verplichte onderwerpen
const groep = (id) => data.groepen.find((g) => g.id === id);
for (const id of ['muziek', 'scene', 'm29', 'barks', 'beppe', 'hints-m21', 'ruis']) check(groep(id) && groep(id).items.length, `groep ${id} ontbreekt of is leeg`);
check(groep('beppe') && groep('beppe').items.length === 62, `Beppe heeft ${groep('beppe') && groep('beppe').items.length} regels, verwacht 62`);
check(groep('m29') && groep('m29').items.length === 4, 'M29 heeft niet de vier clips van Willemien');
check(groep('hints-m21') && groep('hints-m21').items.some((it) => /^Hij trekt al op/.test(it.tekst)), 'de M21-inhaalhint ontbreekt');
check(srcs.some((s) => s.includes('muziek-oud/')) && srcs.some((s) => /gmusic\/.*#t=/.test(s)), 'muziek oud en nieuw staan niet naast elkaar');
check(/Kopieer oordelen/.test(html) && /Let hier op/.test(html), 'knop Kopieer oordelen of het blok Let hier op ontbreekt');

// de eigen bestanden blijven klein (de repo is geen archief)
const dir = path.join(path.dirname(PAGE), 'luistertest');
let bytes = 0; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else bytes += fs.statSync(p).size; } };
walk(dir);
check(bytes < 8 * 1048576, `docs/kwaliteit-0.70/luistertest is ${(bytes / 1048576).toFixed(1)} MB (grens 8)`);

console.log(`luistertest_070_test: ${ok} goed, ${fouten} fout (${uniek.length} bestanden, ${ids.length} items, eigen bestanden ${(bytes / 1048576).toFixed(1)} MB)`);
process.exit(fouten ? 1 : 0);
