// Pure helpers for review_diff.mjs (ADR 0054): split a unified git diff into coherent chunks of about
// 30k tokens (by file and folder, never in the middle of a hunk), annotate hunks with new-file line
// numbers, and parse the model's JSON answers. No git, no network: unit-tested in ai_review_test.mjs.
import { estimateTokens } from './pricing.mjs';

export const DEFAULT_CHUNK_TOKENS = 30000;

// Not worth a review: assets, generated data, locks, docs and the changelog.
export const DEFAULT_EXCLUDE = [
  /\.(png|jpe?g|webp|gif|ico|svg|glb|gltf|bin|gdt|ogg|opus|mp3|wav|ttf|woff2?|zip|exe|dmg|apk|pdf|mp4|mov)$/i,
  /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$/,
  /^game\/(world|audio|vendor)\//,
  /^docs\//,
  /^CHANGELOG\.md$/,
  /\.min\.js$/,
];

// ---------------------------------------------------------------- parse

// Splits `git diff` output into files with their hunks.
export function parseDiff(text) {
  const files = [];
  let current = null;
  let hunk = null;
  for (const line of String(text).split('\n')) {
    if (line.startsWith('diff --git ')) {
      const m = line.match(/^diff --git a\/(.*) b\/(.*)$/);
      current = { path: m ? m[2] : line.slice(11), header: [line], hunks: [], binary: false };
      files.push(current);
      hunk = null;
    } else if (!current) {
      continue;
    } else if (line.startsWith('@@ ')) {
      hunk = { header: line, lines: [] };
      current.hunks.push(hunk);
    } else if (hunk) {
      hunk.lines.push(line);
    } else {
      if (/^Binary files .* differ$|^GIT binary patch/.test(line)) current.binary = true;
      current.header.push(line);
    }
  }
  for (const f of files) {
    for (const h of f.hunks) while (h.lines.length && h.lines[h.lines.length - 1] === '') h.lines.pop();
    f.added = f.hunks.reduce((s, h) => s + h.lines.filter((l) => l.startsWith('+')).length, 0);
    f.removed = f.hunks.reduce((s, h) => s + h.lines.filter((l) => l.startsWith('-')).length, 0);
  }
  return files;
}

// Prefixes lines with their line number in the NEW file so the reviewer can cite "bestand:regel".
// Context and added lines get their number; removed lines get "-". Format: "<n>\t<diff line>".
export function annotateHunk(hunk) {
  const m = hunk.header.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
  let n = m ? Number(m[1]) : 1;
  const out = [hunk.header];
  for (const line of hunk.lines) {
    if (line.startsWith('-')) out.push(`-\t${line}`);
    else if (line.startsWith('\\')) out.push(`\t${line}`);
    else { out.push(`${n}\t${line}`); n++; }
  }
  return out.join('\n');
}

export const hunkText = (hunk) => annotateHunk(hunk);
const fileHeaderText = (file) => file.header.join('\n');

// Drops binary, excluded and empty files. Returns { kept, skipped: [{path, reason}] }.
export function filterFiles(files, { exclude = DEFAULT_EXCLUDE, include } = {}) {
  const kept = [];
  const skipped = [];
  for (const f of files) {
    if (include && !include.some((re) => re.test(f.path))) skipped.push({ path: f.path, reason: 'buiten --include' });
    else if (f.binary) skipped.push({ path: f.path, reason: 'binair' });
    else if (exclude.some((re) => re.test(f.path))) skipped.push({ path: f.path, reason: 'uitgesloten (assets, data, docs)' });
    else if (!f.hunks.length) skipped.push({ path: f.path, reason: 'geen inhoudelijke wijziging (hernoeming of rechten)' });
    else kept.push(f);
  }
  return { kept, skipped };
}

// ---------------------------------------------------------------- chunks

const group = (p) => p.split('/').slice(0, 2).join('/');

