// Live bussen (#395, #922), de bedrading: de stand van de echte bussen bijhouden, de uitzetter uit
// Instellingen respecteren en de opvraag doen (in Electron via het main-proces, anders direct).
// De regels zelf (protobuf lezen, de opvraag, koppelen aan een lijn) staan in livebussen.js; dit
// bestand voegt het ritme, de stand, het gladstrijken en de keuze van de fetch toe. Geen THREE en geen
// DOM, zodat de tests met een nep-fetch en een nep-omgeving kunnen draaien (scripts/livebussen_test.mjs).
//
// Gladstrijken: de bron geeft per bus alleen een plek met een tijd, ongeveer eens per minuut (geen richting,
// geen snelheid). Per bus houden we de laatste plekken op zijn lijn bij; daaruit volgen de richting (welke
// kant hij op rijdt) en de gemiddelde snelheid (inclusief haltes). Tussen twee opvragen rijdt hij met die
// snelheid door (hooguit EXTRA_MS na zijn laatste plek). Komt er een nieuwe plek, dan volgt de getoonde stand
// de nieuwe baan met een begrensde inhaalsnelheid (zijn snelheid plus INHAAL, nooit achteruit): geen sprong,
// nooit een bus die terugschiet of wegflitst. Alleen een gat van meer dan SPRING_M (na een lange storing)
// wordt in één keer overbrugd. Zonder verse plek binnen EXTRA_MS geldt de bus niet meer als live en rijdt hij zijn eigen dienst
// verder vanaf waar hij is (vehicle/traffic.js laat liveId vallen): nooit een bus die blijft hangen.
//
// Terugval: bij een fout, time-out, te groot of ongeldig bestand, een lege feed, een bron die weg of
// geblokkeerd is of de instelling uit, gaan alle live gegevens meteen weg en rijden de bussen hun eigen
// dienst (zonder sprong: elke bus rijdt door vanaf zijn plek). Bij herstel neemt een live bus een bus van
// de eigen dienst op dezelfde lijn over (vehicle/buspop.js) of verschijnt hij buiten beeld.

import { wgsToWorld } from './rdnew.js';
import { pointAt, project } from './busroutes.js';
import { LIVE_BRON, MAX_LIVE_NABIJ, haalLiveBussen, lijnenBij, projecteerOp, brugAlsFetch } from './livebussen.js';

export const INHAAL = 0.5;          // inhalen gaat hooguit 50% sneller dan de bus zelf rijdt...
export const INHAAL_MIN = 3;        // ...en minstens 3 m/s sneller
export const SPRING_M = 600;        // m: een groter gat (na een lange storing) in één keer, anders zou de bus minutenlang inhalen
export const BLEND_MS = 5000;       // (tests) ongeveer de tijd waarin een bus een gewoon verschil inhaalt
export const EXTRA_MS = 150000;     // zo lang na zijn laatste plek rijdt een bus door op de geschatte snelheid; daarna eigen dienst
                                    // (het ritme is 90 s +-15% en een plek is bij de opvraag al tot 30 s oud)
export const BEWEGING_M = 12;       // m langs de lijn: minder is stilstaan (bij een halte), geen richting
export const MAX_SNELHEID = 22;     // m/s: een gemiddelde boven dit is een meetfout (een sprong in de data)
const MAX_PLEKKEN = 3;              // plekken per bus voor de gemiddelde snelheid
const PREFILTER_M = 2500;           // kandidaten: eerst een goedkope afstandstoets op de laatste plek

// De opvraag: in Electron doet het main-proces hem (een renderer op gde:// mag zonder CORS-koppen
// niet lezen); in de webversie direct. Zonder brug en zonder fetch is er geen bron en blijft het
// spel bij de eigen dienst. Alleen de vaste url uit livebussen.js gaat mee, nooit iets van de speler.
export function kiesFetch(omgeving = globalThis) {
  const brug = omgeving && omgeving.gdeDesktop && omgeving.gdeDesktop.liveBussen;
  if (typeof brug === 'function') return brugAlsFetch(brug);
  // de webbuild (web/web.js zet __gteWeb): de bron stuurt geen CORS-koppen (gecontroleerd 11-12: geen
  // Access-Control-Allow-Origin), dus de opvraag zou altijd falen en een rode regel in de console geven;
  // de bussen rijden dan meteen hun eigen dienst
  if (omgeving && omgeving.__gteWeb) return null;
  const fetchFn = omgeving && omgeving.fetch;
  if (typeof fetchFn === 'function') return (url, opties) => fetchFn.call(omgeving, url, opties);
  return null;
}

