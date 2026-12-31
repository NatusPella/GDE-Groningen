// De notitiebouwer (scripts/release/release_notes.mjs), de controles van een tag (ci_checks.mjs) en bump_version.mjs.
//   node scripts/release_notes_test.mjs
import fs from 'node:fs';
import { changelogSection, summarize, fitSection, buildNotes, gateRegels, MAX_NOTES } from './release/release_notes.mjs';
import { parseTag, checkRelease } from './release/ci_checks.mjs';
import { nextVersion } from './release/bump_version.mjs';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL ' + name); } };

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
ok(checkRelease({ ...goed, version: '0.71.0' }).length === 0 && checkRelease({ ...goed, version: '0.70.0' }).some((x) => /godot\/VERSION/.test(x)), 'godot/VERSION is de bron van de versie');
ok(nextVersion('0.70.0', 'minor') === '0.71.0' && nextVersion('0.70.3', 'patch') === '0.70.4' && nextVersion('0.70.3', '0.72.0') === '0.72.0', 'bump_version rekent goed');

console.log(`release_notes_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
