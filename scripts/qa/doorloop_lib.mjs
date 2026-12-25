// Doorloop (scripts/qa/doorloop.mjs): de pure kant. Samenvoegen van de tijdlijnen van alle instanties (host, gasten, een server) op een gedeelde
// wandklok, en de automatische analyse: vastlopers, fouten, fps-dalingen, bevroren of zwarte vensters, desyncs tussen instanties, ontbrekende
// cutscenes en de "wie zag wat"-matrix. Geen bestanden, geen Electron: invoer is data, uitvoer is data.
//
// Invoer per instantie: { naam, startEpochMs, rol, groep, interval, events } met events uit events.jsonl: de pagina logt `dl-start`, `dl-tik`,
// `dl-gebeurtenis`, `dl-beeld`, `dl-einde` (scripts/coop/coop.page.js, fase doorloop), het hoofdproces logt `console` en de spelbot `step`, `stuck`,
// `vast`, `timeout`, `cine`. Elk event heeft `wall` (epoch-ms): de gedeelde klok. De tijdlijn is relatief ten opzichte van de vroegste start.

export const STANDAARD = {
  vastS: 120,          // geen voortgang langer dan dit (en niet bezig met een scène, gesprek of laden) is een vastloper
  fpsMin: 15, fpsLaag: 3, // fps onder fpsMin in minstens fpsLaag opeenvolgende tikken
  gatTikken: 3,        // een instantie zonder tik gedurende zoveel intervallen hangt of is gestopt
  desyncM: 80, desyncS: 90, // wat een gast van de host ziet wijkt langer dan desyncS meer dan desyncM af van de echte plek van de host
  stapVerschilS: 180,  // twee spelers in dezelfde groep op een andere verhaalstap, langer dan dit
  cutsceneVensterS: 60, // een cutscene van de ene speler hoort binnen dit venster ook bij de anderen te beginnen
  voortgangPerSpeler: false, // modus samen: elke speler heeft zijn eigen verhaal (#429); stap- en cutscene-vergelijking tussen spelers vervalt
  geldVerschil: 0.5, geldMin: 100,
  zwartTikken: 2, bevrorenTikken: 2, bevrorenDrempel: 0.004, bevrorenMinM: 12,
};

const NIET_GEBLOKKEERD = (blok) => !(blok || []).some((b) => ['cinematic', 'loading', 'talk', 'pauseMenu', 'dialog', 'shop', 'ride', 'banner'].includes(b));
const afrond = (x, n = 1) => (Number.isFinite(x) ? Math.round(x * 10 ** n) / 10 ** n : null);
export const tijdTekst = (s) => { const t = Math.max(0, Math.round(s)); const u = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), x = t % 60; return `${u ? u + ':' + String(m).padStart(2, '0') : m}:${String(x).padStart(2, '0')}`; };

export function leesEvents(text) {
  return String(text || '').split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((e) => e && typeof e === 'object');
}

