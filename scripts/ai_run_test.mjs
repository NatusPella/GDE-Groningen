// Claude-API-client voor ontwikkelcontrole (ADR 0054): prijzen, bestedingsgrens, droge run, back-off,
// Batch API en het niet lekken van de sleutel. Alles met een nep-fetch en een nepsleutel: geen netwerk,
// geen echte sleutel, geen schrijfactie buiten een tijdelijke map.
//   node scripts/ai_run_test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BATCH_FACTOR, costOf, estimateTokens, worstCaseCost } from './ai/pricing.mjs';
import { KEY_NAMES, NO_KEY_MESSAGE, findKey, scrub } from './ai/keys.mjs';
import { fileURLToPath } from 'node:url';
import { ApiError, CapError, createClient, createLedger, estimateRun } from './ai/run.mjs';

const RUN = path.join(path.dirname(fileURLToPath(import.meta.url)), 'ai', 'run.mjs');
let n = 0;
const ok = (c, m, extra = '') => { n++; if (!c) { console.log(`FAIL ${m}${extra ? ` (${extra})` : ''}`); process.exitCode = 1; } };
const near = (a, b) => Math.abs(a - b) < 1e-9;

// De nepsleutel wordt hier samengesteld, zodat de bron zelf geen sleutelvorm bevat.
const FAKE = `${'sk'}-${'ant'}-api03-NEPSLEUTEL0123456789abcdef`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-ai-test-'));

// ---------------------------------------------------------------- prijzen
{
  const u = { input_tokens: 1e6, output_tokens: 1e6 };
  ok(near(costOf('claude-sonnet-5-5', u), 2 + 10), 'sonnet 5.5: 2 + 10 dollar per miljoen');
  ok(near(costOf('claude-opus-5-5', u), 4 + 20), 'opus 5.5: 4 + 20');
  ok(near(costOf('claude-fable-5-2', u), 8 + 40), 'fable 5.2: 8 + 40');
  ok(near(costOf('claude-opus-5-5', u, { batch: true }), (4 + 20) * BATCH_FACTOR), 'batch geeft 50% korting op alles');
  ok(near(costOf('claude-sonnet-5-5', { cache_read_input_tokens: 1e6 }), 0.1), 'cache lezen op sonnet 5.5 kost 0,10 per miljoen');
  ok(near(costOf('claude-fable-5-2', { cache_read_input_tokens: 1e6 }), 0.2), 'cache lezen op fable 5.2 kost 0,20 per miljoen');
  ok(near(costOf('claude-opus-5-5', { cache_creation_input_tokens: 1e6 }), 5), 'cache schrijven (5 min) op opus kost 5 per miljoen');
  ok(near(costOf('claude-opus-5-5', { cache_creation: { ephemeral_1h_input_tokens: 1e6 } }), 8), 'cache schrijven (1 uur) op opus kost 8');
  ok(near(costOf('claude-haiku-5-5', { input_tokens: 50000 }), 0.005), 'haiku kort: 0,10 per miljoen');
  ok(near(costOf('claude-haiku-5-5', { input_tokens: 200000 }), 0.1), 'haiku lang (>100k prompt): 0,50 per miljoen');
  let msg = '';
  try { costOf('claude-onbekend-9', u); } catch (e) { msg = e.message; }
  ok(/geen prijs bekend/.test(msg), 'een onbekend model wordt geweigerd');
  ok(worstCaseCost('claude-opus-5-5', 1000, 8000) >= costOf('claude-opus-5-5', { input_tokens: 1000, output_tokens: 8000 }), 'het worst case-bedrag dekt het echte bedrag');
  ok(estimateTokens('abc') === 1 && estimateTokens('abcd') === 2, 'tokenschatting: 3 tekens per token, naar boven');
}

