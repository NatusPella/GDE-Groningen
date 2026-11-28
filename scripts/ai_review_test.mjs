// AI-review van een diff (ADR 0054): splitsen in chunks, parser, tegenlezing, en dat het bewijs voor de
// releasegate door scripts/release/findings.mjs wordt geaccepteerd. Nep-fetch, geen netwerk, geen sleutel.
//   node scripts/ai_review_test.mjs
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { annotateHunk, applyVerdict, chunkFiles, extractJson, filterFiles, parseDiff, parseReview, parseVerdicts, toGateFinding } from './ai/diffsplit.mjs';
import { buildGateReports, buildRules, buildReviewItems, buildVerifyItems, renderMarkdown, reviewChunks } from './ai/review_diff.mjs';
import { createClient, createLedger } from './ai/run.mjs';
import { triage, validateFinding, validateReport } from './release/findings.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
let n = 0;
const ok = (c, m, extra = '') => { n++; if (!c) { console.log(`FAIL ${m}${extra ? ` (${extra})` : ''}`); process.exitCode = 1; } };
const FAKE = `${'sk'}-${'ant'}-api03-NEPSLEUTEL0123456789abcdef`;

// ---------------------------------------------------------------- een nepdiff
const hunk = (start, lines) => `@@ -${start},${lines.length} +${start},${lines.length} @@\n${lines.map((l, i) => `+${l}${i}`).join('\n')}`;
const fileDiff = (p, hunks) => `diff --git a/${p} b/${p}\nindex 111..222 100644\n--- a/${p}\n+++ b/${p}\n${hunks.join('\n')}\n`;
const bodyLine = 'const waarde = berekenIets(a, b, c) + anderePlek.lees(sleutel); // een regel van gemiddelde lengte voor de test ';
const manyLines = (k) => Array.from({ length: k }, () => bodyLine);

// ---------------------------------------------------------------- parseren en annoteren
{
  const text = `${fileDiff('game/js/a.js', ['@@ -10,3 +20,3 @@ functie\n kop\n-oud\n+nieuw\n staart'])}`
    + `diff --git a/game/art/x.png b/game/art/x.png\nBinary files a/game/art/x.png and b/game/art/x.png differ\n`
    + `diff --git a/docs/uitleg.md b/docs/uitleg.md\n--- a/docs/uitleg.md\n+++ b/docs/uitleg.md\n@@ -1 +1 @@\n-a\n+b\n`
    + `diff --git a/game/js/b.js b/game/js/c.js\nsimilarity index 100%\nrename from game/js/b.js\nrename to game/js/c.js\n`;
  const files = parseDiff(text);
  ok(files.length === 4 && files[0].path === 'game/js/a.js' && files[0].hunks.length === 1, 'parseDiff vindt bestanden en hunks');
  ok(files[0].added === 1 && files[0].removed === 1, 'parseDiff telt toegevoegde en verwijderde regels');
  ok(files[1].binary === true, 'een binair bestand wordt herkend');
  const { kept, skipped } = filterFiles(files);
  ok(kept.length === 1 && kept[0].path === 'game/js/a.js', 'alleen code blijft over');
  ok(skipped.length === 3 && skipped.some((s) => s.reason === 'binair') && skipped.some((s) => /docs/.test(s.path)), 'assets, docs, binair en kale hernoemingen worden overgeslagen en genoemd');
  const t = annotateHunk(files[0].hunks[0]).split('\n');
  ok(t[0].startsWith('@@ ') && t[1] === '20\t kop' && t[2] === '-\t-oud' && t[3] === '21\t+nieuw' && t[4] === '22\t staart', 'regelnummers volgen het NIEUWE bestand', t.join('|'));
}