// De baan van een bus: vanaf plek s0 (tijd t0, lokale klok) met snelheid v in richting dir, hooguit EXTRA_MS lang.
function baanS(baan, t, extra) {
  const dt = Math.max(0, Math.min(extra, t - baan.t0)) / 1000;
  return Math.max(0, Math.min(baan.line.length, baan.s0 + baan.dir * baan.v * dt));
}

// De stand van de echte bussen. fetchFn komt van buiten (de brug, window.fetch of een nep in de test); nu is de klok.
export function maakLiveBussen({ fetchFn, nu = () => Date.now(), opts = {} } = {}) {
  const cfg = { ...LIVE_BRON, extra: EXTRA_MS, ...opts };
  // id -> { id, line, dir, plekken: [{ s, t, x, y }], baan, laatsteS, laatsteT, x, y }
  const bussen = new Map();
  // geleerd: lijnnummer + direction_id van de bron -> bestemming (zodat een nieuwe bus meteen zijn richting heeft)
  const richtingen = new Map();
  const jit = typeof cfg.jitter === 'function' ? cfg.jitter : () => 1 + (Math.random() * 2 - 1) * (cfg.spreiding || 0); // spreiding op het ritme; een test geeft hier 1
  const st = { aan: false, bezig: false, volgendeOp: 0, fouten: 0, reden: null, laatsteOk: 0, opgevraagd: 0, onbekend: 0, gekoppeld: 0, verwerkMs: 0 };

  function wis() { bussen.clear(); st.gekoppeld = 0; }

  const naarVan = (line, dir) => (dir > 0 ? line.to : line.from) || '';

  // De lijn en richting van een bus uit zijn beweging: van de kandidaat-lijnen (zelfde nummer, dichtbij) de lijn
  // waarop hij het meest vooruit kwam sinds de vorige plek. null: hij stond stil (bij een halte), richting onbekend.
  function uitBeweging(kand, vorig, lines) {
    let best = null;
    for (const k of kand) {
      const s0 = projecteerOp(lines, k.line, vorig.x, vorig.y);
      if (!s0) continue;
      const ds = k.s - s0.s;
      if (Math.abs(ds) < BEWEGING_M) continue;
      const dir = ds > 0 ? 1 : -1;
      // vooruit op een relatie gaat voor (dan kloppen de haltes); daarna de dichtstbijzijnde
      const score = (dir > 0 ? 1000 : 0) - k.d;
      if (!best || score > best.score) best = { k, dir, score };
    }
    return best;
  }

  function verwerk(res, t, lines) {
    const t0 = typeof performance === 'object' && performance.now ? performance.now() : 0;
    if (!res.ok) {
      st.reden = res.reden;
      if (res.status === 429) {
        // "te vaak gevraagd": de bron werkt wel, de gegevens die er zijn blijven gelden (elke bus hooguit EXTRA_MS na zijn
        // laatste plek) en de volgende opvraag wacht langer. Zo valt een enkele weigering niet op.
        st.fouten++;
        st.volgendeOp = t + Math.min(cfg.maxInterval, cfg.interval * 2 ** Math.min(st.fouten, 6) * jit());
        return;
      }
      // terugval meteen: geen live gegevens meer, elke bus rijdt zijn eigen dienst verder vanaf waar hij is
      wis();
      if (res.reden === 'leeg') { st.fouten = 0; st.volgendeOp = t + cfg.interval * jit(); return; }   // een lege feed is geen fout
      st.fouten++;
      // een bron die zegt "even niet" (503) krijgt meteen de lange rust; anders verdubbelt het wachten per fout tot het maximum
      st.volgendeOp = t + (res.status === 503 ? cfg.maxInterval : Math.min(cfg.maxInterval, cfg.interval * 2 ** Math.min(st.fouten, 6) * jit()));
      return;
    }
    st.fouten = 0; st.reden = null; st.laatsteOk = t; st.volgendeOp = t + cfg.interval * jit();
    const gezien = new Set();
    st.onbekend = 0;
    const kopTs = Number(res.kopTs) || 0;
    for (const v of res.voertuigen) {
      const [x, y] = wgsToWorld(v.lat, v.lon);
      if (!Number.isFinite(x) || !Number.isFinite(y)) { st.onbekend++; continue; }
      // de tijd van de plek op de eigen klok: zoveel ouder dan de feed als de bron zegt (niet ouder dan 2 minuten)
      const oud = kopTs && v.ts ? Math.max(0, Math.min(120, kopTs - v.ts)) * 1000 : 0;
      const tp = t - oud;
      const kand = lijnenBij(lines, x, y, v.nummers && v.nummers.length ? v.nummers : null);
      if (!kand.length) { st.onbekend++; continue; }
      const id = String(v.id || `${v.route}:${Math.round(x / 50)}:${Math.round(y / 50)}`);
      gezien.add(id);
      let b = bussen.get(id);
      if (b && tp <= b.plekken[b.plekken.length - 1].t) continue;   // geen nieuwe plek voor deze bus
      // welke lijn en richting
      let keuze = null;
      if (b) {
        const vorig = b.plekken[b.plekken.length - 1];
        const mv = uitBeweging(kand, vorig, lines);
        if (mv) keuze = { k: mv.k, dir: mv.dir };
        else {
          const zelfde = kand.find((k) => k.line === b.line);
          if (zelfde && b.dir) keuze = { k: zelfde, dir: b.dir };   // stilstand: dezelfde lijn en richting
        }
      }
      if (!keuze && v.richting != null) {
        // een nieuwe bus: de richting die een andere bus van dezelfde lijn met dezelfde direction_id al liet zien
        const naar = richtingen.get(`${v.nummers.join('/')}|${v.richting}`);
        if (naar) for (const k of kand) {
          if (naarVan(k.line, 1) === naar) { keuze = { k, dir: 1 }; break; }
          if (!keuze && naarVan(k.line, -1) === naar) keuze = { k, dir: -1 };
        }
      }
      if (!keuze) {
        // richting nog onbekend: onthoud de plek, de volgende opvraag beslist (de bus telt pas dan)
        bussen.set(id, { id, line: kand[0].line, dir: 0, plekken: [{ s: kand[0].s, t: tp, x, y }], baan: null, laatsteS: null, laatsteT: 0, x, y });
        continue;
      }
      const { k, dir } = keuze;
      if (v.richting != null && v.nummers && v.nummers.length) richtingen.set(`${v.nummers.join('/')}|${v.richting}`, naarVan(k.line, dir));
      if (!b || b.line !== k.line) {
        // nieuw, of naar een andere relatie van de lijn: de plekken opnieuw op deze lijn
        const plekken = b ? b.plekken.map((p) => ({ s: (projecteerOp(lines, k.line, p.x, p.y, 60) || project(k.line, p.x, p.y)).s, t: p.t, x: p.x, y: p.y })) : [];
        b = { id, line: k.line, dir, plekken, baan: null, laatsteS: null, laatsteT: 0, x, y };
        bussen.set(id, b);
      }
      b.dir = dir; b.x = x; b.y = y;
      b.plekken.push({ s: k.s, t: tp, x, y });
      while (b.plekken.length > MAX_PLEKKEN) b.plekken.shift();
      // gemiddelde snelheid over de bewaarde plekken (inclusief haltes); één plek: nog geen snelheid
      const p0 = b.plekken[0], p1 = b.plekken[b.plekken.length - 1];
      const dtS = (p1.t - p0.t) / 1000;
      if (b.plekken.length < 2) continue;   // één plek (richting geleerd van een andere bus): de snelheid volgt bij de volgende opvraag
      let vgem = dtS > 5 ? ((p1.s - p0.s) * dir) / dtS : 0;
      vgem = Math.min(MAX_SNELHEID, Math.max(0, Number.isFinite(vgem) ? vgem : 0));
      // de baan: vanaf de nieuwe plek; de getoonde stand haalt hem vloeiend in (positie)
      b.baan = { line: b.line, dir, s0: p1.s, t0: p1.t, v: vgem };
    }
    for (const id of [...bussen.keys()]) if (!gezien.has(id)) bussen.delete(id);
    st.gekoppeld = 0;
    for (const b of bussen.values()) if (b.baan) st.gekoppeld++;
    if (t0) st.verwerkMs = Math.round((performance.now() - t0) * 100) / 100;
  }

  // Aanroepen per beeld (of vaker): vraagt zo nodig op. Geeft de belofte terug (voor tests), anders null.
  function tick(aan, lines, t = nu()) {
    if (!aan || !lines || !lines.length) { if (st.aan) { st.aan = false; wis(); } return null; }
    st.aan = true;
    if (st.bezig || t < st.volgendeOp) return null;
    st.bezig = true; st.opgevraagd++;
    st.volgendeOp = t + cfg.interval;
    // #1065: st.bezig gaat altijd weer uit, ook als verwerk valt over rare busgegevens of de opvraag zelf faalt; anders bleef 'bezig' voor altijd staan en kwamen er nooit live bussen meer
    return haalLiveBussen({ fetchFn, url: cfg.url, timeout: cfg.timeout, maxBytes: cfg.maxBytes, maxVoertuigen: cfg.maxVoertuigen }).then((res) => {
      try { if (st.aan) verwerk(res, nu(), lines); } catch (e) { st.fouten = (st.fouten || 0) + 1; wis(); } finally { st.bezig = false; }
      return res;
    }, () => { st.fouten = (st.fouten || 0) + 1; wis(); st.bezig = false; return null; });
  }

  // De stand van een live bus nu: de getoonde plek volgt zijn baan, vloeiend en nooit achteruit. Ligt de baan voor
  // (de bus bleek sneller), dan haalt hij in met hooguit zijn snelheid plus INHAAL; ligt hij achter (trager, of bij een
  // halte), dan wacht hij tot de baan hem inhaalt. null: geen live bus (onbekend, richting nog onbekend, of al te lang
  // geen verse plek: dan rijdt hij zijn eigen dienst).
  function positie(id, t = nu()) {
    const b = bussen.get(id);
    if (!st.aan || !b || !b.baan) return null;
    if (t - b.baan.t0 > cfg.extra) return null;
    const doel = baanS(b.baan, t, cfg.extra);
    let s = doel;
    if (b.laatsteS != null && b.laatsteLijn === b.line) {
      if (t <= b.laatsteT) s = b.laatsteS;                       // dezelfde of een eerdere tijd: de laatste getoonde stand
      else {
        const voor = (doel - b.laatsteS) * b.dir;                 // hoeveel de baan voor de getoonde stand ligt
        const dt = (t - b.laatsteT) / 1000;
        const max = (b.baan.v * (1 + INHAAL) + INHAAL_MIN) * dt;
        s = voor > SPRING_M ? doel : b.laatsteS + b.dir * Math.max(0, Math.min(voor, max));
      }
    }
    if (t >= b.laatsteT) { b.laatsteS = s; b.laatsteT = t; b.laatsteLijn = b.line; }
    const p = pointAt(b.line, s);
    const rijdt = b.baan.v > 0 && s > 0 && s < b.line.length && (doel - s) * b.dir > -BEWEGING_M;
    return { id: b.id, line: b.line, dir: b.dir, s, x: p.x, y: p.y, angle: b.dir > 0 ? p.heading : p.heading + Math.PI, speed: rijdt ? b.baan.v : 0, leeftijd: Math.max(0, (t - b.baan.t0) / 1000) };
  }

  // Live bussen in de ring [min, max] om de speler, dichtstbij eerst, begrensd. Eerst een goedkope toets op de
  // laatste plek: een bus ver buiten het geladen gebied kost zo bijna niets.
  function kandidaten(px, py, min, max, limiet = MAX_LIVE_NABIJ, t = nu()) {
    const uit = [];
    const r = max + PREFILTER_M;
    for (const b of bussen.values()) {
      if (!b.baan || Math.abs(b.x - px) > r || Math.abs(b.y - py) > r) continue;
      const p = positie(b.id, t);
      if (!p) continue;
      const d = Math.hypot(p.x - px, p.y - py);
      if (d >= min && d <= max) uit.push({ ...p, d });
    }
    return uit.sort((a, b) => a.d - b.d).slice(0, limiet);
  }

  return { tick, positie, kandidaten, stand: () => ({ ...st, aantal: st.gekoppeld }), _wis: wis, _bussen: bussen };
}

