// Test van de beeldservice (scripts/beeld/*, .github/workflows/beeld.yml): puur, zonder Electron en zonder netwerk.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { mislukt } from './beeld/mislukt.mjs';
import { kiesScenes, gewijzigdeScenes, ROOKTEST } from './beeld/select.mjs';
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
ok(SOORTEN.length === 11 && SOORTEN.includes('regiescene') && SOORTEN.includes('winkelfp'), 'elf soorten (met benchmark, figuren, regiescene, boot, winkelfp en voertuig)');
ok(validateScenes({ schema: 1, formaat: '1280x720', scenes: [{ id: 'r1', titel: 't', soort: 'regiescene', plek: 'scene', regie: 'J5' }] }).length === 0, 'regiescene met regie is geldig');
ok(validateScenes({ schema: 1, formaat: '1280x720', scenes: [{ id: 'r1', titel: 't', soort: 'regiescene', plek: 'scene' }] }).length === 1, 'regiescene zonder regie faalt');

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
ok(/workflow_dispatch:/.test(wf) && wf.includes('ci/beeld-*'), 'workflow start met de hand en op ci/beeld-* en ci/integratie');
ok(/xvfb-run/.test(wf) && /GDE_DEV: '1'/.test(wf), 'Electron onder Xvfb met GDE_DEV=1');
ok(/upload-artifact@v4[\s\S]*name: beeld\b/.test(wf), 'artifact beeld');
ok(!/gh release (create|upload)|contents:\s*write/.test(wf), 'de workflow publiceert niets');
ok(/permissions:\s*\n\s+contents: read/.test(wf), 'alleen leesrechten');
ok(/\$\{\{ inputs\.scenes/.test(wf) && !/run:[^\n]*\$\{\{ inputs\./.test(wf), 'invoer gaat via env, niet in een shellregel');

// slimme selectie bij een push (select.mjs)
const sc = (id, extra = {}) => ({ id, titel: id, soort: 'wereld', plek: 'thuis', ...extra });
const B = { schema: 1, formaat: '1280x720', preset: 'a', scenes: ['appartement', 'hud-lopen', 'x', 'y', 'z'].map((i) => sc(i)) };
const N = (scenes, kop = {}) => ({ ...B, ...kop, scenes });
ok(gewijzigdeScenes(B, B).length === 0, 'niets veranderd');
ok(gewijzigdeScenes(B, N([...B.scenes, sc('nieuw')])).join() === 'nieuw', 'een nieuwe scene');
ok(gewijzigdeScenes(B, N(B.scenes.map((s) => (s.id === 'x' ? sc('x', { cam: [1, 2, 3] }) : s)))).join() === 'x', 'een gewijzigde scene');
ok(gewijzigdeScenes(B, N(B.scenes, { preset: 'b' })).length === 5, 'een andere preset raakt alles');
ok(gewijzigdeScenes(null, B).length === 5, 'zonder basis is alles nieuw');
ok(gewijzigdeScenes(B, N([...B.scenes].reverse())).length === 0, 'alleen de volgorde veranderen telt niet');
ok(kiesScenes({ event: 'push', ref: 'ci/p07', basis: B, nieuw: B }) === ROOKTEST.join(), 'push zonder nieuws: alleen de twee rooktest-scenes', kiesScenes({ event: 'push', ref: 'ci/p07', basis: B, nieuw: B }));
ok(kiesScenes({ event: 'push', ref: 'ci/p07', basis: B, nieuw: N([...B.scenes, sc('nieuw')]) }) === 'appartement,hud-lopen,nieuw', 'push met een nieuwe scene: rooktest plus nieuw');
ok(kiesScenes({ event: 'push', ref: 'ci/p07', basis: B, nieuw: N(B.scenes.map((s) => (s.id === 'hud-lopen' ? sc('hud-lopen', { cam: [0, 0, 5] }) : s))) }) === 'appartement,hud-lopen', 'gewijzigde rooktest-scene komt niet dubbel');
ok(kiesScenes({ event: 'push', ref: 'ci/integratie', basis: B, nieuw: B }) === 'alles', 'ci/integratie zelf: alles');
ok(kiesScenes({ event: 'workflow_dispatch', ref: 'ci/p07', invoer: '', basis: B, nieuw: B }) === 'alles', 'handmatig zonder invoer: alles');
ok(kiesScenes({ event: 'workflow_dispatch', ref: 'ci/p07', invoer: 'x,y', basis: B, nieuw: B }) === 'x,y', 'handmatig met invoer: precies die scenes');
ok(kiesScenes({ event: 'push', ref: 'ci/p07', basis: B, nieuw: N([sc('appartement'), sc('hud-lopen')]) }) === 'alles', 'als de selectie alle scenes is, is het alles');
ok(/select\.mjs/.test(read('.github/workflows/beeld.yml')) && /fetch-depth: 0/.test(read('.github/workflows/beeld.yml')), 'workflow kiest slim en haalt de basis op');
// #1529: formaat per scene en voorvoegsel-selectie
const cfgF = { schema: 1, formaat: '1280x720', scenes: [{ id: 'gebouwen-a', titel: 'a', soort: 'wereld', plek: 'thuis', formaat: '3840x2160' }, { id: 'gebouwen-b', titel: 'b', soort: 'wereld', plek: 'thuis' }, { id: 'hud', titel: 'h', soort: 'wereld', plek: 'thuis' }] };
ok(validateScenes(cfgF).length === 0, 'formaat per scene is geldig');
ok(validateScenes({ ...cfgF, scenes: [{ ...cfgF.scenes[0], formaat: '4k' }] }).some((f) => /formaat/.test(f)), 'ongeldig scene-formaat wordt afgekeurd');
ok(selectScenes(cfgF, 'gebouwen-*').map((s) => s.id).join() === 'gebouwen-a,gebouwen-b', 'voorvoegsel gebouwen-* kiest beide');
ok(selectScenes(cfgF, 'hud,gebouwen-a').length === 2, 'voorvoegsel en id naast elkaar');
let pfout = ''; try { selectScenes(cfgF, 'nergens-*'); } catch (e) { pfout = e.message; }
ok(/onbekende scenes: nergens-\*/.test(pfout), 'voorvoegsel zonder treffer is een fout');
ok(/groepen/.test(read('scripts/beeld/run_scenes.mjs')) && /3840x2160/.test(read('.github/workflows/beeld.yml')), 'run_scenes groepeert per formaat, Xvfb is 4K-groot');

// scene- en meetfouten maken de run niet rood (besluit 13-12, geen mails): MISLUKT in de samenvatting
ok(mislukt({ mist: ['a'], faalde: ['b: boem'] }) === 'MISLUKT: a ontbreekt; b: boem', 'mislukt() noemt wat ontbreekt en faalde');
ok(mislukt({ mist: [], faalde: [] }) === '' && /geen uitslag/.test(mislukt(null)), 'mislukt(): leeg bij alles in beeld, melding zonder uitslag');
const wfs = ['beeld', 'meetmachine', 'pr-beelden'].map((n) => [n, read('.github/workflows/' + n + '.yml')]);
for (const [n, w] of wfs) ok(/MISLUKT/.test(w), n + ': meldt MISLUKT in de samenvatting');
ok(/-le 1 \] && exit 0/.test(read('.github/workflows/beeld.yml')) && (read('.github/workflows/meetmachine.yml').match(/-le 1 \] && exit 0/g) || []).length === 4, 'beeld en meetmachine: exit 1 (meetfout) is groen, hogere codes (infrastructuur) rood');
ok(!/exit 1\b/.test(read('.github/workflows/pr-beelden.yml').replace(/#.*/g, '')), 'pr-beelden is adviserend');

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

// de ui-*-scenes (elk scherm en HUD-element, docs/SCHERMEN-INVENTARIS-13-12.md) komen uit scripts/beeld/ui_scenes.mjs: scenes.json loopt daarmee gelijk,
// elke ui-scene ruimt zichzelf op (na) en de belangrijkste schermen staan er op 1920x1080, 3440x1440 en 1280x800
{
  const { uiScenes, metUiScenes, FORMATEN } = await import('./beeld/ui_scenes.mjs');
  const tekst = read('scripts/beeld/scenes.json');
  ok(metUiScenes(tekst) === tekst, 'scenes.json loopt gelijk met scripts/beeld/ui_scenes.mjs (draai node scripts/beeld/ui_scenes.mjs)');
  const ui = uiScenes();
  ok(ui.length >= 200 && ui.every((s) => /^ui-/.test(s.id) && Array.isArray(s.na) && s.na.length), 'elke ui-scene heeft een id ui-* en ruimt op');
  ok(validateScenes({ schema: 1, formaat: '1280x720', scenes: ui }).length === 0, 'de ui-scenes zijn geldige scenes');
  for (const [maat, formaat] of Object.entries(FORMATEN)) ok(ui.some((s) => s.id === `ui-${maat}-hoofdmenu` && s.formaat === formaat) && ui.some((s) => s.id === `ui-${maat}-menu-pauze`), `hoofdmenu en pauzemenu staan er op ${formaat}`);
  ok(ui.some((s) => /-pad$/.test(s.id)) && ui.some((s) => s.id === 'ui-hud-minder-beweging'), 'er zijn controller-varianten en een variant met Minder beweging');
  const pagina = read('scripts/beeld/scenes.page.js');
  ok(pagina.includes('await acties(s.na)'),'het paginascript draait de na-acties van een scene');
}

console.log(fails ? `beeld_test: ${fails} FOUT` : 'beeld_test: ok');
process.exit(fails ? 1 : 0);
