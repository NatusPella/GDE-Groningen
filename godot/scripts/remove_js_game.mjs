// Removes the JavaScript game from the tree, so that only the Godot game is left (ADR 0123). Works on whatever is
// tracked at run time and can be run again. It stages the result and does not commit.
//   node godot/scripts/remove_js_game.mjs --dry-run [--list]   what would go and what stays
//   node godot/scripts/remove_js_game.mjs                      do it (needs a clean work tree)
// Audio, models, fonts and images stay in game/: every package, the launcher and the installed data use that name.
// The JSON data (game/*.json, game/data, game/storydata) moves to godot/data-src/shared.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '../..');
process.chdir(ROOT);
const dry = process.argv.includes('--dry-run');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 256 << 20 });
const read = (f) => fs.readFileSync(f, 'utf8');
const exists = (f) => fs.existsSync(f);

const tracked = git('ls-files', '-z').split('\0').filter(Boolean);
const trackedSet = new Set(tracked);

// ---- outside scripts/: whole folders and single files
const KEPT_WORKFLOWS = /^\.github\/workflows\/(godot[^/]*|pages|pages-deploy|pr-beelden|world-build)\.yml$/;
const KEPT_WEB = /^web\/(download_page\.mjs|seo\.mjs|og-image\.jpg|start\/)/;
function goesOutsideScripts(f) {
  if (/^(desktop|android|wasm|server)\//.test(f)) return true;
  if (/^game\/(js|css|html|wasm)\//.test(f) || /^game\/[^/]+\.(html|css|webmanifest|js)$/.test(f)) return true;
  if (f.startsWith('web/')) return !KEPT_WEB.test(f);
  if (f.startsWith('steam/')) return /\.(mjs|js|cjs|sh)$/.test(f);
  if (f.startsWith('.github/workflows/')) return !KEPT_WORKFLOWS.test(f);
  return f === 'start.bat' || f === 'biome.json';
}

// ---- scripts/: keep what is still used (by name, or reached from something that is kept), the rest goes
const KEEP_EXPLICIT = [
  'secrets_scan', 'secrets_scan_test', 'spec_check', 'spec_check_test', 'text_audit', 'docs_index_test',
  'ai_tells_scan', 'ai_tells_scan_test', 'godot_workflow_test', 'godot_gate_test', 'pages_deploy_test', 'pages_downloadpagina_test', 'pages_site_check', 'install_hooks',
  'release_gate', 'update_manifest', 'release_hashes',
  'auto_release_test', 'release_notes_test', 'workflow_yaml_test', 'workflow_inputs_test', 'workflow_pins_test',
].map((n) => `scripts/${n}.mjs`)
// the git hook (secrets scan before every commit) and the syntax check it imports
KEEP_EXPLICIT.push('scripts/hooks/pre-commit', 'scripts/lib/syntaxcheck.mjs', 'scripts/fixtures/rdnew_points.json');
const KEEP_PATTERNS = [
  /^scripts\/[^/]*(tts|voice)[^/]*\.(mjs|json)$/i,
  /^scripts\/(audio|tts_rondes)\//,
  /^scripts\/ci\/(actions_slots|branch_beelden_check|pr_beelden_check|test_summary)\.mjs$/,
  // data fetching and the TTS generators: plain Python, no JavaScript game
  /^scripts\/(tts_\w+|gemini_\w+|voice_\w+|osmfetch\w*|fetch_\w+)\.py$/,
  /^scripts\/world\/\w+\.py$/,
];
// the release gate and its AI review: they name the removed parts in rules, and stay whole
const KEEP_WHOLE = /^scripts\/(release|ai)\/(?!.*_test\.mjs)/;
// a file that loads code of the removed parts cannot work any more
const NEEDS_GAME = /['"`/](\.\.\/)*(game\/js|desktop\/(main|build|node_modules)|android\/scripts)\b|'game', ?'js'|"game", ?"js"/;

const scripts = tracked.filter((f) => f.startsWith('scripts/'));
const workflowsAndGodot = tracked.filter(
  (f) => (KEPT_WORKFLOWS.test(f) && !f.endsWith('pages-deploy.yml')) || f.startsWith('.github/actions/') || /^godot\/scripts\/.*\.(sh|mjs|ps1)$/.test(f),
).filter((f) => f !== 'godot/scripts/remove_js_game.mjs');
const referenced = new Set();
for (const f of workflowsAndGodot)
  // a path in a comment is not a use
  for (const m of read(f).replace(/^\s*(#|\/\/).*$/gm, '').matchAll(/(?<![\w-])scripts\/[\w./-]+?\.(mjs|cjs|py|sh|json)\b/g))
    if (trackedSet.has(m[0])) referenced.add(m[0]);

const keep = new Set();
const dropped = new Map();
const queue = [];
const add = (f, why, forced = false) => {
  if (!f.startsWith('scripts/') || !trackedSet.has(f) || keep.has(f) || dropped.has(f)) return;
  if (!forced && /\.(mjs|cjs|js)$/.test(f) && (NEEDS_GAME.test(read(f)) || (/_test\.mjs$/.test(f) && !KEEP_EXPLICIT.includes(f)))) {
    dropped.set(f, why);
    return;
  }
  keep.add(f);
  queue.push(f);
};
for (const f of KEEP_EXPLICIT) add(f, 'vaste lijst', true);
for (const f of scripts) if (KEEP_WHOLE.test(f)) add(f, 'releasegate', true);
for (const f of referenced) add(f, 'workflow of godot/', true);
for (const f of scripts) if (KEEP_PATTERNS.some((p) => p.test(f))) add(f, 'patroon');
while (queue.length) {
  const file = queue.pop();
  if (!/\.(mjs|cjs|js|py|sh)$/.test(file)) continue;
  const text = read(file);
  // relative imports, then data files named in the source
  for (const m of text.matchAll(/(?:from\s+|import\s*\(?\s*|new URL\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g))
    add(path.posix.join(path.posix.dirname(file), m[1]), `geïmporteerd door ${file}`, true);
  for (const m of text.matchAll(/[\w.-]+\.(json|txt|tsv|csv)\b/g))
    for (const candidate of [`scripts/${m[0]}`, path.posix.join(path.posix.dirname(file), m[0])])
      if (trackedSet.has(candidate)) add(candidate, `gelezen door ${file}`, true);
}

// a kept file that still loads the game is a lie about what works: say so
const stale = [...keep].filter((f) => !KEEP_WHOLE.test(f) && /\.(mjs|cjs|js)$/.test(f) && NEEDS_GAME.test(read(f)));

// the Phosphor icons (MIT) are the source of the icon generators of the port: they move, not go
const ICONS = 'game/js/phosphordata.js';
const ICONS_TO = 'godot/data-src/ui/phosphordata.mjs';
// the JSON data of the game moves to godot/data-src/shared (Gde.World.SharedData reads both places)
const DATA_TO = 'godot/data-src/shared';
const data = tracked.filter((f) => /^game\/([^/]+\.json|(data|storydata)\/.+)$/.test(f));
const remove = tracked.filter((f) => f !== ICONS && (f.startsWith('scripts/') ? !keep.has(f) : goesOutsideScripts(f)));

// ---- report
const group = (f) => f.split('/').slice(0, f.startsWith('game/') || f.startsWith('.github/') ? 2 : 1).join('/');
const table = new Map();
let total = 0;
for (const f of remove) {
  const size = exists(f) ? fs.statSync(f).size : 0;
  const row = table.get(group(f)) ?? [0, 0];
  table.set(group(f), [row[0] + 1, row[1] + size]);
  total += size;
}
console.log(`weg: ${remove.length} bestanden, ${(total / 1048576).toFixed(1)} MB`);
for (const [name, [count, size]] of [...table].sort((a, b) => b[1][1] - a[1][1]))
  console.log(`  ${name}: ${count} (${(size / 1048576).toFixed(1)} MB)`);
console.log(`scripts/ blijft: ${scripts.filter((f) => keep.has(f)).length} van ${scripts.length}`);
console.log(`verhuist naar ${DATA_TO}: ${data.length} bestanden`);
if (stale.length) console.log(`blijft maar noemt het JavaScript-spel (nakijken): ${stale.join(', ')}`);
if (process.argv.includes('--list')) {
  for (const f of [...keep].sort()) console.log(`  blijft ${f}`);
  for (const [f, why] of dropped) console.log(`  vervalt ${f} (leest het JavaScript-spel; ${why})`);
}

// kept workflows and godot/ must not point at something that is about to go
const gone = new Set(remove);
const broken = [...referenced].filter((f) => gone.has(f));
if (broken.length) throw new Error(`nog gebruikt maar niet te bewaren: ${broken.join(', ')}`);
// code of godot/ that still names the old place of a data file would not find it after the move
const literal = /"game",\s*"(data|storydata)"|(\.\.\/|"|')game\/(data|storydata)\/|"game",\s*"[\w.]+\.json"/;
const oldPlace = tracked.filter((f) => /^godot\/(src|tests|tools)\/.*\.(cs|csproj)$/.test(f) && exists(f))
  .flatMap((f) => read(f).split('\n').map((line, i) => [`${f}:${i + 1}`, line]))
  .filter(([, line]) => literal.test(line) && !/^\s*(\/\/|<!--)/.test(line) && !/Exists\(|bridge_fixes|foreach \(var old in/.test(line))
  .map(([at]) => at);
if (oldPlace.length) console.log(`leest nog uit game/ (gebruik Gde.World.SharedData): ${oldPlace.join(', ')}`);
if (dry) process.exit(0);
if (oldPlace.length) throw new Error('eerst deze lezers aanpassen');

// ---- do it
if (git('status', '--porcelain', '--untracked-files=no').trim()) throw new Error('niet-gecommitte wijzigingen: commit eerst');
if (exists('desktop/package.json')) fs.writeFileSync('godot/VERSION', JSON.parse(read('desktop/package.json')).version + '\n');
if (exists('desktop/resources/icon.svg')) fs.copyFileSync('desktop/resources/icon.svg', 'website/brand/app-icon.svg');
const website = 'website/build.mjs';
if (exists(website))
  fs.writeFileSync(website, read(website).replace("path.join(ROOT, 'desktop', 'resources', 'icon.svg')", "path.join(WEBSITE, 'brand', 'app-icon.svg')"));
const dependabot = '.github/dependabot.yml';
if (exists(dependabot)) {
  const [head, ...blocks] = read(dependabot).split(/^(?=  - package-ecosystem)/m);
  fs.writeFileSync(dependabot, head + blocks.filter((b) => !/directory: "\/(desktop|android|wasm)"/.test(b)).join(''));
}
if (exists(ICONS)) {
  fs.mkdirSync(path.dirname(ICONS_TO), { recursive: true });
  git('mv', ICONS, ICONS_TO);
  for (const [file, from, to] of [
    ['godot/scripts/menu_icons.mjs', '../../game/js/phosphordata.js', '../data-src/ui/phosphordata.mjs'],
    ['godot/tools/ui/icons.mjs', '../../../game/js/phosphordata.js', '../../data-src/ui/phosphordata.mjs'],
    ['docs/ICONEN-LICENTIE.md', ICONS, ICONS_TO],
  ]) {
    if (!exists(file)) continue;
    fs.writeFileSync(file, read(file).replaceAll(from, to));
    git('add', '--', file);
  }
}
for (const file of data) {
  const to = `${DATA_TO}/${file.slice('game/'.length)}`;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  git('mv', '-f', file, to);
}
// in slices: a command line has a limit
for (let i = 0; i < remove.length; i += 200) git('rm', '-q', '-r', '--', ...remove.slice(i, i + 200));
git('add', '--', 'godot/VERSION', 'website', ...(exists(dependabot) ? [dependabot] : []));
console.log(`
Klaargezet, niet gecommit.
Commitbericht: "Het JavaScript-spel uit main (ADR 0123)" met "Geen visuele wijzigingen: alleen de JavaScript-versie gaat weg".`);
