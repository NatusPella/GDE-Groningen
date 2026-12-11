// AI code review of a git diff with the Claude API (ADR 0054), for the release gate (ADR 0034).
//
//   node scripts/ai/review_diff.mjs v0.66.0..origin/main --dry          tokens and estimated cost, no call
//   node scripts/ai/review_diff.mjs v0.66.0..origin/main                review (Batch API, 50% off) + verification
//   node scripts/ai/review_diff.mjs v0.66.0..origin/main --direct       direct calls in parallel instead of a batch
//
// Options: --cap=<usd> (default 120, over the whole ledger) --model=claude-opus-5-5 --verify-model=claude-fable-5-2
//   --chunk-tokens=30000 --max-chunks=<n> (try a few first) --no-verify --concurrency=4 --include=<tekst> --exclude=<tekst>
//   --aspects=correctness,rules,multiplayer,privacy,perf --out-dir=docs/reviews --gate-dir=<run>/reviews --date=<jjjj-mm-dd>
//
// Output: <out-dir>/AI-REVIEW-<datum>.md (Dutch), AI-REVIEW-<datum>.json (everything, incl. refuted
// findings) and, only when every chunk was reviewed completely, one report per aspect in
// <gate-dir>/<aspect>.json in the format of scripts/release/findings.mjs. Point --gate-dir at
// <gate-run>/reviews so `release_gate.mjs --stage=review --finalize` picks them up.
// The review sees the diff only (no repo, no tests run, no game started): it narrows the human
// reviewers' work, it does not replace them.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DEFAULT_CAP, estimateRun, openClient, parseArgs } from './run.mjs';
import { formatUsd } from './pricing.mjs';
import { textMatcher } from '../lib/text_match.mjs';
import { scrub } from './keys.mjs';
import { chunkCacheKey, createCache, stripRunFields } from './reviewcache.mjs';
import {
  DEFAULT_CHUNK_TOKENS, DEFAULT_EXCLUDE, applyVerdict, chunkFiles, filterFiles, parseDiff, parseReview, parseVerdicts, toGateFinding,
} from './diffsplit.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DEFAULT_ASPECTS = ['correctness', 'rules', 'multiplayer', 'privacy', 'perf'];
export const REVIEW_MODEL = 'claude-opus-5-5';
export const VERIFY_MODEL = 'claude-fable-5-2';
export const DEFAULT_CACHE_DIR = 'scripts/ai/cache';

// ---------------------------------------------------------------- prompts

const section = (text, from, to) => {
  const a = text.indexOf(from);
  if (a < 0) return '';
  const b = to ? text.indexOf(to, a + from.length) : -1;
  return text.slice(a, b < 0 ? undefined : b).trim();
};

// The project rules every request shares (cached): the constitution, the coding standards and the
// release gate's code-review checklist.
export function buildRules(root = ROOT) {
  const read = (p) => { try { return fs.readFileSync(path.join(root, p), 'utf8'); } catch { return ''; } };
  const constitution = section(read('AGENTS.md'), '## Constitution', '## Werkwijze');
  const standards = read('.specs-fire/standards/coding-standards.md').trim();
  const checklist = section(read('scripts/release/prompts/code-review.md'), '## Checklist', '## Output');
  return [
    '# Projectregels van GDE Groningen (Three.js + Electron, open-wereld-komedie in Groningen)',
    constitution,
    '# Coding standards (samenvatting van de repo-eigen standaard)',
    standards,
    '# Checklist van de releasegate',
    checklist,
  ].filter(Boolean).join('\n\n');
}

const SEVERITY_TEXT = `Ernst: "blokkerend" = geen release zo (crash, kapotte save, dataverlies, gast of host ziet verkeerde staat, geheim of persoonsgegeven, regel uit de constitution geschonden), alleen met bewijs; `
  + '"belangrijk" = echte fout of regressie die geen release blokkeert; "nit" = klein of twijfelachtig.';

