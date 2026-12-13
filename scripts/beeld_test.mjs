// Test van de beeldservice (scripts/beeld/*, .github/workflows/beeld.yml): puur, zonder Electron en zonder netwerk.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { validateScenes, selectScenes, overviewHtml, workflowArgs, SOORTEN } from './beeld/lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0;
const ok = (c, m, extra) => { if (!c) { fails++; console.error('FAIL', m, extra === undefined ? '' : JSON.stringify(extra)); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

// de echte lijst
const cfg = JSON.parse(read('scripts/beeld/scenes.json'));
ok(validateScenes(cfg).length === 0, 'scenes.json klopt', validateScenes(cfg));
const soorten = new Set(cfg.scenes.map((s) => s.soort));
for (const s of ['wereld', 'menu', 'rijden', 'winkel', 'cutscene']) ok(soorten.has(s), 'scenes.json heeft een scene van soort ' + s);
for (const id of ['appartement', 'winkeldeur', 'hud-rijden', 'menu-pauze', 'instappen', 'cutscene-intro']) ok(cfg.scenes.some((s) => s.id === id), 'scene ' + id);

// validatie vangt fouten
const basis = { schema: 1, formaat: '1280x720', scenes: [{ id: 'a', titel: 'A', soort: 'wereld', plek: 'thuis' }] };
ok(validateScenes(basis).length === 0, 'minimale lijst is goed');
ok(validateScenes({ ...basis, preset: 'quality:midden' }).length > 0, 'onbekende kwaliteit in de preset (de fout van menu-pauze)');
ok(validateScenes({ ...basis, preset: 'quality:laag,drawDistance:normaal' }).length === 0, 'geldige preset');
ok(validateScenes({ ...basis, schema: 2 }).length > 0, 'verkeerd schema');
ok(validateScenes({ ...basis, formaat: 'groot' }).length > 0, 'verkeerd formaat');
ok(validateScenes({ ...basis, scenes: [] }).length > 0, 'geen scenes');
ok(validateScenes({ ...basis, scenes: [basis.scenes[0], basis.scenes[0]] }).some((f) => /dubbel/.test(f)), 'dubbel id');
ok(validateScenes({ ...basis, scenes: [{ ...basis.scenes[0], id: '../x' }] }).length > 0, 'id met punten of slashes geweigerd (bestandsnaam)');
ok(validateScenes({ ...basis, scenes: [{ ...basis.scenes[0], soort: 'film' }] }).length > 0, 'onbekende soort');
ok(validateScenes({ ...basis, scenes: [{ ...basis.scenes[0], plek: { x: 'a' } }] }).length > 0, 'plek zonder getallen');
ok(validateScenes({ ...basis, scenes: [{ ...basis.scenes[0], cam: [1, 2] }] }).length > 0, 'cam met twee getallen');
ok(validateScenes({ ...basis, scenes: [{ id: 'm', titel: 'M', soort: 'menu', plek: 'thuis' }] }).length > 0, 'menu zonder tab');
ok(validateScenes({ ...basis, scenes: [{ ...basis.scenes[0], acties: [{ kapot: 1 }] }] }).length > 0, 'onbekende actie');
ok(validateScenes({ ...basis, scenes: [{ id: 'w', titel: 'W', soort: 'winkel', winkel: 0 }] }).length === 0, 'winkel heeft geen plek nodig');
ok(SOORTEN.length === 6, 'zes soorten (met figuren, #1366)');

// selectie
ok(selectScenes(cfg, 'alles').length === cfg.scenes.length, 'alles');
ok(selectScenes(cfg, '').length === cfg.scenes.length, 'leeg is alles');
ok(selectScenes(cfg, 'appartement, hud-rijden').map((s) => s.id).join() === 'appartement,hud-rijden', 'twee scenes, in de volgorde van de lijst');
let gooide = false; try { selectScenes(cfg, 'bestaatniet'); } catch (e) { gooide = /onbekende scenes: bestaatniet/.test(e.message); }
ok(gooide, 'onbekende scene is een fout, geen stille lege run');

// overzicht
const h = overviewHtml({ scenes: cfg.scenes.slice(0, 2), uitslag: { appartement: { ok: true, ms: 4000 }, 'appartement-straat': { ok: false, fout: 'geen thuis <b>' } }, bestanden: new Set(['appartement.png']), meta: { ref: 'ci/x', commit: 'abc' } });
ok(/<img src="appartement.png"/.test(h), 'overzicht toont het beeld');
ok(/geen beeld/.test(h) && /1 met een fout/.test(h), 'overzicht meldt wat ontbreekt');
ok(!/geen thuis <b>/.test(h) && /geen thuis &lt;b&gt;/.test(h), 'overzicht escapet de foutmelding');

// agent-CLI
const a = workflowArgs({ ref: 'ci/x', scenes: 'a,b', wereldRun: '123' });
ok(a.join(' ') === 'workflow run beeld.yml --ref ci/x -f scenes=a,b -f wereld_run=123', 'workflowArgs', a);
ok(workflowArgs({ ref: 'ci/x' }).includes('scenes=alles'), 'standaard alles');

// de pagina draait als async functiebody (devtools.js --perf-script): syntaxcontrole van lib + pagina samen
try {
  const src = `${read('scripts/trailer/lib/clip.page.js')}\n${read('scripts/beeld/scenes.page.js')}\nreturn await bsMain();`;
  new vm.Script(`(async () => {${src}\n})`, { filename: 'beeld-pagina.js' });
} catch (e) { ok(false, 'scenes.page.js is geen geldige scriptbody', e.message); }
ok(/\bpng\(s\.id\)/.test(read('scripts/beeld/scenes.page.js')), 'elke scene eindigt met een png');

// de workflow
const wf = read('.github/workflows/beeld.yml');
ok(/workflow_dispatch:/.test(wf) && /branches: \['ci\/\*\*'\]/.test(wf), 'workflow start met de hand en op ci/**');
ok(/xvfb-run/.test(wf) && /GDE_DEV: '1'/.test(wf), 'Electron onder Xvfb met GDE_DEV=1');
ok(/upload-artifact@v4[\s\S]*name: beeld\b/.test(wf), 'artifact beeld');
ok(!/gh release (create|upload)|contents:\s*write/.test(wf), 'de workflow publiceert niets');
ok(/permissions:\s*\n\s+contents: read/.test(wf), 'alleen leesrechten');
ok(/\$\{\{ inputs\.scenes/.test(wf) && !/run:[^\n]*\$\{\{ inputs\./.test(wf), 'invoer gaat via env, niet in een shellregel');

// de meetmachine-workflow (fps, regressie, videoqa, jacht)
const mm = read('.github/workflows/meetmachine.yml');
for (const o of ['fps', 'regressie', 'videoqa', 'jacht']) ok(new RegExp(`onderdeel: \\[[^\\]]*\\b${o}\\b`).test(mm), 'meetmachine heeft onderdeel ' + o);
ok((mm.match(/xvfb-run/g) || []).length >= 4, 'elk onderdeel draait onder Xvfb');
ok(/stille_meting\.mjs/.test(mm) && /beeldregressie\.mjs/.test(mm) && /videoqa\/run\.mjs/.test(mm) && /screenshotjacht\.mjs/.test(mm), 'alle vier de scripts staan erin');
ok(/GDE_BEELDMANIFEST: geen/.test(mm), 'regressie telt het manifest van de GPU-machine niet mee');
ok(!/gh release (create|upload)|contents:\s*write/.test(mm) && /permissions:\s*\n\s+contents: read/.test(mm), 'meetmachine publiceert niets');
ok(!/run:[^\n]*\$\{\{ inputs\./.test(mm), 'meetmachine: invoer niet in een shellregel');
for (const f of ['scripts/perf/stille_meting.mjs', 'scripts/kwaliteit/beeldregressie.mjs', 'scripts/videoqa/run.mjs', 'scripts/screenshotjacht.mjs']) ok(fs.existsSync(path.join(ROOT, f)), f + ' bestaat');

// de uitleg
const doc = read('docs/ACTIONS.md');
ok(/Beeldservice/.test(doc) && /scripts\/beeld\/run\.mjs/.test(doc) && /scenes\.json/.test(doc), 'docs/ACTIONS.md legt de beeldservice uit');

console.log(fails ? `beeld_test: ${fails} FOUT` : 'beeld_test: ok');
process.exit(fails ? 1 : 0);