// ---------------------------------------------------------------- tijdlijn
// -> { t0, rijen } met rijen gesorteerd op tijd: { ms, tijd, instantie, soort, ... }. `tijd` in seconden vanaf de vroegste start (t0, epoch-ms).
export function bouwTijdlijn(instanties) {
  const starts = instanties.map((i) => i.startEpochMs).filter(Number.isFinite);
  const walls = instanties.flatMap((i) => (i.events || []).map((e) => e.wall).filter(Number.isFinite));
  const t0 = starts.length ? Math.min(...starts) : (walls.length ? Math.min(...walls) : 0);
  const rijen = [];
  for (const inst of instanties) {
    let fouten = 0, warn = 0;
    for (const e of [...(inst.events || [])].sort((a, b) => (a.wall || 0) - (b.wall || 0))) {
      if (!Number.isFinite(e.wall)) continue;
      const basis = { ms: e.wall - t0, tijd: afrond((e.wall - t0) / 1000), instantie: inst.naam };
      const t = e.type;
      if (t === 'dl-start') rijen.push({ ...basis, soort: 'start', gebeurtenis: `start ${e.rol || ''} ${e.groep || ''}`.trim() });
      else if (t === 'dl-tik') rijen.push({ ...basis, soort: 'tik', speltijd: e.spelt, stap: e.stap, missie: e.missie, positie: e.pos, fps: e.fps, geld: e.geld, blok: e.blok || [], coopRol: e.coopRol, anderen: e.anderen || [], partner: e.partner || null, spelers: e.spelers, netwerk: { ...(e.net || {}), verbinding: e.verbinding }, consoleFouten: fouten, beeld: e.beeld || null, n: e.n });
      else if (t === 'dl-gebeurtenis') rijen.push({ ...basis, soort: 'gebeurtenis', kind: e.soort, gebeurtenis: [e.soort, e.stap || e.naar || e.missie || e.msg || ''].filter(Boolean).join(' '), stap: e.stap || e.naar, missie: e.missie, detail: e, beeld: e.beeld || null });
      else if (t === 'dl-beeld') rijen.push({ ...basis, soort: 'beeld', naam: e.naam, kind: e.soort });
      else if (t === 'dl-groep') rijen.push({ ...basis, soort: 'gebeurtenis', kind: 'groep', gebeurtenis: `groep ${e.gevraagd}: ${e.gelukt ? 'gelukt' : 'knop niet gevonden'}`, detail: e });
      else if (t === 'dl-einde') rijen.push({ ...basis, soort: 'einde', gebeurtenis: `einde ${e.r || ''}`.trim() });
      else if (t === 'console') { if (e.level === 'error') fouten++; else warn++; rijen.push({ ...basis, soort: 'console', level: e.level, msg: String(e.msg || ''), consoleFouten: fouten }); }
      else if (t === 'step') rijen.push({ ...basis, soort: 'botstap', kind: e.event, gebeurtenis: `${e.event} ${e.id || ''}`.trim(), stap: e.id, detail: e });
      else if (t === 'cine') rijen.push({ ...basis, soort: 'botcine', stap: e.id, dur: e.dur, gebeurtenis: `cutscene ${e.id}` });
      else if (t === 'stuck' || t === 'vast' || t === 'timeout' || t === 'opgegeven') rijen.push({ ...basis, soort: 'botvast', kind: t, stap: e.step, stilS: e.idleFor ?? e.stilS ?? e.forS ?? null, gebeurtenis: `${t} ${e.step || ''} ${e.what || ''}`.trim(), detail: e });
      else if (t === 'server-tik' || t === 'server-fout' || t === 'server-einde' || t === 'code') rijen.push({ ...basis, soort: 'server', kind: t, gebeurtenis: t + (e.spelers != null ? ` spelers ${e.spelers}` : '') + (e.msg ? ' ' + e.msg : ''), detail: e });
    }
  }
  rijen.sort((a, b) => a.ms - b.ms || a.instantie.localeCompare(b.instantie));
  return { t0, rijen };
}

// ---------------------------------------------------------------- analyse
const norm = (m) => String(m).replace(/\d+(\.\d+)?/g, '#').replace(/\s+/g, ' ').slice(0, 120);
const ERNST = { hoog: 0, midden: 1, laag: 2 };