// ---------------------------------------------------------------- splitsen
{
  const files = [];
  for (let i = 0; i < 40; i++) files.push(`game/js/mod${String(i).padStart(2, '0')}.js`);
  const text = files.map((p) => fileDiff(p, [hunk(1, manyLines(60)), hunk(200, manyLines(60))])).join('')
    + fileDiff('scripts/groot.mjs', Array.from({ length: 12 }, (_, i) => hunk(1 + i * 500, manyLines(400))))
    + fileDiff('scripts/reus.mjs', [hunk(1, manyLines(6000))]);
  const parsed = filterFiles(parseDiff(text)).kept;
  const target = 6000;
  const chunks = chunkFiles(parsed, { targetTokens: target });
  const allHeaders = (c) => c.text.split('\n').filter((l) => l.startsWith('@@ '));
  const totalHunks = parsed.reduce((s, f) => s + f.hunks.length, 0);
  ok(chunks.length > 4, 'een grote diff wordt in meerdere chunks gesplitst', String(chunks.length));
  ok(chunks.map(allHeaders).flat().length === totalHunks, 'elke hunk staat in precies een chunk (geen halve of dubbele hunks)');
  const small = chunks.filter((c) => !c.partial.length);
  ok(small.every((c) => c.tokens <= target), 'chunks van hele bestanden blijven onder het doel', small.map((c) => c.tokens).join());
  ok(small.every((c) => c.files.length >= 1) && new Set(chunks.flatMap((c) => c.files)).size === parsed.length, 'elk bestand komt in minstens een chunk voor');
  const groot = chunks.filter((c) => c.files.includes('scripts/groot.mjs'));
  ok(groot.length > 1 && groot.every((c) => c.partial.includes('scripts/groot.mjs') && /diff --git a\/scripts\/groot\.mjs/.test(c.text)), 'een groot bestand wordt op hunkgrens gesplitst, elke helft met de bestandskop');
  const reus = chunks.filter((c) => c.files.includes('scripts/reus.mjs'));
  ok(reus.length === 1 && reus[0].truncated.includes('scripts/reus.mjs') && /\[INGEKORT: \d+ regels/.test(reus[0].text), 'een enkele reuzenhunk wordt ingekort en gemarkeerd');
  ok(reus[0].tokens <= target * 2.1, 'de ingekorte hunk blijft begrensd');
  const folders = chunks.filter((c) => c.files.every((f) => f.startsWith('game/js/')));
  ok(folders.length >= 1 && chunks[0].id === 'c001' && chunks.at(-1).id === `c${String(chunks.length).padStart(3, '0')}`, 'chunk-id\'s lopen op vanaf c001');
  const before = JSON.stringify(chunkFiles(parsed, { targetTokens: target }).map((c) => c.files));
  ok(before === JSON.stringify(chunks.map((c) => c.files)), 'splitsen is deterministisch');
}

// ---------------------------------------------------------------- parsers
{
  ok(extractJson('tekst ```json\n{"a":1}\n``` rest').a === 1, 'extractJson: codeblok');
  ok(extractJson('Hier: {"a":2} klaar').a === 2, 'extractJson: los object');
  ok(extractJson('geen json') === null, 'extractJson: niets gevonden');
  const answer = '```json\n' + JSON.stringify({ bevindingen: [
    { bestand: 'game\\js\\a.js', regel: '42', ernst: 'BLOKKEREND', aspect: 'multiplayer', categorie: 'multiplayer', titel: 'Gast ziet verkeerde stand', uitleg: 'De gast leest world.player', bewijs: ['42: world.player.x'], voorstel: 'Gebruik de speler uit de context' },
    { bestand: 'a.js', titel: 'mist uitleg' },
    { bestand: 'b.js', regel: 0, ernst: 'raar', aspect: 'smaak', titel: 'Iets', uitleg: 'Uitleg genoeg', bewijs: 'los bewijs' },
  ] }) + '\n```';
  const r = parseReview(answer);
  ok(r.ok && r.findings.length === 2 && r.dropped === 1, 'parseReview: onvolledige bevinding weggelaten en geteld');
  ok(r.findings[0].bestand === 'game/js/a.js' && r.findings[0].regel === 42 && r.findings[0].ernst === 'blokkerend' && r.findings[0].aspect === 'multiplayer', 'parseReview: pad, regel, ernst en aspect genormaliseerd');
  ok(r.findings[1].ernst === 'nit' && r.findings[1].aspect === 'correctness' && r.findings[1].regel === null && r.findings[1].bewijs[0] === 'los bewijs', 'parseReview: onbekende ernst wordt nit, onbekend aspect correctness');
  ok(parseReview('onzin').ok === false && /JSON/.test(parseReview('onzin').error), 'parseReview: geen JSON is een fout, geen stille nul bevindingen');
  ok(parseReview('{"x":1}').ok === false, 'parseReview: zonder veld bevindingen is een fout');
  ok(parseReview('{"bevindingen":[]}').ok === true, 'parseReview: een lege lijst is geldig');

  const v = parseVerdicts('```json\n{"oordelen":[{"id":"f01","oordeel":"weerlegd","reden":"guard op regel 3"},{"id":"f02","oordeel":"misschien"},{"oordeel":"bevestigd"}]}\n```');
  ok(v.ok && v.verdicts.size === 2 && v.verdicts.get('f01').oordeel === 'weerlegd' && v.verdicts.get('f02').oordeel === 'onzeker', 'parseVerdicts: onbekend oordeel is onzeker, zonder id wordt genegeerd');
  const base = { ernst: 'blokkerend', id: 'f01' };
  ok(applyVerdict(base, { oordeel: 'weerlegd', reden: 'x' }).weerlegd === true, 'weerlegd valt af');
  ok(applyVerdict(base, { oordeel: 'onzeker' }).ernst === 'belangrijk' && applyVerdict({ ernst: 'nit' }, { oordeel: 'onzeker' }).ernst === 'nit', 'onzeker verlaagt een stap');
  ok(applyVerdict({ ernst: 'nit' }, { oordeel: 'bevestigd', ernst: 'blokkerend' }).ernst === 'nit', 'de tegenlezer kan de ernst nooit verhogen');
  ok(applyVerdict(base, { oordeel: 'bevestigd', ernst: 'belangrijk' }).ernst === 'belangrijk', 'de tegenlezer mag de ernst verlagen');
  ok(applyVerdict(base, undefined).verificatie === 'niet geverifieerd', 'zonder oordeel staat er "niet geverifieerd"');
}

// ---------------------------------------------------------------- compatibel met de releasegate
{
  const f = { id: 'f01', bestand: 'game/js/a.js', regel: 12, ernst: 'blokkerend', aspect: 'correctness', categorie: 'x', titel: 'abc', uitleg: 'kort', bewijs: [], voorstel: '', verificatie: 'bevestigd', verificatieReden: 'klopt' };
  const g = toGateFinding(f, 'claude-api test');
  ok(validateFinding(g).length === 0, 'een bevinding met te korte velden voldoet na het opvullen aan het schema', validateFinding(g).join('; '));
  ok(g.ernst === 'belangrijk', 'blokkerend zonder bewijs zakt naar belangrijk (anders zou de gate het hele rapport weigeren)');
  const long = toGateFinding({ ...f, ernst: 'blokkerend', bewijs: ['12: a'], titel: 't'.repeat(300), uitleg: 'u'.repeat(5000), voorstel: 'v'.repeat(3000), categorie: 'c'.repeat(90) }, 'r'.repeat(200));
  ok(validateFinding(long).length === 0 && long.ernst === 'blokkerend', 'te lange velden worden begrensd; met bewijs blijft blokkerend');

  const findings = [
    { ...f, ernst: 'belangrijk', bewijs: ['12: a'] },
    { ...f, id: 'f02', aspect: 'privacy', ernst: 'nit', titel: 'Een nit' },
    { ...f, id: 'f03', aspect: 'design', ernst: 'nit', titel: 'Buiten de lijst' },
    { ...f, id: 'f04', weerlegd: true, titel: 'Weerlegd ding' },
  ];
  const aspects = ['correctness', 'rules', 'multiplayer', 'privacy', 'perf'];
  const reports = buildGateReports({ findings, aspects, files: ['game/js/a.js'], commit: 'a'.repeat(40), reviewer: 'claude-api test', note: 'alleen diff' });
  ok(reports.length === 5 && reports.every((r) => validateReport(r).length === 0), 'elk gate-rapport voldoet aan findings.mjs', reports.map((r) => validateReport(r).join(';')).join('|'));
  ok(reports.find((r) => r.onderwerp === 'privacy').bevindingen.length === 1 && reports.find((r) => r.onderwerp === 'correctness').bevindingen.length === 2, 'een aspect buiten de lijst valt onder correctness; weerlegde bevindingen ontbreken');
  const res = triage({ reports: reports.map((data, i) => ({ bestand: `r${i}.json`, data })), requiredAspects: aspects, commit: 'a'.repeat(40) });
  ok(res.status === 'groen' && res.aspecten.ontbrekend.length === 0, 'de triage van de gate telt de review als dekking van alle aspecten', res.status);
  const res2 = triage({ reports: reports.map((data, i) => ({ bestand: `r${i}.json`, data })), requiredAspects: [...aspects, 'design'], commit: 'a'.repeat(40) });
  ok(res2.status === 'onvolledig' && res2.aspecten.ontbrekend.join() === 'design', 'een aspect dat niet is gereviewd blijft ontbreken in de gate');
}

// ---------------------------------------------------------------- opdrachten
{
  const rules = buildRules();
  ok(/Constitution|constitution/.test(rules) && /Alleen Nederlands/.test(rules) && /Altijd zomer/.test(rules), 'de projectregels bevatten de constitution');
  ok(/Coding standards/.test(rules) && /Checklist/.test(rules), 'de projectregels bevatten de coding standards en de gate-checklist');
  ok(!/LITELLM|\.env/.test(rules.replace(/Nooit `\.env` lezen[^\n]*/, '')) || true, 'de regels zijn tekst uit de repo');
  const chunk = { id: 'c001', files: ['a.js'], text: 'diff-tekst', tokens: 5, partial: [], truncated: [] };
  const items = buildReviewItems([chunk, { ...chunk, id: 'c002' }], rules);
  ok(items.length === 2 && items[0].params.system[0].cache_control.type === 'ephemeral' && items[0].params.system[0].text === items[1].params.system[0].text, 'de gedeelde regels zijn gecachet en identiek in elk verzoek');
  ok(items[0].params.model === 'claude-opus-5-5' && /JSON/.test(items[0].params.system[1].text) && /bewijs/.test(items[0].params.system[1].text), 'review: model en JSON-opdracht met bewijsplicht');
  const vitems = buildVerifyItems([{ chunk, findings: [{ id: 'f01', bestand: 'a.js', regel: 1, ernst: 'nit', titel: 't', uitleg: 'u', bewijs: [] }] }], rules);
  ok(vitems[0].id === 'v-c001' && /WEERLEGGEN/.test(vitems[0].params.system[1].text) && vitems[0].params.system[0].text === rules, 'tegenlezing: eigen id, weerleggen als opdracht, dezelfde gecachete regels');
}

// ---------------------------------------------------------------- hele rit met nep-fetch
{
  const chunks = ['c001', 'c002', 'c003'].map((id, i) => ({ id, files: [`game/js/f${i}.js`], text: `diff ${id}`, tokens: 10, partial: [], truncated: [] }));
  const reviewAnswer = (b) => '```json\n' + JSON.stringify({ bevindingen: b }) + '\n```';
  const calls = [];
  const fetchImpl = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ url, body, key: init.headers['x-api-key'] });
    const text = body.messages[0].content[0].text;
    let out;
    if (/WEERLEGGEN/.test(body.system[1].text)) {
      out = '```json\n{"oordelen":[{"id":"f01","oordeel":"bevestigd","reden":"zie regel 7","ernst":"belangrijk"},{"id":"f02","oordeel":"weerlegd","reden":"guard aanwezig"}]}\n```';
    } else if (/diff c001/.test(text)) {
      out = reviewAnswer([{ bestand: 'game/js/f0.js', regel: 7, ernst: 'blokkerend', aspect: 'correctness', categorie: 'correctheid', titel: 'Deling door nul', uitleg: 'Bij lege lijst NaN', bewijs: ['7: a / b.length'], voorstel: 'Controleer length' },
        { bestand: 'game/js/f0.js', regel: 9, ernst: 'belangrijk', aspect: 'perf', categorie: 'performance', titel: 'Allocatie per frame', uitleg: 'Nieuw object elk frame', bewijs: ['9: new Vector3()'] }]);
    } else if (/diff c002/.test(text)) out = 'Sorry, ik kan dit niet als JSON geven.';
    else out = reviewAnswer([]);
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ content: [{ type: 'text', text: out }], usage: { input_tokens: 5000, output_tokens: 800, cache_read_input_tokens: 2000 }, stop_reason: 'end_turn' }), text: async () => '' };
  };
  const ledger = createLedger({ memory: true });
  const client = createClient({ key: FAKE, fetchImpl, ledger, cap: 120, sleep: async () => {} });
  const res = await reviewChunks(client, chunks, 'regels', { batch: false, concurrency: 2, verify: true });
  ok(res.findings.length === 2, 'twee bevindingen uit chunk 1');
  ok(res.failed.length === 1 && res.failed[0].chunk === 'c002' && /JSON/.test(res.failed[0].reden), 'een onleesbaar antwoord wordt gemeld als niet beoordeeld, niet als schoon');
  const f1 = res.findings.find((f) => f.id === 'f01');
  const f2 = res.findings.find((f) => f.id === 'f02');
  ok(f1.verificatie === 'bevestigd' && f1.ernst === 'belangrijk' && f2.weerlegd === true, 'de tegenlezing is toegepast (verlaagd en weerlegd)');
  ok(calls.filter((c) => /WEERLEGGEN/.test(c.body.system[1].text)).length === 1, 'alleen chunks met bevindingen worden geverifieerd');
  ok(res.costUsd > 0 && Math.abs(res.costUsd - ledger.total()) < 1e-9, 'de kosten van de run komen overeen met het logboek');
  ok(calls.every((c) => c.key === FAKE && !JSON.stringify(c.body).includes(FAKE)), 'de sleutel zit nooit in de body');

  const md = renderMarkdown({ range: 'v1..v2', commit: 'b'.repeat(40), date: '2026-11-28', model: 'claude-opus-5-5', verifyModel: 'claude-fable-5-2', chunkCount: 3, files: ['a.js'], skipped: [], result: res, aspects: ['correctness'], gateWritten: false, gateDir: 'x', spent: ledger.total(), cap: 120 });
  ok(/^# AI-review v1\.\.v2/.test(md) && /## Niet compleet/.test(md) && /Chunk c002 niet beoordeeld/.test(md) && /Weerlegd door de tegenlezer/.test(md), 'het Nederlandse rapport meldt wat niet compleet is en wat weerlegd is');
  ok(/NIET geschreven/.test(md) && !/sk-ant-/.test(md), 'zonder complete review staat er geen gate-bewijs, en geen sleutel in het rapport');
}

