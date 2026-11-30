// Visuele kwaliteitsmachine (#1301 beeldregressie, #1302 video-QA eerste 30 minuten); docs/QA-BEELDMACHINE-29-11.md.
//   node scripts/qa/visual_qa.mjs --modus=licht [--only=M01.intro,...] [--strict]       vaste camerapunten van de cutscenes van de eerste 30 minuten
//   node scripts/qa/visual_qa.mjs --modus=vol [--only=N1,N3] [--strict]                  de route in echte tijd (eerste_uur_beeld.mjs), 3 stills per film plus een beeld per regel
//   node scripts/qa/visual_qa.mjs --analyse=<map> --modus=licht|vol                      alleen analyseren wat een eerdere run schreef
// --volledig: drie stills per shot (begin, midden, einde; standaard één per shot, het midden). Opties: --uit=<map> (standaard .scr/visuele-qa/<modus>-<tijd>), --goud-bijwerken (de gouden vingerafdrukken vervangen door deze run;
// stills met een fout komen er nooit in), --bewaar-alles (alle PNG's houden, nodig voor screenshot_scan.mjs), --scherm=1280x720.
// Elke still wordt gekeurd (scripts/qa/visual_qa_lib.mjs), vergeleken met de gouden vingerafdruk (scripts/qa/visual_qa_gold.json) en
// komt als miniatuur op <uit>/index.html. Exitcode: 0 schoon (of zonder --strict), 1 fouten of regressies met --strict, 2 de run zelf mislukte, 3 SKIP (geen game of Electron).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { decodePng, encodePng } from '../lib/pngcheck.mjs';
import { DREMPELS, keurBeeld, fingerprint, vergelijkMetGoud, downscale, popIn } from './visual_qa_lib.mjs';
const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d = '') => { const a = process.argv.find((v) => v === `--${k}` || v.startsWith(`--${k}=`)); return a ? (a.includes('=') ? a.slice(k.length + 3) : true) : d; };
export const GOUD = path.join(HERE, 'visual_qa_gold.json');
export const GOUD_MAP = path.join(HERE, 'visual_qa_gold');

// de scènes van de eerste 30 minuten (zelfde lijst als cutscene_wereld_audit.mjs)
export const EERSTE_30 = ['story-opening-keuken', 'story-opening-verhuisdag', 'M01.intro', 'M01.3', 'M01.5', 'M01.outro', 'M02.intro', 'M02.outro', 'M03.intro', 'M03.2', 'M03.outro', 'M04.intro', 'M04.outro', 'M05.intro', 'M05.outro'];

const modus = String(arg('modus', 'licht'));
const strict = !!arg('strict');
const tijd = new Date().toISOString().replace(/[-:]/g, '').slice(0, 13).replace('T', '-');

/** Leest de regels `[vq-meta] {...}` uit electron.log (blijft werken als de pagina niet klaar kwam). */
function leesMeta(dir) {
  const meta = {};
  const f = path.join(dir, 'electron.log');
  if (fs.existsSync(f)) for (const l of fs.readFileSync(f, 'utf8').split('\n')) { const m = /\[vq-meta\] (\{.*\})\s*$/.exec(l); if (m) try { const o = JSON.parse(m[1]); meta[o.f] = o; } catch { /* ingekort */ } }
  return meta;
}

/** De uitvoer van de pagina: de regel [perf-script] uit electron.log (de runner kapt een lange regel af). */
function leesPagina(uit) {
  const f = path.join(uit, 'electron.log');
  if (fs.existsSync(f)) { const l = fs.readFileSync(f, 'utf8').split(String.fromCharCode(10)).find((q) => q.startsWith('[perf-script] ')); if (l) try { return JSON.parse(l.slice(14)); } catch { /* ingekort */ } }
  return {};
}

