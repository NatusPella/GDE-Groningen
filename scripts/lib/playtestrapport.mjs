// Pure rapportregels voor een playtest-save (#829): faal-/succesratio per missie
// en de inkomsten per kasboekcategorie. Geen DOM, geen opslag; de CLI
// scripts/playtest_rapport.mjs leest een geëxporteerde save en print dit.
export function ontleedSave(text) {
  const d = typeof text === 'string' ? JSON.parse(text) : text;
  if (!d || typeof d !== 'object') throw new Error('geen save-object');
  if (d.kind === 'GDE-save' && d.save) return { save: d.save, naam: d.name || '', geexporteerd: d.exportedAt || '' };
  return { save: d, naam: '', geexporteerd: '' };
}

export function missieRijen(save) {
  const tries = (save && save.prestaties && save.prestaties.missionTries) || {};
  const rows = [];
  for (const [i, r] of Object.entries(tries)) {
    if (!r) continue;
    const fails = Math.max(0, r.fails | 0);
    const done = Math.max(0, r.done | 0);
    const earned = Math.max(0, r.earned | 0);
    const pogingen = fails + done;
    rows.push({ index: Number(i), label: r.label || `missie ${Number(i) + 1}`, fails, done, earned, pogingen, failRatio: pogingen ? fails / pogingen : 0 });
  }
  return rows.sort((a, b) => b.failRatio - a.failRatio || b.pogingen - a.pogingen);
}

export function financienRijen(save) {
  const t = (save && save.financien && save.financien.total) || {};
  const map = (o) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]);
  return { in: map(t.in), out: map(t.out) };
}