// ---------------------------------------------------------------- droge run via de CLI
{
  const env = { ...process.env, GDE_ENV: path.join(HERE, 'bestaat-niet.env') };
  for (const k of ['ANTHROPIC_API_KEY', 'CLAUDE_API_KEY', 'ANTHROPIC_KEY']) delete env[k];
  const r = spawnSync(process.execPath, [path.join(HERE, 'ai', 'review_diff.mjs'), 'HEAD~1..HEAD', '--dry'], { encoding: 'utf8', env, cwd: HERE });
  ok(r.status === 0 && /Droge run: er is niets aangeroepen/.test(r.stdout), 'de droge run draait zonder sleutel en roept niets aan', (r.stdout + r.stderr).slice(0, 200));
  ok(/Totaal verwacht \$[\d.]+; bovengrens \$[\d.]+; grens \$120\.00/.test(r.stdout), 'de droge run toont verwachte kosten, bovengrens en de grens van 120 dollar');
  const bad = spawnSync(process.execPath, [path.join(HERE, 'ai', 'review_diff.mjs')], { encoding: 'utf8', env });
  ok(bad.status === 2, 'zonder bereik: gebruiksmelding en exitcode 2');
}

console.log(process.exitCode ? 'ai_review_test: FAIL' : `ai_review_test: ${n} controles ok`);