export const REVIEW_ROLE = `Je bent de code-reviewer van de releasegate. Je krijgt een deel (chunk) van de diff tussen twee commits.
Zoek echte problemen die de wijziging introduceert:
- correctness: bugs, off-by-one, lege of dubbele invoer, races, vergeten aanroepers, stille fouten;
- saves: breken van bestaande saves of opslagsleutels (gde-*), ontbrekende migratie;
- multiplayer (Samen spelen): regressies voor host of gast, nieuwe aanname dat er één speler is (world.player), voortgang of beloning niet per speler, wegvallen of later aansluiten;
- NaN of ongeldige geometrie (deling door nul, lege arrays, ontbrekende velden in vertices, normals of matrices);
- geheugen en prestaties: lekken (listeners, geometrieen, materialen die niet worden vrijgegeven), allocaties of zware berekeningen per frame, O(n^2) in hete paden;
- de constitution: speltekst alleen Nederlands, geen echte merken of personen in speltekst of beeld, altijd zomer (geen winter of sneeuw), geen geheimen of echte persoonsgegevens, geen externe dienst buiten de goedgekeurde uitzonderingen, satire zonder getoond leed buiten PvP.
Regels:
- Beoordeel alleen wat de diff verandert. Bestaande schuld, stijl (2 spaties, quotes) en smaak zijn geen bevinding.
- Elke bevinding heeft bewijs: citeer de relevante diff-regel(s) met hun regelnummer. Zonder bewijs geen bevinding; speculeer niet. Een leeg resultaat is goed als er niets is.
- Elke diff-regel staat met zijn regelnummer in het NIEUWE bestand vooraan (kolom voor de tab); een verwijderde regel heeft "-". Gebruik dat nummer als "regel".
- Een bestand kan over meerdere chunks verdeeld zijn of zijn ingekort ([INGEKORT]); zeg niets over wat je niet ziet.
- ${SEVERITY_TEXT}
Antwoord met uitsluitend een JSON-object in een enkel \`\`\`json-blok, zonder tekst eromheen:
{"bevindingen":[{"bestand":"pad/in/repo.js","regel":123,"ernst":"belangrijk","aspect":"correctness|rules|multiplayer|privacy|perf","categorie":"korte soort (bijv. correctheid, save, multiplayer, taal, performance)","titel":"korte titel (max 100 tekens)","uitleg":"wat gaat er mis en wanneer, in het Nederlands (max 1200 tekens)","bewijs":["123: de geciteerde regel"],"voorstel":"hoe te herstellen (max 500 tekens)"}]}`;

export const VERIFY_ROLE = `Je bent de tegenlezer van een code-review. Je krijgt dezelfde diff-chunk en de bevindingen van de eerste reviewer.
Jouw taak is elke bevinding te WEERLEGGEN: zoek in de diff naar bewijs dat het geen fout is (een guard, een eerdere controle, bedoeld gedrag, een test of een bijbehorende wijziging in dezelfde chunk, een verkeerd gelezen regel of regelnummer).
- "weerlegd" als de diff het tegendeel laat zien of het bewijs niet klopt.
- "bevestigd" alleen als je de fout zelf in de diff kunt aanwijzen en er geen tegenbewijs is.
- "onzeker" als het afhangt van code buiten deze diff die je niet ziet.
Je mag de ernst alleen verlagen, nooit verhogen. ${SEVERITY_TEXT}
Antwoord met uitsluitend een JSON-object in een enkel \`\`\`json-blok:
{"oordelen":[{"id":"f01","oordeel":"bevestigd|weerlegd|onzeker","reden":"een of twee zinnen, in het Nederlands","ernst":"blokkerend|belangrijk|nit"}]}`;

const rulesBlock = (rules) => ({ type: 'text', text: rules, cache_control: { type: 'ephemeral' } });

export function chunkIntro(chunk) {
  return `Chunk ${chunk.id}: ${chunk.files.length} bestand(en): ${chunk.files.join(', ')}`
    + `${chunk.truncated.length ? `\nLet op: ingekort: ${chunk.truncated.join(', ')}` : ''}`
    + `${chunk.partial.length ? `\nLet op: slechts een deel van ${chunk.partial.join(', ')}` : ''}`;
}

export function buildReviewItems(chunks, rules, { model = REVIEW_MODEL, maxTokens = 8000 } = {}) {
  return chunks.map((c) => ({
    id: c.id,
    params: {
      model,
      max_tokens: maxTokens,
      system: [rulesBlock(rules), { type: 'text', text: REVIEW_ROLE }],
      messages: [{ role: 'user', content: [{ type: 'text', text: `${chunkIntro(c)}\n\n<diff>\n${c.text}\n</diff>` }] }],
    },
  }));
}

