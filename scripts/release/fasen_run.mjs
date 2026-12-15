// Volgorde en gelijktijdigheid van de gate-fasen (ADR 0071). Puur: de fasen zelf worden ingespoten, zodat de test
// met stubs kan bewijzen wat er wanneer draait.
//
//   parallel   static en world (en met reviewVroeg het reviewpakket, ADR 0072): geen Electron, geen fps-meting, eigen uitvoermap; draaien tegelijk
//   exclusief  perf en visual: meten fps of starten Electron; draaien één voor één en nooit naast een andere fase
//   daarna     review: het reviewpakket uit de diff en de uitslagen van de fasen ervoor
//
// De uitslagen komen terug in de volgorde van STAGES, ongeacht wie het eerst klaar was.

export const PARALLEL_FASEN = Object.freeze(['static', 'world']);
export const EXCLUSIEVE_FASEN = Object.freeze(['perf', 'visual']);
export const LAATSTE_FASEN = Object.freeze(['review']);

/** Verdeel de te draaien fasen over de drie groepen; onbekende fasen blijven achterwege. */
export function groepeerFasen(teDraaien) {
  const heeft = (f) => teDraaien.includes(f);
  return {
    parallel: PARALLEL_FASEN.filter(heeft),
    exclusief: EXCLUSIEVE_FASEN.filter(heeft),
    laatste: LAATSTE_FASEN.filter(heeft),
  };
}

const crash = (e) => ({ status: 'FAIL', code: 1, secs: 0, detail: `fase crashte: ${(e && e.message) || e}` });

/**
 * Draai de fasen: eerst alle parallelle tegelijk, dan de exclusieve één voor één, dan de laatste.
 * Met `reviewVroeg` (ADR 0072) start het reviewpakket al naast static en world: de reviewers kunnen dan beginnen terwijl perf en beeld
 * meten. Heeft de run ook beeld, dan vult `fasen.reviewAanvulling` het pakket achteraf aan met het beeldreviewpakket.
 * @param {string[]} teDraaien
 * @param {Record<string,(ctx:object)=>Promise<object>|object>} fasen
 * @param {object} ctx
 * @param {{log?: (...a:any[])=>void, STAGES: string[], onKlaar?: (fase:string, uitslag:object)=>void, reviewVroeg?: boolean}} opts
 * @returns {Promise<Record<string,object>>}
 */
export async function draaiFasen(teDraaien, fasen, ctx, { log = () => {}, STAGES, onKlaar = () => {}, reviewVroeg = false }) {
  const stages = {};
  for (const fase of STAGES) if (!teDraaien.includes(fase)) stages[fase] = { status: 'NIET GEDRAAID', code: 3, secs: 0, detail: 'niet gedraaid in deze run' };
  const een = async (fase, label) => {
    log(`\n== ${fase}${label ? ` (${label})` : ''} ...`);
    let u;
    try { u = await fasen[fase](ctx); } catch (e) { u = crash(e); }
    stages[fase] = u;
    log(`${String(u.status).padEnd(7)} ${fase} ${Math.round(u.secs || 0)}s${u.detail ? ' - ' + String(u.detail).slice(0, 240) : ''}`);
    try { onKlaar(fase, u); } catch (e) { log(`checkpoint van ${fase} mislukt: ${(e && e.message) || e}`); }
  };
  const g = groepeerFasen(teDraaien);
  const vroeg = Boolean(reviewVroeg && g.laatste.includes('review') && !ctx.finalize);
  const parallel = vroeg ? [...g.parallel, 'review'] : g.parallel;
  if (parallel.length) {
    if (parallel.length > 1) log(`\nParallel (niet-exclusief): ${parallel.join(' en ')}; de uitvoer is per fase voorzien van [fase]`);
    await Promise.all(parallel.map((f) => een(f, parallel.length > 1 ? 'parallel' : '')));
  }
  for (const f of g.exclusief) await een(f, 'exclusief: één tegelijk, niet naast een andere fase');
  if (vroeg) {
    if (teDraaien.includes('visual') && typeof fasen.reviewAanvulling === 'function' && stages.visual && stages.visual.status !== 'NIET GEDRAAID') {
      try { stages.review = await fasen.reviewAanvulling(ctx, stages.review); } catch (e) { stages.review = { ...stages.review, detail: `${stages.review && stages.review.detail || ''}; aanvulling met beeldpakket mislukt: ${(e && e.message) || e}` }; }
    }
  } else {
    for (const f of g.laatste) await een(f, '');
  }
  const geordend = {};
  for (const f of STAGES) if (stages[f]) geordend[f] = stages[f];
  return geordend;
}