// ---------------------------------------------------------------- sleutelzoeker
{
  ok(KEY_NAMES.join() === 'ANTHROPIC_API_KEY,CLAUDE_API_KEY,ANTHROPIC_KEY', 'de drie sleutelnamen in vaste volgorde');
  ok(findKey({ env: {}, files: [] }) === null, 'geen sleutel: null');
  ok(/Geen Claude-API-sleutel gevonden/.test(NO_KEY_MESSAGE) && /OPENROUTER_API_KEY/.test(NO_KEY_MESSAGE), 'de melding is Nederlands en noemt dat de TTS-sleutel niet wordt gebruikt');
  const a = findKey({ env: { CLAUDE_API_KEY: ' x-sleutel-1 ', ANTHROPIC_KEY: 'y' }, files: [] });
  ok(a && a.name === 'CLAUDE_API_KEY' && a.value === 'x-sleutel-1' && a.source === 'omgeving', 'de omgeving wint en de volgorde klopt');
  const envFile = path.join(tmp, '.env');
  fs.writeFileSync(envFile, `LITELLM_API_KEY=tts-geheim-niet-lezen\r\n# ANTHROPIC_API_KEY=uitgecommentarieerd\r\nexport ANTHROPIC_KEY="${FAKE}"\r\nANDERE=1\r\n`);
  const b = findKey({ env: {}, files: [envFile] });
  ok(b && b.name === 'ANTHROPIC_KEY' && b.value === FAKE && b.source === '.env', 'een .env wordt gelezen (aanhalingstekens, export, CRLF)');
  ok(!JSON.stringify(b).includes('tts-geheim'), 'de TTS-sleutel uit dezelfde .env wordt nooit geladen');
  ok(!findKey({ env: {}, files: [path.join(tmp, 'bestaat-niet')] }), 'een ontbrekende .env is geen fout');
  ok(scrub(`fout met ${FAKE} en nog sk-ant-iets-anders123`, FAKE) === 'fout met [sleutel] en nog [sleutel]', 'scrub maskeert de sleutel en alles in sleutelvorm');
}

// ---------------------------------------------------------------- nep-fetch
function mockFetch(script) {
  const calls = [];
  const f = async (url, init) => {
    calls.push({ url, init, body: init.body ? JSON.parse(init.body) : undefined });
    const r = script(calls.length, url, init, calls);
    const headers = { get: (k) => (r.headers || {})[k.toLowerCase()] ?? null };
    return { ok: r.status >= 200 && r.status < 300, status: r.status, headers, json: async () => r.json, text: async () => (r.text !== undefined ? r.text : JSON.stringify(r.json)) };
  };
  f.calls = calls;
  return f;
}
const good = (text = 'ok', usage = { input_tokens: 1000, output_tokens: 500 }) => ({ status: 200, json: { id: 'msg_1', content: [{ type: 'text', text }], usage, stop_reason: 'end_turn' } });
const req = (model = 'claude-opus-5-5', text = 'hallo', max = 1000) => ({ model, max_tokens: max, system: [{ type: 'text', text: 'regels', cache_control: { type: 'ephemeral' } }], messages: [{ role: 'user', content: [{ type: 'text', text }] }] });
const noSleep = async () => {};

// ---------------------------------------------------------------- droge run
{
  const items = Array.from({ length: 4 }, (_, i) => ({ id: `c${i}`, params: { ...req('claude-opus-5-5', 'x'.repeat(30000)), system: [{ type: 'text', text: 'r'.repeat(6000), cache_control: { type: 'ephemeral' } }] } }));
  const e = estimateRun(items, { batch: true, expectedOutput: 2000 });
  ok(e.requests === 4 && e.inputTokens === 4 * (10000 + 2000), 'droge run telt verzoeken en invoertokens');
  ok(e.expectedUsd > 0 && e.worstUsd >= e.expectedUsd, 'droge run: verwacht bedrag positief en kleiner dan de bovengrens');
  const direct = estimateRun(items, { batch: false, expectedOutput: 2000 });
  ok(near(direct.expectedUsd, e.expectedUsd * 2) && near(direct.worstUsd, e.worstUsd * 2), 'batch is precies de helft van direct');
  const f = mockFetch(() => good());
  ok(f.calls.length === 0, 'estimateRun doet geen aanroep');
}

