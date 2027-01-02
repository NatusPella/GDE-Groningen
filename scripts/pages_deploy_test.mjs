// Test van de Pages-workflow (#1090): geen YAML-parser nodig, de afspraken staan als tekst.
// Bewaakt: alleen handmatig of bij een push naar main, owner-guard op beide jobs, de rechten, het environment,
// de wereld uit de release (geen lokale cache), geen geheimen, en de controle van de webbuild.
//   node scripts/pages_deploy_test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkSite } from './pages_site_check.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL ' + name); } };

const wf = read('.github/workflows/pages-deploy.yml');
const jobs = wf.split(/^jobs:\n/m)[1] || '';
const jobBlock = (name) => (jobs.split(new RegExp(`^  ${name}:\\n`, 'm'))[1] || '').split(/^  \S+:\n/m)[0];

ok(/^on:\n  push:\n    branches: \[main\]\n    paths:\n      - update\/latest\.json\n/m.test(wf) && /^  workflow_dispatch:/m.test(wf), 'vanzelf bij een nieuw updatebestand op main, of met de hand (ADR 0134)');
ok(!/^\s*(pull_request|pull_request_target|schedule|workflow_run):/m.test(wf), 'geen andere triggers');
ok(/github\.event_name == 'push' \|\| inputs\.opus_only/.test(wf), 'een push heeft geen invoer: toch alleen Opus');
ok(!/^      ref:/m.test(wf) && !/inputs\.ref/.test(wf), 'geen vrije ref: de webversie komt altijd van een release-tag');
const topPerms = (t) => (t.split(/^jobs:\n/m)[0] || '').match(/^permissions:\n(?:  .*\n)*/m)?.[0] || '';
ok(/^permissions:\n  contents: read\n$/m.test(topPerms(wf)), 'rechten op topniveau: alleen contents: read');
ok(!/(?:pages|id-token|contents):\s*write/.test(jobBlock('build')), 'build-job heeft geen schrijfrechten');
ok(/permissions:\n      pages: write\n      id-token: write/.test(jobBlock('deploy')), 'deploy-job heeft pages: write en id-token: write');
ok(/concurrency:\n  group: pages\n  cancel-in-progress: false/.test(wf), 'concurrency pages zonder annuleren');
const pagesWf = read('.github/workflows/pages.yml');
const pagesJobs = pagesWf.split(/^jobs:\n/m)[1] || '';
const pagesJobBlock = (name) => (pagesJobs.split(new RegExp(`^  ${name}:\\n`, 'm'))[1] || '').split(/^  \S+:\n/m)[0];
ok(pagesWf.includes('group: pages\n'), 'de marketingworkflow deelt de concurrency-groep');
ok(/^permissions:\n  contents: read\n$/m.test(topPerms(pagesWf)) && !/(?:pages|id-token|contents):\s*write/.test(pagesJobBlock('build')) && /permissions:\n      pages: write\n      id-token: write/.test(pagesJobBlock('deploy')), 'pages.yml: topniveau alleen lezen, schrijfrechten alleen op deploy');
for (const j of ['build', 'deploy']) ok(/if: github\.actor == github\.repository_owner/.test(jobBlock(j)), `owner-guard op job ${j}`);
ok(/environment:\n      name: github-pages/.test(jobBlock('deploy')), 'deploy gebruikt environment github-pages');
ok(/actions\/upload-pages-artifact@v5/.test(wf) && /actions\/deploy-pages@v\d+/.test(wf), 'upload-pages-artifact en deploy-pages');
ok(/gh release (list|download)/.test(wf) && /gde-world\.tgz/.test(wf) && /GDE_PREBUILT_WORLD/.test(wf), 'de wereld komt uit het release-asset');
ok(!/data\/cache|extract_province|game\/world/.test(wf.replace(/^#.*$/gm, '')), 'geen lokale wereldcache of provinciebouw op de runner');
ok(!/secrets\.|LITELLM|OPENROUTER|\.env/.test(wf), 'geen geheimen');
ok(/GDE_WEB_OPUS_ONLY/.test(wf) && /ffmpeg/.test(wf) && /actions\/cache\/(restore|save)@v\d+/.test(wf) && /web\/\.cache\/opus/.test(wf), 'Opus: ffmpeg en cache');
ok(/pages_site_check\.mjs/.test(wf) && /web_shell_test\.mjs/.test(wf), 'controle van de webbuild');
ok(/GDE_PLAY_PATH: play/.test(wf) && /website\/build\.mjs/.test(wf), 'spel onder /play/ (GDE_PLAY_PATH), keuzepagina in de root');
ok(!/http-equiv="refresh"/.test(wf.replace(/^#.*$/gm, '')), 'geen doorverwijzing van /play/ naar de root meer (het spel staat er echt)');
ok(/mkdir -p "\$RUNNER_TEMP\/site"/.test(wf) && !/site\/play"/.test(wf), 'de site wordt uit web-dist samengesteld zonder eigen play-map');
ok(/timeout-minutes:/.test(jobBlock('build')) && /timeout-minutes:/.test(jobBlock('deploy')), 'time-outs');

ok(/matching-refs\/tags\/v0\.74\./.test(wf) && !/gh release list/.test(wf), 'lege invoer is de laatste JavaScript-versie, niet de nieuwste release');
ok(/node _page\/web\/download_page\.mjs web-dist/.test(wf) && wf.indexOf('download_page.mjs web-dist') < wf.indexOf('pages_site_check.mjs web-dist'), 'de downloadpagina komt van de huidige code en wordt meegecontroleerd');
ok(/git show FETCH_HEAD:update\/latest\.json/.test(wf), 'het updatebestand voor de downloadknoppen komt van main, de code van ref');
ok(/node scripts\/update_manifest\.mjs "\$tag"/.test(wf), 'de downloadknoppen wijzen naar de nieuwste release, ook als latest.json achterloopt');
const gr = read('.github/workflows/godot-release.yml');
ok(/\n  pages:\n[\s\S]*?needs: \[plan, publiceren\][\s\S]*?uses: \.\/\.github\/workflows\/pages-deploy\.yml/.test(gr), 'na een echte release wordt de downloadpagina opnieuw gezet');
// release.yml belongs to the JavaScript release line (ADR 0123)
if (fs.existsSync(path.join(ROOT, '.github/workflows/release.yml'))) ok(!/^      ref:/m.test(read('.github/workflows/release.yml').split(/^  pages:\n/m)[1] || ''), 'de release geeft geen ref mee aan Pages');

// pages_site_check op een kleine nepmap
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-pagestest-'));
const put = (p, s) => { fs.mkdirSync(path.dirname(path.join(tmp, p)), { recursive: true }); fs.writeFileSync(path.join(tmp, p), s); };
try {
  put('index.html', '<script src="web.js"></script><link href="fonts/a.css">');
  put('sw.js', "const CACHE = 'gde-1';"); put('web.js', 'x'); put('stad.json', '{}'); put('world/index.json', '{}');
  put('audio/index.json', JSON.stringify({ packs: ['audio/packs/a.pack'], files: {}, music: {}, opusOnly: true })); put('audio/packs/a.pack', 'x');
  ok(checkSite(tmp, { opusOnly: true }).problems.length === 0, 'goede map: geen problemen');
  put('audio/x.mp3', 'x');
  ok(checkSite(tmp, { opusOnly: true }).problems.some((p) => /mp3/.test(p)), 'Opus-only met een mp3 wordt afgekeurd');
  ok(checkSite(tmp).problems.length === 0, 'zonder opus-only is een mp3 prima');
  fs.rmSync(path.join(tmp, 'audio', 'x.mp3'));
  put('index.html', '<script src="/js/main.js"></script><script src="web.js"></script>');
  ok(checkSite(tmp).problems.some((p) => /absolute/.test(p)), 'absoluut pad wordt afgekeurd');
  put('index.html', '<script src="web.js"></script>');
  put('sw.js', "const CACHE = '__GDE_CACHE__';");
  ok(checkSite(tmp).problems.some((p) => /plaatshouder/.test(p)), 'ongestempelde sw.js wordt afgekeurd');
  fs.rmSync(path.join(tmp, 'world'), { recursive: true });
  ok(checkSite(tmp).problems.some((p) => /world\/index\.json/.test(p)), 'ontbrekende wereld wordt afgekeurd');

  // de samengestelde site (sinds 29-11): keuzepagina op de root, het spel onder play/
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-pagessite-'));
  try {
    fs.cpSync(tmp, path.join(site, 'play'), { recursive: true });
    const root = (p, s) => fs.writeFileSync(path.join(site, p), s);
    root('index.html', '<a href="play/">Speel nu</a><a href="https://github.com/NatusPella/GDE-Groningen/releases">Windows</a>');
    root('og-image.jpg', 'x'); root('robots.txt', 'x'); root('sw.js', 'self.addEventListener("install", () => {});');
    root('sitemap.xml', '<loc>https://x/</loc><loc>https://x/play/</loc>');
    fs.writeFileSync(path.join(site, 'play', 'sw.js'), "const CACHE = 'gde-1';");
    fs.mkdirSync(path.join(site, 'play', 'world'), { recursive: true }); fs.writeFileSync(path.join(site, 'play', 'world', 'index.json'), '{}');
    fs.writeFileSync(path.join(site, 'play', 'index.html'), '<link rel="canonical" href="https://x/play/"><script src="web.js"></script>');
    ok(checkSite(site, { opusOnly: true }).problems.length === 0, 'goede samengestelde site: geen problemen ' + checkSite(site, { opusOnly: true }).problems.join('; '));
    root('index.html', '<script src="web.js"></script>');
    ok(checkSite(site).problems.some((p) => /keuzepagina/.test(p)), 'een root met het spel erop (zonder keuzepagina) wordt afgekeurd');
    root('index.html', '<a href="play/">x</a><a href="https://github.com/NatusPella/GDE-Groningen/releases">x</a>');
    root('sitemap.xml', '<loc>https://x/</loc>');
    ok(checkSite(site).problems.some((p) => /sitemap/.test(p)), 'een sitemap zonder het spel wordt afgekeurd');
    root('sitemap.xml', '<loc>https://x/</loc><loc>https://x/play/</loc>');
    root('index.html', '<a href="play/">x</a><a href="https://github.com/NatusPella/GDE-Groningen/releases/latest">x</a>');
    ok(checkSite(site).problems.some((p) => /releases\/latest/.test(p)), 'een keuzepagina met releases/latest wordt afgekeurd');
    root('index.html', '<a href="play/">x</a><a href="https://github.com/NatusPella/GDE-Groningen/releases">x</a>');
    root('sw.js', 'self.addEventListener("fetch", () => {});');
    ok(checkSite(site).problems.some((p) => /root\/sw\.js/.test(p)), 'een root-worker die nog cachet wordt afgekeurd');
    root('sw.js', 'x'); fs.rmSync(path.join(site, 'robots.txt'));
    ok(checkSite(site).problems.some((p) => /root\/robots\.txt/.test(p)), 'ontbrekende robots.txt wordt afgekeurd');
    fs.writeFileSync(path.join(site, 'play', 'index.html'), '<script src="web.js"></script>');
    ok(checkSite(site).problems.some((p) => /canonical/.test(p)), 'een spel zonder canonical wordt afgekeurd');
  } finally { fs.rmSync(site, { recursive: true, force: true }); }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

console.log(`pages_deploy_test: ${fails ? fails + ' FAIL van ' + n : 'ok (' + n + ')'}`);
process.exit(fails ? 1 : 0);
