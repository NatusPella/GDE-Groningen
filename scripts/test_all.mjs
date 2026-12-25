// Eén commando dat alles test en een leesbaar rapport maakt (#186, #5, #4). Zie docs/TESTEN.md.
//   node scripts/test_all.mjs [--fase=licht|zwaar|electron|alles] [--rapport=<map>]
//        [--only=<tekst>] [--jobs=2] [--test-timeout=120] [--issues [--create]] [--force] [--locks=<map>] [--stage [--cache=<map>]] [--list]
//        [--allow-skip|--partial]  een bewuste deelrun mag met 0 eindigen ook als er niets geslaagd is
// Fasen (standaard licht):
//   licht     module-check, import_check, voice_coverage, text_audit, spec_check, cutscene_lint (meldt; de gate blokkeert), de player-singleton-audit, de coop-dekking-audit,
//             dode-code-bewaking en alle scripts/*_test.mjs (met duur en tijdslimiet; import_cycles_test bewaakt de cycli)
//   zwaar     de wereldchecks en audits (ring_probe, seat_audit, province_test, drive_audit, ...)
//   electron  smoke-run, verhaaltest, geocheck, spelbot-sweeps en de beeldrondes, met beeldchecks
// Tijdslimiet per test met een duidelijke TIMEOUT-melding; elke 30 s een regel "nog bezig: ..." (geen tien minuten stilte);
// bekende flakes (KNOWN_FLAKES in scripts/lib/testloop.mjs, nu country_vehicles_test #1094) krijgen één herkansing die als
// FLAKY in het rapport staat; tests die de wereld nodig hebben (scripts/test_behoeften.json) krijgen zonder game/world een
// SKIP "needs-world"; three.js wordt ook in een verse worktree gevonden (scripts/lib/vendorcache.mjs, GDE_VENDOR_CACHE).
// Exitcodes (#593): 0 = minstens één item geslaagd en niets gefaald; 1 = een fout of timeout;
//   2 = het script crashte; 3 = er is niets gemeten (nul PASS of een gevraagde fase zonder PASS;
//   een SKIP heet niet geslaagd). --allow-skip/--partial maakt van 3 een 0.
// Uitvoer in <rapport>/<tijdstempel>/: fase-<naam>.json|md, rapport.json|md (samenvatting bovenaan),
// issues-concept.md (met --issues). <rapport>/state.json onthoudt de laatste run per fase voor de trend.
// Standaard <rapport> = %TEMP%/gde-testall (buiten de repo). Schrijft nooit naar echte opslag: de
// Electron-stappen gebruiken een wegwerpprofiel (GDE_TEST_PROFILE) in een eigen tijdelijke map.
// Raakt poort 9000 en de geïnstalleerde app nooit aan en start niet als er al een Electron draait (--force).
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkSyntax, checkSyntaxAsync } from './lib/syntaxcheck.mjs';
import {
  TEST_LIMIET_SEC,
  DRUKTE_FACTOR_LOKAAL,
  SERIE,
  runProces,
  pool,
  maakHartslag,
  runMetHerkansing,
  flakeMelding,
  laadBehoeften,
  skipReden,
  skipToegestaan,
  dataCacheAanwezig,
} from './lib/testloop.mjs';
import { heeftVendorCache } from './lib/vendorcache.mjs';
import { findWorld } from './lib/worldlocator.mjs';
import { EXCLUDED, SLOW, MISSING_DATA, listFiles, slowFactor } from './run_tests.mjs';
import { decodePng, analyseImage, signature, signatureDiff } from './lib/pngcheck.mjs';
import * as R from './lib/testrapport.mjs';
import { electronArgs } from './lib/electronrunner.cjs'; // --no-sandbox en --in-process-gpu (zonder start Electron hier niet; #1460)

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const flag = (n) => argv.includes('--' + n);
const opt = (n, d) => {
  const a = argv.find((v) => v.startsWith('--' + n + '='));
  return a ? a.slice(n.length + 3) : d;
};
const FASE = opt('fase', 'licht');
const BASE = path.resolve(opt('rapport', path.join(os.tmpdir(), 'gde-testall')));
const ONLY = opt('only', '');
const DEFAULT_LOCKS = process.env.GDE_LOCKS || path.join(os.homedir(), 'gde-locks');
const LOCKS = opt('locks', fs.existsSync(DEFAULT_LOCKS) ? DEFAULT_LOCKS : '');
const JOBS = Math.max(1, Number(opt('jobs', 2)));
const TEST_MS = Number(opt('test-timeout', Math.round(TEST_LIMIET_SEC * DRUKTE_FACTOR_LOKAAL))) * 1000; // gedeelde basislimiet (lib/testloop.mjs, #1505)
const STAMP = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*$/, '').replace('T', '-');
const RUN = path.join(BASE, STAMP);
const split = (s) => String(s || '').split(/\r?\n/);
const tail = (s, n = 12) => split(s).filter(Boolean).slice(-n).join('\n');
const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');
const log = (...a) => console.log(...a);

// ---------------------------------------------------------------- processen

// -> { code, timedOut, out, secs }; sluit het hele proces af bij de tijdslimiet (scripts/lib/testloop.mjs).
export function runCmd(cmd, args, { ms = TEST_MS, env = {}, cwd = ROOT } = {}) {
  return runProces(cmd, args, { ms, env, cwd, shell: /\.(cmd|bat)$/i.test(cmd) });
}

const hartslag = maakHartslag();

