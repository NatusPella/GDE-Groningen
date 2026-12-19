// Audit "gebouwd maar niet gebruikt" (v077-u, docs/ONGEBRUIKT-19-12.md). Pure node, geen netwerk.
//   node scripts/ongebruikt_audit.mjs            samenvatting
//   node scripts/ongebruikt_audit.mjs --list     ook alle namen
//   node scripts/ongebruikt_audit.mjs --json=<pad>
//   node scripts/ongebruikt_audit.mjs --check    faalt als iets erbij kwam t.o.v. scripts/ongebruikt_baseline.json
//   node scripts/ongebruikt_audit.mjs --write    schrijft de baseline (alleen kleiner maken!)
// Zeven vragen:
//  a) modules in game/js (en submappen) die vanaf geen echte ingang bereikbaar zijn (alleen tests/scripts importeren ze)
//  b) exports die buiten het eigen bestand nergens worden gebruikt door bereikbare code (met aantal 'alleen tests')
//  c) FLAGS in devflags.js zonder lezer, en ?perfoff=-namen zonder perfOff()-aanroep
//  d) databestanden (game/data, game/*.json, game/storydata) die niemand noemt
//  e) instellingen (BASE_DEFAULTS in settings.js) die nergens anders voorkomen
//  f) CSS-klassen die in geen js/html voorkomen (alleen rapport); TTS: zie scripts/audio_unused.mjs
// Een ingang is: game/index.html, desktop/*.js, web/*.js en wat die laden (statisch, import('..'), new URL('..', import.meta.url)).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SKIP = new Set(['node_modules', 'vendor-cache', '.git', 'world', 'build', 'dist', 'out', '.claude', '.scr']);
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
const esc = (s) => s.replace(/[\\^$.*+?()[\]{}|-]/g, '\\$&');

function walk(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, exts, out);
    else if (exts.test(e.name)) out.push(p);
  }
  return out;
}

