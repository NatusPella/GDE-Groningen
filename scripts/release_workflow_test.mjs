// Statische test van de release in Actions (#1505): release.yml, de aanroepbare bouwworkflows, zware-audits.yml, de
// notitiebouwer (scripts/release/release_notes.mjs) en de controles (ci_checks.mjs, bump_version.mjs). Geen YAML-parser
// nodig: de afspraken staan als tekst, zoals in pages_deploy_test.
//   node scripts/release_workflow_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { changelogSection, summarize, fitSection, buildNotes, gateRegels, MAX_NOTES } from './release/release_notes.mjs';
import { parseTag, checkRelease } from './release/ci_checks.mjs';
import { nextVersion } from './release/bump_version.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL ' + name); } };

const strip = (s) => s.replace(/^\s*#.*$/gm, '');
const wf = read('.github/workflows/release.yml');
const code = strip(wf);
const jobsTxt = wf.split(/^jobs:\n/m)[1] || '';
const jobNames = [...jobsTxt.matchAll(/^ {2}([A-Za-z0-9_-]+):\s*$/gm)].map((m) => m[1]);
const jobBlock = (name) => (jobsTxt.split(new RegExp(`^  ${name}:\\n`, 'm'))[1] || '').split(/^ {2}[A-Za-z0-9_-]+:\n/m)[0];

// ---- release.yml: triggers, rechten, guards
ok(!/^ {4}tags:/m.test(code), 'geen start op een tag: die is van de Godot-release (ADR 0112)');
ok(/godot-release\.yml/.test(wf) && /0\.75\.0/.test(code), 'versies vanaf 0.75.0 worden geweigerd');
ok(/branches: \['ci\/release-proef'\]/.test(wf) && /workflow_dispatch:/.test(wf), 'droogloop op ci/release-proef en met de hand');
ok(/^permissions:\n  contents: read\n/m.test(wf), 'rechten op topniveau: alleen lezen');
ok(!/pull_request/.test(code) && !/schedule:/.test(code), 'geen pull_request of schedule');
ok(jobNames.length >= 12, `taken aanwezig (${jobNames.length})`);
for (const j of jobNames) ok(new RegExp('^    if: github\\.actor == github\\.repository_owner', 'm').test(jobBlock(j)), `owner-guard op taak ${j}`);
ok(/environment: \$\{\{ needs\.plan\.outputs\.soort == 'echt' && 'release' \|\| 'build' \}\}/.test(jobBlock('publiceren')), 'een echte release hangt aan environment release, een proef niet');
ok(/contents: write\n      issues: write/.test(jobBlock('publiceren')) && !/contents: write/.test(jobBlock('plan') + jobBlock('bewijs') + jobBlock('notities') + jobBlock('wereld') + jobBlock('wereld-bouwen') + jobBlock('windows') + jobBlock('mac') + jobBlock('linux') + jobBlock('android')), 'schrijfrechten alleen waar nodig (publiceren)');
ok(/pages: write\n      id-token: write/.test(jobBlock('pages')), 'pages-taak met pages en id-token');
ok(/needs: \[plan, publiceren\]/.test(jobBlock('pages')) && /soort == 'echt'/.test(jobBlock('pages')), 'Pages pas na een geslaagde echte release');
ok(/needs: \[plan, bewijs, tests, wereld, windows, mac, linux, android\]/.test(jobBlock('notities')), 'notities wachten op bewijs, tests en alle builds');
ok(/needs: \[plan, notities\]/.test(jobBlock('publiceren')), 'publiceren wacht op de notities');
for (const j of ['windows', 'mac', 'linux', 'android']) ok(new RegExp(`uses: \\./\\.github/workflows/${j}-build\\.yml`).test(jobBlock(j)) && /contents: read/.test(jobBlock(j)) && !/contents: write/.test(jobBlock(j)), `bouwtaak ${j} roept alleen-lezen ${j}-build.yml aan`);
ok(/^\s*secrets: inherit\s*$/m.test(jobBlock('android')) && /gebruik_release_env: \$\{\{ needs\.plan\.outputs\.soort == 'echt' \}\}/.test(jobBlock('android')), 'android-bouwtaak geeft secrets: inherit en gebruik_release_env door voor echte releases');
ok(/uses: \.\/\.github\/workflows\/test\.yml/.test(jobBlock('tests')), 'tests hergebruiken test.yml');
ok(/uses: \.\/\.github\/workflows\/world-build\.yml/.test(jobBlock('wereld-bouwen')) && /!= 'vorige'/.test(jobBlock('wereld-bouwen')) && /contents: read/.test(jobBlock('wereld-bouwen')) && !/contents: write/.test(jobBlock('wereld-bouwen')), 'wereld alleen opnieuw bouwen als de bron niet de vorige release is, met contents: read');
ok(/uses: \.\/\.github\/workflows\/pages-deploy\.yml/.test(jobBlock('pages')), 'Pages via pages-deploy.yml');

// ---- gate-bewijs en poorten
ok(/release_gate\.mjs --verify --file=release\/gate-bewijs\.json/.test(wf), 'het gate-bewijs wordt gekeurd met --file');
ok(/continue-on-error: \$\{\{ needs\.plan\.outputs\.soort != 'echt' \}\}/.test(wf), 'een rood gate-bewijs blokkeert alleen een echte release');
ok(/rules_audit\.mjs --from=/.test(wf) && /spec_check\.mjs/.test(wf) && /text_audit\.mjs/.test(wf) && /secrets_scan\.mjs --require-history/.test(wf), 'statische poorten: rules_audit, spec_check, text_audit, secrets_scan');
ok(!/litellm|openrouter|secrets\.|\.env\b/i.test(code), 'geen geheimen of AI-sleutel in de workflow');
ok(/ci_checks\.mjs --tag=/.test(wf), 'tag en versies worden gecontroleerd');

// ---- veiligheid: geen event-gegevens in een run-script, acties op een hoofdversie
const runLines = [];
{
  let inRun = false, ind = 0;
  for (const l of wf.split('\n')) {
    const m = /^(\s*)(- )?run:\s*(.*)$/.exec(l);
    if (m) { ind = m[1].length + (m[2] ? 2 : 0); inRun = /^[|>]/.test(m[3]); if (!inRun) runLines.push(m[3]); continue; }
    if (inRun) { if (l.trim() && l.length - l.trimStart().length <= ind) inRun = false; else runLines.push(l); }
  }
}
ok(!runLines.some((l) => /\$\{\{\s*(github\.event\.|github\.head_ref|inputs\.)/.test(l)), 'geen github.event, head_ref of inputs in een run-script');
ok([...wf.matchAll(/uses: ([\w./-]+)@(\S+)/g)].every((m) => /^(?:v\d+|[0-9a-f]{40})$/.test(m[2])), 'externe acties staan op een hoofdversie of commit-SHA');
ok(!/actions\/cache@/.test(wf), 'release.yml schrijft zelf geen cache (geen cache-poisoning)');

// ---- notities
ok(/release_notes\.mjs/.test(wf) && /--log-uit=/.test(wf) && /--gate=release\/gate-bewijs\.json/.test(wf) && /--rapport=/.test(wf), 'release.yml bouwt de notities met de volledige log, het gate-bewijs en het testrapport');
ok(/gh release create .*--notes-file pakket\/releasenotities\.md/.test(wf), 'de release krijgt de gebouwde notities');
ok(/--prerelease/.test(wf), 'een release is een pre-release');
ok(/gh issue comment 116/.test(wf) && /collaborators/.test(wf), 'de playtest-comment op #116 met de vermeldingen');
ok(/update_manifest\.mjs/.test(wf), 'het updatebestand wordt bijgewerkt');
ok(/@\[A-Za-z0-9\]|@\[A-Za-z0-9\]\[/.test(wf) || /grep -nE '\(\^\|\[\^A-Za-z0-9_`\]\)@/.test(wf), 'de notities worden op @-vermeldingen gecontroleerd');
const sh = read('desktop/release.sh');
ok(/release\/release_notes\.mjs/.test(sh) && /--log-uit=dist/.test(sh), 'release.sh (terugval) gebruikt dezelfde notitiebouwer');
ok(!/short notes|korte notities met link/i.test(sh.replace(/^\s*#.*$/gm, '')), 'release.sh heeft geen "alleen een link"-terugval meer');

// #1614: de webzip breekt de release niet halverwege; de marketingworkflow haalt het spel alleen weg na een bewuste keuze
ok(/if ! GDE_COUNTER_CODE="\$\{GDE_COUNTER_CODE-natuspella\}" npm run web:zip/.test(sh) && /WEBZIP=""/.test(sh), 'release.sh --web: een mislukte webzip stopt de release niet');
// ADR 0055/0059: de lokale webzip telt standaard (natuspella, zoals de Pages-variabele); ${VAR-...} houdt een lege waarde leeg, dus uitzetten blijft kunnen
ok(/GDE_COUNTER_CODE="\$\{GDE_COUNTER_CODE-natuspella\}"/.test(sh.replace(/^\s*#.*$/gm, '')), 'release.sh --web: GDE_COUNTER_CODE staat standaard op natuspella en is met een lege waarde uit te zetten');
ok(/zonder_spel/.test(read('.github/workflows/pages.yml')) && (read('.github/workflows/pages.yml').match(/inputs\.zonder_spel == true/g) || []).length === 2, 'pages.yml (marketing) haalt /play/ alleen weg met een bewuste keuze op beide jobs');

const kleineLog = '## [1.2.3] - 2026-01-01\n\nEen mooie versie met nieuwe dingen.\n\n### Nieuw\n\n- Eerste punt van de log.\n- Tweede punt van de log.\n\n## [1.2.2] - 2025-12-01\n\n- Oud punt.\n';
ok(changelogSection(kleineLog, '1.2.3').includes('Tweede punt van de log.') && !changelogSection(kleineLog, '1.2.3').includes('Oud punt'), 'changelogSection pakt precies één sectie');
ok(changelogSection(kleineLog, '9.9.9') === '', 'een ontbrekende sectie is leeg');
ok(summarize(changelogSection(kleineLog, '1.2.3')).startsWith('Een mooie versie'), 'de samenvatting is de openingsalinea');
const assets = [{ naam: 'GDE-Groningen-1.2.3-mac.dmg', bytes: 5e6, sha256: 'a'.repeat(64) }, { naam: 'GDE-Groningen-1.2.3-windows-setup.exe', bytes: 9e7, sha256: 'b'.repeat(64) }];
const r = buildNotes({ tag: 'v1.2.3', version: '1.2.3', section: changelogSection(kleineLog, '1.2.3'), assets, gate: { verdict: { status: 'groen' }, commit: 'abcdef1234567', stages: { static: { status: 'PASS' }, perf: { status: 'SKIP', detail: 'niet nodig' } }, review: { status: 'groen', blocking: 0, belangrijk: 1, nits: 2 } }, tests: { tekst: '12 geslaagd' }, repo: 'a/b' });
ok(r.notes.includes('- Eerste punt van de log.') && r.notes.includes('- Tweede punt van de log.'), 'de notities bevatten de volledige changelogsectie');
ok(!r.ingekort, 'een kleine sectie wordt niet ingekort');
ok(r.notes.includes('a'.repeat(64)) && r.notes.includes('GDE-Groningen-1.2.3-mac.dmg'), 'de notities noemen de bijlagen met sha256');
ok(r.notes.includes('sha256sum -c SHA256SUMS.txt') && r.notes.includes('gh attestation verify'), 'de notities noemen zowel sha256sum als gh attestation verify');
ok(/## Wat is getest en wat niet/.test(r.notes) && /Niet getest of niet bewezen/.test(r.notes) && /niet ondertekend/.test(r.notes), 'de notities zeggen wat wel en niet getest is');
ok(/Releasegate: \*\*groen\*\*/.test(r.notes) && /perf: SKIP/.test(r.notes), 'de gate-stand staat erin, ook wat niet groen is');
ok(!/(^|[^A-Za-z0-9_`])@[A-Za-z0-9]/.test(r.notes), 'geen @-vermeldingen in de notities');
ok(gateRegels(null)[0].includes('geen bewijs'), 'zonder bewijs staat er dat het ontbreekt');
// een reuzenlog: ingekort op een regelgrens, binnen de limiet van GitHub, volledige log blijft beschikbaar
const reus = '## [1.2.3] - x\n\n' + Array.from({ length: 4000 }, (_, i) => `- Punt ${i}: ${'tekst '.repeat(12)}`).join('\n') + '\n';
const rr = buildNotes({ tag: 'v1.2.3', version: '1.2.3', section: changelogSection(reus, '1.2.3'), assets, gate: null, tests: {}, repo: 'a/b' });
ok(rr.notes.length <= 125000 && rr.notes.length <= MAX_NOTES + 500, `reuzenlog past in 125000 tekens (${rr.notes.length})`);
ok(rr.ingekort && /CHANGELOG-1\.2\.3\.md/.test(rr.notes), 'een te lange log verwijst naar de volledige log als bijlage');
ok(rr.log.includes('Punt 3999:'), 'de volledige log blijft beschikbaar voor de bijlage');
ok(/^- Punt \d+: (tekst ){11}tekst$/.test(rr.notes.split(String.fromCharCode(10)).filter(Boolean).pop()), 'de inkorting valt op een regelgrens');
ok(fitSection('abc\n- d\n- e', 100).ingekort === false, 'fitSection laat een passende sectie staan');
// de echte changelog: de laatste versie moet erin passen met de volledige of een ingekorte log
const echt = read('CHANGELOG.md');
const laatste = (/^## \[(\d+\.\d+\.\d+)\]/m.exec(echt) || [])[1];
const re = buildNotes({ tag: 'v' + laatste, version: laatste, section: changelogSection(echt, laatste), assets, gate: null, tests: {}, repo: 'a/b' });
ok(re.notes.length <= 125000, `de notities van ${laatste} passen in 125000 tekens (${re.notes.length})`);
ok(re.notes.includes(changelogSection(echt, laatste).split('\n')[0]), `de notities van ${laatste} beginnen met zijn log`);

// ---- ci_checks en bump_version
ok(parseTag('v0.71.0').soort === 'echt' && parseTag('v0.71.0-proef.2').soort === 'proef' && parseTag('v0.71.0-droog').soort === 'droog', 'tagsoorten');
ok(!parseTag('0.71.0').ok && !parseTag('v0.71').ok && !parseTag('v0.71.0-rc1').ok, 'verkeerde tags worden geweigerd');
const pk = { version: '0.71.0' };
const goed = { tag: 'v0.71.0', desktop: pk, desktopLock: { version: '0.71.0', packages: { '': { version: '0.71.0' } } }, android: pk, androidLock: { version: '0.71.0', packages: { '': { version: '0.71.0' } } }, changelog: '## [0.71.0] - x\n\n- iets\n' };
ok(checkRelease(goed).length === 0, 'een kloppende release heeft geen problemen');
ok(checkRelease({ ...goed, changelog: '## [0.70.0] - x\n- iets' }).some((x) => /CHANGELOG/.test(x)), 'zonder changelogsectie faalt de controle');
ok(checkRelease({ ...goed, desktop: { version: '0.70.0' } }).some((x) => /desktop\/package\.json/.test(x)), 'een verkeerde package-versie faalt');
ok(checkRelease({ ...goed, android: { version: '0.70.0' } }).some((x) => /android/.test(x)), 'een verkeerde Android-versie faalt');
ok(nextVersion('0.70.0', 'minor') === '0.71.0' && nextVersion('0.70.3', 'patch') === '0.70.4' && nextVersion('0.70.3', '0.72.0') === '0.72.0', 'bump_version rekent goed');

// ---- de aanroepbare bouwworkflows en de rest
ok(/environment: \$\{\{ inputs\.gebruik_release_env && 'release' \|\| 'build' \}\}/.test(read('.github/workflows/android-build.yml')) && /gebruik_release_env: true/.test(jobBlockOf(read('.github/workflows/android-release.yml'), 'build')), 'android: een losse start bouwt in environment release (release-sleutel), een proef in build');
const topPerms = (t) => (t.split(/^jobs:\n/m)[0] || '').match(/^permissions:\n(?:  .*\n)*/m)?.[0] || '';
for (const f of ['windows', 'mac', 'linux', 'android']) {
  const b = read(`.github/workflows/${f}-build.yml`);
  ok(/^permissions:\n  contents: read\n$/m.test(topPerms(b)) && !/contents: write/.test(strip(b)), `${f}-build.yml is volledig alleen-lezen`);
  ok(/workflow_call:/.test(b) && /wereld_artifact:/.test(b) && /artifact_name:/.test(b), `${f}-build.yml is aanroepbaar met wereld_artifact en artifact_name`);
  ok(/if: github\.actor == github\.repository_owner/.test(b) && (f === 'android' || /environment: build/.test(b)), `${f}-build.yml: owner-guard en environment build`);
  ok(/persist-credentials: false/.test(b), `${f}-build.yml: geen opgeslagen git-referenties`);
  ok(new RegExp(`default: 'build-${f}'`).test(b) && /actions\/upload-artifact@(?:v\d+|[0-9a-f]{40})\b/.test(b) && /retention-days:/.test(b), `${f}-build.yml zet het resultaat als artifact met retention-days`);

  const t = read(`.github/workflows/${f}-release.yml`);
  ok(/^permissions:\n  contents: read\n$/m.test(topPerms(t)), `${f}-release.yml: rechten op topniveau alleen lezen`);
  const buildJob = jobBlockOf(t, 'build');
  const pubJob = jobBlockOf(t, 'publiceren');
  ok(new RegExp(`uses: \\./\\.github/workflows/${f}-build\\.yml`).test(buildJob) && /contents: read/.test(buildJob) && !/contents: write/.test(buildJob), `${f}-release.yml: build-taak roept ${f}-build.yml aan met contents: read`);
  ok(/if: github\.actor == github\.repository_owner/.test(buildJob) && new RegExp(`artifact_name: build-${f}-\\$\\{\\{ github\\.run_id \\}\\}`).test(buildJob), `${f}-release.yml: build-taak heeft owner-guard en unieke artifactnaam`);
  ok(/if: github\.actor == github\.repository_owner && github\.event_name == 'workflow_dispatch'/.test(pubJob) && /environment: release/.test(pubJob) && /contents: write/.test(pubJob), `${f}-release.yml: publiceren alleen bij workflow_dispatch met environment release en contents: write`);
  ok(/gh release upload/.test(pubJob), `${f}-release.yml: publiceren uploadt naar de release`);
}
ok(/workflow_call:/.test(read('.github/workflows/test.yml')) && /rules_base/.test(read('.github/workflows/test.yml')), 'test.yml is aanroepbaar met rules_base');
const wb = read('.github/workflows/world-build.yml');
ok(/workflow_call:/.test(wb) && /^permissions:\n  contents: read\n$/m.test(topPerms(wb)) && !/contents: write/.test(strip(wb)), 'world-build.yml is aanroepbaar en volledig alleen-lezen');
const wp = read('.github/workflows/world-publish.yml');
ok(/^permissions:\n  contents: read\n$/m.test(topPerms(wp)) && /uses: \.\/\.github\/workflows\/world-build\.yml/.test(jobBlockOf(wp, 'bouwen')) && /environment: release/.test(jobBlockOf(wp, 'publiceren')) && /contents: write/.test(jobBlockOf(wp, 'publiceren')), 'world-publish.yml scheidt bouwen (read) en publiceren (release, write)');
const pd = read('.github/workflows/pages-deploy.yml');
ok(/workflow_call:/.test(pd) && /^permissions:\n  contents: read\n$/m.test(topPerms(pd)) && /pages: write\n      id-token: write/.test(jobBlockOf(pd, 'deploy')), 'pages-deploy.yml is aanroepbaar met alleen-lezen topniveau en schrijfrechten op deploy');
// terugval voor de ruwe data (#1817): alleen een bestand van de eigenaar, gecontroleerd, en niet in de vaste cache
ok(/\.uploader\.login == env\.GITHUB_REPOSITORY_OWNER/.test(wb) && /sha256sum -c -/.test(wb), 'world-build.yml: terugval alleen op een asset van de eigenaar met controlesom');
ok(!/uses: actions\/cache@/.test(jobBlockOf(wb, 'ruwe-data')) && /env\.RUWE_TERUGVAL == ''/.test(jobBlockOf(wb, 'ruwe-data')), 'world-build.yml: terugvaldata wordt niet in de cache bewaard');
// een publicatietaak zonder checkout heeft GH_REPO nodig, anders faalt gh release upload
for (const f of ['windows', 'mac', 'linux', 'android']) ok(/GH_REPO: \$\{\{ github\.repository \}\}/.test(jobBlockOf(read(`.github/workflows/${f}-release.yml`), 'publiceren')), `${f}-release.yml: gh weet de repo zonder checkout`);
// herkomstbewijs en checksums (#1819): alleen de publicatietaken krijgen id-token en attestations
for (const f of ['windows', 'mac', 'linux', 'android']) {
  const t = read(`.github/workflows/${f}-release.yml`), pub = jobBlockOf(t, 'publiceren');
  ok(/id-token: write/.test(pub) && /attestations: write/.test(pub) && /uses: actions\/attest-build-provenance@(?:v\d+|[0-9a-f]{40})\b/.test(pub), `${f}-release.yml maakt build provenance in de publicatietaak`);
  ok(/update_sha256sums\.mjs --release="\$TAG"/.test(pub), `${f}-release.yml werkt SHA256SUMS.txt bij via de gedeelde helper`);
  ok(!/id-token|attestations/.test(jobBlockOf(t, 'build') + read(`.github/workflows/${f}-build.yml`) + jobBlock(f)), `${f}: de bouwtaken krijgen geen id-token of attestations`);
}
const wpub = jobBlockOf(wp, 'publiceren');
ok(/id-token: write/.test(wpub) && /attestations: write/.test(wpub) && /uses: actions\/attest-build-provenance@(?:v\d+|[0-9a-f]{40})\b/.test(wpub), 'world-publish.yml maakt build provenance voor gde-world.tgz');
ok(/if: \$\{\{ vars\.GDE_ATTEST == 'true' && \(needs\.plan\.outputs\.wereld_bron == 'bouwen'\) \}\}\r?\n        uses: actions\/attest-build-provenance/.test(jobBlock('publiceren')), 'release.yml: alleen een zelf gebouwde wereld krijgt een herkomstbewijs');
// de push van het updatebestand: referenties alleen in die stap, en een geweigerde push is zichtbaar
ok(/GIT_CONFIG_KEY_0: credential\.helper/.test(jobBlock('publiceren')) && /::warning::\$MELDING/.test(jobBlock('publiceren')), 'het updatebestand kan pushen zonder opgeslagen referenties en meldt een mislukte push');
const za = read('.github/workflows/zware-audits.yml');
ok(/branches: \[main,/.test(za), 'zware audits draaien bij een push naar main');
ok(/continue-on-error: true/.test(jobBlockOf(za, 'audits')) && /continue-on-error: true/.test(jobBlockOf(za, 'verhaaltest')), 'zware audits en verhaaltest zijn niet-blokkerend');
for (const t of ['drive_audit', 'network_drive_test', 'ring_probe', 'province_test']) ok(za.includes(`taak: ${t}`), `zware audits: ${t}`);
ok(/xvfb-run/.test(za) && /--story-test=/.test(za), 'verhaaltest onder Xvfb');
ok(!/secrets\./.test(za), 'zware audits zonder geheimen');
function jobBlockOf(t, name) { return ((t.split(/^jobs:\n/m)[1] || '').split(new RegExp(`^  ${name}:\\n`, 'm'))[1] || '').split(/^ {2}[A-Za-z0-9_-]+:\n/m)[0]; }

// ---- documentatie
ok(/release\.yml/.test(read('docs/ACTIONS.md')) && /gate-bewijs/.test(read('docs/ACTIONS.md')), 'docs/ACTIONS.md beschrijft release.yml en het gate-bewijs');
ok(/release\.yml/.test(read('docs/RELEASEN.md')), 'docs/RELEASEN.md verwijst naar release.yml');
ok(/ACTIONS\.md/.test(read('AGENTS.md')), 'AGENTS.md verwijst naar docs/ACTIONS.md voor de release');

console.log(`release_workflow_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