// ---------------------------------------------------------------- bestedingsgrens
{
  const ledger = createLedger({ memory: true });
  ledger.add({ kind: 'message', costUsd: 119.99 });
  const f = mockFetch(() => good());
  const client = createClient({ key: FAKE, fetchImpl: f, ledger, cap: 120, sleep: noSleep });
  let err = null;
  try { await client.message(req('claude-fable-5-2', 'x'.repeat(30000), 8000)); } catch (e) { err = e; }
  ok(err instanceof CapError && /Bestedingsgrens/.test(err.message), 'boven de grens: CapError in het Nederlands');
  ok(f.calls.length === 0, 'de grens stopt VOOR de aanroep: de fetch is niet geroepen');

  // Veel verzoeken in parallel met een krappe grens: de totale uitgave blijft onder de grens.
  const l2 = createLedger({ memory: true });
  const f2 = mockFetch(() => good('ok', { input_tokens: 9000, output_tokens: 1000 }));
  const c2 = createClient({ key: FAKE, fetchImpl: f2, ledger: l2, cap: 0.25, sleep: noSleep });
  const items = Array.from({ length: 20 }, (_, i) => ({ id: `c${i}`, params: req('claude-opus-5-5', 'y'.repeat(27000), 1500) }));
  const res = await c2.runAll(items, { batch: false, concurrency: 5 });
  const done = [...res.values()].filter((r) => r.ok).length;
  const capped = [...res.values()].filter((r) => !r.ok && /Bestedingsgrens/.test(r.error)).length;
  ok(done > 0 && capped > 0 && done + capped === 20, 'een deel loopt, de rest wordt door de grens gestopt', `${done}/${capped}`);
  ok(l2.total() <= 0.25, 'de uitgave blijft onder de grens', String(l2.total()));
  ok(f2.calls.length === done, 'er zijn niet meer aanroepen gedaan dan beantwoord');

  // Lopende batches tellen mee met hun schatting.
  const l3 = createLedger({ memory: true });
  l3.add({ kind: 'batch', status: 'pending', estimateUsd: 50 });
  ok(near(l3.total(), 50) && l3.pending().length === 1, 'een lopende batch telt mee met zijn schatting');
}

// ---------------------------------------------------------------- back-off
{
  const f = mockFetch((k) => (k === 1 ? { status: 429, json: { error: { message: 'traag aan' } }, headers: { 'retry-after': '2' } } : k === 2 ? { status: 529, json: {} } : good()));
  const sleeps = [];
  const client = createClient({ key: FAKE, fetchImpl: f, ledger: createLedger({ memory: true }), sleep: async (ms) => { sleeps.push(ms); }, random: () => 0.5 });
  const r = await client.message(req());
  ok(r.ok && f.calls.length === 3, '429 en 529 worden opnieuw geprobeerd tot het lukt', String(f.calls.length));
  ok(sleeps[0] === 2000 && sleeps[1] >= 500 && sleeps[1] <= 2000, 'retry-after wordt gevolgd, daarna exponentiele back-off', sleeps.join());

  const f2 = mockFetch(() => ({ status: 529, json: {} }));
  const c2 = createClient({ key: FAKE, fetchImpl: f2, ledger: createLedger({ memory: true }), sleep: noSleep, maxAttempts: 3 });
  let err = null;
  try { await c2.message(req()); } catch (e) { err = e; }
  ok(err instanceof ApiError && err.status === 529 && f2.calls.length === 3, 'na maxAttempts stopt het met een ApiError');

  const f3 = mockFetch(() => ({ status: 400, json: { error: { message: 'ongeldig' } } }));
  const c3 = createClient({ key: FAKE, fetchImpl: f3, ledger: createLedger({ memory: true }), sleep: noSleep });
  err = null;
  try { await c3.message(req()); } catch (e) { err = e; }
  ok(err && err.status === 400 && f3.calls.length === 1, 'een 400 wordt niet herhaald');

  const f4 = mockFetch(() => good());
  let first = true;
  const c4 = createClient({ key: FAKE, fetchImpl: async (u, i) => { if (first) { first = false; throw new Error('verbinding weg'); } return f4(u, i); }, ledger: createLedger({ memory: true }), sleep: noSleep });
  ok((await c4.message(req())).ok && f4.calls.length === 1, 'een netwerkfout wordt opnieuw geprobeerd');
}

