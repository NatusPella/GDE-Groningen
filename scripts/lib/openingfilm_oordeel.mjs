// Het oordeel over een echte run van de openingsfilm (scripts/qa/openingfilm_echt.mjs, page-script openingfilm_echt.page.js). Puur: geen
// Electron, geen DOM; getest in scripts/openingfilm_oordeel_test.mjs. Invoer is wat het page-script teruggeeft (samples elke 250 ms, de
// shots, het einde) en de film zelf (SEQUENCE en LINES uit game/js/openingfilm.js). Elke controle geeft { naam, ok, detail }.
//   - nieuw spel en film: Nieuw spel start, de film (cinematic 'intro' met shots) begint, en niet de oude opening als terugval;
//   - alle shots in volgorde en elke gesproken regel als ondertitel (niet na overslaan);
//   - geen zwart in de film buiten de kaartshots (type 'card': de zwarte openingskaart en de titelkaart, bewust op zwart): de langste zwarte strook en het aandeel zwart;
//   - #1470: tussen het laadscherm en het eerste shot geen half geladen wereld en geen HUD of kaarten;
//   - na de film speelbaar: geen cinematic, HUD terug, M00 af, geen pauze, een getal als plek, en lopen verplaatst de speler;
//   - overslaan (als de run een Spatie gaf): de film stopt binnen een paar seconden;
//   - geen NaN-waarschuwingen.

export const STANDAARD = { lumZwart: 8, maxZwartS: 2.5, maxZwartAandeel: 0.1, minVerplaatst: 0.5, maxSkipS: 3 };

// tekst om te vergelijken: kleine letters, alleen letters en cijfers (de ondertitel zet de spreker ervoor en een uitleg erachter)
export const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

export const isZwart = (s, o = STANDAARD) => !!s.laag || (s.lum != null && s.lum < o.lumZwart);

// aaneengesloten stroken (in seconden) van samples waarvoor pred waar is; elk sample telt tot het volgende
export function stroken(samples, pred) {
  const uit = [];
  let start = null;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i], volgende = samples[i + 1];
    if (pred(s)) { if (start == null) start = s.t; if (!volgende || !pred(volgende)) { uit.push({ van: start, tot: volgende ? volgende.t : s.t, duur: Math.round(((volgende ? volgende.t : s.t) - start) * 10) / 10 }); start = null; } }
  }
  return uit;
}

// de ondertitels die de film moet tonen: de regels van elk shot, in volgorde
export function verwachteRegels(sequence, lines) {
  const byId = new Map(lines.map((l) => [l.id, l]));
  const uit = [];
  for (const s of sequence) for (const id of s.lines || []) { const l = byId.get(id); if (l && l.text) uit.push({ id, shot: s.id, text: l.text }); }
  return uit;
}

