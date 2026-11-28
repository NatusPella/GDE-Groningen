// Claude API client for development and release control (ADR 0054). The game never calls Claude;
// only scripts run by the owner or the coordinator do, with the owner's own Claude key.
//
//   node scripts/ai/run.mjs --status            ledger total, cap and pending batches (no call)
//   node scripts/ai/run.mjs --check             which key NAME was found (never the value; no call)
//
// As a library: createClient({ key, cap, ledger }) gives message() and runAll() with a hard spending
// cap (checked BEFORE every call on a worst-case estimate), a cost ledger, retries with back-off on
// 429/529/5xx, the Batch API (50% off) and parallel direct calls. estimateRun() is the dry run.
//
// The key is read by keys.mjs, held in a closure, sent only as the x-api-key header and never
// logged, thrown or written; all error text passes through scrub().
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BATCH_FACTOR, costOf, estimateTokens, formatUsd, priceOf, worstCaseCost } from './pricing.mjs';
import { NO_KEY_MESSAGE, findKey, scrub } from './keys.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_LEDGER = path.join(HERE, 'ledger.json');
export const DEFAULT_CAP = 120;
export const API_URL = 'https://api.anthropic.com';
export const API_VERSION = '2023-06-01';
// A screenshot is resized to at most 1568 px; this is a safe upper estimate of its tokens.
export const IMAGE_TOKENS = 2000;

export class CapError extends Error {}
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function parseArgs(argv) {
  const out = { _: [] };
  for (const a of argv) {
    const m = a.match(/^--([^=]+)(?:=(.*))?$/);
    if (m) out[m[1]] = m[2] === undefined ? true : m[2];
    else out._.push(a);
  }
  return out;
}

// ---------------------------------------------------------------- ledger

// The ledger holds costs and counts only: no prompts, no answers, no key.
export function createLedger({ file = DEFAULT_LEDGER, memory = false } = {}) {
  let data = { version: 1, entries: [] };
  if (!memory) {
    try {
      const read = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (read && Array.isArray(read.entries)) data = read;
    } catch { /* new ledger */ }
  }
  const save = () => {
    if (memory) return;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, `${JSON.stringify(data, null, 1)}\n`);
    fs.renameSync(tmp, file);
  };
  // A pending batch counts with its estimate until its real cost is known.
  const entryUsd = (e) => (typeof e.costUsd === 'number' ? e.costUsd : (e.estimateUsd || 0));
  return {
    file,
    total: () => data.entries.reduce((sum, e) => sum + entryUsd(e), 0),
    entries: () => data.entries.slice(),
    pending: () => data.entries.filter((e) => e.status === 'pending'),
    add(entry) {
      const e = { ts: new Date().toISOString(), ...entry };
      data.entries.push(e);
      save();
      return e;
    },
    update(entry, patch) {
      Object.assign(entry, patch);
      save();
    },
  };
}

// ---------------------------------------------------------------- estimates (also the dry run)

// Input tokens of a request: text by characters, images at a fixed upper estimate.
export function estimateParamsTokens(params) {
  let tokens = 0;
  const walk = (content) => {
    if (typeof content === 'string') { tokens += estimateTokens(content); return; }
    for (const block of content || []) {
      if (block.type === 'text') tokens += estimateTokens(block.text);
      else if (block.type === 'image') tokens += IMAGE_TOKENS;
      else tokens += estimateTokens(JSON.stringify(block));
    }
  };
  walk(params.system);
  for (const m of params.messages || []) walk(m.content);
  return tokens;
}

// Tokens of the blocks marked with cache_control (the shared prefix, written once, then read).
function cachedTokens(params) {
  const system = Array.isArray(params.system) ? params.system : [];
  return system.filter((b) => b.cache_control).reduce((s, b) => s + estimateTokens(b.text), 0);
}

// Dry run: tokens and cost without a call. `expectedOutput` is the average output tokens per request.
// "worst" is what the cap reserves (every input token at the cache-write price, all of max_tokens used);
// "expected" assumes one cache write per model and cache reads for the rest.
export function estimateRun(items, { batch = false, expectedOutput = 2500 } = {}) {
  let inputTokens = 0;
  let outputExpected = 0;
  let worst = 0;
  let expected = 0;
  const written = new Set();
  const f = batch ? BATCH_FACTOR : 1;
  for (const { params } of items) {
    const input = estimateParamsTokens(params);
    const cached = cachedTokens(params);
    const price = priceOf(params.model);
    inputTokens += input;
    const out = Math.min(params.max_tokens, expectedOutput);
    outputExpected += out;
    worst += worstCaseCost(params.model, input, params.max_tokens, { batch });
    const first = !written.has(params.model);
    written.add(params.model);
    const cachedCost = first ? cached * price.write5m : cached * price.read;
    expected += ((input - cached) * price.input + cachedCost + out * price.output) / 1e6 * f;
  }
  return { requests: items.length, inputTokens, outputTokensExpected: outputExpected, expectedUsd: expected, worstUsd: worst };
}