// Alleen voor test- en beeldruns (?livebus=..., devflags.js; in een gewone run staat de vlag er niet en geldt kiesFetch):
//   echt    de echte bron, ook in een devrun (een beeldrun met echte bussen);
//   opname  het opgenomen antwoord van de bron, opname-1.pb, opname-2.pb, ... uit de map livebus/ naast het spel (de beeldrun zet
//           ze daar neer), één per opvraag in het ritme van de opname (180 s), daarna steeds de laatste;
//   blok    de bron is geblokkeerd (zoals CORS in de webversie of een firewall): elke opvraag faalt meteen;
//   traag   de bron antwoordt nooit: elke opvraag loopt op de time-out.
// Geeft { fetchFn, opts } of null (onbekende waarde: geen bron).
export const OPNAME_INTERVAL = 180000;   // de opname in scripts/fixtures/livebussen (vp-2, vp-3) is 180 s na elkaar gemaakt
export function testBron(waarde, omgeving = globalThis, aantal = 99) {
  if (waarde === 'echt') return { fetchFn: kiesFetch(omgeving), opts: {} };
  if (waarde === 'blok') return { fetchFn: async () => { throw new TypeError('Failed to fetch'); }, opts: {} };
  if (waarde === 'traag') return { fetchFn: () => new Promise(() => {}), opts: {} };
  if (waarde === 'opname' && omgeving && typeof omgeving.fetch === 'function') {
    let n = 0;
    const haal = (i) => omgeving.fetch(`livebus/opname-${i}.pb`, { cache: 'no-store' });
    // na het laatste bestand (404) blijft hij het laatste afspelen
    return { fetchFn: async () => { n = Math.min(aantal, n + 1); const r = await haal(n); if (r && r.ok || n <= 1) return r; aantal = n = n - 1; return haal(n); }, opts: { interval: OPNAME_INTERVAL, spreiding: 0 } };
  }
  return null;
}

