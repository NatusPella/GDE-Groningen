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
ok(/^on:\n  push:\n    tags: \['v\*\.\*\.\*'\]/m.test(wf), 'start op een tag v*.*.*');
ok(/branches: \['ci\/release-proef'\]/.test(wf) && /workflow_dispatch:/.test(wf), 'droogloop op ci/release-proef en met de hand');
ok(/^permissions:\n  contents: read\n/m.test(wf), 'rechten op topniveau: alleen lezen');
ok(!/pull_request/.test(code) && !/schedule:/.test(code), 'geen pull_request of schedule');
ok(jobNames.length >= 12, `taken aanwezig (${jobNames.length})`);
for (const j of jobNames) ok(new RegExp('^    if: github\\.actor == github\\.repository_owner', 'm').test(jobBlock(j)), `owner-guard op taak ${j}`);
ok(/environment: \$\{\{ needs\.plan\.outputs\.soort == 'echt' && 'release' \|\| 'build' \}\}/.test(jobBlock('publiceren')), 'een echte release hangt aan environment release, een proef niet');
ok(/contents: write\n      issues: write/.test(jobBlock('publiceren')) && !/contents: write/.test(jobBlock('plan') + jobBlock('bewijs') + jobBlock('notities') + jobBlock('wereld')), 'schrijfrechten alleen waar nodig (publiceren)');
ok(/id-token: write/.test(jobBlock('publiceren')) && /attestations: write/.test(jobBlock('publiceren')) && /uses: actions\/attest-build-provenance@v2/.test(jobBlock('publiceren')), 'publiceren in release.yml maakt SLSA build provenance met id-token en attestations');
ok(/pages: write\n      id-token: write/.test(jobBlock('pages')), 'pages-taak met pages en id-token');
ok(/needs: \[plan, publiceren\]/.test(jobBlock('pages')) && /soort == 'echt'/.test(jobBlock('pages')), 'Pages pas na een geslaagde echte release');
ok(/needs: \[plan, bewijs, tests, wereld, windows, mac, linux, android\]/.test(jobBlock('notities')), 'notities wachten op bewijs, tests en alle builds');
ok(/needs: \[plan, notities\]/.test(jobBlock('publiceren')), 'publiceren wacht op de notities');
for (const j of ['windows', 'mac', 'linux', 'android']) ok(new RegExp(`uses: \\./\\.github/workflows/${j}-release\\.yml`).test(jobBlock(j)) && /alleen_artifact: true/.test(jobBlock(j)), `bouwtaak ${j} bouwt alleen een artifact`);
ok(/uses: \.\/\.github\/workflows\/test\.yml/.test(jobBlock('tests')), 'tests hergebruiken test.yml');
ok(/uses: \.\/\.github\/workflows\/world-build\.yml/.test(jobBlock('wereld-bouwen')) && /!= 'vorige'/.test(jobBlock('wereld-bouwen')), 'wereld alleen opnieuw bouwen als de bron niet de vorige release is');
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
ok([...wf.matchAll(/uses: ([\w./-]+)@(\S+)/g)].every((m) => /^v\d+$/.test(m[2])), 'externe acties staan op een hoofdversie');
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
for (const f of ['windows', 'mac', 'linux', 'android']) {
  const t = read(`.github/workflows/${f}-release.yml`);
  ok(/workflow_call:/.test(t) && /alleen_artifact:/.test(t) && /wereld_artifact:/.test(t), `${f}-release.yml is aanroepbaar met alleen_artifact en wereld_artifact`);
  ok(/if: github\.actor == github\.repository_owner/.test(t) && /environment: \$\{\{ inputs\.alleen_artifact && 'build' \|\| 'release' \}\}/.test(t), `${f}-release.yml: owner-guard en environment release bij een losse start`);
  ok(/persist-credentials: false/.test(t), `${f}-release.yml: geen opgeslagen git-referenties`);
  ok(/name: build-/.test(t) && /upload-artifact@v4/.test(t), `${f}-release.yml zet het resultaat als artifact`);
  ok(/if: \$\{\{ !inputs\.alleen_artifact \}\}/.test(t), `${f}-release.yml uploadt alleen naar de release als het geen artifactmodus is`);
  ok(/id-token: write/.test(t) && /attestations: write/.test(t) && /uses: actions\/attest-build-provenance@v2/.test(t), `${f}-release.yml maakt SLSA build provenance bij een losse upload`);
  ok(/scripts\/release\/update_sha256sums\.mjs/.test(t), `${f}-release.yml werkt SHA256SUMS.txt bij via de gedeelde helper`);
}
ok(!/grep -v -E 'GDE-Groningen-/.test(read('.github/workflows/windows-release.yml')), 'windows-release.yml gebruikt de kapotte grep -v -E-regex niet meer');
ok(/workflow_call:/.test(read('.github/workflows/test.yml')) && /rules_base/.test(read('.github/workflows/test.yml')), 'test.yml is aanroepbaar met rules_base');
const wb = read('.github/workflows/world-build.yml');
ok(/workflow_call:/.test(wb), 'world-build.yml is aanroepbaar');
ok(/id-token: write/.test(jobBlockOf(wb, 'publiceren')) && /attestations: write/.test(jobBlockOf(wb, 'publiceren')) && /uses: actions\/attest-build-provenance@v2/.test(jobBlockOf(wb, 'publiceren')), 'world-build.yml maakt SLSA build provenance voor gde-world.tgz');
ok(/workflow_call:/.test(read('.github/workflows/pages-deploy.yml')), 'pages-deploy.yml is aanroepbaar');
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
