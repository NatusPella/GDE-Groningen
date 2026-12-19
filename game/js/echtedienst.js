// De echte dienstregeling van bussen en treinen in en rond Groningen, offline (docs/ECHTE-DATA-VERKEER.md). Puur: geen THREE, geen DOM, geen klok, geen
// netwerk; het bestand game/data/dienstregeling_groningen.json (gebouwd door scripts/data/gtfs_filter.mjs uit de open GTFS van OVapi, CC0) komt als data
// binnen. Tests: scripts/echtedienst_test.mjs.
//
// Wat het bestand kent: haltes (naam, lat, lon), lijnen (echt lijnnummer, bus of trein), patronen (een lijn, een richting, een bestemming, de haltes in
// volgorde en de tijden tussen de haltes) en ritten per dagsoort (werk, za, zo: een patroon en de starttijd in seconden na middernacht). De vervoerder staat
// er niet in (constitutie 2). Het spel kent de bussen met hun eigen verzonnen lijnnamen en kleuren; hier tellen alleen het nummer, de haltenamen en de tijden.
//
// Wat het doet:
//   - vertrekkenBijHalte: de eerstvolgende bussen of treinen op een halte (voor de halteborden en de reisplanner: "Volgende bus 18: 14:27");
//   - koppelLijn: een lijn van de wereld (busroutes.js prepareLine) aan de echte patronen met hetzelfde nummer koppelen: de haltes van het patroon
//     worden op de lijn gesnapt (boogafstand s), de haltes van de wereld krijgen de echte naam;
//   - actieveRitten: welke ritten er NU rijden op een gekoppelde lijn en waar (s en snelheid), zodat de verkeersspawner een bus plaatst waar hij volgens
//     de dienstregeling hoort te zijn, en 's nachts niets zet als de dienstregeling niets kent;
//   - frequentieUur: ritten per uur van een lijn; controleer: de interne consistentie (tijden monotoon, ritduur plausibel).
//
// Samen spelen: alles is deterministisch uit de gedeelde speeltijd en de speldag; iedere speler leest hetzelfde bestand en rekent met dezelfde klok; er komt
// geen netwerkbericht bij. De bussen van de wereld zijn van de host (ADR 0063/0069) en gaan zoals voorheen met de snapshot naar de gasten.
// De live-modus (opt-in, buslive.js, trainlive.js) blijft werken en gebruikt deze tabel als terugval: zonder live bron rijdt alles hiernaar.
import { project } from './busroutes.js';
import { perfOff } from './devflags.js'; // ?perfoff=dienstregeling: de oude eigen dienst (verzonnen rooster), voor de A/B-meting

export const MAX_SNAP_M = 60;          // m: een halte telt als "op de lijn" binnen deze afstand van de polylijn van de wereld
export const MIN_GEKOPPELD = 0.5;      // een patroon moet minstens de helft van zijn haltes op de lijn hebben (en minstens twee)
export const NAAM_NABIJ_M = 70;        // m: een halte van de wereld krijgt de naam van de echte halte binnen deze afstand
export const DAG_S = 86400;

export const dagsoortVan = (weekdag) => (weekdag === 0 ? 'zo' : weekdag === 6 ? 'za' : 'werk');
export const lijnNummer = (ref) => { const s = String(ref || '').trim(); return /^\d+$/.test(s) ? String(Number(s)) : s.toUpperCase(); };

export function validDienstregeling(r) {
  return !!(r && r.v === 1 && Array.isArray(r.haltes) && Array.isArray(r.lijnen) && Array.isArray(r.bestemmingen) && Array.isArray(r.patronen)
    && r.ritten && Array.isArray(r.ritten.werk) && Array.isArray(r.ritten.za) && Array.isArray(r.ritten.zo));
}