export function buildVerifyItems(chunkFindings, rules, { model = VERIFY_MODEL, maxTokens = 6000 } = {}) {
  return chunkFindings.map(({ chunk, findings }) => ({
    id: `v-${chunk.id}`,
    params: {
      model,
      max_tokens: maxTokens,
      system: [rulesBlock(rules), { type: 'text', text: VERIFY_ROLE }],
      messages: [{
        role: 'user',
        content: [
          { type: 'text', text: `${chunkIntro(chunk)}\n\n<diff>\n${chunk.text}\n</diff>` },
          {
            type: 'text',
            text: `Bevindingen van de eerste reviewer:\n${JSON.stringify(findings.map((f) => ({
              id: f.id, bestand: f.bestand, regel: f.regel, ernst: f.ernst, titel: f.titel, uitleg: f.uitleg, bewijs: f.bewijs,
            })), null, 1)}`,
          },
        ],
      }],
    },
  }));
}

// ---------------------------------------------------------------- the review itself

// Runs pass 1 (review) and pass 2 (verification) with an object that has runAll() (the real client
// or a test double). Returns everything the report needs.
export async function reviewChunks(client, chunks, rules, opts = {}) {
  const { batch = true, concurrency = 4, verify = true, model = REVIEW_MODEL, verifyModel = VERIFY_MODEL, log = () => {}, cache = null } = opts;
  const failed = [];
  let cost = 0;

  // Cache: a chunk with the same diff text, models and instructions is not reviewed again.
  const keyOf = (c) => chunkCacheKey(c, { model, verifyModel, verify, reviewRole: REVIEW_ROLE, verifyRole: VERIFY_ROLE, rules });
  const keys = new Map();
  const hits = new Map();
  const todo = [];
  for (const c of chunks) {
    const key = cache ? keyOf(c) : null;
    keys.set(c.id, key);
    const hit = key && cache.get(key);
    if (hit) hits.set(c.id, hit); else todo.push(c);
  }
  if (cache) log(`Cache: ${hits.size} van ${chunks.length} chunks al beoordeeld, ${todo.length} nieuw.`);

  log(`Pass 1: ${todo.length} chunks reviewen met ${model} (${batch ? 'batch' : 'direct'})...`);
  const first = todo.length ? await client.runAll(buildReviewItems(todo, rules, { model }), { batch, concurrency }) : new Map();
  const fresh = new Map(); // chunk id -> { findings, review }
  const withFindings = [];
  let dropped = 0;
  let seq = 0;
  for (const c of todo) {
    const r = first.get(c.id);
    if (!r || !r.ok) { failed.push({ chunk: c.id, files: c.files, reden: (r && r.error) || 'geen antwoord' }); continue; }
    cost += r.costUsd || 0;
    const parsed = parseReview(r.text);
    if (!parsed.ok || r.stopReason === 'max_tokens') {
      failed.push({ chunk: c.id, files: c.files, reden: r.stopReason === 'max_tokens' ? 'antwoord afgekapt (max_tokens)' : parsed.error });
      continue;
    }
    dropped += parsed.dropped;
    const list = parsed.findings.map((f) => ({ ...f, id: `f${String(++seq).padStart(2, '0')}`, chunk: c.id }));
    fresh.set(c.id, { findings: list, review: { text: r.text, costUsd: r.costUsd || 0, stopReason: r.stopReason || null }, dropped: parsed.dropped });
    if (list.length) withFindings.push({ chunk: c, findings: list });
  }

  const verdictFailures = [];
  const verdicts = new Map();
  const verifyText = new Map(); // chunk id -> { text, costUsd }
  const verifyFailed = new Set();
  if (verify && withFindings.length) {
    log(`Pass 2: ${withFindings.length} chunks met bevindingen verifiëren met ${verifyModel}...`);
    const second = await client.runAll(buildVerifyItems(withFindings, rules, { model: verifyModel }), { batch, concurrency });
    for (const { chunk } of withFindings) {
      const r = second.get(`v-${chunk.id}`);
      if (!r || !r.ok) { verdictFailures.push({ chunk: chunk.id, reden: (r && r.error) || 'geen antwoord' }); verifyFailed.add(chunk.id); continue; }
      cost += r.costUsd || 0;
      const parsed = parseVerdicts(r.text);
      if (!parsed.ok) { verdictFailures.push({ chunk: chunk.id, reden: parsed.error }); verifyFailed.add(chunk.id); continue; }
      verifyText.set(chunk.id, { text: r.text, costUsd: r.costUsd || 0 });
      for (const [id, v] of parsed.verdicts) verdicts.set(id, v);
    }
  }

  // Merge in chunk order, number the findings, and store the fresh chunks in the cache.
  const final = [];
  let n = 0;
  const number = (f, chunkId) => ({ ...f, id: `f${String(++n).padStart(2, '0')}`, chunk: chunkId });
  for (const c of chunks) {
    if (hits.has(c.id)) {
      for (const f of hits.get(c.id).findings) final.push(number(f, c.id));
      continue;
    }
    const got = fresh.get(c.id);
    if (!got) continue;
    const done = got.findings.map((f) => applyVerdict(f, verify ? verdicts.get(f.id) : null));
    const numbered = done.map((f) => number(stripRunFields(f), c.id));
    final.push(...numbered);
    const complete = !verify || !got.findings.length || !verifyFailed.has(c.id);
    if (cache && complete) {
      // een weigering van de cache (de tekst lijkt op een sleutel, bijvoorbeeld een nepsleutel in de diff) mag een betaalde review niet afbreken: zonder cache verder
      try {
        cache.put(keys.get(c.id), {
          chunkFiles: c.files, model, verifyModel: verify ? verifyModel : null,
          review: got.review, verify: verifyText.get(c.id) || null,
          findings: numbered.map(stripRunFields),
        });
      } catch (e) { console.warn(`Chunk ${c.id} niet gecachet (${e.message}); de review gaat door.`); }
    }
  }
  return { findings: final, failed, verdictFailures, dropped, costUsd: cost, cached: hits.size, reviewed: fresh.size };
}

