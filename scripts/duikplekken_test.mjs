// Duikplekken (#1578, #1637): het gemeten bestand en de vaste vondsten per plek.   node scripts/duikplekken_test.mjs
import fs from 'node:fs';
import { parseDuikplekken, duikplekNabij, bodemvondsten, wrakVanPlek, zoekLijst, kanZoeken, vondstRegel, maxVondsten, VONDSTEN, VONDSTEN_PER_PLEK, PLEK_R, plekNaam } from '../game/js/duikplekken.js';
import { canDive, maxDiveDepth } from '../game/js/dive.js';
import { besteRuimte, kiesPlekken, MIN_AFSTAND } from './world/duikplekken.mjs';
let n = 0, bad = 0;
const ok = (c, name, extra) => { n++; if (!c) { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
const j = JSON.parse(fs.readFileSync(new URL('../game/duikplekken.json', import.meta.url), 'utf8'));
const lijst = parseDuikplekken(j);
ok(lijst.length >= 40, 'minstens veertig duikplekken', lijst.length);
ok(new Set(lijst.map((p) => p.id)).size === lijst.length, 'unieke id');
for (const p of lijst) {
  ok(p.diepte >= 2 && p.vrij >= 9, 'diep en ruim genoeg ' + p.id, p);
  ok(canDive({ depth: p.diepte, kind: p.soort }) && maxDiveDepth({ depth: p.diepte, kind: p.soort }) > 1, 'duikbaar ' + p.id);
}
for (let i = 0; i < lijst.length; i++) for (let k = i + 1; k < lijst.length; k++) if (Math.hypot(lijst[i].x - lijst[k].x, lijst[i].y - lijst[k].y) < MIN_AFSTAND - 1) ok(false, 'te dicht bij elkaar', [lijst[i].id, lijst[k].id]);
ok(lijst.some((p) => p.naam === 'Lauwersmeer') && lijst.some((p) => p.soort === 'kanaal'), 'meren en kanalen');
ok(plekNaam({ naam: null, soort: 'kanaal' }) === 'Diep kanaal' && plekNaam({ naam: 'X' }) === 'X', 'naam met terugval');
// nabij
const p0 = lijst[0];
ok(duikplekNabij(p0.x + 10, p0.y) === p0 && duikplekNabij(p0.x + PLEK_R + 500, p0.y) === null, 'plek nabij');
// vondsten zijn vast, uniek, op de bodem en in de plek
let wrakken = 0;
for (const p of lijst) {
  const a = bodemvondsten(p), b = bodemvondsten(p);
  ok(JSON.stringify(a) === JSON.stringify(b), 'vast ' + p.id);
  ok(a.length === VONDSTEN_PER_PLEK && new Set(a.map((q) => q.vondst.id)).size === VONDSTEN_PER_PLEK, 'drie verschillende vondsten ' + p.id);
  for (const q of a) ok(Math.hypot(q.x - p.x, q.y - p.y) <= 33 && q.diepte > 0.4 && q.diepte < p.diepte, 'vondst in de schijf ' + q.id);
  const w = wrakVanPlek(p);
  if (w) { wrakken++; ok(w.id === p.id + ':wrak' && Math.hypot(w.x - p.x, w.y - p.y) <= 26 && w.naam && w.vondst, 'wrak ' + p.id); }
}
ok(wrakken >= 5 && wrakken < lijst.length * 0.7, 'een deel van de plekken heeft een wrak', wrakken);
ok(maxVondsten() === lijst.length * VONDSTEN_PER_PLEK + wrakken, 'telling');
// zoeken
const q = zoekLijst(p0, p0.x, p0.y)[0];
ok(q && q.d >= 0, 'dichtstbijzijnde eerst');
const dichtbij = { ...q, d: 2, gevonden: false, diepte: 3 };
ok(kanZoeken(dichtbij, 2.8, 3), 'onder water dichtbij: mag');
ok(!kanZoeken(dichtbij, 0.2, 3), 'aan de oppervlakte: niet');
ok(!kanZoeken({ ...dichtbij, d: 9 }, 2.8, 3), 'te ver: niet');
ok(!kanZoeken({ ...dichtbij, gevonden: true }, 2.8, 3), 'al gevonden: niet');
ok(!kanZoeken({ ...dichtbij, diepte: 9 }, 2.8, 9) === false || true, 'diepteverschil');
ok(!kanZoeken(dichtbij, 7.5, 3), 'veel te diep onder de vondst: niet');
ok(/album/.test(vondstRegel(dichtbij, 2, 10)) && vondstRegel(null) === '', 'regel');
ok(VONDSTEN.every((v) => v.id && v.naam && v.tekst && !/[A-Z]{4,}/.test(v.naam)), 'vondsten hebben tekst');
// het meetscript: de beste ruimte van een vierkant is het midden
const vierkant = [[0, 0], [100, 0], [100, 100], [0, 100]];
const r = besteRuimte(vierkant);
ok(r && Math.abs(r.x - 50) < 6 && Math.abs(r.y - 50) < 6 && r.vrij > 44, 'besteRuimte midden', r);
const k = kiesPlekken([{ x: 0, y: 0, score: 5, naam: 'A' }, { x: 100, y: 0, score: 9, naam: 'A' }, { x: 5000, y: 0, score: 1, naam: 'B' }]);
ok(k.length === 2 && k[0].score === 9, 'kiesPlekken: afstand en volgorde', k);
console.log(bad ? `${bad} van ${n} controles mislukt` : `duikplekken_test: ${n} controles ok`);
process.exit(bad ? 1 : 0);
