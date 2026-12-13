// Run summary (QA, 13-12; dev runs only): one object per run with what went wrong, so a test run, a bot run or an evening
// of playing with ?dev ends with a short report instead of a console to scroll through. Collects the error log (errorlog.js),
// the frame guard counters (framesafe.js) and the invariants (invariantswatch.js). The model is pure (buildRunSummary,
// summaryMarkdown, summaryVerdict); initRunSummary wires it to the page.
// Where it goes: window.__runSummary() gives the object; every change is logged as one line "[run-samenvatting] <json>",
// which Electron writes to a file with --run-summary=<bestand> (desktop/devtools.js) and the bot reads from its events.
// Nothing leaves the machine (constitution 4). Samen spelen: per device; a guest summarises his own run.

const clip = (s, n) => { const t = String(s == null ? '' : s); return t.length > n ? t.slice(0, n) + '…' : t; };

// errors: errorlog entries ({ level, msg, stack, count, step }); guard: frameGuard.snapshot(); inv: watch.totals()
export function buildRunSummary({ versie = '', seconden = 0, errors = [], guard = null, inv = null, staat = null } = {}) {
  const fouten = errors.filter((e) => e && e.level === 'error').map((e) => ({ tekst: clip(e.msg, 240), n: e.count || 1, stap: e.step || '', plek: clip(String(e.stack || '').split('\n').find((l) => /\bat\b/.test(l)) || '', 160).trim() }));
  const waarschuwingen = errors.filter((e) => e && e.level !== 'error').length;
  const systemen = guard && Array.isArray(guard.by) ? guard.by.map((g) => ({ naam: g.name, n: g.n, laatst: clip(g.last, 160) })) : [];
  const invarianten = inv && Array.isArray(inv.list) ? inv.list.map((v) => ({ id: v.id, ernst: v.ernst, n: v.n, eerst: clip(v.eerst, 200), bij: v.bij })) : [];
  const uit = { soort: 'run-samenvatting', versie: String(versie), seconden: Math.round(seconden), fouten, waarschuwingen, systemen, invarianten, keuringen: inv ? inv.checks || 0 : 0, staat: staat || null };
  uit.oordeel = summaryVerdict(uit);
  return uit;
}

// 'schoon' | 'let-op' (only warnings) | 'fout' (an error, a failing system or a broken invariant)
export function summaryVerdict(s) {
  if (!s) return 'schoon';
  if (s.fouten.length || s.systemen.length || s.invarianten.some((v) => v.ernst === 'fout')) return 'fout';
  return s.invarianten.length || s.waarschuwingen ? 'let-op' : 'schoon';
}

// what changes when something new went wrong (not the clock): a new line is only logged when this changes
export const summaryKey = (s) => JSON.stringify([s.fouten.map((f) => [f.tekst, f.n > 1]), s.systemen.map((g) => g.naam), s.invarianten.map((v) => v.id), s.oordeel]);

export function summaryMarkdown(s) {
  const kop = { schoon: 'SCHOON', 'let-op': 'LET OP', fout: 'FOUT' }[s.oordeel] || s.oordeel;
  const min = Math.floor(s.seconden / 60), sec = s.seconden % 60;
  const r = [`# Run-samenvatting: ${kop}`, '', `Versie ${s.versie || '?'}, ${min} min ${sec} s gespeeld, ${s.keuringen} keuringen van de invarianten.`, ''];
  r.push(`## Fouten (${s.fouten.length})`, '');
  if (!s.fouten.length) r.push('Geen.');
  for (const f of s.fouten) r.push(`- ${f.n}x ${f.tekst}${f.stap ? ` (stap ${f.stap})` : ''}${f.plek ? `\n  ${f.plek}` : ''}`);
  r.push('', `## Systemen die een fout gooiden (${s.systemen.length})`, '');
  if (!s.systemen.length) r.push('Geen.');
  for (const g of s.systemen) r.push(`- ${g.naam}: ${g.n}x, laatst: ${g.laatst}`);
  r.push('', `## Invarianten (${s.invarianten.length})`, '');
  if (!s.invarianten.length) r.push('Geen schendingen.');
  for (const v of s.invarianten) r.push(`- ${v.ernst === 'fout' ? 'FOUT' : 'let op'} ${v.id}: ${v.n}x, eerst${v.bij != null ? ` na ${v.bij} s` : ''}: ${v.eerst}`);
  r.push('', `Waarschuwingen in het foutlogboek: ${s.waarschuwingen}.`);
  if (s.staat) r.push('', '## Stand aan het eind', '', '```', JSON.stringify(s.staat), '```');
  return r.join('\n') + '\n';
}

// the lines of the panel: what is broken now, then everything seen this run (pure, invariantpanel.js shows them)
export function panelLines(nu, totals) {
  const r = [];
  r.push(nu.length ? `Nu geschonden: ${nu.length}` : 'Nu geschonden: niets');
  for (const v of nu) r.push(`${v.ernst === 'fout' ? 'FOUT' : 'let op'}  ${v.id}: ${v.tekst}`);
  const eerder = (totals.list || []).filter((t) => !nu.some((v) => v.id === t.id));
  if (eerder.length) { r.push('', 'Eerder in deze run:'); for (const t of eerder) r.push(`${t.ernst === 'fout' ? 'FOUT' : 'let op'}  ${t.id}: ${t.n}x, eerst${t.bij != null ? ` na ${t.bij} s` : ''}: ${t.eerst}`); }
  r.push('', `${totals.checks || 0} keuringen.`);
  return r;
}

// Wires the summary to the page (main.js, only with ?dev). deps: { versie, getErrors, guard, watch, staat }
export function initRunSummary(world, deps) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  let last = '';
  const build = () => buildRunSummary({
    versie: deps.versie, seconden: ((typeof performance !== 'undefined' ? performance.now() : 0) - t0) / 1000,
    errors: deps.getErrors ? deps.getErrors() : [], guard: deps.guard ? deps.guard.snapshot() : null, inv: deps.watch ? deps.watch.totals() : null,
    staat: deps.staat ? deps.staat() : null,
  });
  const report = (force) => {
    let s;
    try { s = build(); } catch (e) { return; }
    const key = summaryKey(s);
    if (!force && key === last) return;
    last = key;
    try { console.log('[run-samenvatting] ' + JSON.stringify(s)); } catch (e) { /* een samenvatting die niet te schrijven is, is geen fout van het spel */ }
  };
  if (typeof window !== 'undefined') {
    window.__runSummary = build;
    window.__runSummaryMarkdown = () => summaryMarkdown(build());
    window.addEventListener('pagehide', () => report(true));
  }
  return { tick: () => report(false), nu: () => report(true), build };
}