// ---------------------------------------------------------------- output

const SEVERITY_ORDER = ['blokkerend', 'belangrijk', 'nit'];

export function buildGateReports({ findings, aspects, files, commit, reviewer, note }) {
  const reports = [];
  for (const aspect of aspects) {
    const mine = findings.filter((f) => !f.weerlegd && (f.aspect === aspect || (!aspects.includes(f.aspect) && aspect === 'correctness')));
    reports.push({
      onderwerp: aspect,
      reviewer,
      commit,
      dekking: { bestanden: files, aspecten: [aspect], opmerking: note },
      bevindingen: mine.map((f) => toGateFinding({ ...f, aspect: aspects.includes(f.aspect) ? f.aspect : 'correctness' }, reviewer)),
    });
  }
  return reports;
}

export function renderMarkdown({ range, commit, date, model, verifyModel, chunkCount, files, skipped, result, aspects, gateWritten, gateDir, spent, cap }) {
  const live = result.findings.filter((f) => !f.weerlegd);
  const refuted = result.findings.filter((f) => f.weerlegd);
  const lines = [];
  lines.push(`# AI-review ${range} (${date})`, '');
  lines.push(`Gemaakt met de Claude-API (ADR 0054): review met ${model}, tegenlezing met ${verifyModel}. Commit ${commit.slice(0, 10)}.`);
  lines.push('De review ziet alleen de diff: geen repo, geen testrun, geen spel in beeld. Een mens leest de bevindingen en beslist.', '');
  lines.push('## Samenvatting', '');
  lines.push(`- Bestanden beoordeeld: ${files.length} in ${chunkCount} chunks; overgeslagen: ${skipped.length} (assets, data, docs, binair).`);
  lines.push(`- Bevindingen na tegenlezing: ${live.filter((f) => f.ernst === 'blokkerend').length} blokkerend, ${live.filter((f) => f.ernst === 'belangrijk').length} belangrijk, ${live.filter((f) => f.ernst === 'nit').length} nit; weerlegd: ${refuted.length}.`);
  lines.push(`- Kosten van deze run: ${formatUsd(result.costUsd)}; totaal uitgegeven volgens het logboek: ${formatUsd(spent)} van de grens ${formatUsd(cap)}.`);
  lines.push(`- Gate-bewijs: ${gateWritten ? `geschreven naar ${gateDir} (aspecten: ${aspects.join(', ')})` : 'NIET geschreven omdat de review niet compleet is (zie hieronder)'}.`, '');
  if (result.failed.length || result.verdictFailures.length || result.dropped) {
    lines.push('## Niet compleet', '');
    for (const f of result.failed) lines.push(`- Chunk ${f.chunk} niet beoordeeld (${f.reden}): ${f.files.join(', ')}`);
    for (const f of result.verdictFailures) lines.push(`- Chunk ${f.chunk}: tegenlezing mislukt (${f.reden}); die bevindingen staan als "niet geverifieerd".`);
    if (result.dropped) lines.push(`- ${result.dropped} onvolledige bevinding(en) van het model weggelaten.`);
    lines.push('');
  }
  for (const sev of SEVERITY_ORDER) {
    const list = live.filter((f) => f.ernst === sev);
    lines.push(`## ${sev[0].toUpperCase()}${sev.slice(1)} (${list.length})`, '');
    if (!list.length) { lines.push('Geen.', ''); continue; }
    for (const f of list) {
      lines.push(`### ${f.titel}`, '');
      lines.push(`- Plek: \`${f.bestand}${f.regel ? `:${f.regel}` : ''}\` · aspect: ${f.aspect} · categorie: ${f.categorie} · verificatie: ${f.verificatie}`);
      lines.push(`- Uitleg: ${f.uitleg}`);
      if (f.bewijs.length) lines.push(`- Bewijs: ${f.bewijs.map((b) => `\`${b.replace(/`/g, "'")}\``).join('; ')}`);
      if (f.voorstel) lines.push(`- Voorstel: ${f.voorstel}`);
      if (f.verificatieReden) lines.push(`- Tegenlezer: ${f.verificatieReden}`);
      lines.push('');
    }
  }
  if (refuted.length) {
    lines.push('## Weerlegd door de tegenlezer', '');
    for (const f of refuted) lines.push(`- \`${f.bestand}${f.regel ? `:${f.regel}` : ''}\` ${f.titel}: ${f.verificatieReden || '(geen reden)'}`);
    lines.push('');
  }
  return `${lines.join('\n')}\n`;
}

