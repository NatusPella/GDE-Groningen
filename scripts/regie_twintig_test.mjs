// Regieronde op de twintig belangrijkste scenes (#1325) en een rem op lange scenes zonder regienoot.
// Zonder Electron en zonder beeld: data, de pure linter en de duur. Wat de eigenaar moet keuren staat in het veld goedgekeurd.
//   node scripts/regie_twintig_test.mjs
import fs from 'node:fs';
import { loadUnits } from './lib/cutscene_data.mjs';
import { lintUnit, scoreVan } from './lib/cutscene_lint.mjs';

let fails = 0, n = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', name, extra); } };

const lijst = JSON.parse(fs.readFileSync(new URL('./regie/sleutelscenes_20.json', import.meta.url), 'utf8'));
const { units, names, speakers, looks } = await loadUnits();
const perId = new Map(units.map((u) => [u.id, u]));

// de lijst zelf: twintig, uniek, met alle vier de rollen die het issue noemt
ok(lijst.scenes.length === 20, 'er zijn twintig scenes', lijst.scenes.length);
ok(new Set(lijst.scenes.map((s) => s.id)).size === lijst.scenes.length, 'geen scene dubbel');
const ROLLEN = new Set(lijst.scenes.map((s) => s.rol));
for (const r of ['opening', 'eerste-missie', 'aktewissel', 'finale']) ok(ROLLEN.has(r), `rol ${r} komt voor`);
// elke akte-opener van akte 2 tot en met 6 staat erin (de overgangen)
const aktewissels = lijst.scenes.filter((s) => s.rol === 'aktewissel').map((s) => perId.get(s.id) && perId.get(s.id).act);
for (const a of [2, 3, 4, 5, 6]) ok(aktewissels.includes(a), `een aktewissel opent akte ${a}`, aktewissels);
ok(lijst.scenes.every((s) => typeof s.goedgekeurd === 'boolean'), 'goedgekeurd is een ja of nee');
// Samen spelen (S10, 0.72): elke rol heeft een regel voor wie wat ziet en krijgt, wat bij wegvallen en bij later aansluiten gebeurt
for (const r of ROLLEN) {
  const sp = lijst.samenspelen && lijst.samenspelen[r];
  ok(!!sp, `rol ${r} heeft een regel voor Samen spelen`);
  for (const veld of ['van', 'ziet', 'krijgt', 'wegvallen', 'later']) ok(sp && typeof sp[veld] === 'string' && sp[veld].length > 15, `rol ${r}: Samen spelen noemt '${veld}'`);
}

// per scene: bestaat, is geregisseerd, heeft een regienoot en geen blokkerende vondst
const ctx = { names, speakers, looks };
for (const s of lijst.scenes) {
  const u = perId.get(s.id);
  ok(!!u, `${s.id} bestaat als eenheid`);
  if (!u) continue;
  ok(u.def && Array.isArray(u.def.shots) && u.def.shots.length >= 3, `${s.id} heeft eigen shots`, u.def && u.def.shots && u.def.shots.length);
  ok(Array.isArray(u.regie) && u.regie.length > 0, `${s.id} heeft een regienoot`);
  const v = lintUnit(u, ctx);
  const blok = v.filter((x) => x.ernst === 'blokkerend' && !x.uitzondering && x.categorie !== 'smaak');
  ok(blok.length === 0, `${s.id} heeft geen blokkerende regievondst`, blok.map((x) => x.regel + ': ' + x.bericht).slice(0, 2));
  ok(scoreVan(v) >= 60, `${s.id} scoort minstens 60`, scoreVan(v));
}

// elke sleutelscene heeft een beeldscene voor de beeldservice (scripts/beeld/scenes.json), zodat de ronde in beeld kan zodra er een stille machine is
const beeld = JSON.parse(fs.readFileSync(new URL('./beeld/scenes.json', import.meta.url), 'utf8')).scenes;
for (const s of lijst.scenes) ok(beeld.some((b) => b.soort === 'regiescene' && b.regie === s.id) || beeld.some((b) => b.regie === s.id), `${s.id} heeft een beeldscene`);

// lange scenes: elke scene boven 90 s heeft een regienoot, behalve de bekende open gevallen, en geen scene wordt nog langer
const LANG = 90;
const OPEN_ZONDER_NOOT = new Set([]); // de loopbaanscenes hebben sinds #1325 een regienoot (cutscene_data.mjs, CARRIERE_REGIE)
// M26.outro (141 s): leestijd door M26.19 en M26.20, geen stille scene; plafond 145 s (besluit coordinator 19-12, docs/MERGELOG-19-12.md), zoals M16.outro op 140
const PLAFOND = { 'M26.outro': 145, 'M16.outro': 140, 'M15.outro': 125, 'story-opening-keuken': 115, 'M26.13': 110, 'carriere-bezit-start': 108, N5: 102 };
for (const u of units) {
  if (u.duration <= LANG) continue;
  ok(u.regie.length > 0 || OPEN_ZONDER_NOOT.has(u.id), `${u.id} (${Math.round(u.duration)} s) heeft een regienoot`);
  const plafond = PLAFOND[u.id] || 100;
  ok(u.duration <= plafond, `${u.id} wordt niet langer dan ${plafond} s`, Math.round(u.duration));
}
for (const id of OPEN_ZONDER_NOOT) { const u = perId.get(id); ok(!u || u.regie.length === 0 || u.duration <= LANG, `${id} staat nog als open maar heeft nu een noot: haal hem uit de lijst`); }

console.log(`${n} controles, ${fails} fouten`);
process.exit(fails ? 1 : 0);