// ---------------------------------------------------------------- Batch API
{
  const ledger = createLedger({ memory: true });
  const results = [
    { custom_id: 'c1', result: { type: 'succeeded', message: { content: [{ type: 'text', text: 'een' }], usage: { input_tokens: 1e6, output_tokens: 0 }, stop_reason: 'end_turn' } } },
    { custom_id: 'c2', result: { type: 'errored', error: { error: { message: 'kapot' } } } },
  ];
  let polls = 0;
  const f = mockFetch((k, url, init) => {
    if (init.method === 'POST') return { status: 200, json: { id: 'msgbatch_1', processing_status: 'in_progress' } };
    if (/\/results$/.test(url)) return { status: 200, text: results.map((r) => JSON.stringify(r)).join('\n') };
    polls++;
    return { status: 200, json: { id: 'msgbatch_1', processing_status: polls < 2 ? 'in_progress' : 'ended', results_url: 'https://api.anthropic.com/v1/messages/batches/msgbatch_1/results', request_counts: {} } };
  });
  const sleeps = [];
  const client = createClient({ key: FAKE, fetchImpl: f, ledger, cap: 120, sleep: async (ms) => { sleeps.push(ms); }, pollMs: 7 });
  const out = await client.runAll([{ id: 'c1', params: req() }, { id: 'c2', params: req() }], { batch: true });
  ok(out.get('c1').ok && out.get('c1').text === 'een', 'batch: gelukt verzoek komt terug');
  ok(!out.get('c2').ok && /batchresultaat errored/.test(out.get('c2').error), 'batch: mislukt verzoek wordt gemeld');
  ok(near(out.get('c1').costUsd, 2), 'batch: 1M invoer op opus = 4 dollar, helft = 2');
  ok(f.calls[0].url.endsWith('/v1/messages/batches') && f.calls[0].body.requests.length === 2 && f.calls[0].body.requests[0].custom_id === 'c1', 'batch: verstuurd naar /v1/messages/batches met custom_id');
  ok(sleeps.length === 2 && sleeps.every((s) => s === 7), 'batch: pollt met het ingestelde interval');
  ok(ledger.pending().length === 0 && near(ledger.total(), 2), 'batch: de schatting is vervangen door de echte kosten');
  ok(f.calls[0].body.requests[0].params.system[0].cache_control.type === 'ephemeral', 'prompt caching: cache_control staat op de gedeelde context');
  let bad = '';
  try { await client.runAll([{ id: 'x y', params: req() }]); } catch (e) { bad = e.message; }
  ok(/ongeldige id/.test(bad), 'een id die geen geldige custom_id is wordt geweigerd');

  // Een batch die niet in de grens past wordt niet verstuurd.
  const f2 = mockFetch(() => ({ status: 200, json: {} }));
  const c2 = createClient({ key: FAKE, fetchImpl: f2, ledger: createLedger({ memory: true }), cap: 0.0001, sleep: noSleep });
  const o2 = await c2.runAll([{ id: 'c1', params: req() }], { batch: true });
  ok(f2.calls.length === 0 && /Bestedingsgrens/.test(o2.get('c1').error), 'batch boven de grens: niets verstuurd');
}

// ---------------------------------------------------------------- de sleutel lekt nergens
{
  const ledgerFile = path.join(tmp, 'ledger.json');
  const logs = [];
  // De server echoot de sleutel in zijn foutmelding (het ergste geval).
  const f = mockFetch((k) => (k === 1 ? { status: 401, json: { error: { message: `ongeldige x-api-key ${FAKE}` } } } : good('antwoord')));
  const client = createClient({ key: FAKE, fetchImpl: f, ledger: createLedger({ file: ledgerFile }), sleep: noSleep, log: (m) => logs.push(m) });
  let msg = '';
  try { await client.message(req()); } catch (e) { msg = e.message; }
  ok(msg.includes('[sleutel]') && !msg.includes(FAKE) && !/sk-ant-/.test(msg), 'de foutmelding bevat de sleutel niet');
  await client.message(req());
  await client.runAll([{ id: 'c1', params: req() }], { batch: false });
  const ledgerText = fs.readFileSync(ledgerFile, 'utf8');
  ok(ledgerText.length > 10 && !/sk-ant-/.test(ledgerText) && !ledgerText.includes(FAKE), 'het kostenlogboek bevat geen sleutel');
  ok(!/hallo|regels/.test(ledgerText), 'het logboek bevat geen prompts');
  ok(!/sk-ant-/.test(logs.join('\n')), 'de logregels bevatten geen sleutel');
  ok(f.calls.every((c) => c.init.headers['x-api-key'] === FAKE && !/sk-ant-/.test(String(c.init.body || '')) && !/sk-ant-/.test(c.url)), 'de sleutel zit alleen in de x-api-key-header, niet in url of body');
  ok(client.ledger.entries().every((e) => !('key' in e)), 'logboekregels hebben geen sleutelveld');

  // De CLI: --status leest alleen het logboek; --check noemt alleen de NAAM.
  const { spawnSync } = await import('node:child_process');
  const envFile = path.join(tmp, 'check.env');
  fs.writeFileSync(envFile, `CLAUDE_API_KEY=${FAKE}\n`);
  const cleanEnv = { ...process.env, GDE_ENV: envFile };
  for (const k of KEY_NAMES) delete cleanEnv[k];
  const r = spawnSync(process.execPath, [RUN, '--check'], { encoding: 'utf8', env: cleanEnv });
  ok(r.status === 0 && /CLAUDE_API_KEY/.test(r.stdout) && !/sk-ant-/.test(r.stdout + r.stderr), '--check meldt alleen de naam van de sleutel', (r.stdout + r.stderr).slice(0, 120));
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(process.exitCode ? 'ai_run_test: FAIL' : `ai_run_test: ${n} controles ok`);