// ---------------------------------------------------------------- cache import

// Fills the cache from the saved result of an earlier run (AI-REVIEW-<datum>.json): the raw answers
// of that run were not saved, but its chunks and final findings were. `oldChunks` are the chunks of
// the same range, cut again with the same settings; a chunk only counts when its id and files match
// the saved one, so a changed chunking never fills the cache with the wrong findings.
export function importEntries(saved, oldChunks, { rules, model = saved.model, verifyModel = saved.verifyModel, verify = true } = {}) {
  const entries = [];
  const skipped = [];
  for (const sc of saved.chunks || []) {
    const c = oldChunks.find((x) => x.id === sc.id);
    if (!c || JSON.stringify(c.files) !== JSON.stringify(sc.files)) { skipped.push(sc.id); continue; }
    if ((saved.failed || []).some((f) => f.chunk === sc.id) || (saved.verdictFailures || []).some((f) => f.chunk === sc.id)) { skipped.push(sc.id); continue; }
    const mine = (saved.findings || []).filter((f) => f.chunk === sc.id).map(stripRunFields);
    const key = chunkCacheKey(c, { model, verifyModel, verify, reviewRole: REVIEW_ROLE, verifyRole: VERIFY_ROLE, rules });
    const plain = mine.map(({ verificatie, verificatieReden, weerlegd, ...f }) => f);
    entries.push({
      key,
      entry: {
        chunkFiles: c.files, model, verifyModel: verify ? verifyModel : null, imported: true,
        review: { text: '```json\n' + JSON.stringify({ bevindingen: plain }) + '\n```', costUsd: 0, stopReason: 'end_turn' },
        verify: null,
        findings: mine,
      },
    });
  }
  return { entries, skipped };
}

// ---------------------------------------------------------------- git