export function analyseer(tijdlijn, instanties, opties = {}) {
  const o = { ...STANDAARD, ...opties };
  const rijen = tijdlijn.rijen;
  const problemen = [];
  const namen = instanties.map((i) => i.naam);
  const meta = Object.fromEntries(instanties.map((i) => [i.naam, i]));
  // #1728: een volggast (spelrol 'volg': loopt de host na en speelt zelf geen verhaal) heeft zijn eigen voortgang (#429), in modus samen én twee
  const volgt = (naam) => (meta[naam] && meta[naam].spelrol) === 'volg';
  const duurS = rijen.length ? rijen[rijen.length - 1].ms / 1000 : 0;
  const van = (naam, soort) => rijen.filter((r) => r.instantie === naam && r.soort === soort);
  const beeldBij = (naam, tijd) => { // het laatste beeld van deze instantie op of vóór de tijd
    let b = null; for (const r of rijen) { if (r.instantie !== naam) continue; if (r.tijd > tijd) break; if (r.soort === 'beeld') b = r.naam; }
    return b;
  };
  const voeg = (p) => problemen.push({ ernst: 'midden', ...p, beeld: p.beeld || beeldBij(p.instantie, p.tijd) });

  const perInstantie = {};
  for (const naam of namen) {
    if (naam === 'server') continue;
    const tikken = van(naam, 'tik'), iv = (meta[naam].interval || 30);
    const fps = tikken.map((t) => t.fps).filter(Number.isFinite);
    perInstantie[naam] = { tikken: tikken.length, gemFps: fps.length ? afrond(fps.reduce((a, b) => a + b, 0) / fps.length) : null, minFps: fps.length ? Math.min(...fps) : null,
      fouten: van(naam, 'console').filter((r) => r.level === 'error').length, waarschuwingen: van(naam, 'console').filter((r) => r.level !== 'error').length,
      laatsteTijd: rijen.filter((r) => r.instantie === naam).slice(-1)[0]?.tijd ?? null, einde: van(naam, 'einde').length > 0, groep: meta[naam].groep || null, rol: meta[naam].rol || null };

    // 1. vastlopers: dezelfde stap, missie en (op 8 m) plek, zonder scène, gesprek of laden
    let begin = null, sig0 = null;
    const sluit = (eind) => {
      if (begin && eind.tijd - begin.tijd >= o.vastS) {
        const s = eind.tijd - begin.tijd;
        const botVolg = volgt(naam) && !(begin.blok || []).length; // stilstaan naast een stilstaande host, of niet om een obstakel komen: de bot, niet het spel
        voeg({ ernst: botVolg ? 'laag' : s >= 2 * o.vastS ? 'hoog' : 'midden', soort: 'vastloper', instantie: naam, tijd: begin.tijd, duurS: Math.round(s), titel: `${naam} komt ${Math.round(s)} s niet vooruit bij ${begin.stap || '?'}${begin.missie ? ' (' + begin.missie + ')' : ''}`,
          tekst: `Geen voortgang (zelfde stap, missie en plek, geen scène, gesprek of laadscherm) van ${tijdTekst(begin.tijd)} tot ${tijdTekst(eind.tijd)} op ${naam}. Plek ${JSON.stringify(begin.positie)}.${botVolg ? ' Vermoedelijk een bot-artefact: een volggast staat bij de host of komt niet om een obstakel heen.' : ''}` });
      }
    };
    for (const t of tikken) {
      const sig = `${t.stap}|${t.missie}|${t.positie ? Math.round(t.positie[0] / 8) + ',' + Math.round(t.positie[1] / 8) : ''}`;
      if (!NIET_GEBLOKKEERD(t.blok) || sig !== sig0) { sluit(t); begin = NIET_GEBLOKKEERD(t.blok) ? t : null; sig0 = sig; }
    }
    if (tikken.length) sluit(tikken[tikken.length - 1]);
    for (const r of van(naam, 'botvast')) if (r.kind !== 'stuck' && r.kind !== 'vast') voeg({ ernst: 'midden', soort: 'bot-timeout', instantie: naam, tijd: r.tijd, titel: `Spelbot ${r.kind} bij ${r.stap || '?'} op ${naam}`, tekst: r.gebeurtenis });

    // 2. een venster dat hangt of stopt: gaten in de tikken
    for (let i = 1; i < tikken.length; i++) {
      const gat = tikken[i].tijd - tikken[i - 1].tijd;
      if (gat > iv * o.gatTikken) voeg({ ernst: 'hoog', soort: 'venster-hing', instantie: naam, tijd: tikken[i - 1].tijd, duurS: Math.round(gat), titel: `${naam} meldt ${Math.round(gat)} s niets (venster hing of timers stonden stil)`, tekst: `Tussen ${tijdTekst(tikken[i - 1].tijd)} en ${tijdTekst(tikken[i].tijd)} geen tik (interval ${iv} s). Mogelijk achtergrond-throttling of een vastgelopen render.` });
    }
    const laatste = tikken.length ? tikken[tikken.length - 1].tijd : null;
    if (!perInstantie[naam].einde && laatste != null && duurS - laatste > iv * o.gatTikken) voeg({ ernst: 'hoog', soort: 'venster-gestopt', instantie: naam, tijd: laatste, titel: `${naam} stopte na ${tijdTekst(laatste)} zonder einde`, tekst: `De laatste tik van ${naam} is ${Math.round(duurS - laatste)} s voor het einde van de run, zonder dl-einde: gecrasht of weggevallen.` });
    if (!tikken.length && !String(naam).startsWith('server')) voeg({ ernst: 'hoog', soort: 'geen-tikken', instantie: naam, tijd: 0, titel: `${naam} heeft nooit een tik gemeld`, tekst: 'De doorloopfase is niet gestart (verbinding, laden of een crash).' });

    // 3. fps-dalingen (de eerste twee tikken zijn laden)
    let rij = [];
    const fpsKlaar = () => { if (rij.length >= o.fpsLaag) { const m = Math.min(...rij.map((t) => t.fps)); voeg({ ernst: m < 5 ? 'midden' : 'laag', soort: 'fps', instantie: naam, tijd: rij[0].tijd, duurS: Math.round(rij[rij.length - 1].tijd - rij[0].tijd), titel: `${naam}: fps onder ${o.fpsMin} (laagste ${m}) gedurende ${rij.length} tikken`, tekst: `Bij ${rij[0].stap || '?'} om ${tijdTekst(rij[0].tijd)}. Bij drie of meer vensters is een lage fps ook machinelast: vergelijk met de andere instanties.` }); } rij = []; };
    for (const t of tikken.slice(2)) { if (Number.isFinite(t.fps) && t.fps < o.fpsMin && NIET_GEBLOKKEERD(t.blok)) rij.push(t); else fpsKlaar(); }
    fpsKlaar();
  }

  // 4. fouten in de console en de pagina
  const groepen = new Map();
  for (const r of rijen) {
    const ernstig = r.soort === 'console' && (r.level === 'error' || /NaN/.test(r.msg));
    const pagefout = r.soort === 'gebeurtenis' && r.kind === 'pagefout';
    if (!ernstig && !pagefout) continue;
    const msg = pagefout ? r.detail.msg : r.msg;
    const sleutel = `${r.instantie}|${norm(msg)}`;
    const g = groepen.get(sleutel) || { eerste: r, n: 0, msg };
    g.n++; groepen.set(sleutel, g);
  }
  for (const g of groepen.values()) {
    const nan = /NaN/.test(g.msg), hard = /TypeError|ReferenceError|RangeError|is not defined|Cannot read|is not a function|Uncaught/.test(g.msg);
    voeg({ ernst: nan || hard ? 'hoog' : 'midden', soort: nan ? 'nan-waarschuwing' : 'consolefout', instantie: g.eerste.instantie, tijd: g.eerste.tijd, aantal: g.n, titel: `${nan ? 'NaN-waarschuwing' : 'Fout'} op ${g.eerste.instantie}: ${String(g.msg).slice(0, 90)}`, tekst: `${g.n}x, eerste om ${tijdTekst(g.eerste.tijd)}: ${String(g.msg).slice(0, 300)}` });
  }

  // 5. desyncs tussen instanties
  const host = namen.find((n) => meta[n].rol === 'host' || n === 'host');
  const dichtstbij = (naam, ms, max) => { let b = null, bd = Infinity; for (const t of van(naam, 'tik')) { const d = Math.abs(t.ms - ms); if (d < bd) { bd = d; b = t; } } return bd <= max ? b : null; };
  const wissels = rijen.filter((r) => r.kind === 'rol-wissel').map((r) => r.ms);
  if (host) for (const naam of namen) {
    if (naam === host || naam === 'server') continue;
    const iv = (meta[naam].interval || 30) * 1000;
    let reeks = [];
    const sluit = () => { if (reeks.length >= 2 && (reeks[reeks.length - 1].tijd - reeks[0].tijd) >= o.desyncS) voeg({ ernst: 'hoog', soort: 'desync-positie', instantie: naam, tijd: reeks[0].tijd, titel: `${naam} ziet ${host} op een andere plek (tot ${Math.round(Math.max(...reeks.map((x) => x.d)))} m verschil)`, tekst: `Van ${tijdTekst(reeks[0].tijd)} tot ${tijdTekst(reeks[reeks.length - 1].tijd)}: de plek van ${host} bij ${naam} wijkt meer dan ${o.desyncM} m af van de plek die ${host} zelf meldt.` }); reeks = []; };
    for (const t of van(naam, 'tik')) {
      if (!t.partner || wissels.some((w) => Math.abs(w - t.ms) < 60000)) { sluit(); continue; }
      const h = dichtstbij(host, t.ms, iv);
      if (!h || !h.positie) continue;
      const d = Math.hypot(h.positie[0] - t.partner[0], h.positie[1] - t.partner[1]);
      if (d > o.desyncM) reeks.push({ tijd: t.tijd, d }); else sluit();
    }
    sluit();
    // voortgang: dezelfde groep, een andere verhaalstap
    if (!o.voortgangPerSpeler && !volgt(naam) && (meta[naam].groep || 'samen') === 'samen' && (meta[host].groep || 'samen') === 'samen') {
      let r2 = [];
      const klaar = () => { if (r2.length >= 2 && r2[r2.length - 1].tijd - r2[0].tijd >= o.stapVerschilS) voeg({ ernst: 'midden', soort: 'desync-voortgang', instantie: naam, tijd: r2[0].tijd, titel: `${naam} zit op stap ${r2[0].gast} terwijl ${host} op ${r2[0].host} zit`, tekst: `Dezelfde groep, een andere verhaalstap van ${tijdTekst(r2[0].tijd)} tot ${tijdTekst(r2[r2.length - 1].tijd)}.` }); r2 = []; };
      for (const t of van(naam, 'tik')) {
        const h = dichtstbij(host, t.ms, (meta[naam].interval || 30) * 1000);
        if (!h || !t.stap || !h.stap || !NIET_GEBLOKKEERD(t.blok)) { klaar(); continue; }
        if (h.stap !== t.stap) r2.push({ tijd: t.tijd, host: h.stap, gast: t.stap }); else klaar();
      }
      klaar();
      // geld: de beloning van dezelfde missie is voor elke speler even groot (per speler uitgekeerd, #429)
      for (const e of van(host, 'gebeurtenis').filter((r) => r.kind === 'missie-einde')) {
        const delta = (n, ms) => { const v = van(n, 'tik'); const voor = [...v].reverse().find((t) => t.ms <= ms - 1000), na = v.find((t) => t.ms >= ms + 5000 && t.ms <= ms + 90000); return voor && na && Number.isFinite(voor.geld) && Number.isFinite(na.geld) ? na.geld - voor.geld : null; };
        const dh = delta(host, e.ms), dg = delta(naam, e.ms);
        if (dh == null || dg == null || Math.max(Math.abs(dh), Math.abs(dg)) < o.geldMin) continue;
        if (Math.abs(dh - dg) > o.geldVerschil * Math.max(Math.abs(dh), Math.abs(dg))) voeg({ ernst: 'midden', soort: 'desync-geld', instantie: naam, tijd: e.tijd, titel: `Beloning na ${e.missie || 'missie'}: ${host} kreeg ${dh}, ${naam} ${dg}`, tekst: `Het geldverschil rond het einde van ${e.missie} (${tijdTekst(e.tijd)}) is groter dan ${Math.round(o.geldVerschil * 100)}%: de beloning komt niet voor iedereen even groot aan.` });
      }
    }
  }

  // 6. cutscenes: wie zag welke, en wie niet
  const scenes = rijen.filter((r) => r.soort === 'gebeurtenis' && r.kind === 'cutscene-begin' && r.instantie !== 'server');
  const samenNamen = o.voortgangPerSpeler ? [] : namen.filter((n) => n !== 'server' && !volgt(n) && (meta[n].groep || 'samen') === 'samen');
  const matrixScenes = [];
  for (const s of scenes) {
    let m = matrixScenes.find((x) => x.stap === s.stap && Math.abs(x.tijd - s.tijd) <= o.cutsceneVensterS);
    if (!m) { m = { stap: s.stap, tijd: s.tijd, per: {} }; matrixScenes.push(m); }
    if (!m.per[s.instantie]) m.per[s.instantie] = s.tijd;
  }
  for (const m of matrixScenes) {
    const tikAanwezig = (n) => van(n, 'tik').some((t) => Math.abs(t.tijd - m.tijd) <= o.cutsceneVensterS);
    for (const n of samenNamen) {
      if (m.per[n] || Object.keys(m.per).every((x) => !samenNamen.includes(x))) continue;
      if (!tikAanwezig(n)) continue; // die speler was er toen niet (later aangesloten of weg)
      const wie = Object.keys(m.per).filter((x) => samenNamen.includes(x)).join(', ');
      voeg({ ernst: 'hoog', soort: 'cutscene-ontbreekt', instantie: n, tijd: m.tijd, titel: `${n} zag de cutscene bij ${m.stap} niet (wel ${wie})`, tekst: `Om ${tijdTekst(m.tijd)} begon een scène bij ${wie}; ${n} (zelfde groep) kreeg binnen ${o.cutsceneVensterS} s geen cutscene.`, beeld: beeldBij(n, m.tijd) });
    }
  }
  const matrixStappen = {};
  for (const r of rijen) if (r.soort === 'gebeurtenis' && r.kind === 'stap' && r.stap) { (matrixStappen[r.stap] ||= {})[r.instantie] ||= r.tijd; }
  const matrixMissies = {};
  for (const r of rijen) if (r.soort === 'gebeurtenis' && r.kind === 'missie-start' && r.missie) { (matrixMissies[r.missie] ||= {})[r.instantie] ||= r.tijd; }

  problemen.sort((a, b) => ERNST[a.ernst] - ERNST[b.ernst] || a.tijd - b.tijd);
  problemen.forEach((p, i) => { p.id = 'P' + String(i + 1).padStart(3, '0'); });
  return { duurS: afrond(duurS), problemen, matrix: { cutscenes: matrixScenes.sort((a, b) => a.tijd - b.tijd), stappen: matrixStappen, missies: matrixMissies }, perInstantie };
}

