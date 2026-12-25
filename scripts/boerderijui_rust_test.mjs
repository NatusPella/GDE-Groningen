// De rust van de Boerderij (#609): geen subpagina opent met een lange handleiding, de toetsen
// van het land staan als toetsplaatje en de feiten staan in kolommen. Zonder DOM: een nep-element
// vangt de HTML en de klikken op, net als boerderijui_machines_test.
//   node scripts/boerderijui_rust_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import './node3d.mjs';

const Live = await import('../game/js/boerderijlive.js');
const { renderBoerderijPanel } = await import('../game/js/boerderijui.js');

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };
const nepOpslag = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const lees = (f) => fs.readFileSync(new URL(`../game/js/${f}`, import.meta.url), 'utf8');

Live.zetBoerderijVoorTest(null, nepOpslag());
const handlers = {};
const el = { innerHTML: '', dataset: {}, addEventListener: (k, f) => { handlers[k] = f; }, querySelector: () => null, querySelectorAll: () => [] };
const world = { money: 50000, clock: 8, addMessage() {} };
const camel = (x) => x.trim().replace(/^\[data-|\]$/g, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const klik = (data) => handlers.click({ target: { closest: (sel) => (sel.split(',').some((x) => camel(x) in data) ? { dataset: data } : null) } });
const PAGINA = ['velden', 'percelen', 'machines', 'erf', 'team', 'kas', 'gewas'];   // every page is one sheet (ADR 0096)
const tekst = (html) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

renderBoerderijPanel(el, world);

t('elke pagina is een blad met een titel en keuzes, zonder lange alinea', () => {
  for (const page of PAGINA) {
    klik({ bd: page });
    const html = el.innerHTML;
    assert.match(html, /class="ds-z-blad(?: ds-z-blad--twee)? bd-pane biz-sheet/, `${page}: een blad`);
    assert.match(html, /<h2 class="ds-z-blad__titel">Boerderij<\/h2>/, `${page}: met de grote titel`);
    const paras = [...html.replace(/<details\b[\s\S]*?<\/details>/g, ' ').matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/g)].map((m) => tekst(m[1])).filter(Boolean);
    for (const p of paras) {
      assert.ok(p.length <= 240, `${page}: geen lange alinea (${p.length} tekens): ${p.slice(0, 60)}`);
      assert.ok((p.match(/[.!?](\s|$)/g) || []).length <= 2, `${page}: hooguit twee zinnen uitleg: ${p.slice(0, 80)}`);
    }
  }
  // de oude handleiding-alinea's zijn weg
  const src = lees('boerderijui.js');
  assert.ok(!/In de wereld stap je in een trekker met E/.test(src), 'geen proza-handleiding meer bij Machines');
  assert.ok(!/hooguit twintig procent boven of onder de basisprijs/.test(src), 'geen lange uitleg meer bij Gewas');
});

t('#1243, ADR 0096: een rij keuzes met een teken; een diepere pagina heeft een stap terug', () => {
  klik({ bd: 'velden' });
  const html = el.innerHTML;
  for (const [id, naam] of [['velden', 'Velden'], ['machines', 'Machines'], ['erf', 'Erf'], ['team', 'Team'], ['kas', 'Kasboek']]) assert.match(html, new RegExp(`data-bd="${id}" aria-pressed="(true|false)"><svg[\\s\\S]*?<span>${naam}</span>`), naam);
  assert.ok(!/class="m-tablist"|role="radio"/.test(html), 'geen tweede tabrij');
  assert.ok(!/data-step-back/.test(html), 'op de eerste bladzijde geen Terug');
  klik({ bd: 'percelen' });
  assert.match(el.innerHTML, /data-step-back="1" data-bd="velden"/, 'Terug brengt je bij Velden (ook met B en Escape)');
});

t('de toetsen van het land staan als toetsplaatje', () => {
  klik({ bd: 'machines' });
  for (const k of ['E', 'G', 'T', 'X', 'R']) assert.match(el.innerHTML, new RegExp(`class="m-kc">${k}</span>`), `toets ${k} als plaatje`);
  assert.match(el.innerHTML, /class="bd-toetsen"/);
});

t('de feiten van een rij staan in kolommen in plaats van een lange prozaregel', () => {
  klik({ bd: 'gewas' });
  assert.match(el.innerHTML, /class="bd-feiten"/, 'de feiten van een gewas staan in kolommen');
  assert.match(lees('farm.css'), /\.bd-feiten \{[^}]*flex-wrap: wrap/, 'de kolommen wikkelen op smalle schermen');
});

t('de sfeer zegt geen ontwerptaal meer', () => {
  for (const f of ['loopbaanui.js', 'visboekui.js', 'boerderijui.js', 'carrieresfeer.js']) {
    assert.ok(!/· sfeer|sfeer<\/span>/.test(lees(f)), `${f}: geen "· sfeer" in spelerstekst`);
  }
});

console.log(`boerderijui_rust_test: ${n - fails}/${n}`);
if (fails) process.exit(1);