export function oordeel(run, { sequence, lines, opties = {} } = {}) {
  const o = { ...STANDAARD, ...opties };
  const checks = [];
  const zet = (naam, ok, detail = '') => checks.push({ naam, ok: !!ok, detail });
  const samples = (run && run.samples) || [];
  const shots = (run && run.shots) || [];
  const geskipt = !!(run && run.skip);
  // kaartshots (type 'card': de zwarte openingskaart, de titelkaart) staan bewust op zwart
  const kaartShot = new Set((sequence || []).filter((s) => s.type === 'card' || s.make === 'black').map((s) => s.id));

  zet('nieuw spel start', samples.some((s) => s.started), samples.length ? '' : 'geen samples');
  const eersteShot = shots.length ? shots[0].t : null;
  zet('de film begint', eersteShot != null, eersteShot != null ? `eerste shot ${shots[0].id} op ${eersteShot} s` : `cinematics gezien: ${[...new Set(samples.map((s) => s.cine).filter(Boolean))].join(', ') || 'geen'}`);
  const terugval = (run && run.eind && run.filmGestart === 0) ? { cine: 'geen filmstart (window.__openingFilmGestart 0)', t: run.eind.t } : samples.find((s) => s.cine && s.cine !== 'intro' && s.cine !== 'start' && eersteShot != null && s.t < (run.filmEinde ?? Infinity) && /opening/.test(s.cine));
  const filmFout = ((run && run.warnings) || []).find((w) => /opening-film/.test(w.msg));
  zet('geen terugval op de oude opening', !terugval && !filmFout, terugval ? `cinematic ${terugval.cine} op ${terugval.t} s` : filmFout ? filmFout.msg : '');

  if (!geskipt) {
    const ids = (sequence || []).map((s) => s.id);
    const gezien = shots.map((s) => s.id);
    const mist = ids.filter((id) => !gezien.includes(id));
    const volgorde = gezien.filter((id) => ids.includes(id));
    const inVolgorde = volgorde.every((id, i) => i === 0 || ids.indexOf(id) > ids.indexOf(volgorde[i - 1]));
    zet('alle shots, in volgorde', !mist.length && inVolgorde, mist.length ? `mist: ${mist.join(', ')}` : inVolgorde ? `${gezien.length} shots` : `volgorde: ${gezien.join(' > ')}`);
    const subs = [...new Set(samples.map((s) => norm(s.sub)).filter(Boolean))];
    const regels = verwachteRegels(sequence || [], lines || []);
    const mistRegel = regels.filter((r) => { const k = norm(r.text).slice(0, 28); return !subs.some((x) => x.includes(k)); });
    zet('elke gesproken regel als ondertitel', !mistRegel.length, mistRegel.length ? `${mistRegel.length} van ${regels.length} niet gezien: ${mistRegel.slice(0, 4).map((r) => `${r.shot} "${r.text.slice(0, 30)}"`).join('; ')}` : `${regels.length} regels`);
  }

  // zwart in de film, behalve het bedoelde zwarte shot
  const film = samples.filter((s) => s.cine === 'intro' && s.shot);
  // #1338: een sprong onder zwart met de plaatsnaam in beeld is een kaart, geen leeg beeld
  const zwartFilm = (s) => isZwart(s, o) && !kaartShot.has(s.shot) && !s.plaats;
  const metPlaats = film.filter((s) => s.plaats);
  const zw = stroken(film, zwartFilm);
  const langst = zw.reduce((m, z) => (z.duur > m.duur ? z : m), { duur: 0 });
  const aandeel = film.length ? film.filter(zwartFilm).length / film.length : 0;
  const zichtbaar = film.filter((s) => s.lum != null || s.laag).length;
  zet('geen zwart in de film', film.length > 0 && zichtbaar > film.length * 0.5 && langst.duur <= o.maxZwartS && aandeel <= o.maxZwartAandeel,
    film.length ? `langste strook ${langst.duur} s${langst.van != null ? ` (${langst.van}-${langst.tot} s)` : ''}, aandeel ${Math.round(aandeel * 100)}%, ${zw.length} stroken, ${zichtbaar}/${film.length} samples gemeten${metPlaats.length ? `, plaatsnaamkaart in ${metPlaats.length} samples (${[...new Set(metPlaats.map((q) => q.plaats))].join(', ')})` : ''}` : 'geen filmsamples');

  // #1470: van de spelstart tot het eerste shot: zwart (of een donkere laag), geen HUD, geen kaarten
  if (eersteShot != null) {
    const voor = samples.filter((s) => s.started && s.t < eersteShot);
    // achter een donkere laag telt de wereld en wat er onder ligt niet; het beeld van de app zelf (pixelcijfers van de 'voor'-beelden) is de eindrechter
    const fout = voor.find((s) => s.hud || (!s.laag && ((s.zicht && s.zicht.length) || (s.lum != null && s.lum >= o.lumZwart))));
    const pix = ((run && run.pixels) || []).filter((x) => /-voor$/.test(x.name));
    // S8b: de dekking van #1470 is het donkergroen van de huisstijl (helderheid ~17), geen puur zwart: een egaal donker beeld (gemiddeld
    // onder 30 en de 16x9-vingerafdruk zonder verschil) is ook een dicht scherm; alleen een beeld met iets erop (wereld, HUD) telt als fout
    const egaalDonker = (x) => x.mean != null && x.mean < 30 && Array.isArray(x.sig) && x.sig.length && Math.max(...x.sig) - Math.min(...x.sig) <= 6;
    const lichtBeeld = pix.find((x) => x.black < 0.85 && !egaalDonker(x));
    zet('#1470: geen wereld of HUD voor de film', !fout && !lichtBeeld, fout ? `${fout.t} s: ${fout.hud ? 'HUD zichtbaar; ' : ''}${fout.zicht && fout.zicht.length ? 'in beeld: ' + fout.zicht.slice(0, 3).join(' | ') + '; ' : ''}canvas ${fout.lum}, laag ${fout.laag || 'geen'}` : lichtBeeld ? `beeld ${lichtBeeld.name}: ${Math.round(lichtBeeld.black * 100)}% zwart` : `${voor.length} samples en ${pix.length} beelden tussen spelstart en eerste shot`);
  }

  if (geskipt) {
    const na = run.filmEinde != null ? Math.round((run.filmEinde - run.skip.t) * 10) / 10 : null;
    zet('overslaan stopt de film', na != null && na <= o.maxSkipS, na != null ? `${na} s na de Spatie (in ${run.skip.shot})` : 'de film stopte niet');
  }

  const e = (run && run.eind) || {};
  const reden = [];
  if (run && run.filmEinde == null) reden.push('de film eindigde niet');
  if (e.cine) reden.push('nog een cinematic');
  if (!e.hud) reden.push('HUD niet zichtbaar');
  if (e.paused || e.uiPaused) reden.push('gepauzeerd');
  if (e.camOverride) reden.push('camera vast');
  if (!e.stap || e.stap === 'M00') reden.push(`stap ${e.stap || 'onbekend'}`);
  if (!e.posGetal) reden.push('plek geen getal');
  if (!(e.verplaatst >= o.minVerplaatst)) reden.push(`W verplaatst ${e.verplaatst ?? '?'} m`);
  zet('na de film speelbaar', !reden.length, reden.length ? reden.join('; ') : `stap ${e.stap}, W ${e.verplaatst} m${e.inAuto ? ' (in de auto)' : ''}`);

  const nan = ((run && run.warnings) || []).filter((w) => /NaN/.test(w.msg));
  zet('geen NaN-waarschuwingen', !nan.length, nan.length ? nan[0].msg.slice(0, 120) : '');

  const info = {
    filmDuurS: eersteShot != null && run.filmEinde != null ? Math.round((run.filmEinde - eersteShot) * 10) / 10 : null,
    totFilmS: eersteShot != null ? Math.round((eersteShot - (run.nieuwSpelT || 0)) * 10) / 10 : null,
    zwarteStroken: zw.slice(0, 12), fouten: ((run && run.warnings) || []).filter((w) => w.lvl === 'error').length,
  };
  return { ok: checks.every((c) => c.ok), checks, info };
}