// --- de index (eenmalig per bestand, lui) ---------------------------------------------------------------------------
const INDEXEN = new WeakMap();
function index(r) {
  let ix = INDEXEN.get(r);
  if (ix) return ix;
  // cum[p][i]: de tijd (s) van halte i van patroon p na de start
  const cum = r.patronen.map((p) => { const d = p[4]; const c = new Int32Array(d.length); let t = 0; for (let i = 0; i < d.length; i++) { t += d[i]; c[i] = t; } return c; });
  // starts per dagsoort per patroon (gesorteerd; de ritten staan al gesorteerd op tijd)
  const starts = { werk: new Map(), za: new Map(), zo: new Map() };
  for (const dag of ['werk', 'za', 'zo']) {
    for (const [pat, start] of r.ritten[dag]) { let l = starts[dag].get(pat); if (!l) starts[dag].set(pat, (l = [])); l.push(start); }
    for (const l of starts[dag].values()) l.sort((a, b) => a - b);
  }
  // per halte de patronen die er stoppen: [pat, positie]
  const perHalte = new Map();
  r.patronen.forEach((p, pi) => p[3].forEach((h, pos) => { let l = perHalte.get(h); if (!l) perHalte.set(h, (l = [])); l.push([pi, pos]); }));
  // haltenaam (zonder hoofdletters en leestekens) naar de halte-indexen
  const perNaam = new Map();
  r.haltes.forEach((h, i) => { const k = zoekNaam(h[0]); let l = perNaam.get(k); if (!l) perNaam.set(k, (l = [])); l.push(i); });
  ix = { cum, starts, perHalte, perNaam };
  INDEXEN.set(r, ix);
  return ix;
}
export const zoekNaam = (n) => String(n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const eerste = (l, x) => { let lo = 0, hi = l.length; while (lo < hi) { const m = (lo + hi) >> 1; if (l[m] < x) lo = m + 1; else hi = m; } return lo; };

export const haltesMetNaam = (r, naam) => (validDienstregeling(r) ? index(r).perNaam.get(zoekNaam(naam)) || [] : []);

// --- vertrekken -----------------------------------------------------------------------------------------------------
// De eerstvolgende vertrekken van een halte (of van meer haltes met dezelfde naam: de perrons van een station) vanaf `nu` (s na middernacht).
// opties: { soort: 'bus'|'trein'|null, lijn (nummer), aantal, terug (s dat een net vertrokken rit nog telt), volgendeDag: dagsoort van de dag erna }.
// Rij: { lijn, soort, bestemming, tijd (s, boven 86400 is de volgende dag), rit (id), richting (0|1), halte (index), positie }.
// Het eindpunt van een rit telt niet als vertrek. Zonder bestand of met ?perfoff=dienstregeling: [].
export function vertrekkenBijHalte(r, haltes, dagsoort, nu, { soort = null, lijn = null, aantal = 6, terug = 0, volgendeDag = null } = {}) {
  if (!validDienstregeling(r) || perfOff('dienstregeling')) return [];
  const ix = index(r);
  const lijst = Array.isArray(haltes) ? haltes : [haltes];
  const nr = lijn === null ? null : lijnNummer(lijn);
  const uit = [];
  const dagen = [[dagsoort, 0]];
  if (volgendeDag) dagen.push([volgendeDag, DAG_S]);
  for (const [dag, shift] of dagen) {
    const vanaf = nu - shift - terug;
    for (const h of lijst) {
      for (const [pi, pos] of ix.perHalte.get(h) || []) {
        const p = r.patronen[pi];
        if (pos >= p[3].length - 1) continue;                      // eindhalte
        const l = r.lijnen[p[0]];
        if (soort && l[1] !== soort) continue;
        if (nr !== null && lijnNummer(l[0]) !== nr) continue;
        const starts = ix.starts[dag].get(pi);
        if (!starts) continue;
        const c = ix.cum[pi][pos];
        let k = eerste(starts, vanaf - c);
        for (let n = 0; k < starts.length && n < aantal; k++, n++) {
          uit.push({ lijn: l[0], soort: l[1], bestemming: r.bestemmingen[p[2]], tijd: starts[k] + c + shift, rit: `${dag}:${pi}:${starts[k]}`, richting: p[1], halte: h, positie: pos });
        }
      }
    }
    if (uit.length >= aantal && !volgendeDag) break;
  }
  uit.sort((a, b) => a.tijd - b.tijd || String(a.lijn).localeCompare(String(b.lijn), 'nl', { numeric: true }));
  return uit.slice(0, aantal);
}

// "14:27" uit seconden (na middernacht; boven 24 uur loopt door naar de dag erna)
export const klokTekst = (s) => { const t = ((Math.floor(s) % DAG_S) + DAG_S) % DAG_S; return `${String(Math.floor(t / 3600)).padStart(2, '0')}:${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}`; };

// De regel voor het halteboord en de reisplanner: "Volgende bus 18: 14:27" (met de bestemming erbij als `metBestemming`). null als er niets rijdt.
export function volgendeRegel(r, haltes, dagsoort, nu, { soort = 'bus', lijn = null, volgendeDag = null, metBestemming = false } = {}) {
  const v = vertrekkenBijHalte(r, haltes, dagsoort, nu, { soort, lijn, aantal: 1, volgendeDag })[0];
  if (!v) return null;
  return `Volgende ${v.soort === 'trein' ? 'trein' : 'bus'} ${v.lijn}: ${klokTekst(v.tijd)}${metBestemming ? ` naar ${v.bestemming}` : ''}`;
}

// De wachttijd (s) op een halte voor een lijn: tot de eerstvolgende rit, of null (geen rit meer: de planner valt terug op zijn gemiddelde).
export function wachtTijd(r, haltes, dagsoort, nu, lijn, volgendeDag = null) {
  const v = vertrekkenBijHalte(r, haltes, dagsoort, nu, { soort: 'bus', lijn, aantal: 1, volgendeDag })[0];
  return v ? Math.max(0, v.tijd - nu) : null;
}

// Ritten per uur van een lijn (richting 0 en 1 samen, of een richting) gemeten op de eerste halte van elk patroon: voor de verkeersdichtheid en de test.
export function frequentieUur(r, lijn, dagsoort, uur, richting = null) {
  if (!validDienstregeling(r)) return 0;
  const ix = index(r);
  const nr = lijnNummer(lijn);
  let n = 0;
  const a = Math.floor(uur) * 3600, b = a + 3600;
  r.patronen.forEach((p, pi) => {
    if (lijnNummer(r.lijnen[p[0]][0]) !== nr || (richting !== null && p[1] !== richting)) return;
    const l = ix.starts[dagsoort].get(pi);
    if (!l) return;
    n += eerste(l, b) - eerste(l, a);
  });
  return n;
}

// --- koppelen aan de lijnen van de wereld ---------------------------------------------------------------------------------
// line: busroutes.js prepareLine ({ ref, pts, cum, length, stops: [{ s, x, y }], loop }). toWorld(lat, lon) -> [x, y] (rdnew.js wgsToWorld).
// Geeft { line, patronen: [{ pat, dir (+1: de rit rijdt met de boogafstand mee, -1 ertegen), pos: [posities in het patroon], s: [boogafstanden], t: [tijden na de start] }],
// namen: [echte naam of null per halte van de lijn] } of null (geen echte lijn met dit nummer die op deze lijn past).
const KOPPELS = new WeakMap();
export function koppelLijn(r, line, toWorld) {
  if (!validDienstregeling(r) || !line || !Array.isArray(line.stops) || !line.pts || !line.pts.length || typeof toWorld !== 'function') return null;
  const nr = lijnNummer(line.ref);
  if (!nr) return null;
  const ix = index(r);
  const wereld = new Map();                                    // halte-index -> projectie (gecachet over de patronen)
  const proj = (h) => {
    let v = wereld.get(h);
    if (v === undefined) {
      const [x, y] = toWorld(r.haltes[h][1], r.haltes[h][2]);
      const p = Number.isFinite(x) && Number.isFinite(y) ? project(line, x, y) : null;
      v = p && p.d <= MAX_SNAP_M ? { s: p.s, d: p.d, x, y } : null;
      wereld.set(h, v);
    }
    return v;
  };
  const patronen = [];
  r.patronen.forEach((p, pi) => {
    const l = r.lijnen[p[0]];
    if (l[1] !== 'bus' || lijnNummer(l[0]) !== nr) return;
    const pos = [], s = [];
    p[3].forEach((h, i) => { const v = proj(h); if (v) { pos.push(i); s.push(v.s); } });
    if (pos.length < 2 || pos.length < p[3].length * MIN_GEKOPPELD) return;
    // monotoon langs de lijn (een kleine terugval door gps en de lus van een plein is toegestaan), in een van de twee richtingen
    let op = 0, neer = 0;
    for (let i = 1; i < s.length; i++) { if (s[i] > s[i - 1] + 1) op++; else if (s[i] < s[i - 1] - 1) neer++; }
    const dir = op >= neer ? 1 : -1;
    const fout = dir > 0 ? neer : op;
    if (fout > Math.max(0, Math.floor((s.length - 1) * 0.1))) return;
    const c = ix.cum[pi];
    patronen.push({ pat: pi, dir, pos, s, t: pos.map((i) => c[i]) });
  });
  if (!patronen.length) return null;
  // de echte namen voor de haltes van de wereld: de dichtstbijzijnde echte halte van de gekoppelde patronen
  const namen = line.stops.map((st) => {
    let best = null, bd = NAAM_NABIJ_M;
    for (const kp of patronen) for (const i of kp.pos) {
      const v = wereld.get(r.patronen[kp.pat][3][i]);
      if (!v) continue;
      const d = Math.hypot(v.x - st.x, v.y - st.y);
      if (d < bd) { bd = d; best = r.haltes[r.patronen[kp.pat][3][i]][0]; }
    }
    return best;
  });
  const k = { line, nr, patronen, namen };
  KOPPELS.set(line, k);
  return k;
}
export const koppelVan = (line) => KOPPELS.get(line) || null;

// De vertrekken aan een halte van de lijn zelf (boogafstand stopS) in een richting (+1 met de boogafstand mee, -1 ertegen), uit de gekoppelde patronen.
// Dat is precies de halte van de wereld, ook zonder naam: de planner en de borden hebben er hun wachttijd aan. Rij: { tijd, lijn, bestemming, rit, richting }.
export function vertrekkenAanLijnHalte(r, koppel, stopS, dir, dagsoort, nu, { aantal = 3, volgendeDag = null, terug = 0, maxM = 80 } = {}) {
  if (!validDienstregeling(r) || !koppel || perfOff('dienstregeling')) return [];
  const ix = index(r);
  const uit = [];
  const dagen = [[dagsoort, 0]];
  if (volgendeDag) dagen.push([volgendeDag, DAG_S]);
  for (const kp of koppel.patronen) {
    if (kp.dir !== dir) continue;
    let j = -1, bd = maxM;
    kp.s.forEach((s, i) => { const d = Math.abs(s - stopS); if (d <= bd) { bd = d; j = i; } });
    if (j < 0) continue;
    const pos = kp.pos[j];
    const p = r.patronen[kp.pat];
    if (pos >= p[3].length - 1) continue;                    // eindhalte van de rit
    const c = ix.cum[kp.pat][pos];
    for (const [dag, shift] of dagen) {
      const starts = ix.starts[dag].get(kp.pat);
      if (!starts) continue;
      let k = eerste(starts, nu - shift - terug - c);
      for (let n = 0; k < starts.length && n < aantal; k++, n++) uit.push({ tijd: starts[k] + c + shift, lijn: r.lijnen[p[0]][0], bestemming: r.bestemmingen[p[2]], rit: `${dag}:${kp.pat}:${starts[k]}`, richting: p[1] });
    }
  }
  uit.sort((a, b) => a.tijd - b.tijd);
  return uit.slice(0, aantal);
}

// Welke ritten van een gekoppelde lijn rijden op tijd `t` (s na middernacht, zonder de dag erna: nacht zonder dienst blijft leeg)?
// Per rit: { id, dir (+1 of -1 langs de boogafstand van de lijn), s (m), v (m/s langs de lijn, altijd positief), pat }.
// Een rit telt tussen zijn eerste en laatste gekoppelde halte; op een halte staat hij stil (v = 0 op een halte met gelijke tijd niet nodig: de snelheid is die van het stuk).
export function actieveRitten(r, koppel, dagsoort, t) {
  if (!validDienstregeling(r) || !koppel || perfOff('dienstregeling')) return [];
  const ix = index(r);
  const uit = [];
  for (const kp of koppel.patronen) {
    const starts = ix.starts[dagsoort].get(kp.pat);
    if (!starts) continue;
    const eerstT = kp.t[0], laatstT = kp.t[kp.t.length - 1];
    // de starts waarvoor eerstT <= t - start <= laatstT
    let k = eerste(starts, t - laatstT);
    for (; k < starts.length && starts[k] <= t - eerstT; k++) {
      const rel = t - starts[k];
      let i = 0;
      while (i < kp.t.length - 2 && kp.t[i + 1] < rel) i++;
      const t0 = kp.t[i], t1 = kp.t[i + 1];
      const f = t1 > t0 ? Math.max(0, Math.min(1, (rel - t0) / (t1 - t0))) : 0;
      const s = kp.s[i] + (kp.s[i + 1] - kp.s[i]) * f;
      const v = t1 > t0 ? Math.abs(kp.s[i + 1] - kp.s[i]) / (t1 - t0) : 0;
      uit.push({ id: `${dagsoort}:${kp.pat}:${starts[k]}`, dir: kp.dir, s, v, pat: kp.pat });
    }
  }
  return uit;
}

// De echte naam van halte i van een gekoppelde lijn, of null (busservice.js stopName valt dan terug op de verzonnen naam).
export const haltenaamVan = (koppel, i) => (koppel && koppel.namen && koppel.namen[i]) || null;

// --- consistentie ---------------------------------------------------------------------------------------------------------
// Een controle op het bestand: haltes en patronen kloppen, de tijden stijgen, de ritduur is plausibel, geen sprong die een bus niet kan rijden.
// Geeft een lijst fouten (leeg = goed). maxRitS: de langste rit (bus 4 uur; de trein 6).
export function controleer(r, { maxBusS = 4 * 3600, maxTreinS = 6 * 3600, maxSnelheid = 60, minPlausibel = 1.5 } = {}) {
  const fouten = [];
  if (!validDienstregeling(r)) return ['geen geldig bestand'];
  const afstand = (a, b) => { const dy = (a[1] - b[1]) * 111320, dx = (a[2] - b[2]) * 111320 * Math.cos(a[1] * Math.PI / 180); return Math.hypot(dx, dy); };
  r.patronen.forEach((p, pi) => {
    const [li, dir, bi, h, d] = p;
    const soort = r.lijnen[li] && r.lijnen[li][1];
    if (!r.lijnen[li]) fouten.push(`patroon ${pi}: lijn ${li} bestaat niet`);
    if (!r.bestemmingen[bi]) fouten.push(`patroon ${pi}: bestemming ${bi} bestaat niet`);
    if (h.length < 2 || h.length !== d.length) { fouten.push(`patroon ${pi}: haltes en tijden komen niet overeen`); return; }
    if (d[0] !== 0) fouten.push(`patroon ${pi}: begint niet op nul`);
    let totaal = 0;
    for (let i = 0; i < h.length; i++) {
      if (!r.haltes[h[i]]) { fouten.push(`patroon ${pi}: halte ${h[i]} bestaat niet`); return; }
      if (!(d[i] >= 0)) fouten.push(`patroon ${pi}: tijd daalt op halte ${i}`);
      totaal += d[i];
      if (i) {
        const m = afstand(r.haltes[h[i - 1]], r.haltes[h[i]]);
        if (d[i] === 0 && m > 1500) fouten.push(`patroon ${pi}: ${Math.round(m)} m in nul seconden (halte ${i})`);
        else if (d[i] > 0 && m / d[i] > maxSnelheid) fouten.push(`patroon ${pi}: ${(m / d[i]).toFixed(0)} m/s tussen halte ${i - 1} en ${i}`);
      }
    }
    if (totaal > (soort === 'trein' ? maxTreinS : maxBusS)) fouten.push(`patroon ${pi}: rit van ${Math.round(totaal / 60)} minuten`);
    if (totaal < 30 && h.length > 2) fouten.push(`patroon ${pi}: rit van ${totaal} s met ${h.length} haltes`);
  });
  for (const dag of ['werk', 'za', 'zo']) {
    let vorige = -1;
    for (const [pi, start] of r.ritten[dag]) {
      if (!r.patronen[pi]) { fouten.push(`${dag}: patroon ${pi} bestaat niet`); break; }
      if (!(start >= 0 && start < 36 * 3600)) { fouten.push(`${dag}: start ${start} buiten het etmaal`); break; }
      if (start < vorige) { fouten.push(`${dag}: ritten niet op tijd gesorteerd`); break; }
      vorige = start;
    }
  }
  return fouten;
}

// --- laden ----------------------------------------------------------------------------------------------------------------
let DR = null;
export const setDienstregeling = (r) => { DR = validDienstregeling(r) ? r : null; return !!DR; };
export const getDienstregeling = () => DR;
export const dienstregelingAan = () => DR !== null && !perfOff('dienstregeling');

// Het bestand laden (eenmalig, zacht): via fetch naast index.html (zoals sportplekken.json). Mislukt het, dan rijden de bussen hun eigen dienst.
export async function laadDienstregeling(fetchFn = globalThis.fetch, basis = (typeof location !== 'undefined' ? location.href : '')) {
  try {
    if (typeof fetchFn !== 'function' || !basis) return false;
    const res = await fetchFn(new URL('data/dienstregeling_groningen.json', basis).href);
    if (!res.ok) return false;
    return setDienstregeling(await res.json());
  } catch {
    return false;
  }
}