async function capLicht(uit) {
  const runner = require('../lib/electronrunner.cjs');
  const game = process.env.GDE_GAME_DIR || path.join(ROOT, 'desktop', 'build', 'game');
  const electron = (() => { try { return runner.findElectron(ROOT); } catch { return null; } })();
  if (!electron || !fs.existsSync(path.join(game, 'index.html'))) { console.log('SKIP visual_qa: geen gestagede game of geen Electron (GDE_GAME_DIR, ELECTRON_EXE)'); process.exit(3); }
  const { wgsToWorld } = await import('../../game/js/rdnew.js');
  await import('../../game/js/cutscenes_h1h3.js');
  const { sceneSpec } = await import('../../game/js/cutscenes_akte1.js');
  const only = String(arg('only', '')).split(',').filter(Boolean);
  const ids = only.length ? only : EERSTE_30;
  const items = ids.map((id) => {
    let pl = null; try { pl = sceneSpec(id).place; } catch { /* geen plek: de vaste */ }
    if (pl && Array.isArray(pl.at)) { const [x, y] = wgsToWorld(pl.at[0], pl.at[1]); return { id, spot: { x, y, a: (pl.facing || 0) * Math.PI / 180 } }; }
    return { id, spot: { x: 200.8, y: 45.4, a: 0.3 } };
  });
  const { profile, tmp } = runner.prepareRunDir(uit);
  const script = path.join(uit, '_page.js');
  fs.writeFileSync(script, `window.__vq = ${JSON.stringify({ items, clock: 14, dichtheid: arg('volledig') ? 'volledig' : 'shot' })};\n` + fs.readFileSync(path.join(HERE, 'visual_qa.page.js'), 'utf8'));
  const env = runner.electronEnv({ profile, tmp, gameDir: game, extra: { GDE_NO_THROTTLE: '1' } });
  const res = await runner.runElectron({ electron, cwd: path.join(ROOT, 'desktop'), env, out: uit, slot: { label: 'visuele-qa', waitMin: 20, maxOthers: 1, pollMs: 2000 }, timeoutMin: 25,
    args: ['.', '--windowed', '--stil', '--force-device-scale-factor=1', `--window-size=${/^\d{3,4}x\d{3,4}$/.test(String(arg('scherm', ''))) ? arg('scherm') : '1280x720'}`, `--smoke-test=${path.join(uit, 'shots.png')}`, `--perf-script=${script}`] });
  runner.removeProfile(profile);
  let pagina = leesPagina(uit);
  if (!pagina.scenes) try { pagina = JSON.parse(res.perfScript || '{}'); } catch { /* alleen de meta-regels */ }
  fs.writeFileSync(path.join(uit, 'pagina.json'), JSON.stringify({ code: res.code, scenes: pagina.scenes || null, fouten: pagina.fouten || null, stills: pagina.stills || null }));
  return { code: res.code, scenes: pagina.scenes || {}, fouten: pagina.fouten || [], stills: pagina.stills || [] };
}

function capVol(uit) {
  const args = [path.join(HERE, 'eerste_uur_beeld.mjs'), `--out=${uit}`, `--max=${arg('max', 8)}`];
  if (arg('only')) args.push(`--only=${arg('only')}`);
  if (arg('scherm')) args.push(`--scherm=${arg('scherm')}`);
  const r = spawnSync(process.execPath, args, { stdio: 'inherit', cwd: ROOT });
  return { code: r.status };
}