// de run uit het events-bestand: samples, shots, overslaan, einde, waarschuwingen (de app schrijft console.warn/error erbij) en pixelcijfers
export function leesRun(tekst) {
  const run = { nieuwSpelT: 0, samples: [], shots: [], skip: null, filmEinde: null, eind: null, warnings: [], pixels: [], filmGestart: 0 };
  for (const regel of tekst.split('\n')) {
    if (!regel.trim()) continue;
    let e; try { e = JSON.parse(regel); } catch (er) { continue; }
    if (e.type === 'of-start') run.nieuwSpelT = e.nieuwSpelT;
    else if (e.type === 'of-sample') { const { type, ...s } = e; run.samples.push(s); }
    else if (e.type === 'of-shot') run.shots.push({ id: e.id, t: e.t });
    else if (e.type === 'of-skip') run.skip = { t: e.t, shot: e.shot };
    else if (e.type === 'of-eind') { run.eind = e.eind; run.filmEinde = e.filmEinde; run.filmGestart = e.gestart; }
    else if (e.type === 'console') run.warnings.push({ lvl: e.level, msg: String(e.msg || '') });
    else if (e.type === 'pixel' && /^of-/.test(e.name)) run.pixels.push({ name: e.name, black: e.black, mean: Math.round(e.mean), ...(Array.isArray(e.sig) ? { sig: e.sig } : {}) });
  }
  return run;
}

export function oordeelTekst(r) {
  const regels = r.checks.map((c) => `${c.ok ? 'OK  ' : 'FOUT'} ${c.naam}${c.detail ? ': ' + c.detail : ''}`);
  regels.push(`film ${r.info.filmDuurS ?? '?'} s, van Nieuw spel tot het eerste shot ${r.info.totFilmS ?? '?'} s, consolefouten ${r.info.fouten}`);
  return regels.join('\n');
}