// De bron zoals main.js hem gebruikt: de stand hierboven plus de uitzetter (Instellingen) en de
// grens voor test- en devruns. tick() bepaalt zelf of er opgevraagd mag worden; uit betekent dat de
// bussen weer hun eigen dienst rijden. zetBron is vehicle.js setLiveBussen (buiten dit bestand, zodat
// de tests geen THREE nodig hebben). Samen spelen: alleen wie het spel opende (de host) roept tick aan;
// een gast haalt niets op en ziet de bussen van de host (snapshot en coopextra.js MISC_BUSSEN).
export function maakBusLive({ fetchFn = kiesFetch(), instellingen = () => ({}), toegestaan = () => true, zetBron = () => {}, nu, opts } = {}) {
  const bron = maakLiveBussen({ fetchFn, nu, opts });
  zetBron(bron);
  return {
    bron,
    // Per beeld aanroepen met de lijnen van het spel; true = de speler heeft de optie aan.
    tick(lines, t) {
      const aan = !!fetchFn && !!toegestaan() && instellingen().liveBussen !== false;
      return bron.tick(aan, lines, t);
    },
    stand: () => bron.stand(),
    // Terug naar de eigen dienst (bijvoorbeeld bij het verlaten van het spel).
    stop() { zetBron(null); },
  };
}