export function analyseer(root) {
  root = path.resolve(root);
  const R = (...p) => path.join(root, ...p);
  const rel = (p) => path.relative(root, p).split(path.sep).join('/');
  const CODE = /\.(js|mjs|cjs|html)$/;
  const gameFiles = walk(R('game'), CODE);
  const spelFiles = [...gameFiles, ...walk(R('desktop'), CODE), ...walk(R('web'), CODE)];
  const toolFiles = walk(R('scripts'), CODE);
  const src = new Map();
  for (const f of [...spelFiles, ...toolFiles]) src.set(f, fs.readFileSync(f, 'utf8'));
  const isTool = (f) => rel(f).startsWith('scripts/');
  const JS = R('game', 'js') + path.sep;
  const modules = gameFiles.filter((f) => f.startsWith(JS) && /\.m?js$/.test(f));
  const modSet = new Set(modules);

  // --- importgraaf: edges[consumer] = Set(doel); uses[doel] = Map(consumer -> Set(namen) | '*')
  const edges = new Map(), uses = new Map(modules.map((m) => [m, new Map()]));
  const note = (consumer, target, names) => {
    if (target === consumer) return;
    if (!edges.has(consumer)) edges.set(consumer, new Set());
    edges.get(consumer).add(target);
    const u = uses.get(target); if (!u) return;
    const cur = u.get(consumer);
    if (names === '*' || cur === '*') u.set(consumer, '*'); else u.set(consumer, new Set([...(cur || []), ...names]));
  };
  const resolve = (from, spec) => (spec.startsWith('.') ? path.resolve(path.dirname(from), spec.replace(/[?#].*$/, '')) : null);
  const nameList = (s) => s.split(',').map((p) => p.trim().split(/\s+as\s+/)[0].trim()).filter(Boolean);
  const dynamisch = []; // import() met een niet-letterlijk pad: onzeker
  for (const [file, raw] of src) {
    const code = file.endsWith('.html') ? raw : strip(raw);
    let m;
    const reImp = /\bimport\s+(?:([\w$]+)\s*,?\s*)?(?:\*\s*as\s+([\w$]+)|\{([^}]*)\})?\s*(?:from\s*)?['"]([^'"]+)['"]/g;
    while ((m = reImp.exec(code))) {
      const t = resolve(file, m[4]); if (!t) continue;
      if (m[2]) note(file, t, '*');
      else { const n = new Set(); if (m[1]) n.add('default'); if (m[3]) nameList(m[3]).forEach((x) => n.add(x)); note(file, t, n); }
    }
    const reExp = /\bexport\s+(?:\*(?:\s*as\s+[\w$]+)?|\{([^}]*)\})\s*from\s*['"]([^'"]+)['"]/g;
    while ((m = reExp.exec(code))) { const t = resolve(file, m[2]); if (t) note(file, t, m[1] ? new Set(nameList(m[1])) : '*'); }
    const reDyn = /\bimport\s*\(\s*['"`]([^'"`]+)['"`]\s*\)/g;
    while ((m = reDyn.exec(code))) { const t = resolve(file, m[1]); if (t) note(file, t, '*'); }
    const reDynX = /\bimport\s*\(\s*(?!['"`]\s*[^'"`]+['"`]\s*\))[^)]+\)/g;
    while ((m = reDynX.exec(code))) if (!isTool(file)) dynamisch.push(rel(file));
    const reUrl = /new\s+URL\(\s*['"]([^'"]+\.m?js)['"]\s*,\s*import\.meta\.url/g;
    while ((m = reUrl.exec(code))) { const t = resolve(file, m[1]); if (t) note(file, t, '*'); }
    const reImp2 = /\bimp\(\s*['"]([^'"]+)['"]/g; // testhulp: imp('game/js/x.js')
    while ((m = reImp2.exec(code))) {
      let spec = m[1]; if (!/\.m?js$/.test(spec)) spec += '.js';
      note(file, spec.startsWith('game/') ? R(spec) : R('game', 'js', spec), '*');
    }
    const reUrl2 = /(?<!\b(?:from|import)\s*)(['"`])((?:\.\.?\/)*game\/js\/[\w\/.-]+\.m?js)\1/g; // scripts die een pad als tekst laden
    if (isTool(file)) while ((m = reUrl2.exec(code))) note(file, R(m[2].replace(/^(\.\.?\/)+/, '')), '*');
    if (file.endsWith('.html')) {
      const reS = /<script[^>]*\ssrc=["']([^"']+)["']/g;
      while ((m = reS.exec(code))) note(file, path.resolve(path.dirname(file), m[1]), '*');
    }
  }

  // --- ingangen en bereikbaarheid (alleen spel-code telt als pad)
  const entries = [R('game', 'index.html'), R('game', 'cutpreview.html'), R('game', 'ds-galerij.html'),
    ...spelFiles.filter((f) => /^(desktop|web)\//.test(rel(f)) && /\.m?js$/.test(f))];
  const reach = new Set();
  const todo = entries.filter((e) => src.has(e));
  while (todo.length) {
    const f = todo.pop(); if (reach.has(f)) continue;
    reach.add(f);
    for (const t of edges.get(f) || []) if (!isTool(t)) todo.push(t);
  }
  // game/index.html zelf telt als het spel; cutpreview en galerij zijn ontwikkelpagina's (aparte lijst)
  const devPages = new Set([R('game', 'cutpreview.html'), R('game', 'ds-galerij.html')]);
  const reachSpel = new Set();
  { const t2 = [R('game', 'index.html'), ...entries.filter((e) => !devPages.has(e) && !/game\/index/.test(rel(e)))].filter((e) => src.has(e));
    while (t2.length) { const f = t2.pop(); if (reachSpel.has(f)) continue; reachSpel.add(f); for (const t of edges.get(f) || []) if (!isTool(t)) t2.push(t); } }

  const a = { onbereikbaar: [] };
  for (const m of modules) {
    if (reachSpel.has(m)) continue;
    const gebruikers = [...uses.get(m).keys()].filter((c) => c !== m);
    const soort = gebruikers.length === 0 ? 'wees' : reach.has(m) ? 'ontwikkelpagina' : gebruikers.every(isTool) ? 'alleen-tests' : 'alleen-niet-bereikbare-modules';
    a.onbereikbaar.push({ file: rel(m), soort, gebruikers: gebruikers.map(rel).sort().slice(0, 4) });
  }

  // --- b) exports
  const exportsOf = (code) => {
    const res = new Set(); let m;
    const re1 = /^\s*export\s+(?:async\s+)?(?:function\s*\*?|class|const|let|var)\s+([\w$]+)/gm;
    while ((m = re1.exec(code))) res.add(m[1]);
    const re2 = /^\s*export\s*\{([^}]*)\}(?!\s*from)/gm;
    while ((m = re2.exec(code))) for (const p of m[1].split(',')) { const n = (p.trim().split(/\s+as\s+/).pop() || '').trim(); if (n) res.add(n); }
    if (/^\s*export\s+default\b/m.test(code)) res.add('default');
    return [...res];
  };
  const b = { modules: 0, exports: 0, ongebruikt: 0, alleenTests: 0, geheel: 0, geheelNamen: [], perModule: [] };
  for (const m of modules) {
    if (!reachSpel.has(m)) continue; // onbereikbare modules staan al onder a
    const code = strip(src.get(m));
    const ex = exportsOf(code); b.exports += ex.length;
    const cons = uses.get(m);
    const ster = [...cons.entries()].some(([c, v]) => v === '*' && c !== m && !isTool(c));
    const spelNamen = new Set(), toolNamen = new Set();
    for (const [c, v] of cons) { if (c === m) continue; if (v === '*') continue; for (const n of v) (isTool(c) ? toolNamen : spelNamen).add(n); }
    const toolSter = [...cons.entries()].some(([c, v]) => v === '*' && isTool(c));
    if (ster) continue;
    const ong = ex.filter((n) => !spelNamen.has(n));
    if (!ong.length) continue;
    const alleenTests = ong.filter((n) => toolSter || toolNamen.has(n));
    const geheel = ong.filter((n) => !alleenTests.includes(n));
    b.ongebruikt += ong.length; b.alleenTests += alleenTests.length; b.modules++; b.geheel += geheel.length;
    b.geheelNamen.push(...geheel.map((n) => rel(m).replace('game/js/', '') + ':' + n));
    b.perModule.push({ file: rel(m), aantal: ong.length, alleenTests: alleenTests.length, geheel, namen: ong });
  }
  b.perModule.sort((x, y) => y.aantal - x.aantal);

  // --- c) vlaggen en perfoff
  const c = { vlaggenZonderLezer: [], perfoffDood: [], perfoffTotaal: 0 };
  const dev = src.get(R('game', 'js', 'devflags.js'));
  if (dev) {
    const blok = (dev.match(/export const FLAGS = Object\.freeze\(\{([\s\S]*?)\n\}\);/) || [])[1] || '';
    const sleutels = [...strip(blok).matchAll(/^\s{2}([a-zA-Z_$][\w$]*)\s*:/gm)].map((x) => x[1]);
    const spelTekst = [...spelFiles].filter((f) => f !== R('game', 'js', 'devflags.js') && /\.m?js$/.test(f)).map((f) => strip(src.get(f))).join('\n');
    const toolTekst = toolFiles.map((f) => src.get(f)).join('\n');
    const toolWoorden = new Set(toolTekst.match(/[\w$]+/g));
    const gelezenVlag = new Set();
    for (const x of spelTekst.matchAll(/FLAGS\s*\.\s*([\w$]+)|FLAGS\s*\[\s*['"]([\w$]+)['"]|\b(?:has|val|get)\(\s*['"]([\w$]+)['"]/g)) gelezenVlag.add(x[1] || x[2] || x[3]);
    for (const x of spelTekst.matchAll(/\{([^{}]*)\}\s*=\s*FLAGS\b/g)) nameList(x[1]).forEach((n) => gelezenVlag.add(n));
    for (const k of sleutels) {
      if (gelezenVlag.has(k)) continue;
      if ((dev.match(new RegExp(`\\b(?:has|val)\\(\\s*['"]${k}['"]`, 'g')) || []).length > 1) continue; // gelezen binnen devflags.js zelf (afgeleide vlag)
      c.vlaggenZonderLezer.push({ vlag: k, inTools: toolWoorden.has(k) });
    }
    const rauw = spelFiles.filter((f) => /\.m?js$/.test(f)).map((f) => src.get(f)).join('\n'); // zonder strip: een /* in een regelcommentaar slokt anders code op
    const gelezen = new Set([...rauw.matchAll(/perfOff\(\s*['"]([\w-]+)['"]/g)].map((x) => x[1]));
    for (const x of rauw.matchAll(/perfoff\s*\.\s*includes\(\s*['"]([\w-]+)['"]/g)) gelezen.add(x[1]);
    c.perfoffTotaal = gelezen.size;
    const genoemd = new Set();
    for (const t of [toolFiles.filter((f) => !/ongebruikt_audit/.test(f)).map((f) => src.get(f)).join('\n'), ...walk(R('docs'), /\.md$/).filter((f) => /PERF|ONTWIKKEL|METING/i.test(f)).map((f) => fs.readFileSync(f, 'utf8'))]) {
      for (const x of t.matchAll(/perfoff=([\w+-]+)/g)) for (const n of x[1].split('+')) if (n) genoemd.add(n);
    }
    c.perfoffDood = [...genoemd].filter((n) => !gelezen.has(n) && /^[a-zà-ÿ]{3,}$/.test(n) && !['vlag', 'naam', 'stap'].includes(n)).sort();
  }

  // --- d) databestanden
  const d = { ongebruikt: [], alleenTools: [], totaal: 0 };
  const datas = [...walk(R('game', 'data'), /\.(json|bin|gdt|csv)$/), ...walk(R('game', 'storydata'), /\.(json|js)$/),
    ...(fs.existsSync(R('game')) ? fs.readdirSync(R('game')).filter((f) => /\.json$/.test(f)).map((f) => R('game', f)) : [])];
  const spelAlles = spelFiles.filter((f) => !datas.includes(f)).map((f) => src.get(f)).join('\n');
  const toolAlles = toolFiles.map((f) => src.get(f)).join('\n');
  d.totaal = datas.length;
  for (const f of datas) {
    const naam = path.basename(f);
    if (spelAlles.includes(naam)) continue;
    const voor = naam.split('.')[0]; // een map-scan met een patroon (/^humor(\.[a-z0-9]+)?\.json$/) laadt een hele reeks bestanden
    if (naam.includes('.') && voor.length >= 4 && (toolAlles.includes('^' + voor) || spelAlles.includes('^' + voor))) { d.alleenTools.push(rel(f)); continue; }
    // module in storydata wordt via import geladen: telt als gebruikt als hij bereikbaar is
    if (modSet.has(f) ? reachSpel.has(f) : false) continue;
    (toolAlles.includes(naam) ? d.alleenTools : d.ongebruikt).push(rel(f));
  }
  // redactionele data (humorpaneel, verhaalbijbel): alleen door docs genoemd, geen spelcode: apart rapporteren, niet als fout
  d.alleenDocs = [];
  if (d.ongebruikt.length) {
    const docTekst = [...walk(R('docs'), /\.md$/), ...walk(R('.specs-fire'), /\.md$/)].map((x) => fs.readFileSync(x, 'utf8')).join('\n');
    d.alleenDocs = d.ongebruikt.filter((x) => docTekst.includes(path.basename(x)));
    d.ongebruikt = d.ongebruikt.filter((x) => !d.alleenDocs.includes(x));
  }

  // --- e) instellingen
  const e = { zonderLezer: [], totaal: 0 };
  const st = src.get(R('game', 'js', 'settings.js'));
  if (st) {
    const blok = (st.match(/const BASE_DEFAULTS = \{([\s\S]*?)\n\};/) || [])[1] || '';
    const sleutels = [...blok.matchAll(/^  ([a-zA-Z_$][\w$]*)\s*:/gm)].map((x) => x[1]);
    e.totaal = sleutels.length;
    const ander = modules.filter((f) => !/\/settings(rules)?\.js$/.test(f.split(path.sep).join('/'))).map((f) => strip(src.get(f))).join('\n')
      + '\n' + spelFiles.filter((f) => !modSet.has(f)).map((f) => src.get(f)).join('\n');
    const woorden = new Set(ander.match(/[\w$]+/g));
    for (const k of sleutels) if (!woorden.has(k)) e.zonderLezer.push(k);
  }

  // --- f) css-klassen (rapport)
  const f = { css: 0, klassenOngebruikt: [] };
  const cssFiles = walk(R('game'), /\.css$/);
  const tekstAlles = spelFiles.map((x) => src.get(x)).join('\n');
  const gezien = new Set();
  const tokens = new Set(tekstAlles.match(/[\w-]+/g)), prefixen = new Set();
  for (const t of tokens) { let i = t.indexOf('-'); while (i > 0) { prefixen.add(t.slice(0, i)); i = t.indexOf('-', i + 1); } }

  for (const cf of cssFiles) {
    f.css++;
    const css = fs.readFileSync(cf, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{[^{}]*\}/g, '{}');
    for (const m of css.matchAll(/\.([a-zA-Z_][\w-]*)/g)) {
      const k = m[1]; if (gezien.has(k)) continue; gezien.add(k);
      if (!tokens.has(k)) {
        // gebouwde namen (prefix + variabel): de klasse zonder laatste deel komt met een streepje voor in js
        const stam = k.replace(/[-_][\w-]*$/, '');
        if (stam.length >= 4 && prefixen.has(stam)) continue;
        f.klassenOngebruikt.push(k);
      }
    }
  }
  return { modules: modules.length, bereikbaar: reachSpel.size, a, b, c, d, e, f, dynamisch: [...new Set(dynamisch)] };
}

export function baselineVan(r) {
  return {
    versie: 1,
    onbereikbaar: r.a.onbereikbaar.map((x) => x.file).sort(),
    exportsGeheelOngebruikt: r.b.geheelNamen.sort(),
    exportsAlleenTests: r.b.alleenTests,
    vlaggenZonderLezer: r.c.vlaggenZonderLezer.map((x) => x.vlag).sort(),
    perfoffDood: r.c.perfoffDood,
    dataOngebruikt: r.d.ongebruikt.sort(),
    instellingenZonderLezer: r.e.zonderLezer.sort(),
    cssKlassenOngebruikt: r.f.klassenOngebruikt.length,
  };
}

// Vergelijk met de baseline: alles mag alleen kleiner worden.
export function vergelijk(r, base) {
  const nu = baselineVan(r), fouten = [];
  for (const k of ['onbereikbaar', 'exportsGeheelOngebruikt', 'vlaggenZonderLezer', 'perfoffDood', 'dataOngebruikt', 'instellingenZonderLezer']) {
    const nieuw = nu[k].filter((x) => !base[k].includes(x));
    if (nieuw.length) fouten.push(`${k}: nieuw erbij: ${nieuw.join(', ')}`);
  }
  if (nu.exportsAlleenTests > base.exportsAlleenTests) fouten.push(`exportsAlleenTests ${nu.exportsAlleenTests} > baseline ${base.exportsAlleenTests}`);
  if (nu.cssKlassenOngebruikt > base.cssKlassenOngebruikt) fouten.push(`cssKlassenOngebruikt ${nu.cssKlassenOngebruikt} > baseline ${base.cssKlassenOngebruikt}`);
  return fouten;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  const r = analyseer(root);
  const args = process.argv.slice(2);
  const bpad = path.join(root, 'scripts', 'ongebruikt_baseline.json');
  const jsonArg = args.find((x) => x.startsWith('--json='));
  if (jsonArg) fs.writeFileSync(jsonArg.slice(7), JSON.stringify(r, null, 1));
  if (args.includes('--write')) { fs.writeFileSync(bpad, JSON.stringify(baselineVan(r), null, 1) + '\n'); console.log('baseline geschreven'); }
  const lijst = args.includes('--list');
  console.log(`ongebruikt_audit: ${r.modules} modules in game/js (incl. submappen), ${r.bereikbaar} bestanden bereikbaar vanaf de spelingangen`);
  console.log(`a) onbereikbare modules: ${r.a.onbereikbaar.length}`);
  for (const x of r.a.onbereikbaar) if (lijst) console.log(`   ${x.soort.padEnd(14)} ${x.file}  <- ${x.gebruikers.join(', ')}`);
  console.log(`b) exports: ${r.b.exports} in bereikbare modules, ${r.b.ongebruikt} zonder spelgebruik in ${r.b.modules} modules: ${r.b.alleenTests} alleen door tests, ${r.b.geheel} door niemand`);
  if (lijst) for (const x of r.b.perModule.filter((y) => y.geheel.length)) console.log(`   geheel ongebruikt ${x.file}: ${x.geheel.join(', ')}`);
  console.log(`c) vlaggen zonder lezer in de spelcode: ${r.c.vlaggenZonderLezer.length}; ?perfoff-namen genoemd maar nergens gelezen: ${r.c.perfoffDood.length} (gelezen namen: ${r.c.perfoffTotaal})`);
  if (lijst) { console.log('   vlaggen: ' + r.c.vlaggenZonderLezer.map((x) => x.vlag + (x.inTools ? '*' : '')).join(', ') + '  (* = alleen door tools genoemd)'); console.log('   perfoff dood: ' + r.c.perfoffDood.join(', ')); }
  console.log(`d) databestanden: ${r.d.totaal}, door niemand genoemd: ${r.d.ongebruikt.length}, alleen in docs (redactioneel): ${r.d.alleenDocs.length}, alleen door scripts: ${r.d.alleenTools.length}`);
  if (lijst) { console.log('   ongebruikt: ' + r.d.ongebruikt.join(', ')); console.log('   alleen tools: ' + r.d.alleenTools.join(', ')); }
  console.log(`e) instellingen: ${r.e.totaal}, zonder lezer buiten settings.js: ${r.e.zonderLezer.length}`);
  if (lijst) console.log('   ' + r.e.zonderLezer.join(', '));
  console.log(`f) css: ${r.f.css} bestanden, ${r.f.klassenOngebruikt.length} klassen zonder gebruik in js/html (rapport)`);
  if (lijst) console.log('   ' + r.f.klassenOngebruikt.join(' '));
  if (r.dynamisch.length) console.log(`   let op: ${r.dynamisch.length} bestanden met import() met variabel pad (kan modules missen): ${r.dynamisch.join(', ')}`);
  if (args.includes('--check')) {
    if (!fs.existsSync(bpad)) { console.log('FAIL geen baseline'); process.exit(1); }
    const fouten = vergelijk(r, JSON.parse(fs.readFileSync(bpad, 'utf8')));
    if (fouten.length) { for (const x of fouten) console.log('FAIL ' + x); process.exit(1); }
    console.log('ongebruikt_audit --check: ok (niets erbij t.o.v. de baseline)');
  }
}