const NIET_NODIG = /Cannot find (package|module)[^\n]*['"]three['"]|vendor[\\/]+three|is not vendored yet/i;
export function statusVan(res) {
  if (res.timedOut) return 'TIMEOUT';
  if (res.code === 0) return /^SKIP\b/m.test(res.out) ? 'SKIP' : 'PASS';
  if ((MISSING_DATA.test(res.out) || NIET_NODIG.test(res.out)) && skipToegestaan(res.out)) return 'SKIP'; // alleen als de ontbrekende data de oorzaak is (audit 13-12)
  return 'FAIL';
}
function itemUitRes(fase, id, naam, res, ms) {
  const st = statusVan(res);
  let detail = '';
  if (st === 'TIMEOUT') detail = `tijdslimiet van ${Math.round(ms / 1000)}s overschreden`;
  else if (st === 'SKIP')
    detail =
      'niet gedraaid: ' +
      (split(res.out).find((l) => /^SKIP\b/.test(l.trim())) ||
        'game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)');
  else if (st === 'FAIL') detail = (R.eersteFout(res.out) + '\n' + R.foutUittreksel(res.out)).slice(0, 1500);
  return R.maakItem(fase, id, naam, st, res.secs, detail);
}

// De exitcode van een run (#593): 0 alleen als er iets geslaagd is en niets faalde.
// 1 = een fout of timeout; 3 = er is niets gemeten (nul PASS, of een gevraagde fase
// zonder PASS, bijvoorbeeld alle Electron-stappen SKIP of een --only dat niets raakt).
// --allow-skip/--partial maakt van 3 een 0 voor een bewuste deelrun; de rapportregel
// "Er is niets gedraaid." blijft dan staan.
export function eindCode(report, fasen, { allowSkip = false } = {}) {
  const items = (f) => (report.fases && report.fases[f] && report.fases[f].items) || [];
  const alle = fasen.flatMap(items);
  if (alle.some((i) => R.isFout(i.status))) return 1;
  const zonderPass = fasen.filter((f) => !items(f).some((i) => i.status === 'PASS'));
  if (!alle.some((i) => i.status === 'PASS') || zonderPass.length) return allowSkip ? 0 : 3;
  return 0;
}

const behoeften = laadBehoeften(ROOT);
const omgeving = () => ({ wereld: heeftWereld(), three: heeftVendorCache(ROOT), data: dataCacheAanwezig(ROOT) });
// #1183: dezelfde wereldzoeker als de releasegate (ook desktop/build/game/world in een worktree). Staat de wereld
// niet in game/world, dan krijgen de kindprocessen GAME_WORLD mee; een audit die alleen game/world kent, meldt
// zelf SKIP en de gate telt dat als onvolledig in plaats van groen.
const WERELD = findWorld(ROOT);
if (WERELD && !process.env.GAME_WORLD && path.resolve(WERELD) !== path.resolve(ROOT, 'game', 'world'))
  process.env.GAME_WORLD = WERELD;
const heeftWereld = () => Boolean(WERELD);
const skip = (fase, id, naam, reden) => R.maakItem(fase, id, naam, 'SKIP', 0, 'niet gedraaid: ' + reden);
const wilDit = (id) => !ONLY || id.includes(ONLY);

// ---------------------------------------------------------------- stage (--stage)

// Bouwt game/world als die ontbreekt: hergebruikt een wereld-cache (--cache=<map>, standaard $GDE_WORLD_CACHE of ../GDE-merge),
// neemt het exclusieve stage-slot en draait `npm run stage` in desktop/.
async function stageWereld() {
  const cache = opt(
    'cache',
    process.env.GDE_WORLD_CACHE || path.join(ROOT, '..', 'GDE-merge', 'desktop', '.world-cache'),
  );
  const doel = path.join(ROOT, 'desktop', '.world-cache');
  if (!fs.existsSync(doel) && fs.existsSync(cache)) fs.cpSync(cache, doel, { recursive: true });
  const slot = LOCKS ? path.join(LOCKS, 'stage') : null;
  while (slot) {
    try {
      fs.mkdirSync(slot);
      break;
    } catch {
      log('wacht op het stage-slot...');
      await slaap(30e3);
    }
  }
  // game/world kan een koppeling naar de gestagede wereld zijn (zodat de node-tests de provincie vinden); die mag
  // niet mee naar build/game, dus eerst los en na het stagen weer vast.
  const gw = path.join(ROOT, 'game', 'world'),
    gebouwd = path.join(ROOT, 'desktop', 'build', 'game', 'world');
  let koppeling = false;
  try {
    koppeling = fs.lstatSync(gw).isSymbolicLink();
  } catch {
    /* geen game/world */
  }
  try {
    if (koppeling) fs.rmdirSync(gw);
    const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    if (!fs.existsSync(path.join(ROOT, 'desktop', 'node_modules')))
      await runCmd(npm, ['install', '--no-audit', '--no-fund'], { ms: 15 * 60e3, cwd: path.join(ROOT, 'desktop') });
    const r = await runCmd(npm, ['run', 'stage'], { ms: 45 * 60e3, cwd: path.join(ROOT, 'desktop') });
    return r.code === 0 ? 'gestaged' : 'stage mislukte: ' + tail(r.out, 4);
  } finally {
    if (koppeling && !fs.existsSync(gw) && fs.existsSync(gebouwd)) fs.symlinkSync(gebouwd, gw, 'junction');
    if (slot)
      try {
        fs.rmdirSync(slot);
      } catch {
        /* al weg */
      }
  }
}

// ---------------------------------------------------------------- fase licht

// Tests die minuten kosten (city_*, tegelwerelden): ruime limiet zodat ze echt uitkomen.
const ZWARE_TESTS =
  /^(province_profile|city_|corridor|tileworld|world_tiles|navgraph|minigames|overlap|road_route|water_look|mode_route|swim_escape|barge|import_cycles)/;

async function faseLicht(prev) {
  const items = [];
  // 1. module-check van alle JS (module-aware, zie lib/syntaxcheck.mjs)
  if (!ONLY || 'module-check'.includes(ONLY) || ONLY === 'module') {
    const t0 = Date.now();
    const files = ['game', 'scripts', 'desktop', 'web', 'android', 'server', 'steam', 'website']
      .filter((d) => fs.existsSync(path.join(ROOT, d)))
      .flatMap((d) => listFiles(path.join(ROOT, d), /\.(js|mjs|cjs)$/))
      .sort();
    let bad = 0,
      laatste = Date.now(),
      klaar = 0;
    // parallel (kwaliteit 22-11): het starten van node per bestand is de kost, niet het controleren
    await pool(
      files.map((f) => async () => {
        const r = await checkSyntaxAsync(f);
        klaar++;
        if (Date.now() - laatste >= 30e3) {
          laatste = Date.now();
          log(`...     module-check: ${klaar}/${files.length} bestanden`);
        }
        if (!r.ok) {
          bad++;
          items.push(
            R.maakItem(
              'licht',
              'module:' + rel(f),
              'module-check ' + rel(f),
              'FAIL',
              0,
              R.eersteFout(r.out) + '\n' + tail(r.out, 6),
            ),
          );
        }
      }),
      Math.max(2, Math.min(8, os.cpus().length - 2)),
    );
    items.push(
      R.maakItem(
        'licht',
        'module-check',
        `module-check (${files.length} bestanden)`,
        bad ? 'FAIL' : 'PASS',
        (Date.now() - t0) / 1000,
        bad ? `${bad} bestand(en) met een syntaxfout` : '',
      ),
    );
    log(`${bad ? 'FAIL' : 'PASS'}  module-check, ${files.length} bestanden, ${bad} fout`);
  }
  // 2. de losse controles
  const losse = [
    ['import_check', ['scripts/import_check.mjs']],
    ['undef_check', ['scripts/undef_check.mjs']],
    ['voice_coverage', ['scripts/voice_coverage.mjs', '--quiet']],
    ['text_audit', ['scripts/text_audit.mjs']],
    ['player_singleton_audit', ['scripts/player_singleton_audit.mjs']],
    ['coop_coverage_audit', ['scripts/coop_coverage_audit.mjs']],
    ['world_eigenaar', ['scripts/world_eigenaar.mjs']],
    ['spec_check', ['scripts/spec_check.mjs']],
    ['cutscene_lint', ['scripts/cutscene_lint.mjs', '--strict', '--quiet']],
  ].filter(([id]) => wilDit(id));
  for (const [id, a] of losse) {
    const r = await runCmd(process.execPath, a, { ms: TEST_MS });
    const it = itemUitRes('licht', id, id, r, TEST_MS);
    items.push(it);
    log(`${it.status.padEnd(7)} ${id} ${it.secs}s`);
  }
  // 3. dode code: de aantallen mogen alleen dalen
  if (wilDit('dode-code')) {
    const r = await runCmd(process.execPath, ['scripts/dead_code.mjs', '--json'], { ms: TEST_MS });
    let it;
    try {
      const lijst = JSON.parse(r.out.slice(r.out.indexOf('[')));
      const wees = lijst.filter((m) => m.kind === 'wees').length;
      const ongebruikt = lijst.reduce((s, m) => s + (m.unused ? m.unused.length : 0), 0);
      const p = prev.get('dode-code');
      const pm = p && (p.metrics || (p.extra && p.extra.metrics)); // maakItem zet metrics bovenaan het item (borging 10-12: p.extra bestond nooit, dus vergeleek dit nooit)
      const erger = pm && (wees > pm.wees || ongebruikt > pm.ongebruikt);
      it = R.maakItem(
        'licht',
        'dode-code',
        'dode-code-bewaking',
        erger ? 'FAIL' : 'PASS',
        r.secs,
        `${wees} wees-modules, ${ongebruikt} ongebruikte exports${pm ? ` (vorige run: ${pm.wees} en ${pm.ongebruikt})` : ' (eerste meting, nog geen drempel)'}${erger ? ': het is erger geworden' : ''}`,
        { metrics: { wees, ongebruikt } },
      );
    } catch (e) {
      it = itemUitRes(
        'licht',
        'dode-code',
        'dode-code-bewaking',
        r.code === 0 ? { ...r, code: 1, out: 'JSON van dead_code onleesbaar: ' + e.message } : r,
        TEST_MS,
      );
    }
    items.push(it);
    log(`${it.status.padEnd(7)} dode-code ${it.detail}`);
  }
  // 4. alle scripts/*_test.mjs (zonder de zware: die staan in fase zwaar)
  // Een paar tests meten tijd en verlies in een eigen simulatie (SERIE in scripts/lib/testloop.mjs): ze draaien na de pool, één voor één (#519).
  const alle = fs
    .readdirSync(path.join(ROOT, 'scripts'))
    .filter((n) => /_test\.mjs$/.test(n) && !EXCLUDED.has(n))
    .filter((n) => wilDit(n))
    .sort();
  const tests = alle.filter((n) => !SERIE.has(n));
  const eenTest = async (t, alleen) => {
    const ms = alleen ? TEST_MS * 4 : ZWARE_TESTS.test(t) ? TEST_MS * 15 : TEST_MS * slowFactor(t);
    const reden = skipReden(t, behoeften, omgeving());
    if (reden) {
      const it = skip('licht', 'test:' + t, t, reden);
      log(`${it.status.padEnd(7)} ${t} (${reden})`);
      return it;
    }
    // province_profile_test slaat zichzelf over zonder GDE_VIADUCT_FULL=1; met de provincie-extract (data/cache/province) draait hij echt
    const env =
      t === 'province_profile_test.mjs' && fs.existsSync(path.join(ROOT, 'data', 'cache', 'province'))
        ? { GDE_VIADUCT_FULL: '1' }
        : {};
    const h = await runMetHerkansing(
      t,
      async (poging) => {
        hartslag.start(t, ms, poging);
        try {
          return await runCmd(process.execPath, [path.join('scripts', t)], { ms, env });
        } finally {
          hartslag.stop(t);
        }
      },
      { isFout: (x) => R.isFout(statusVan(x)) },
    );
    const it = itemUitRes('licht', 'test:' + t, t, h.res, ms);
    const melding = flakeMelding(h);
    if (melding) {
      // Een herkansing is nooit stil: FLAKY staat als waarschuwing in het rapport, een mislukte flake houdt zijn FAIL.
      it.detail = it.status === 'PASS' ? melding : (melding + '\n' + it.detail).slice(0, 1500);
      if (it.status === 'PASS') {
        it.warn = true;
        it.flaky = true;
      }
    }
    log(
      `${it.status.padEnd(7)} ${t} ${it.secs}s${alleen ? ' (alleen)' : ''}${melding ? ' [' + melding + ']' : ''}${it.status === 'TIMEOUT' ? ' (' + it.detail + ')' : ''}`,
    );
    return it;
  };
  items.push(
    ...(await pool(
      tests.map((t) => () => eenTest(t, false)),
      JOBS,
    )),
  );
  for (const t of alle.filter((n) => SERIE.has(n))) items.push(await eenTest(t, true));
  return items;
}

// ---------------------------------------------------------------- fase zwaar

const ZWAAR = [
  // [id, script, args, timeout s, wereld nodig]
  [
    'ring_probe',
    'scripts/ring_probe.mjs',
    [],
    300,
    false,
    (o) => {
      const m = /ring solids: (\d+)/.exec(o);
      return m && Number(m[1]) > 0 ? `${m[1]} vaste obstakels op de ring` : null;
    },
  ],
  ['seat_audit', 'scripts/seat_audit.mjs', [], 300, false],
  ['placement_audit-stad', 'scripts/world/placement_audit.mjs', ['--strict'], 300, false],
  ['placement_audit-provincie', 'scripts/world/placement_audit.mjs', ['--world', '--strict'], 600, true],
  ['prop_conflict_audit', 'scripts/world/prop_conflict_audit.mjs', ['--strict'], 900, true],
  ['prop_conflict_audit_test', 'scripts/prop_conflict_audit_test.mjs', [], 600, true],
  ['world_audit', 'scripts/world/world_audit.mjs', ['--strict'], 600, true],
  ['interior_audit', 'scripts/interior_audit.mjs', [], 600, true],
  ['bridge_support_test', 'scripts/bridge_support_test.mjs', [], 300, true],
  ['world_misplaced_test', 'scripts/world_misplaced_test.mjs', [], 300, true],
  ['mission_prop_audit', 'scripts/world/mission_prop_audit.mjs', ['--strict'], 300, true],
  ['park_road_audit', 'scripts/world/park_road_audit.mjs', ['--strict'], 600, true],
  ['prop_water_audit', 'scripts/world/prop_water_audit.mjs', ['--strict'], 600, true],
  ['water_layers_audit', 'scripts/world/water_layers_audit.mjs', ['--strict'], 600, true],
  // geen water in het vlak van een kruising op maaiveld (G10, #1460; worldbuilder.js clearJunctionWater)
  ['kruising_water_audit', 'scripts/world/kruising_water_audit.mjs', ['--strict'], 600, true],
  ['province_water_audit', 'scripts/province_water_audit.mjs', [], 600, true],
  ['landmark_audit', 'scripts/world/landmark_audit.mjs', ['--strict'], 600, true],
  ['overlap_check', 'scripts/world/overlap_check.mjs', [], 600, true],
  ['randaudit', 'scripts/world/randaudit.mjs', [], 600, true],
  ['height_audit', 'scripts/world/height_audit.mjs', ['--strict'], 600, true],
  ['terrain_audit', 'scripts/world/terrain_audit.mjs', [], 600, true],
  ['terrain_hoogte_audit', 'scripts/world/terrain_hoogte_audit.mjs', [], 900, true],
  // de gebakken grond in de stage is wat de bakker nu maakt, en de lezer
  // (tileworld.js + terraincache.js) geeft precies die arrays terug
  ['terraincache', 'scripts/world/bake_terrain.mjs', ['--check'], 600, true],
  ['terrain_pariteit_stad', 'scripts/terrain_pariteit_test.mjs', ['--stad'], 2400, true],
  ['railprofile', 'scripts/world/railprofile.mjs', ['--strict'], 300, false],
  ['perron_audit', 'scripts/world/perron_audit.mjs', ['--strict'], 600, false],
  ['drive_audit', 'scripts/world/drive_audit.mjs', ['--strict'], 1800, true],
  ['bus_audit', 'scripts/bus_audit.mjs', ['--sim'], 1800, true],
  ['junction_sim_test', 'scripts/junction_sim_test.mjs', [], 900, true],
  ['network_drive_test', 'scripts/network_drive_test.mjs', [], 5400, true],
  ['province_test', 'scripts/province_test.mjs', [], 5400, true],
  ['province_detail_test', 'scripts/province_detail_test.mjs', [], 5400, true],
  ['vaarnet_province_test', 'scripts/vaarnet_province_test.mjs', [], 900, true],
  ['hull_route_audit', 'scripts/hull_route_audit.mjs', ['--half=120'], 900, true],
  [
    'hedge_audit',
    'scripts/world/hedge_audit.mjs',
    ['--r=150', '--spots=Prinsentuin,Martinikerkhof,Noorderplantsoen,Vismarkt'],
    600,
    true,
  ],
  ['hedge_audit_stad', 'scripts/world/hedge_audit.mjs', ['--stad'], 900, true],
  ['tegel_afstand_audit', 'scripts/world/tegel_afstand_audit.mjs', [], 900, true],
  // (geen watergat van het vaarnet over een gebouw, #362)
  ['gaten_gebouwen_audit', 'scripts/world/gaten_gebouwen_audit.mjs', ['--max=0'], 900, true],
  // (geen watergat of verbinding van het vaarnet over een fiets- of voetpad op maaiveld: F3y, #1460)
  ['gaten_paden_audit', 'scripts/world/gaten_paden_audit.mjs', ['--max=0'], 900, true],
  // vaarnet_fixes.json en vaarnet.json horen bij de wereld: na een nieuwe --world opnieuw (vaarnet --fixes, vaarnet_graph --write);
  // --check rekent, vergelijkt en zet terug. Zonder data/cache/province: SKIP (G2, #1460)
  ['vaarnet_na_wereld', 'scripts/world/vaarnet_na_wereld.mjs', ['--check'], 3600, true],
  // de binnensets van cutscenes en binnenmissies op de echte tegels: pandkeuze en vaste verhaalplekken (F3t, #1460; draaide in geen fase)
  ['cutscene_sets_audit', 'scripts/cutscene_sets_audit.mjs', ['--world', '--strict'], 900, true],
  ['bridge_province_test', 'scripts/bridge_province_test.mjs', [], 900, true],
  // De audits die tot #487 door niemand werden aangeroepen; clearance en invoer zijn
  // sinds #494 en #495 groen en horen er nu bij.
  ['clearance_audit', 'scripts/clearance_audit.mjs', [], 600, false],
  ['pad_input_audit', 'scripts/pad_input_audit.mjs', [], 300, false],
  ['markt_audit', 'scripts/markt_audit.mjs', [], 300, false],
  ['mesh_audit', 'scripts/mesh_audit.mjs', [], 600, false],
  ['missiongoals_audit', 'scripts/missiongoals_audit.mjs', [], 300, false],
  ['overhang_audit', 'scripts/overhang_audit.mjs', [], 300, false],
  ['passage_audit', 'scripts/passage_audit.mjs', [], 600, false],
  ['swim_audit', 'scripts/swim_audit.mjs', [], 300, false],
  ['kerk_audit', 'scripts/world/kerk_audit.mjs', [], 600, true],
  ['hedge_tile_audit', 'scripts/world/hedge_tile_audit.mjs', [], 600, true],
];

async function faseZwaar() {
  const items = [];
  const wereld = heeftWereld();
  const taken = ZWAAR.filter(([id]) => wilDit(id)).map(([id, script, args, secs, metWereld, extra]) => async () => {
    if (!fs.existsSync(path.join(ROOT, script))) return skip('zwaar', id, id, `${script} bestaat niet (meer)`);
    if (metWereld && !wereld) return skip('zwaar', id, id, 'game/world ontbreekt (cd desktop && npm run stage)');
    const ms = secs * 1000;
    hartslag.start(id, ms);
    let r;
    try {
      r = await runCmd(process.execPath, [script, ...args], { ms });
    } finally {
      hartslag.stop(id);
    }
    const it = itemUitRes('zwaar', id, id, r, ms);
    const meer = it.status === 'PASS' && extra && extra(r.out);
    if (meer) {
      it.status = 'FAIL';
      it.detail = meer;
    }
    log(`${it.status.padEnd(7)} ${id} ${it.secs}s`);
    return it;
  });
  items.push(...(await pool(taken, 1))); // zwaar: één tegelijk, de eigenaar speelt misschien
  return items;
}

// ---------------------------------------------------------------- fase electron

// Slotenprotocol (--locks=<map>, zie <GDE_LOCKS>/README.txt): maximaal 3 Electron-slots, mkdir faalt als bezet.
const slaap = (ms) => new Promise((r) => setTimeout(r, ms));
async function neemSlot(max = 3, wachtMs = 90 * 60e3) {
  if (!LOCKS) return null;
  const t0 = Date.now();
  for (;;) {
    for (let i = 1; i <= max; i++) {
      const d = path.join(LOCKS, 'electron-' + i);
      try {
        fs.mkdirSync(d);
        return d;
      } catch {
        /* bezet */
      }
      try {
        if (Date.now() - fs.statSync(d).mtimeMs > 90 * 60e3) fs.rmdirSync(d);
      } catch {
        /* weg */
      }
    }
    if (Date.now() - t0 > wachtMs) throw new Error('geen Electron-slot vrijgekomen');
    // GDE_LOCK_POLL_MS: andere sessies pollen elke seconde, een poll per minuut wint nooit een slot
    const poll = Number(process.env.GDE_LOCK_POLL_MS) || 60e3;
    if (poll >= 60e3 || Math.floor((Date.now() - t0) / poll) % Math.round(60e3 / poll) === 0)
      log('wacht op een Electron-slot...');
    await slaap(poll);
  }
}
const geefSlot = (d) => {
  if (d)
    try {
      fs.rmdirSync(d);
    } catch {
      /* al weg */
    }
};

function electronExe() {
  if (process.env.ELECTRON_EXE) return process.env.ELECTRON_EXE;
  return path.join(
    ROOT,
    'desktop',
    'node_modules',
    'electron',
    'dist',
    process.platform === 'win32'
      ? 'electron.exe'
      : process.platform === 'darwin'
        ? 'Electron.app/Contents/MacOS/Electron'
        : 'electron',
  );
}
// De geïnstalleerde game heet "GDE Groningen" (productName in desktop/package.json),
// niet electron.exe; een spelende eigenaar werd daardoor niet herkend (#593).
export function elektronProcesNamen(platform = process.platform) {
  if (platform === 'win32') return ['electron.exe', 'GDE Groningen.exe'];
  return ['electron', 'GDE Groningen'];
}
function elektronDraait() {
  const namen = elektronProcesNamen();
  if (process.platform === 'win32') {
    const filter = namen.map((n) => `Name='${n}'`).join(' OR ');
    const r = spawnSync(
      'powershell',
      [
        '-NoProfile',
        '-Command',
        `(Get-CimInstance Win32_Process -Filter "${filter}" | Where-Object { $_.CommandLine -notmatch '--type=' } | Measure-Object).Count`,
      ],
      { encoding: 'utf8' },
    );
    return Number((r.stdout || '').trim()) || 0;
  }
  let n = 0;
  for (const naam of namen) {
    const r = spawnSync('pgrep', ['-x', naam], { encoding: 'utf8' });
    n += split(r.stdout).filter(Boolean).length;
  }
  return n;
}

// Waarom de Electron-fase niet start (#593); null = starten. De controle hangt niet
// meer aan het bestaan van de lockmap: die coördineert alleen test-Electrons, een
// spelende eigenaar telt altijd (tenzij --force).
export function elektronStartReden({ exe, exeBestaat, heeftWereld: wereld, draait, force }) {
  if (!exeBestaat) return `Electron ontbreekt (${exe}); cd desktop && npm install, of zet ELECTRON_EXE`;
  if (!wereld) return 'game/world ontbreekt (cd desktop && npm run stage)';
  if (!force && draait > 0)
    return 'er draait al een Electron-instantie (de eigenaar speelt?); niets is gestart. Gebruik --force om toch te draaien';
  return null;
}

// Beeldcheck van alle PNG's in een map. -> items (één samenvatting + één per mislukt of afwijkend beeld)
function beeldItems(stap, dir, prevSigs, sigsUit) {
  const items = [];
  const bestanden = fs.existsSync(dir)
    ? fs
        .readdirSync(dir)
        .filter((n) => /\.png$/i.test(n) && !n.startsWith('_'))
        .sort()
    : [];
  if (!bestanden.length)
    return [
      R.maakItem('electron', 'beeld:' + stap, 'beeldcheck ' + stap, 'FAIL', 0, 'geen enkel beeld gemaakt in ' + dir),
    ];
  let slecht = 0,
    afwijkend = 0,
    onleesbaar = 0,
    vergeleken = 0;
  for (const n of bestanden) {
    const id = `beeld:${stap}/${n}`;
    try {
      const img = decodePng(fs.readFileSync(path.join(dir, n)));
      const an = analyseImage(img);
      const sig = signature(img);
      sigsUit[`${stap}/${n}`] = sig;
      const diff = signatureDiff(prevSigs[`${stap}/${n}`], sig);
      if (diff != null) vergeleken++;
      const b = R.beoordeelBeeld(an, diff);
      if (b.status === 'FAIL') {
        slecht++;
        items.push(R.maakItem('electron', id, id, 'FAIL', 0, b.detail, { diff }));
      } else if (b.warn) {
        afwijkend++;
        items.push(R.maakItem('electron', id, id, 'PASS', 0, b.detail, { warn: true, diff }));
      }
    } catch (e) {
      onleesbaar++;
      items.push(R.maakItem('electron', id, id, 'FAIL', 0, 'PNG onleesbaar: ' + e.message));
    }
  }
  items.unshift(
    R.maakItem(
      'electron',
      'beeld:' + stap,
      'beeldcheck ' + stap,
      slecht || onleesbaar ? 'FAIL' : 'PASS',
      0,
      `${bestanden.length} beelden: ${slecht} zwart/leeg/ongeldig, ${onleesbaar} onleesbaar, ${afwijkend} wijkt af van vorige run (${vergeleken} vergeleken)`,
    ),
  );
  return items;
}

function consoleItem(stap, tekst, secs) {
  const f = R.scanLog(tekst);
  return R.maakItem(
    'electron',
    'console:' + stap,
    'consolefouten ' + stap,
    f.length ? 'FAIL' : 'PASS',
    secs,
    f.map((x) => `${x.soort}: ${x.regel}`).join('\n'),
  );
}

async function faseElectron(prev, staat) {
  const items = [];
  const exe = electronExe();
  const exeBestaat = fs.existsSync(exe),
    wereld = heeftWereld();
  const draait = !flag('force') && exeBestaat && wereld ? elektronDraait() : 0;
  const reden = elektronStartReden({ exe, exeBestaat, heeftWereld: wereld, draait, force: flag('force') });
  const STAPPEN = [
    'smoke',
    'wereldpoort',
    'verhaaltest',
    'geocheck',
    'bot-missies',
    'bot-minigames',
    'qa-provincie-1',
    'qa-provincie-2',
    'qa-features',
    'qa-visueel',
    'ui-shots',
    'coop',
  ];
  if (reden) {
    for (const s of STAPPEN.filter(wilDit)) items.push(skip('electron', 'electron:' + s, s, reden));
    return { items, sigs: {} };
  }

  const prevSigs = (staat.fases && staat.fases.electron && staat.fases.electron.sigs) || {};
  const sigs = {};
  const profielen = [];
  const env = (stap) => {
    const p = `gde-testall-${process.pid}-${stap}`;
    profielen.push(p);
    return {
      GDE_TEST_PROFILE: p,
      ELECTRON_EXE: exe,
      GDE_ELECTRON: exe,
      GDE_MAX_ELECTRON: '3',
      GDE_STORY_WERELDCONTROLES: '0',
    };
  };
  const stapDir = (s) => {
    const d = path.join(RUN, s);
    fs.mkdirSync(d, { recursive: true });
    return d;
  };
  const desktop = path.join(ROOT, 'desktop');
  const basis = electronArgs(['.', '--windowed', '--stil', '--force-device-scale-factor=1', '--window-size=1280x720']);

  const stap = async (naam, fn, { eigenSlots = false } = {}) => {
    if (!wilDit(naam)) return;
    let slot = null;
    try {
      slot = eigenSlots ? null : await neemSlot();
      items.push(...(await fn()));
    } catch (e) {
      items.push(R.maakItem('electron', 'electron:' + naam, naam, 'FAIL', 0, 'stap crashte: ' + ((e && e.stack) || e)));
    } finally {
      geefSlot(slot);
    }
    for (const it of items.filter((i) => i.fase === 'electron' && i.id.startsWith('electron:' + naam)))
      log(`${it.status.padEnd(7)} ${it.id} ${it.secs}s`);
  };
  // De stappen hieronder raken elkaar niet: elke stap neemt zelf een Electron-slot uit electron-1..3.
  // Ze daarom met drie tegelijk draaien in plaats van één voor één scheelt uren op een release-avond:
  // de fase duurde op 27-10 3 uur 45, waarvan 100 minuten in qa-features en 60 in de missiesweep zaten
  // die niets met elkaar te maken hebben. Meer dan drie kan niet: dat is het aantal sloten (#515).
  const baan = [];
  const wacht = (naam, fn, opts) => {
    if (wilDit(naam)) baan.push(() => stap(naam, fn, opts));
  };
  // De tijdgevoelige stappen (verhaaltest en de twee botsweeps) mogen niet samenvallen met een andere
  // Electron-stap: met drie tegelijk viel de verhaaltest om op een timing-check (M09 kreeg een
  // mislukking doordat de activity te langzaam liep) en schreven de bots niets weg. Die gaan eerst,
  // één voor één; daarna pas de rest, met twee tegelijk (#515).
  const serieel = [];
  const later = (naam, fn, opts) => {
    if (wilDit(naam)) serieel.push(() => stap(naam, fn, opts));
  };

  wacht('smoke', async () => {
    const d = stapDir('smoke'),
      png = path.join(d, 'smoke.png'),
      ms = 5 * 60e3;
    const r = await runCmd(exe, [...basis, '--smoke-test=' + png], { ms, env: env('smoke'), cwd: desktop });
    fs.writeFileSync(path.join(d, 'run.log'), r.out);
    const fr = R.beoordeelFrames(
      R.parseFrameStats(r.out),
      (prev.get('frametijd:smoke') || {}).extra && prev.get('frametijd:smoke').extra.stats,
    );
    const st = r.timedOut ? 'TIMEOUT' : r.code === 0 && fs.existsSync(png) ? 'PASS' : 'FAIL';
    return [
      R.maakItem(
        'electron',
        'electron:smoke',
        'smoke-run (wegwerpprofiel)',
        st,
        r.secs,
        st === 'PASS' ? '' : `afgesloten met code ${r.code}; ${R.eersteFout(r.out)}`,
      ),
      consoleItem('smoke', r.out, r.secs),
      R.maakItem('electron', 'frametijd:smoke', 'frametijd smoke', fr.status, 0, fr.detail, {
        warn: fr.warn,
        stats: R.parseFrameStats(r.out),
      }),
      ...beeldItems('smoke', d, prevSigs, sigs),
    ];
  });

  // poort zwarte wereld / consolefouten per frame: het spel draait 120 frames; een lege of niet getekende wereld,
  // NaN-meshes of een fout in meerdere frames laat de fase falen (scripts/perf/wereldpoort.js)
  wacht('wereldpoort', async () => {
    const d = stapDir('wereldpoort'),
      ms = 8 * 60e3;
    const r = await runCmd(
      exe,
      [
        ...basis,
        '--smoke-test=' + path.join(d, 'wereldpoort.png'),
        '--perf-script=' + path.join(ROOT, 'scripts', 'perf', 'wereldpoort.js'),
      ],
      { ms, env: env('wereldpoort'), cwd: desktop },
    );
    fs.writeFileSync(path.join(d, 'run.log'), r.out);
    const b = r.timedOut
      ? { status: 'TIMEOUT', detail: 'tijdslimiet overschreden' }
      : R.beoordeelWereldpoort(R.parseWereldpoort(r.out));
    return [
      R.maakItem(
        'electron',
        'electron:wereldpoort',
        'poort zwarte wereld en fouten per frame',
        b.status,
        r.secs,
        b.detail,
      ),
      consoleItem('wereldpoort', r.out, 0),
      ...beeldItems('wereldpoort', d, prevSigs, sigs),
    ];
  });

  later('verhaaltest', async () => {
    // #735/#747: de verhaaltest speelt nu het hele verhaal met alle stemmen en de zwaardere
    // wereldcontroles; 20 min was te krap (timeout zonder uitslag), 35 min geeft marge.
    const d = stapDir('verhaaltest'),
      ms = 45 * 60e3;
    const r = await runCmd(exe, [...basis, '--story-test=' + d], {
      ms,
      env: { ...env('verhaal'), GDE_STORY_TIMEOUT_MIN: '42' },
      cwd: desktop,
    });
    fs.writeFileSync(path.join(d, 'run.log'), r.out);
    const p = R.parseStoryLog(r.out);
    const ok = !r.timedOut && p.gehaald && p.result === 'PASS' && !p.nanWaarschuwingen && !p.timeout;
    const detail = r.timedOut
      ? 'tijdslimiet overschreden'
      : p.timeout
        ? 'de verhaaltest meldde zelf een timeout'
        : !p.gehaald
          ? 'geen uitslag gevonden in de uitvoer: ' + R.eersteFout(r.out)
          : `${p.result}: ${p.steps} stappen, ${p.failedChecks} mislukte checks, ${p.nanWaarschuwingen} NaN-waarschuwingen\n` +
            p.fails.slice(0, 8).join('\n');
    return [
      R.maakItem(
        'electron',
        'electron:verhaaltest',
        'Electron-verhaaltest (--story-test)',
        r.timedOut ? 'TIMEOUT' : ok ? 'PASS' : 'FAIL',
        r.secs,
        ok ? `${p.steps} stappen` : detail,
      ),
      R.maakItem(
        'electron',
        'nan-geometrie:verhaaltest',
        'NaN-waarschuwingen in geometrie',
        p.nanWaarschuwingen ? 'FAIL' : 'PASS',
        0,
        p.nanWaarschuwingen ? `${p.nanWaarschuwingen} computeBoundingSphere-waarschuwingen` : '',
      ),
      consoleItem('verhaaltest', r.out, r.secs),
      ...beeldItems('verhaaltest', d, prevSigs, sigs),
    ];
  });

  wacht('geocheck', async () => {
    const d = stapDir('geocheck'),
      ms = 10 * 60e3;
    const r = await runCmd(
      exe,
      [
        ...basis,
        '--smoke-test=' + path.join(d, 'geocheck.png'),
        '--perf-script=' + path.join(ROOT, 'scripts', 'perf', 'geocheck.js'),
      ],
      { ms, env: env('geocheck'), cwd: desktop },
    );
    fs.writeFileSync(path.join(d, 'run.log'), r.out);
    const ok = !r.timedOut && /"ok":\s*true/.test(r.out);
    return [
      R.maakItem(
        'electron',
        'electron:geocheck',
        'geometrie-worker byte voor byte (geocheck)',
        r.timedOut ? 'TIMEOUT' : ok ? 'PASS' : 'FAIL',
        r.secs,
        ok ? '' : R.eersteFout(r.out),
      ),
      consoleItem('geocheck', r.out, 0),
    ];
  });

  const botSweep = (naam, mode) =>
    stap(naam, async () => {
      // missies: de bot speelt eerlijk en wandelt overal heen; op 27-10 had hij met 60 minuten precies
      // zijn zeven stappen af en stond hij 3,6 m van het laatste doel. Tachtig minuten geeft marge voor de
      // 36 keer dat hij even vastloopt (#387, #515).
      const d = stapDir(naam),
        ms = (mode === 'missions' ? 105 : 45) * 60e3;
      const r = await runCmd(
        process.execPath,
        [
          'scripts/bot/run.mjs',
          `--mode=${mode}`,
          `--out=${d}`,
          '--force',
          ...(mode === 'missions' ? ['--max-wall=4800', '--max-game=5400', '--speed=2'] : []),
        ],
        { ms, env: env(naam) },
      );
      log(
        `DIAG bot ${naam}: code ${r.code}, ${r.secs}s, ${r.out.length} tekens, eerste regel: ${(r.out.split(/\r?\n/)[0] || '(leeg)').slice(0, 120)}`,
      );
      fs.writeFileSync(path.join(d, 'sweep.log'), r.out);
      let analyse = '';
      if (fs.existsSync(path.join(d, 'events.jsonl'))) {
        const a = await runCmd(
          process.execPath,
          ['scripts/bot/analyse.mjs', d, '--base=' + path.join(BASE, 'bot-' + mode)],
          { ms: 5 * 60e3 },
        );
        analyse = tail(a.out, 8);
      }
      const st = r.timedOut ? 'TIMEOUT' : r.code === 0 ? 'PASS' : 'FAIL';
      return [
        R.maakItem(
          'electron',
          'electron:' + naam,
          `spelbot-sweep ${mode}`,
          st,
          r.secs,
          st === 'PASS' ? analyse : `code ${r.code}: ${R.eersteFout(r.out)}\n${analyse}`,
        ),
        consoleItem(naam, r.out, 0),
        ...beeldItems(naam, d, prevSigs, sigs),
      ];
    });
  // een thunk, want deze helpers starten meteen als je ze aanroept; de bots gaan in de serie-reeks
  serieel.push(() => botSweep('bot-missies', 'missions'));
  serieel.push(() => botSweep('bot-minigames', 'minigames'));

  const qa = (naam, script, extra = []) =>
    stap(naam, async () => {
      // qa-features loopt door alle features heen en maakt 250+ schermafbeeldingen; op 27-10 was hij op een
      // lege machine na 45 minuten nog steeds bezig (247 beelden). De rest past ruim binnen 45 minuten (#515).
      const d = stapDir(naam),
        ms = (naam === 'qa-features' ? 100 : 45) * 60e3;
      let r = await runCmd(process.execPath, [script, ...extra, `--out=${d}`], { ms, env: env(naam) });
      let poging = '';
      // het spel startte niet op (te druk, trage wereldlading): één nieuwe poging
      if (
        r.code &&
        !r.timedOut &&
        /"ready":\s*false|plekken: 0\/|checks: 0,/.test(
          r.out + (fs.existsSync(path.join(d, 'run.log')) ? fs.readFileSync(path.join(d, 'run.log'), 'utf8') : ''),
        )
      ) {
        log(`${naam}: spel startte niet op, nieuwe poging`);
        r = await runCmd(process.execPath, [script, ...extra, `--out=${d}`, '--settle=20000'], { ms, env: env(naam) });
        poging = ' (na tweede poging)';
      }
      fs.writeFileSync(path.join(d, 'sweep.log'), r.out);
      const st = r.timedOut ? 'TIMEOUT' : r.code === 0 ? 'PASS' : 'FAIL';
      return [
        R.maakItem(
          'electron',
          'electron:' + naam,
          naam,
          st,
          r.secs,
          st === 'PASS' ? poging.trim() : `code ${r.code}${poging}: ${split(tail(r.out, 3)).join(' | ')}`,
        ),
        consoleItem(naam, r.out, 0),
        ...beeldItems(naam, d, prevSigs, sigs),
      ];
    });
  // qa-features duurt het langst (honderd minuten): die begint meteen, zodat de korte stappen ernaast
  // kunnen wegwerken. Twee tegelijk: drie gaf te veel drukte op de machine (#515).
  baan.unshift(() => qa('qa-features', 'scripts/qa/feature_smoke.mjs'));
  baan.push(() => qa('qa-provincie-1', 'scripts/qa/province_shots.mjs', ['--ronde=1']));
  baan.push(() => qa('qa-provincie-2', 'scripts/qa/province_shots.mjs', ['--ronde=2']));
  baan.push(() => qa('qa-visueel', 'scripts/qa/visual_issues.mjs'));
  baan.push(() => qa('ui-shots', 'scripts/ui_shots.mjs'));
  // Eerst de tijdgevoelige stappen alleen, dan de rest met twee tegelijk.
  for (const s of serieel) await s();
  await pool(baan, 2);
  // De coöp-testbank komt hierna: die heeft twee sloten tegelijk nodig en kan dus niet met de rest mee.
  if (fs.existsSync(path.join(ROOT, 'scripts', 'coop', 'testbank.mjs'))) {
    await stap(
      'coop',
      async () => {
        // de testbank neemt zelf twee sloten en wacht daarop tot 90 min als andere sessies ze bezet houden: de limiet is 20 min testen plus die wachttijd
        const d = stapDir('coop'),
          ms = (20 + 90) * 60e3;
        const r = await runCmd(
          process.execPath,
          [
            'scripts/coop/testbank.mjs',
            '--stage=' + path.join(desktop, 'build', 'game'),
            '--duration=20',
            '--out=' + d,
          ],
          { ms, env: env('coop') },
        );
        fs.writeFileSync(path.join(d, 'sweep.log'), r.out);
        const st = r.timedOut ? 'TIMEOUT' : r.code === 0 ? 'PASS' : 'FAIL';
        return [
          R.maakItem(
            'electron',
            'electron:coop',
            'coöp-testbank (host en gast)',
            st,
            r.secs,
            st === 'PASS' ? '' : `code ${r.code}: ${split(tail(r.out, 4)).join(' | ')}`,
          ),
          consoleItem('coop', r.out, 0),
        ];
      },
      { eigenSlots: true },
    );
  }

  for (const p of profielen) fs.rmSync(path.join(os.tmpdir(), p), { recursive: true, force: true });
  return { items, sigs };
}

// ---------------------------------------------------------------- issues

function ghPad() {
  if (process.env.GH) return process.env.GH;
  const w = 'C:\\Program Files\\GitHub CLI\\gh.exe';
  return process.platform === 'win32' && fs.existsSync(w) ? w : 'gh';
}

function issuesAfhandelen(report, staat) {
  const concepten = R.issueConcepten(report, staat.issues || {});
  const maken = flag('create');
  const o = [`# Issue-concepten (${maken ? 'aanmaken' : 'droge run, niets aangemaakt'})`, ''];
  if (!concepten.length) o.push('Geen nieuwe fouten zonder issue.');
  const gh = ghPad();
  let labels = null;
  if (maken && concepten.length) {
    const r = spawnSync(gh, ['label', 'list', '--json', 'name', '--limit', '200'], { encoding: 'utf8' });
    try {
      labels = new Set(JSON.parse(r.stdout).map((l) => l.name));
    } catch {
      labels = null;
    }
  }
  staat.issues = staat.issues || {};
  for (const c of concepten) {
    o.push(`## ${c.titel}`, '', `Afdruk \`${c.fp}\`. Labels: ${c.labels.join(', ')}`, '', c.body, '');
    if (!maken) continue;
    const zoek = spawnSync(
      gh,
      ['issue', 'list', '--state', 'all', '--search', `testall-afdruk: ${c.fp}`, '--json', 'number', '--limit', '1'],
      { encoding: 'utf8' },
    );
    let bestaand = null;
    try {
      bestaand = (JSON.parse(zoek.stdout)[0] || {}).number || null;
    } catch {
      /* gh niet beschikbaar */
    }
    if (bestaand) {
      staat.issues[c.fp] = bestaand;
      o.push(`> bestaat al als #${bestaand}, niet opnieuw aangemaakt`, '');
      continue;
    }
    const lab = c.labels.filter((l) => !labels || labels.has(l));
    const r = spawnSync(
      gh,
      ['issue', 'create', '--title', c.titel, '--body', c.body, ...lab.flatMap((l) => ['--label', l])],
      { encoding: 'utf8' },
    );
    const m = /\/issues\/(\d+)/.exec(r.stdout || '');
    if (r.status === 0 && m) {
      staat.issues[c.fp] = Number(m[1]);
      o.push(`> aangemaakt: #${m[1]}`, '');
    } else o.push(`> aanmaken mislukt: ${tail(r.stderr || r.stdout, 3)}`, '');
  }
  fs.writeFileSync(path.join(RUN, 'issues-concept.md'), o.join('\n'));
  return concepten.length;
}

// ---------------------------------------------------------------- main

async function main() {
  // --issues-van=<runmap>: issue-concepten (of met --create: issues) uit een eerder rapport.json
  if (opt('issues-van')) {
    fs.mkdirSync(RUN, { recursive: true });
    const oud = JSON.parse(fs.readFileSync(path.join(path.resolve(opt('issues-van')), 'rapport.json'), 'utf8'));
    let st = {};
    try {
      st = JSON.parse(fs.readFileSync(path.join(BASE, 'state.json'), 'utf8'));
    } catch {
      /* nog geen staat */
    }
    const n = issuesAfhandelen(oud, st);
    fs.writeFileSync(path.join(BASE, 'state.json'), JSON.stringify(st));
    log(`Issue-concepten: ${n}; zie ${path.join(RUN, 'issues-concept.md')}`);
    return 0;
  }
  if (flag('list')) {
    log(
      'licht: module-check, import_check, voice_coverage, text_audit, dode-code, alle scripts/*_test.mjs\nzwaar: ' +
        ZWAAR.map((z) => z[0]).join(', ') +
        '\nelectron: smoke, verhaaltest, geocheck, bot-missies, bot-minigames, qa-provincie-1, qa-provincie-2, qa-features, qa-visueel, ui-shots',
    );
    return 0;
  }
  const fasen = FASE === 'alles' ? R.FASEN : FASE.split(',').filter((f) => R.FASEN.includes(f));
  if (!fasen.length) {
    console.error('Onbekende fase: ' + FASE + ' (kies licht, zwaar, electron of alles)');
    return 2;
  }
  fs.mkdirSync(RUN, { recursive: true });
  if (flag('stage')) log('stage: ' + (await stageWereld()));
  const stateFile = path.join(BASE, 'state.json');
  let staat = {};
  try {
    staat = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  } catch {
    /* eerste run */
  }
  const t0 = Date.now();
  const report = { stamp: STAMP, gestart: new Date().toISOString(), fases: {} };
  for (const f of fasen) {
    const prevFase = staat.fases && staat.fases[f];
    const prev = new Map(((prevFase && prevFase.items) || []).map((i) => [i.id, i]));
    log(`\n== fase ${f}${prevFase ? ` (vorige run ${prevFase.stamp})` : ' (geen vorige run)'}`);
    const f0 = Date.now();
    let items,
      extra = {};
    try {
      if (f === 'licht') items = await faseLicht(prev);
      else if (f === 'zwaar') items = await faseZwaar();
      else {
        const e = await faseElectron(prev, staat);
        items = e.items;
        extra = { sigs: e.sigs };
      }
    } catch (e) {
      items = [R.maakItem(f, 'fase:' + f, 'fase ' + f, 'FAIL', 0, 'de fase crashte: ' + ((e && e.stack) || e))];
    }
    // #570: een gefaald item meteen met zijn echte foutregels in de console (en niet pas in het
    // rapport): wie in de terminal of de CI-log meekijkt, moet de FAIL-regel uit de testuitvoer zien.
    const fouten = items.filter((i) => R.isFout(i.status));
    for (const it of fouten.slice(0, 15)) {
      log(`\n${it.status.padEnd(7)} ${it.id}`);
      for (const regel of split(it.detail).slice(0, 12)) log('    ' + regel);
    }
    if (fouten.length > 15) log(`    ... en ${fouten.length - 15} meer (zie het rapport)`);
    // een deel-run (--only) vergelijkt alleen wat nu gedraaid is
    const diff = R.diffRuns(
      ONLY ? [...prev.values()].filter((i) => items.some((n) => n.id === i.id)) : [...prev.values()],
      items,
    );
    const secs = (Date.now() - f0) / 1000;
    report.fases[f] = { gedraaid: true, items, secs, diff, vorige: prevFase ? prevFase.stamp : null };
    const deel = { ...report, toon: [f] };
    fs.writeFileSync(path.join(RUN, `fase-${f}.json`), JSON.stringify(deel, null, 1));
    fs.writeFileSync(path.join(RUN, `fase-${f}.md`), R.renderMarkdown(deel));
    // met --only blijven de oude items van andere ids staan, zodat de trend niet leegloopt
    const bewaar = ONLY ? [...items, ...[...prev.values()].filter((i) => !items.some((n) => n.id === i.id))] : items;
    staat = R.werkStaatBij(
      staat,
      f,
      STAMP,
      bewaar,
      extra.sigs
        ? { sigs: { ...((prevFase && prevFase.sigs) || {}), ...extra.sigs } }
        : prevFase && prevFase.sigs
          ? { sigs: prevFase.sigs }
          : {},
    );
  }
  report.duurSecs = Math.round((Date.now() - t0) / 1000);
  let nieuweIssues = 0;
  if (flag('issues')) nieuweIssues = issuesAfhandelen(report, staat);
  fs.mkdirSync(BASE, { recursive: true });
  fs.writeFileSync(stateFile, JSON.stringify(staat));
  const md = R.renderMarkdown(report);
  fs.writeFileSync(path.join(RUN, 'rapport.json'), JSON.stringify(report, null, 1));
  fs.writeFileSync(path.join(RUN, 'rapport.md'), md);
  fs.writeFileSync(path.join(BASE, 'laatste-rapport.md'), md);
  log(
    '\n' +
      R.samenvatting(report)
        .map((r) => '* ' + r)
        .join('\n'),
  );
  if (flag('issues'))
    log(`* Issue-concepten: ${nieuweIssues}${flag('create') ? '' : ' (droge run, --create maakt ze aan)'}.`);
  log(`\nRapport: ${path.join(RUN, 'rapport.md')}`);
  const code = eindCode(report, fasen, { allowSkip: flag('allow-skip') || flag('partial') });
  if (code === 3)
    log(
      '\nEr is niets gemeten (0 geslaagd of een gevraagde fase zonder geslaagd item). Een bewuste deelrun kan met --allow-skip of --partial.',
    );
  return code;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().then(
    (c) => process.exit(c),
    (e) => {
      console.error('test_all crashte:', (e && e.stack) || e);
      process.exit(2);
    },
  );
}