// Packs files into chunks of about `targetTokens`. A file that does not fit alone is cut at hunk
// boundaries (header repeated); one hunk bigger than 2x the target is truncated and flagged.
// Returns [{ id, files, text, tokens, partial: [path], truncated: [path] }].
export function chunkFiles(files, { targetTokens = DEFAULT_CHUNK_TOKENS } = {}) {
  const sorted = files.slice().sort((a, b) => a.path.localeCompare(b.path));
  const hardMax = targetTokens * 2;
  const chunks = [];
  let cur = null;
  const open = () => { cur = { files: [], parts: [], tokens: 0, partial: new Set(), truncated: new Set(), last: '' }; };
  const close = () => {
    if (cur && cur.parts.length) chunks.push(cur);
    cur = null;
  };
  const add = (path, text, tokens, { partial = false, truncated = false } = {}) => {
    if (!cur) open();
    if (!cur.files.includes(path)) cur.files.push(path);
    cur.parts.push(text);
    cur.tokens += tokens;
    cur.last = path;
    if (partial) cur.partial.add(path);
    if (truncated) cur.truncated.add(path);
  };

  for (const f of sorted) {
    const header = fileHeaderText(f);
    const hunks = f.hunks.map(hunkText);
    const whole = [header, ...hunks].join('\n');
    const wholeTokens = estimateTokens(whole);
    // Close at a folder change once the chunk is mostly full, so folders stay together.
    if (cur && cur.tokens >= targetTokens * 0.6 && group(cur.last) !== group(f.path)) close();
    if (wholeTokens <= targetTokens) {
      if (cur && cur.tokens + wholeTokens > targetTokens) close();
      add(f.path, whole, wholeTokens);
      continue;
    }
    // Large file: pack hunks into pieces, each piece with the file header, one piece per chunk.
    close();
    const headerTokens = estimateTokens(header);
    const pieces = [];
    let piece = { lines: [header], tokens: headerTokens, hunks: 0, truncated: false };
    for (let h of hunks) {
      let t = estimateTokens(h);
      let cut = false;
      if (t > hardMax) {
        const lines = h.split('\n');
        const keep = Math.floor(lines.length * (hardMax / t));
        h = `${lines.slice(0, keep).join('\n')}\n[INGEKORT: ${lines.length - keep} regels van deze hunk weggelaten]`;
        t = estimateTokens(h);
        cut = true;
      }
      if (piece.hunks && piece.tokens + t > targetTokens) {
        pieces.push(piece);
        piece = { lines: [header], tokens: headerTokens, hunks: 0, truncated: false };
      }
      piece.lines.push(h);
      piece.tokens += t;
      piece.hunks++;
      if (cut) piece.truncated = true;
    }
    if (piece.hunks) pieces.push(piece);
    for (const p of pieces) {
      add(f.path, p.lines.join('\n'), p.tokens, { partial: true, truncated: p.truncated });
      close();
    }
  }
  close();
  return chunks.map((c, i) => ({
    id: `c${String(i + 1).padStart(3, '0')}`,
    files: c.files,
    text: c.parts.join('\n'),
    tokens: c.tokens,
    partial: [...c.partial],
    truncated: [...c.truncated],
  }));
}

// ---------------------------------------------------------------- answers

export const SEVERITIES = ['blokkerend', 'belangrijk', 'nit'];
export const ASPECTS = ['correctness', 'rules', 'design', 'perf', 'ux', 'gameplay', 'visual', 'cutscenes', 'multiplayer', 'privacy', 'toegankelijkheid'];

// Pulls one JSON value out of model text: a ```json fence first, else the outermost { } or [ ].
export function extractJson(text) {
  const s = String(text || '');
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = [];
  if (fence) candidates.push(fence[1]);
  const o1 = s.indexOf('{');
  const o2 = s.lastIndexOf('}');
  if (o1 >= 0 && o2 > o1) candidates.push(s.slice(o1, o2 + 1));
  const a1 = s.indexOf('[');
  const a2 = s.lastIndexOf(']');
  if (a1 >= 0 && a2 > a1) candidates.push(s.slice(a1, a2 + 1));
  for (const c of candidates) {
    try { return JSON.parse(c); } catch { /* next */ }
  }
  return null;
}

const str = (v) => (typeof v === 'string' ? v.trim() : '');