function git(args) {
  const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1024 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git ${args[0]} mislukt: ${(r.stderr || '').trim().slice(0, 300)}`);
  return r.stdout;
}

// ---------------------------------------------------------------- main

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const range = args._[0] || (args.base && `${args.base}..${args.head || 'HEAD'}`);
  if (!range || !range.includes('..')) {
    console.error('Gebruik: node scripts/ai/review_diff.mjs <basis>..<kop> [--dry] [--cap=120] (zie de kop van dit bestand)');
    process.exit(2);
  }
  const cap = Number(args.cap) || DEFAULT_CAP;
  const model = String(args.model || REVIEW_MODEL);
  const verifyModel = String(args['verify-model'] || VERIFY_MODEL);
  const batch = !args.direct;
  const verify = !args['no-verify'];
  const date = String(args.date || new Date().toISOString().slice(0, 10));
  const aspects = String(args.aspects || DEFAULT_ASPECTS.join(',')).split(',').map((s) => s.trim()).filter(Boolean);
  const toRe = (s) => s.split(',').filter(Boolean).map((p) => textMatcher(p));

  const head = range.split('..')[1] || 'HEAD';
  const commit = git(['rev-parse', head]).trim();
  const parsed = parseDiff(git(['diff', '--no-color', '--no-ext-diff', '-U3', range]));
  const { kept, skipped } = filterFiles(parsed, {
    exclude: [...DEFAULT_EXCLUDE, ...(args.exclude ? toRe(String(args.exclude)) : [])],
    include: args.include ? toRe(String(args.include)) : undefined,
  });
  let chunks = chunkFiles(kept, { targetTokens: Number(args['chunk-tokens']) || DEFAULT_CHUNK_TOKENS });
  if (args['max-chunks']) chunks = chunks.slice(0, Number(args['max-chunks']));
  const reviewed = [...new Set(chunks.flatMap((c) => c.files))].sort();
  const rules = buildRules();
  const cache = args['no-cache'] ? null : createCache({ dir: path.resolve(ROOT, String(args['cache-dir'] || DEFAULT_CACHE_DIR)) });

  if (args['cache-import']) {
    const saved = JSON.parse(fs.readFileSync(path.resolve(String(args['cache-import'])), 'utf8'));
    const oldRange = `${saved.range.split('..')[0]}..${saved.commit}`;
    const oldParsed = parseDiff(git(['diff', '--no-color', '--no-ext-diff', '-U3', oldRange]));
    const oldKept = filterFiles(oldParsed, { exclude: [...DEFAULT_EXCLUDE, ...(args.exclude ? toRe(String(args.exclude)) : [])], include: args.include ? toRe(String(args.include)) : undefined }).kept;
    const oldChunks = chunkFiles(oldKept, { targetTokens: Number(args['chunk-tokens']) || DEFAULT_CHUNK_TOKENS });
    const { entries, skipped: nope } = importEntries(saved, oldChunks, { rules, model, verifyModel, verify });
    if (!args.dry && cache) for (const { key, entry } of entries) cache.put(key, entry);
    console.log(`Cache-import van ${oldRange}: ${entries.length} chunks ${args.dry ? 'zouden worden ' : ''}overgenomen, ${nope.length} overgeslagen${nope.length ? ` (${nope.join(', ')})` : ''}.`);
    return;
  }

  // Chunks the cache already holds cost nothing: only the rest is estimated.
  const keyOf = (c) => chunkCacheKey(c, { model, verifyModel, verify, reviewRole: REVIEW_ROLE, verifyRole: VERIFY_ROLE, rules });
  const toReview = cache ? chunks.filter((c) => !cache.get(keyOf(c))) : chunks;
  if (cache) console.log(`Cache ${path.relative(ROOT, cache.dir)}: ${chunks.length - toReview.length} van ${chunks.length} chunks al beoordeeld (zelfde diff, modellen en instructies), ${toReview.length} nieuw.`);

  const items = buildReviewItems(toReview, rules, { model });
  const est1 = estimateRun(items, { batch, expectedOutput: 2500 });
  // Verification: assume half the chunks have findings, each needs the chunk again plus the findings.
  const half = toReview.filter((_, i) => i % 2 === 0).map((chunk) => ({ chunk, findings: [{ id: 'f01', bestand: 'x', regel: 1, ernst: 'nit', titel: 'x', uitleg: 'x'.repeat(2400), bewijs: [] }] }));
  const est2 = verify ? estimateRun(buildVerifyItems(half, rules, { model: verifyModel }), { batch, expectedOutput: 1200 }) : { requests: 0, inputTokens: 0, expectedUsd: 0, worstUsd: 0 };
  const expected = est1.expectedUsd + est2.expectedUsd;
  const worst = est1.worstUsd + est2.worstUsd;

  console.log(`Diff ${range} (${commit.slice(0, 10)}): ${parsed.length} bestanden, ${kept.length} te reviewen, ${skipped.length} overgeslagen, ${chunks.length} chunks van ca. ${DEFAULT_CHUNK_TOKENS / 1000}k tokens.`);
  console.log(`Pass 1 (${model}, ${batch ? 'batch' : 'direct'}): ${est1.requests} verzoeken, ca. ${(est1.inputTokens / 1e6).toFixed(2)}M invoertokens, verwacht ${formatUsd(est1.expectedUsd)}, ruim bovengrens ${formatUsd(est1.worstUsd)}.`);
  if (verify) console.log(`Pass 2 (${verifyModel}, ca. de helft van de chunks): ${est2.requests} verzoeken, ca. ${(est2.inputTokens / 1e6).toFixed(2)}M invoertokens, verwacht ${formatUsd(est2.expectedUsd)}, bovengrens ${formatUsd(est2.worstUsd)}.`);
  console.log(`Totaal verwacht ${formatUsd(expected)}; bovengrens ${formatUsd(worst)}; grens ${formatUsd(cap)}.`);
  if (args.dry) { console.log('Droge run: er is niets aangeroepen en niets geschreven.'); return; }

  const client = openClient({ cap, concurrency: Number(args.concurrency) || 4, label: `review ${range}`, log: console.log });
  const result = await reviewChunks(client, chunks, rules, { batch, concurrency: Number(args.concurrency) || 4, verify, model, verifyModel, log: console.log, cache });

  const outDir = path.resolve(ROOT, String(args['out-dir'] || 'docs/reviews'));
  fs.mkdirSync(outDir, { recursive: true });
  // A truncated data table (e.g. --allow-truncated=gronings_spoken) is named in the note instead of blocking the evidence.
  const okTruncated = args['allow-truncated'] ? toRe(String(args['allow-truncated'])) : [];
  const hardTruncated = chunks.flatMap((c) => c.truncated).filter((f) => !okTruncated.some((re) => re.test(f)));
  const softTruncated = [...new Set(chunks.flatMap((c) => c.truncated).filter((f) => okTruncated.some((re) => re.test(f))))];
  const complete = !result.failed.length && !hardTruncated.length && !args['max-chunks'];
  const gateDir = path.resolve(ROOT, String(args['gate-dir'] || path.join('docs', 'reviews', `ai-${date}`)));
  const reviewer = `claude-api ${model}${verify ? ` + ${verifyModel}` : ''}`.slice(0, 80);
  if (complete) {
    fs.mkdirSync(gateDir, { recursive: true });
    const note = `AI-review van alleen de diff ${range}; geen runtime, geen testrun; tegenlezing: ${verify ? verifyModel : 'uit'}.${softTruncated.length ? ` Ingekort (databestand): ${softTruncated.join(', ')}.` : ''}${result.cached ? ` ${result.cached} van ${chunks.length} chunks uit de cache (zelfde diff, modellen en instructies).` : ''}`;
    for (const rep of buildGateReports({ findings: result.findings, aspects, files: reviewed, commit, reviewer, note })) {
      fs.writeFileSync(path.join(gateDir, `${rep.onderwerp}.json`), `${JSON.stringify(rep, null, 1)}\n`);
    }
  }
  const md = renderMarkdown({ range, commit, date, model, verifyModel, chunkCount: chunks.length, files: reviewed, skipped, result, aspects, gateWritten: complete, gateDir: path.relative(ROOT, gateDir), spent: client.spent(), cap });
  fs.writeFileSync(path.join(outDir, `AI-REVIEW-${date}.md`), md);
  fs.writeFileSync(path.join(outDir, `AI-REVIEW-${date}.json`), `${JSON.stringify({ range, commit, date, model, verifyModel, chunks: chunks.map((c) => ({ id: c.id, files: c.files, tokens: c.tokens })), skipped, ...result }, null, 1)}\n`);
  console.log(`Klaar: ${result.findings.filter((f) => !f.weerlegd).length} bevindingen, kosten ${formatUsd(result.costUsd)}, totaal ${formatUsd(client.spent())}.`);
  console.log(`Rapport: ${path.relative(ROOT, path.join(outDir, `AI-REVIEW-${date}.md`))}${complete ? `; gate-bewijs: ${path.relative(ROOT, gateDir)}` : '; GEEN gate-bewijs (review niet compleet of beperkt)'}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(scrub(e.message)); process.exit(1); });
}