// ---------------------------------------------------------------- client

const realSleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RETRY_STATUS = new Set([408, 409, 429, 500, 502, 503, 504, 529]);

export function createClient({
  key,
  fetchImpl = globalThis.fetch,
  ledger = createLedger(),
  cap = DEFAULT_CAP,
  sleep = realSleep,
  random = Math.random,
  maxAttempts = 6,
  baseUrl = API_URL,
  pollMs = 30000,
  batchSize = 200,
  log = () => {},
  label = 'run',
} = {}) {
  if (!key) throw new Error(NO_KEY_MESSAGE);
  let reserved = 0;

  const ensureCap = (estimate) => {
    const spent = ledger.total();
    if (spent + reserved + estimate > cap) {
      throw new CapError(`Bestedingsgrens bereikt: uitgegeven ${formatUsd(spent)}, gereserveerd ${formatUsd(reserved)}, `
        + `deze aanroep kan tot ${formatUsd(estimate)} kosten, grens ${formatUsd(cap)}. Niets is aangeroepen. Verhoog --cap als dat de bedoeling is.`);
    }
  };

  // One HTTP call with back-off on 429/529/5xx and network errors. Honours retry-after.
  async function http(method, url, body, { text = false } = {}) {
    let lastError;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      let res;
      try {
        res = await fetchImpl(url, {
          method,
          headers: { 'x-api-key': key, 'anthropic-version': API_VERSION, 'content-type': 'application/json' },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
      } catch (e) {
        lastError = new ApiError(0, `netwerkfout: ${scrub(e && e.message, key)}`);
        if (attempt === maxAttempts) throw lastError;
        await sleep(backoff(attempt, null));
        continue;
      }
      if (res.ok) return text ? res.text() : res.json();
      let detail = '';
      try { detail = scrub(await res.text(), key).slice(0, 400); } catch { /* no body */ }
      lastError = new ApiError(res.status, `API-fout ${res.status}: ${detail}`);
      if (!RETRY_STATUS.has(res.status) || attempt === maxAttempts) throw lastError;
      const raw = res.headers && typeof res.headers.get === 'function' ? res.headers.get('retry-after') : null;
      const ra = raw === null || raw === undefined || raw === '' ? NaN : Number(raw);
      log(`  API ${res.status}, nieuwe poging ${attempt + 1}/${maxAttempts}`);
      await sleep(backoff(attempt, Number.isFinite(ra) ? ra : null));
    }
    throw lastError;
  }

  function backoff(attempt, retryAfterSeconds) {
    if (retryAfterSeconds !== null) return Math.min(120000, retryAfterSeconds * 1000);
    return Math.min(60000, 1000 * 2 ** (attempt - 1)) * (0.5 + random() * 0.5);
  }

  const textOf = (message) => (message.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');

  async function message(params, { name = '' } = {}) {
    const estimate = worstCaseCost(params.model, estimateParamsTokens(params), params.max_tokens);
    ensureCap(estimate);
    reserved += estimate;
    try {
      const m = await http('POST', `${baseUrl}/v1/messages`, params);
      const costUsd = costOf(params.model, m.usage);
      ledger.add({ kind: 'message', run: label, name, model: params.model, usage: m.usage, costUsd });
      return { ok: true, text: textOf(m), usage: m.usage, costUsd, stopReason: m.stop_reason };
    } finally {
      reserved -= estimate;
    }
  }

  // Direct mode: `concurrency` calls at a time. After a cap stop, the rest is reported, not called.
  async function runDirect(items, concurrency, onResult) {
    const results = new Map();
    let next = 0;
    let stopped = null;
    const worker = async () => {
      while (next < items.length) {
        const item = items[next++];
        if (stopped) { results.set(item.id, { ok: false, error: stopped }); continue; }
        try {
          const r = await message(item.params, { name: item.id });
          results.set(item.id, r);
        } catch (e) {
          if (e instanceof CapError) stopped = e.message;
          results.set(item.id, { ok: false, error: scrub(e.message, key) });
        }
        if (onResult) onResult(item.id, results.get(item.id));
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));
    return results;
  }

  // Batch mode: sub-batches of `batchSize`, each reserved against the cap before it is sent.
  async function runBatches(items, onResult) {
    const results = new Map();
    let stopped = null;
    for (let i = 0; i < items.length; i += batchSize) {
      const part = items.slice(i, i + batchSize);
      if (stopped) { for (const it of part) results.set(it.id, { ok: false, error: stopped }); continue; }
      const estimate = part.reduce((s, it) => s + worstCaseCost(it.params.model, estimateParamsTokens(it.params), it.params.max_tokens, { batch: true }), 0);
      try { ensureCap(estimate); } catch (e) {
        stopped = e.message;
        for (const it of part) results.set(it.id, { ok: false, error: stopped });
        continue;
      }
      const models = new Map(part.map((it) => [it.id, it.params.model]));
      const created = await http('POST', `${baseUrl}/v1/messages/batches`, { requests: part.map((it) => ({ custom_id: it.id, params: it.params })) });
      const entry = ledger.add({ kind: 'batch', run: label, batchId: created.id, status: 'pending', requests: part.length, estimateUsd: estimate });
      log(`  batch ${created.id}: ${part.length} verzoeken verstuurd, wacht op resultaat`);
      let info = created;
      while (info.processing_status !== 'ended') {
        await sleep(pollMs);
        info = await http('GET', `${baseUrl}/v1/messages/batches/${created.id}`);
        const c = info.request_counts || {};
        log(`  batch ${created.id}: ${info.processing_status}, klaar ${c.succeeded || 0}, fout ${c.errored || 0}, bezig ${c.processing || 0}`);
      }
      const url = info.results_url || `${baseUrl}/v1/messages/batches/${created.id}/results`;
      const body = await http('GET', url, undefined, { text: true });
      let total = 0;
      for (const line of body.split(/\r?\n/).filter(Boolean)) {
        const row = JSON.parse(line);
        const r = row.result || {};
        if (r.type === 'succeeded') {
          const costUsd = costOf(models.get(row.custom_id), r.message.usage, { batch: true });
          total += costUsd;
          results.set(row.custom_id, { ok: true, text: textOf(r.message), usage: r.message.usage, costUsd, stopReason: r.message.stop_reason });
        } else {
          results.set(row.custom_id, { ok: false, error: `batchresultaat ${r.type || 'onbekend'}${r.error && r.error.error ? `: ${scrub(r.error.error.message, key)}` : ''}` });
        }
        if (onResult) onResult(row.custom_id, results.get(row.custom_id));
      }
      ledger.update(entry, { status: 'ended', costUsd: total, estimateUsd: undefined });
      for (const it of part) if (!results.has(it.id)) results.set(it.id, { ok: false, error: 'geen resultaat in de batch' });
    }
    return results;
  }

  // items: [{ id, params }]; id must match ^[A-Za-z0-9_-]{1,64}$ (a batch custom_id).
  async function runAll(items, { batch = true, concurrency = 4, onResult } = {}) {
    for (const it of items) if (!/^[A-Za-z0-9_-]{1,64}$/.test(it.id)) throw new Error(`ongeldige id "${it.id}"`);
    return batch ? runBatches(items, onResult) : runDirect(items, concurrency, onResult);
  }

  return { message, runAll, ledger, cap, spent: () => ledger.total() };
}

// Finds the key and builds a client; the key's NAME (never its value) is reported through `log`.
export function openClient({ cap = DEFAULT_CAP, ledgerFile = DEFAULT_LEDGER, env = process.env, files, log = console.log, ...rest } = {}) {
  const found = findKey(files ? { env, files } : { env });
  if (!found) throw new Error(NO_KEY_MESSAGE);
  log(`Claude-sleutel gevonden onder de naam ${found.name} (${found.source}).`);
  return createClient({ key: found.value, cap, ledger: createLedger({ file: ledgerFile }), log, ...rest });
}

// ---------------------------------------------------------------- CLI

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const cap = Number(args.cap) || DEFAULT_CAP;
  if (args.check) {
    const found = findKey();
    if (!found) { console.error(NO_KEY_MESSAGE); process.exit(2); }
    console.log(`Sleutel gevonden onder de naam ${found.name} (${found.source}); de waarde wordt nooit getoond.`);
    return;
  }
  if (args.status || args._.length === 0) {
    const ledger = createLedger({ file: args.ledger ? String(args.ledger) : DEFAULT_LEDGER });
    const spent = ledger.total();
    console.log(`Uitgegeven (incl. lopende batches als schatting): ${formatUsd(spent)} van de grens ${formatUsd(cap)}; ruimte ${formatUsd(Math.max(0, cap - spent))}.`);
    const pending = ledger.pending();
    if (pending.length) for (const p of pending) console.log(`  lopende batch ${p.batchId}: ${p.requests} verzoeken, schatting ${formatUsd(p.estimateUsd || 0)}`);
    console.log(`Logboek: ${ledger.file} (${ledger.entries().length} regels)`);
    return;
  }
  console.error('Gebruik: node scripts/ai/run.mjs --status | --check [--cap=<dollar>]');
  process.exit(2);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(scrub(e.message)); process.exit(1); });
}