// Review answer -> { ok, findings, dropped, error }. Invalid findings are dropped and counted.
export function parseReview(text) {
  const json = extractJson(text);
  if (json === null) return { ok: false, findings: [], dropped: 0, error: 'geen geldige JSON in het antwoord' };
  const list = Array.isArray(json) ? json : json.bevindingen;
  if (!Array.isArray(list)) return { ok: false, findings: [], dropped: 0, error: 'veld "bevindingen" ontbreekt' };
  const findings = [];
  let dropped = 0;
  for (const raw of list) {
    const f = raw && typeof raw === 'object' ? raw : null;
    const bestand = f && str(f.bestand).replace(/\\/g, '/');
    const titel = f && str(f.titel);
    const uitleg = f && str(f.uitleg);
    if (!f || !bestand || !titel || !uitleg) { dropped++; continue; }
    const ernst = SEVERITIES.includes(str(f.ernst).toLowerCase()) ? str(f.ernst).toLowerCase() : 'nit';
    const aspect = ASPECTS.includes(str(f.aspect).toLowerCase()) ? str(f.aspect).toLowerCase() : 'correctness';
    const bewijs = (Array.isArray(f.bewijs) ? f.bewijs : [f.bewijs]).map(str).filter(Boolean);
    const regel = Number.isFinite(Number(f.regel)) && Number(f.regel) > 0 ? Math.floor(Number(f.regel)) : null;
    findings.push({
      bestand,
      regel,
      ernst,
      aspect,
      categorie: str(f.categorie) || 'correctheid',
      titel,
      uitleg,
      bewijs,
      voorstel: str(f.voorstel),
    });
  }
  return { ok: true, findings, dropped };
}

// Verification answer -> Map(id -> { oordeel, reden, ernst }). Unknown oordeel counts as onzeker.
export function parseVerdicts(text) {
  const json = extractJson(text);
  const list = json && (Array.isArray(json) ? json : json.oordelen);
  if (!Array.isArray(list)) return { ok: false, verdicts: new Map(), error: 'geen oordelen in het antwoord' };
  const verdicts = new Map();
  for (const v of list) {
    if (!v || typeof v !== 'object' || !str(v.id)) continue;
    const oordeel = ['bevestigd', 'weerlegd', 'onzeker'].includes(str(v.oordeel).toLowerCase()) ? str(v.oordeel).toLowerCase() : 'onzeker';
    verdicts.set(str(v.id), { oordeel, reden: str(v.reden), ernst: SEVERITIES.includes(str(v.ernst).toLowerCase()) ? str(v.ernst).toLowerCase() : null });
  }
  return { ok: true, verdicts };
}

// Applies a verdict to a finding. Confirmed keeps the severity (the checker may only lower it);
// unsure lowers it one step; refuted is dropped from the gate report.
export function applyVerdict(finding, verdict) {
  const rank = (e) => SEVERITIES.indexOf(e);
  if (!verdict) return { ...finding, verificatie: 'niet geverifieerd', weerlegd: false };
  if (verdict.oordeel === 'weerlegd') return { ...finding, verificatie: 'weerlegd', verificatieReden: verdict.reden, weerlegd: true };
  let ernst = finding.ernst;
  if (verdict.ernst && rank(verdict.ernst) > rank(ernst)) ernst = verdict.ernst;
  if (verdict.oordeel === 'onzeker' && rank(ernst) < SEVERITIES.length - 1) ernst = SEVERITIES[rank(ernst) + 1];
  return { ...finding, ernst, verificatie: verdict.oordeel, verificatieReden: verdict.reden, weerlegd: false };
}

// ---------------------------------------------------------------- gate reports

function clamp(s, min, max, pad) {
  let t = String(s || '').trim();
  if (t.length > max) t = `${t.slice(0, max - 1)}…`;
  if (t.length < min) t = `${t} ${pad}`.trim();
  return t;
}

// Converts one finding to the releasegate schema ($defs.bevinding in scripts/release/findings-schema.json).
// A blocking finding needs evidence; without it the gate would reject the whole report, so it drops to belangrijk.
export function toGateFinding(f, reviewer) {
  const bewijs = f.bewijs.length ? f.bewijs : [];
  const ernst = f.ernst === 'blokkerend' && !bewijs.length ? 'belangrijk' : f.ernst;
  const where = `${f.bestand}${f.regel ? `:${f.regel}` : ''}`;
  const verified = f.verificatie ? ` Verificatie: ${f.verificatie}${f.verificatieReden ? ` (${f.verificatieReden})` : ''}.` : '';
  const out = {
    bron: 'code-review',
    aspect: f.aspect,
    ernst,
    categorie: clamp(f.categorie, 2, 40, 'x'),
    titel: clamp(f.titel, 4, 120, 'bevinding'),
    beschrijving: clamp(`${where}: ${f.uitleg}${verified}`, 10, 2000, 'zie rapport'),
    bestanden: [f.bestand],
    reviewer: String(reviewer || '').slice(0, 80),
  };
  if (bewijs.length) out.bewijs = bewijs.map((b) => clamp(b, 1, 500, '-'));
  if (f.voorstel) out.fix = clamp(f.voorstel, 1, 1000, '-');
  return out;
}
