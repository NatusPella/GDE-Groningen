// Model prices and cost arithmetic for the Claude API tooling (ADR 0054).
// Source: https://platform.claude.com/docs/en/about-claude/pricing (read 28-11-2026). Prices are USD
// per million tokens; the Batch API halves every category; cache reads, 5 minute and 1 hour cache
// writes are separate columns because the cache-read multiplier differs per model.
// A model that is not in this table is refused: a price we do not know cannot be capped.

export const PRICES = {
  'claude-fable-5-2': { input: 8, write5m: 10, write1h: 16, read: 0.2, output: 40 },
  'claude-opus-5-5': { input: 4, write5m: 5, write1h: 8, read: 0.2, output: 20 },
  'claude-sonnet-5-5': { input: 2, write5m: 2.5, write1h: 4, read: 0.1, output: 10 },
  // Haiku 5.5 is priced per request by prompt length (cache reads and writes count towards it).
  'claude-haiku-5-5': {
    input: 0.1, write5m: 0.125, write1h: 0.2, read: 0.01, output: 0.5,
    long: { threshold: 100000, input: 0.5, write5m: 0.625, write1h: 1, read: 0.05, output: 2.5 },
  },
};

export const BATCH_FACTOR = 0.5;

export function priceOf(model) {
  const price = PRICES[model];
  if (!price) throw new Error(`Onbekend model "${model}": geen prijs bekend, dus geen bestedingsgrens mogelijk. Bekend: ${Object.keys(PRICES).join(', ')}.`);
  return price;
}

// Rough token estimate for text. The newer tokenizer yields about 30% more tokens than the old one
// and Dutch code is dense, so 3 characters per token errs on the high side (a cap must not under-count).
export const CHARS_PER_TOKEN = 3;
export function estimateTokens(text) {
  return Math.ceil(String(text || '').length / CHARS_PER_TOKEN);
}

// Cost in USD of one response's `usage` object (Messages API shape).
export function costOf(model, usage, { batch = false } = {}) {
  const base = priceOf(model);
  const u = usage || {};
  const input = u.input_tokens || 0;
  const read = u.cache_read_input_tokens || 0;
  const cc = u.cache_creation || {};
  let w5 = cc.ephemeral_5m_input_tokens || 0;
  const w1 = cc.ephemeral_1h_input_tokens || 0;
  // Without the breakdown, treat all cache creation as 5 minute writes.
  if (!w5 && !w1) w5 = u.cache_creation_input_tokens || 0;
  const promptLength = input + read + w5 + w1;
  const p = base.long && promptLength > base.long.threshold ? base.long : base;
  const usd = (input * p.input + w5 * p.write5m + w1 * p.write1h + read * p.read + (u.output_tokens || 0) * p.output) / 1e6;
  return usd * (batch ? BATCH_FACTOR : 1);
}

// Worst case for a request that has not run yet: all input at the dearest input rate (a cache write)
// and the whole output budget used. This is what the cap reserves before a call.
export function worstCaseCost(model, inputTokens, maxOutputTokens, { batch = false } = {}) {
  const base = priceOf(model);
  const p = base.long && inputTokens > base.long.threshold ? base.long : base;
  const usd = (inputTokens * Math.max(p.input, p.write5m) + maxOutputTokens * p.output) / 1e6;
  return usd * (batch ? BATCH_FACTOR : 1);
}

export const formatUsd = (n) => `$${(Math.round(n * 100) / 100).toFixed(2)}`;