/** Beeld voor beeld keuren, vergelijken met goud en een miniatuur schrijven. */
export function analyseer(uit, soort, meta, opties = {}) {
  const gold = fs.existsSync(GOUD) ? JSON.parse(fs.readFileSync(GOUD, 'utf8')) : { punten: {} };
  const files = fs.readdirSync(uit).filter((f) => /^shots-.+\.png$/.test(f) && !/^shots-?\.png$/.test(f)).sort();
  fs.mkdirSync(path.join(uit, 'thumbs'), { recursive: true });
  const rijen = [];
  for (const file of files) {
    const naam = file.replace(/^shots-/, '').replace(/\.png$/, '');
    const m = meta[naam] || {};
    let img;
    try { img = decodePng(fs.readFileSync(path.join(uit, file))); } catch (e) { rijen.push({ naam, file, bevindingen: [{ soort: 'onleesbaar', ernst: 'fout', tekst: String(e.message) }] }); continue; }
    const k = keurBeeld(img, m);
    const fp = fingerprint(img);
    const key = soort + ':' + naam;
    const g = gold.punten[key];
    const reg = g ? vergelijkMetGoud(g, fp) : null;
    if (reg && reg.afwijkt) k.bevindingen.push({ soort: 'regressie', ernst: 'regressie', tekst: `wijkt af van het gouden beeld: handtekening ${(reg.sigDiff * 100).toFixed(1)}% (drempel ${(DREMPELS.regressieSig * 100).toFixed(1)}%), hash ${reg.hamming}/64 bits (drempel ${DREMPELS.regressieHash})`, sigDiff: reg.sigDiff, hamming: reg.hamming });
    const th = downscale(img, 320);
    fs.writeFileSync(path.join(uit, 'thumbs', naam + '.png'), encodePng(th.w, th.h, th.rgba));
    rijen.push({ naam, file, key, scene: m.scene || m.step || naam.split('-')[0], kind: m.kind || null, shot: m.shot ?? null, t: m.t ?? null, stats: k.stats, bevindingen: k.bevindingen, fp, nieuw: !g, regressie: reg, cam: m.cam || null });
  }
  // pop-in per shot (alleen in de licht-modus: begin tegen einde met een stilstaande camera)
  const perShot = new Map();
  for (const r of rijen) if (r.kind && r.scene != null && r.shot != null) { const k = r.scene + '#' + r.shot; (perShot.get(k) || perShot.set(k, {}).get(k))[r.kind] = r; }
  for (const s of perShot.values()) {
    if (!s.begin || !s.einde) continue;
    const p = popIn(s.begin.fp, s.einde.fp, s.begin.cam, s.einde.cam);
    if (p) s.einde.bevindingen.push(p);
  }
  if (opties.goudBijwerken) {
    const punten = {};
    for (const r of rijen) if (r.key && r.fp && !r.bevindingen.some((b) => b.ernst === 'fout')) punten[r.key] = r.fp;
    const nieuw = { versie: 1, scherm: opties.scherm || null, gemaakt: new Date().toISOString().slice(0, 10), drempels: { sig: DREMPELS.regressieSig, hash: DREMPELS.regressieHash }, punten: { ...(opties.behoud ? gold.punten : {}), ...punten } };
    fs.writeFileSync(GOUD, JSON.stringify(nieuw));
    fs.mkdirSync(GOUD_MAP, { recursive: true });
    for (const r of rijen) if (r.key && punten[r.key]) { const t = path.join(uit, 'thumbs', r.naam + '.png'); const im = decodePng(fs.readFileSync(t)); const kl = downscale(im, 64); fs.writeFileSync(path.join(GOUD_MAP, r.key.replace(/[^\w.-]/g, '_') + '.png'), encodePng(kl.w, kl.h, kl.rgba)); }
  }
  // schone beelden hoeven niet bewaard te blijven: alleen wat een mens of Haiku moet zien
  if (!opties.bewaarAlles) for (const r of rijen) if (!r.bevindingen.length && r.file) try { fs.rmSync(path.join(uit, r.file)); r.file = null; } catch { /* in gebruik */ }
  return rijen;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function schrijfIndex(uit, rijen, kop) {
  const per = new Map();
  for (const r of rijen) { const k = r.scene || '?'; if (!per.has(k)) per.set(k, []); per.get(k).push(r); }
  const kleur = { fout: '#c0392b', regressie: '#8e44ad', 'let-op': '#d68910' };
  let h = `<!doctype html><meta charset="utf-8"><title>Visuele QA</title><style>body{font:14px system-ui;background:#1b1b1f;color:#eee;margin:16px}h2{margin:24px 0 6px}.g{display:flex;flex-wrap:wrap;gap:8px}.c{width:320px;background:#26262b;padding:4px;border-radius:4px}.c img{width:320px;display:block}.b{font-size:12px;margin:2px 0;padding:1px 4px;border-radius:3px;color:#fff}small{color:#9a9aa5}a{color:#8cf}</style><h1>${esc(kop)}</h1>`;
  const aantal = { fout: 0, regressie: 0, 'let-op': 0 };
  for (const r of rijen) for (const b of r.bevindingen) aantal[b.ernst]++;
  h += `<p>${rijen.length} stills: ${aantal.fout} fouten, ${aantal.regressie} regressies, ${aantal['let-op']} let-op; ${rijen.filter((r) => r.nieuw).length} zonder gouden beeld.</p>`;
  for (const [sc, rs] of per) {
    const bad = rs.filter((r) => r.bevindingen.length).length;
    h += `<h2>${esc(sc)} <small>${rs.length} stills, ${bad} met bevinding</small></h2><div class="g">`;
    for (const r of rs) {
      h += `<div class="c"><a href="${r.file ? esc(r.file) : 'thumbs/' + esc(r.naam) + '.png'}"><img src="thumbs/${esc(r.naam)}.png" loading="lazy"></a><small>${esc(r.naam)}${r.t != null ? ' t=' + r.t : ''}${r.stats ? ' gem ' + r.stats.mean : ''}</small>`;
      for (const b of r.bevindingen) h += `<div class="b" style="background:${kleur[b.ernst] || '#555'}">${esc(b.soort)}: ${esc(b.tekst)}</div>`;
      h += '</div>';
    }
    h += '</div>';
  }
  fs.writeFileSync(path.join(uit, 'index.html'), h);
}

/** Haiku als tweede paar ogen (scripts/ai/screenshot_scan.mjs): alleen de bewaarde originelen, via een map met koppelingen (de miniaturen blijven erbuiten). --scan=droog telt alleen. */
function haikuScan(uit, rijen) {
  const map = path.join(uit, 'scan');
  fs.rmSync(map, { recursive: true, force: true });
  fs.mkdirSync(map);
  let n = 0;
  for (const r of rijen) if (r.file && fs.existsSync(path.join(uit, r.file))) { try { fs.linkSync(path.join(uit, r.file), path.join(map, r.file)); } catch { fs.copyFileSync(path.join(uit, r.file), path.join(map, r.file)); } n++; }
  console.log(`Haiku-scan van ${n} beelden (${arg('scan') === 'droog' ? 'droog' : 'echt'})`);
  const a = [path.join(ROOT, 'scripts', 'ai', 'screenshot_scan.mjs'), map, `--out=${path.join(uit, 'haiku.html')}`];
  if (arg('scan') === 'droog') a.push('--dry');
  const r = spawnSync(process.execPath, a, { stdio: 'inherit', cwd: ROOT });
  if (r.status) console.log('Haiku-scan: exit ' + r.status + ' (geen sleutel of geen verbinding: de rest van de machine werkt zonder)');
}

// ------------------------------------------------------------------ hoofdprogramma
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const analyseMap = arg('analyse');
  const uit = path.resolve(String(analyseMap || arg('uit', path.join(ROOT, '.scr', 'visuele-qa', `${modus}-${tijd}`))));
  fs.mkdirSync(uit, { recursive: true });
  let run = { code: 0, scenes: {}, fouten: [] };
  if (!analyseMap) run = modus === 'vol' ? capVol(uit) : await capLicht(uit);
  let meta = {};
  if (analyseMap && modus === 'licht') run.scenes = {};
  if (modus === 'licht') {
    meta = leesMeta(uit);
    const pg = run.stills && run.stills.length ? run : leesPagina(uit);
    for (const o of (pg.stills || [])) meta[o.f] = o;
    if (!Object.keys(run.scenes || {}).length) run.scenes = pg.scenes || {};
  } else {
    const j = path.join(uit, 'eerste_uur_beeld.json');
    if (fs.existsSync(j)) for (const [id, S] of Object.entries(JSON.parse(fs.readFileSync(j, 'utf8')).stappen || {})) for (const b of S.beelden || []) meta[b.f] = { ...b, scene: id };
  }
  const rijen = analyseer(uit, modus, meta, { goudBijwerken: !!arg('goud-bijwerken'), behoud: !!arg('only') || !!arg('goud-behoud'), bewaarAlles: !!arg('bewaar-alles'), scherm: arg('scherm', modus === 'licht' ? '1280x720' : '1600x900') });
  const fouten = rijen.flatMap((r) => r.bevindingen.filter((b) => b.ernst === 'fout').map((b) => ({ naam: r.naam, ...b })));
  const regr = rijen.flatMap((r) => r.bevindingen.filter((b) => b.ernst === 'regressie').map((b) => ({ naam: r.naam, ...b })));
  const letop = rijen.flatMap((r) => r.bevindingen.filter((b) => b.ernst === 'let-op').map((b) => ({ naam: r.naam, ...b })));
  const scenesZonder = Object.entries(run.scenes || {}).filter(([, s]) => s.fout).map(([id, s]) => `${id}: ${s.fout}`);
  fs.writeFileSync(path.join(uit, 'bevindingen.json'), JSON.stringify({ modus, stills: rijen.length, fouten, regressies: regr, letOp: letop, scenesZonder, paginaFouten: run.fouten, rijen: rijen.map(({ fp, ...r }) => r) }, null, 1));
  schrijfIndex(uit, rijen, `Visuele QA ${modus} ${tijd}`);
  if (arg('scan')) haikuScan(uit, rijen);
  console.log(`visual_qa ${modus}: ${rijen.length} stills, ${fouten.length} fouten, ${regr.length} regressies, ${letop.length} let-op, ${scenesZonder.length} scènes niet gebouwd; ${path.join(uit, 'index.html')}`);
  for (const f of fouten) console.log('  FOUT ' + f.naam + ' ' + f.soort + ': ' + f.tekst);
  for (const f of regr.slice(0, 20)) console.log('  REGRESSIE ' + f.naam + ': ' + f.tekst);
  for (const s of scenesZonder) console.log('  SCENE ' + s);
  if (!analyseMap && (run.code !== 0 && run.code != null) && !rijen.length) { console.log('de run zelf is mislukt (exit ' + run.code + ')'); process.exit(2); }
  if (!rijen.length) { console.log('geen enkele still gemaakt: de machine draaide niet'); process.exit(2); }
  process.exit(strict && (fouten.length || regr.length) ? 1 : 0);
}
