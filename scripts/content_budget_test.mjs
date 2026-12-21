// S2 (docs/PERF-ANALYSE-21-12.md, #1758): contentbudget als poort. Alleen tellers die zonder spel uit code en data te bepalen zijn:
// het aantal materiaalaanmaakplekken en programmasleutels in game/js, de bron-bytes en modules, en de doelen van de kwaliteitstrap
// (draw calls, driehoeken, texturen, voertuigen, voetgangers per stand). Een teller die stijgt boven de baseline
// (scripts/content_budget_baseline.json) laat de test falen; een bewuste verhoging doe je met
//   node scripts/content_budget_test.mjs --baseline-verhogen
// en de baseline hoort dan in dezelfde commit als de reden. Geen meting, geen Electron, geen GPU.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUDGETS } from '../game/js/qualityladder.js';
import { loadBudget } from './perf/frame_budget_rules.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const JS_DIR = path.join(HERE, '..', 'game', 'js');
const BASELINE = path.join(HERE, 'content_budget_baseline.json');
// bytes en modules mogen groeien met featurewerk zonder dat elke commit de baseline raakt; de rest is hard
const SLACK = { jsBytes: 0.02, jsModules: 0.02 };

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (e.name.endsWith('.js')) out.push(p);
  }
  return out;
}

/** The counters (pure on the source tree): same tree, same numbers. */
export function contentCounters() {
  const files = walk(JS_DIR).sort();
  let bytes = 0, materials = 0, programKeys = 0, beforeCompile = 0, shaderMaterials = 0;
  for (const f of files) {
    const s = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
    bytes += Buffer.byteLength(s);
    materials += (s.match(/new (?:THREE\.)?(?:Mesh\w*|Line\w*|Points|Sprite|Raw|Shader)Material\(/g) || []).length;
    shaderMaterials += (s.match(/new (?:THREE\.)?(?:Raw)?ShaderMaterial\(/g) || []).length;
    programKeys += (s.match(/customProgramCacheKey/g) || []).length;
    beforeCompile += (s.match(/onBeforeCompile/g) || []).length;
  }
  const counters = { jsModules: files.length, jsBytes: bytes, materialSites: materials, shaderMaterialSites: shaderMaterials, programKeySites: programKeys, onBeforeCompileSites: beforeCompile };
  // De som bewaakt ook groei die over meerdere systemen wordt verdeeld (#1758).
  counters.frameBudgetAvgTenthsMs = Math.round(Object.values(loadBudget().systems).reduce((sum, s) => sum + s.avgMs, 0) * 10);
  for (const [name, l] of Object.entries(BUDGETS)) {
    for (const k of ['drawCalls', 'triangles', 'textures', 'texMB', 'vehicles', 'peds']) if (Number.isFinite(l[k])) counters[`trap.${name}.${k}`] = l[k];
  }
  return counters;
}

/** The names of the counters over the baseline (with the slack of SLACK). */
export function overBudget(now, base) {
  const out = [];
  for (const [k, v] of Object.entries(now)) {
    if (!(k in base)) { out.push(`${k}: ${v} (geen baseline; draai --baseline-verhogen)`); continue; }
    const max = Math.floor(base[k] * (1 + (SLACK[k] || 0)));
    if (v > max) out.push(`${k}: ${v} > baseline ${base[k]}${SLACK[k] ? ` (+${SLACK[k] * 100}%)` : ''}`);
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const now = contentCounters();
  let fails = 0;
  const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } };
  if (process.argv.includes('--baseline-verhogen')) {
    fs.writeFileSync(BASELINE, JSON.stringify(now, null, 2) + '\n');
    console.log('baseline geschreven: ' + Object.keys(now).length + ' tellers');
    process.exit(0);
  }
  const base = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
  const over = overBudget(now, base);
  ok(over.length === 0, 'tellers boven de baseline:\n  ' + over.join('\n  '));
  // de poort zelf: een stijging faalt, een daling of gelijke stand niet
  ok(overBudget({ materialSites: 11 }, { materialSites: 10 }).length === 1, 'een stijging faalt');
  ok(overBudget({ materialSites: 10 }, { materialSites: 10 }).length === 0 && overBudget({ materialSites: 9 }, { materialSites: 10 }).length === 0, 'gelijk of lager slaagt');
  ok(overBudget({ jsBytes: 1019 }, { jsBytes: 1000 }).length === 0 && overBudget({ jsBytes: 1021 }, { jsBytes: 1000 }).length === 1, 'bytes hebben 2% ruimte');
  ok(JSON.stringify(contentCounters()) === JSON.stringify(now), 'de tellers zijn deterministisch');
  console.log(fails ? `${fails} FAILED` : 'content_budget_test ok');
  process.exit(fails ? 1 : 0);
}