// Beeldproblemen uit de analyse van de PNG's (de I/O staat in doorloop.mjs): frames = { naam: [{ naam, tijd, verdict, sig, positie, blok }] } per instantie, op tijd.
// Zwart of leeg in zwartTikken opeenvolgende periodieke beelden (buiten laden en scènes), of ongewijzigd terwijl de speler zich verplaatste.
export function beeldProblemen(frames, o = STANDAARD, signatureDiff = (a, b) => (a && b && a.length === b.length ? a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length / 255 : null)) {
  const uit = [];
  for (const [naam, lijst] of Object.entries(frames)) {
    let zw = [], bev = [];
    const zwKlaar = () => { if (zw.length >= o.zwartTikken) uit.push({ ernst: 'hoog', soort: 'zwart-beeld', instantie: naam, tijd: zw[0].tijd, beeld: zw[0].naam, titel: `${naam}: ${zw.length} opeenvolgende beelden ${zw[0].verdict} (vanaf ${tijdTekst(zw[0].tijd)})`, tekst: `Het beeld is ${zw[0].verdict} terwijl er geen laadscherm of scène was.` }); zw = []; };
    const bevKlaar = () => { if (bev.length >= o.bevrorenTikken) uit.push({ ernst: 'hoog', soort: 'bevroren-beeld', instantie: naam, tijd: bev[0].tijd, beeld: bev[0].naam, titel: `${naam}: het beeld staat stil terwijl de speler beweegt (${bev.length} beelden, vanaf ${tijdTekst(bev[0].tijd)})`, tekst: 'Opeenvolgende beelden zijn vrijwel gelijk terwijl de positie verandert: een bevroren render of een vast beeld.' }); bev = []; };
    let vorig = null;
    for (const f of lijst) {
      const vrij = NIET_GEBLOKKEERD(f.blok);
      if (vrij && f.verdict && f.verdict !== 'ok') zw.push(f); else zwKlaar();
      if (vorig && vrij && vorig.positie && f.positie && Math.hypot(f.positie[0] - vorig.positie[0], f.positie[1] - vorig.positie[1]) > o.bevrorenMinM) {
        const d = signatureDiff(vorig.sig, f.sig);
        if (d != null && d < o.bevrorenDrempel) bev.push(f); else bevKlaar();
      } else bevKlaar();
      vorig = f;
    }
    zwKlaar(); bevKlaar();
  }
  return uit;
}

// issues.json: wat de coördinator direct als issue kan openen (label bug, ernst, repro-tijdstempel, instantie, beeld)
export function maakIssues(problemen, { run = '', genegeerd = [] } = {}) {
  return problemen.filter((p) => !genegeerd.includes(p.soort)).map((p) => ({
    id: p.id, titel: `Doorloop: ${p.titel}`.slice(0, 140), ernst: p.ernst, soort: p.soort, labels: ['bug'], instantie: p.instantie,
    repro: { run, instantie: p.instantie, tijd: tijdTekst(p.tijd), seconden: Math.round(p.tijd) }, screenshot: p.beeld || null,
    beschrijving: `${p.tekst}\n\nRepro: run ${run}, instantie ${p.instantie}, tijdstempel ${tijdTekst(p.tijd)} (rapport.html#t=${Math.round(p.tijd)}).${p.beeld ? `\nBeeld: ${p.instantie}/shots-${p.beeld}.png` : ''}\nDit is een automatische bevinding van de doorloop: bekijk het beeld voor je het issue opent (een bot-artefact is geen spelbug).`,
  }));
}
