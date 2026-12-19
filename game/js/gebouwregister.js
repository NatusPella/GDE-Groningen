// Het gebouwregister (ADR 0090, issue "Eén gebouwregister"): één plek die voor elk gebouw beslist welk model, welke LOD-soort, welk
// uiterlijk en welke gameplay-rol het krijgt. Tot nu toe beslisden dat tientallen plekken die elkaar niet kennen (b.model in thuis3d.js,
// NAMED en b.landmark in landmarks3d.js, de kits, de hero-registers, de top 5000, het gebouwprofiel); het House of Groningen had zo
// drie modellen. Hier registreert elke bron zich met een sleutel, een soort en zijn bouwer; kies(gebouw) geeft de winnaar volgens een
// vaste voorrang en zegt waarom.
//
// Puur: geen three.js, geen DOM, geen opslag, geen klok, geen Math.random. Deterministisch: dezelfde registraties en hetzelfde gebouw
// geven altijd hetzelfde antwoord, ongeacht de volgorde van registreren. Geen globale toestand die tests kapotmaakt: maakGebouwregister()
// geeft een eigen register; de losse exports (registreer, kies, ...) werken op één standaardregister dat reset() leegmaakt.
// Samen spelen: de keuze hangt alleen af van het gebouw (zijn sleutel, plek en velden) en van wat de code registreert, nooit van een
// speler of van de host; elke speler komt dus op hetzelfde model zonder dat er iets gestuurd wordt.
//
// Voorrang (vast, van sterk naar zwak): gameplay > hero > kit > top5000 > profiel. Een lager niveau valt weg waar een hoger bestaat, maar
// een hoger niveau overschrijft per VELD: levert de hero een bouwer en het profiel een kleur, dan komt de bouwer van de hero en de kleur
// van het profiel (kies().velden). Het sleutelbeleid staat in sleutelsVan(): BAG-pand-id, anders de OSM-id (met de tegel erbij als die
// bekend is), anders het stabiele rij-id, anders de positie (positieid.js).
import { positieId } from './positieid.js';

// van sterk naar zwak
export const VOORRANG = ['gameplay', 'hero', 'kit', 'top5000', 'profiel'];
const RANG = Object.fromEntries(VOORRANG.map((s, i) => [s, i]));
// Welke LOD-soort (lodregistry.js LOD_KINDS) een bron standaard krijgt; een bron mag er een eigen opgeven. Een gebouw met een eigen model
// (gameplay, hero, kit) wisselt hard, het gewone gebouw en de top 5000 dithert (ADR 0077, docs/LOD-GEBOUWEN.md).
export const LOD_STANDAARD = { gameplay: 'landmark', hero: 'hero', kit: 'kit', top5000: 'building5000', profiel: 'building' };
// Voorbij deze afstand (m) van het middelpunt tot het middelpunt telt een plek-overeenkomst niet meer als "dezelfde plek" (dubbel()).
export const DUBBEL_AFSTAND = 15;
export const DUBBEL_OVERLAP = 0.5;
const CEL = 64; // m, het raster van de plekindex
const STANDAARD_STRAAL = 6; // m, de halve zijde van de vierkante voetafdruk van een bron zonder ring (dubbel())
const ROLLEN = ['woning', 'winkel', 'missie', 'interieur', 'bezit'];

// --- sleutels ----------------------------------------------------------------------------------------------------------------

// Eén canonieke spelling voor elke soort sleutel, zodat een BAG-nummer uit de data, een OSM-id uit een tabel en een tekst uit een
// bestand op dezelfde sleutel uitkomen: 'bag:' + 16 cijfers, 'osm:<id>' (met 'c0_-1/' ervoor als de tegel bekend is), 'gid:<n>',
// 'pos:<positieId>'. Geeft null voor wat niet te lezen is.
export function normaliseerSleutel(invoer) {
  if (invoer == null) return null;
  if (typeof invoer === 'number') return Number.isFinite(invoer) && invoer > 0 ? `osm:${Math.trunc(invoer)}` : null;
  const s = String(invoer).trim();
  if (!s) return null;
  let tegel = '', rest = s;
  const slash = /^(c-?\d+_-?\d+)\/(.+)$/.exec(s);
  if (slash) { tegel = slash[1] + '/'; rest = slash[2]; }
  let m = /^bag:?(\d{1,16})$/i.exec(rest);
  if (m) return `bag:${m[1].padStart(16, '0')}`;
  if (/^\d{16}$/.test(rest)) return `bag:${rest}`;
  m = /^(?:osm:|way\/|way:|w|relation\/|r)?(\d+)$/i.exec(rest);
  if (m) return `${tegel}osm:${Number(m[1])}`;
  m = /^gid:?(\d+)$/i.exec(rest);
  if (m) return `${tegel}gid:${Number(m[1])}`;
  m = /^pos:(\S+)$/.exec(rest);
  if (m) return `pos:${m[1]}`;
  return null;
}

// Het middelpunt zoals de bestaande registers het nemen: het gemiddelde van de hoekpunten (heroregistry.js centreOf, stad2, stations).
export function middelpunt(b) {
  const P = b && b.pts;
  if (!P || P.length < 3) return b && Number.isFinite(b.x) && Number.isFinite(b.y) ? [b.x, b.y] : null;
  let x = 0, y = 0;
  for (const p of P) { x += p[0]; y += p[1]; }
  return [x / P.length, y / P.length];
}

// Alle sleutels van een gebouw, van de sterkste naar de zwakste. Eerste = de sleutel van het gebouw (sleutelVan).
export function sleutelsVan(b) {
  if (!b) return [];
  const uit = [];
  const voeg = (k) => { if (k && !uit.includes(k)) uit.push(k); };
  if (b.bag != null && b.bag !== '') voeg(normaliseerSleutel(`bag:${String(b.bag).replace(/\D/g, '')}`));
  const t = typeof b.tegel === 'string' && /^c-?\d+_-?\d+$/.test(b.tegel) ? b.tegel + '/' : '';
  if (b.osm != null && b.osm !== '') voeg(`${t}osm:${Number(b.osm)}`);
  if (b.gid != null && Number.isFinite(Number(b.gid))) voeg(`${t}gid:${Number(b.gid)}`);
  const c = middelpunt(b);
  if (c) { const p = positieId('building', c[0], c[1]); if (p) voeg(`pos:${p}`); }
  return uit;
}
export const sleutelVan = (b) => sleutelsVan(b)[0] || null;

// --- voetafdruk --------------------------------------------------------------------------------------------------------------

const ringOppervlak = (R) => { let a = 0; for (let i = 0; i < R.length; i++) { const p = R[i], q = R[(i + 1) % R.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); };
function inRing(x, y, R) {
  let c = false;
  for (let i = 0, j = R.length - 1; i < R.length; j = i++) {
    const a = R[i], b = R[j];
    if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
// De rechthoek (len x wid, hoek in radialen, middelpunt) als ring: de vorm waarin de hero-tabellen hun voetafdruk bewaren.
export function rechthoekRing({ x, y, len, wid, angle = 0 }) {
  const ca = Math.cos(angle), sa = Math.sin(angle), hl = len / 2, hw = wid / 2;
  return [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].map(([u, v]) => [x + u * ca - v * sa, y + u * sa + v * ca]);
}
// Hoeveel van de kleinste van twee voetafdrukken door de andere gedekt wordt (0..1). Bemonsterd op een vast raster (deterministisch):
// geen polygoonsnijding, want de ringen zijn niet convex.
export function overlapAandeel(A, B) {
  if (!A || !B || A.length < 3 || B.length < 3) return 0;
  const bb = (R) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of R) { if (p[0] < a) a = p[0]; if (p[0] > c) c = p[0]; if (p[1] < b) b = p[1]; if (p[1] > d) d = p[1]; } return [a, b, c, d]; };
  const [a0, b0, a1, b1] = bb(A), [c0, d0, c1, d1] = bb(B);
  const x0 = Math.max(a0, c0), y0 = Math.max(b0, d0), x1 = Math.min(a1, c1), y1 = Math.min(b1, d1);
  if (x1 <= x0 || y1 <= y0) return 0;
  const kleinste = Math.min(ringOppervlak(A), ringOppervlak(B));
  if (!(kleinste > 0)) return 0;
  const stap = Math.max(0.5, Math.sqrt(kleinste / 900)); // ca. 900 monsters in de kleinste
  let n = 0, binnen = 0;
  for (let x = x0 + stap / 2; x < x1; x += stap) for (let y = y0 + stap / 2; y < y1; y += stap) { n++; if (inRing(x, y, A) && inRing(x, y, B)) binnen++; }
  if (!n) return 0;
  return Math.min(1, (binnen * stap * stap) / kleinste);
}

// --- het register ------------------------------------------------------------------------------------------------------------

const lijst = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);

// Controleert en normaliseert één bron. Gooit bij een fout, zodat een verkeerde registratie meteen opvalt en niet stil verkeerd kiest.
function maakBron(inv) {
  if (!inv || typeof inv !== 'object') throw new Error('gebouwregister: een bron is een object');
  const { soort, id } = inv;
  if (!(soort in RANG)) throw new Error(`gebouwregister: onbekende soort "${soort}" (kies uit ${VOORRANG.join(', ')})`);
  if (typeof id !== 'string' || !id) throw new Error('gebouwregister: een bron heeft een id (tekst)');
  const sleutels = lijst(inv.sleutel).map((k) => normaliseerSleutel(k)).filter(Boolean);
  if (lijst(inv.sleutel).length !== sleutels.length) throw new Error(`gebouwregister: bron ${id} heeft een sleutel die niet te lezen is`);
  const plek = inv.plek ? { x: Number(inv.plek.x), y: Number(inv.plek.y), r: Number.isFinite(inv.plek.r) ? inv.plek.r : DUBBEL_AFSTAND } : null;
  if (plek && !(Number.isFinite(plek.x) && Number.isFinite(plek.y))) throw new Error(`gebouwregister: bron ${id} heeft een plek zonder x en y`);
  const namen = lijst(inv.naam).map(String);
  if (namen.length && !plek) throw new Error(`gebouwregister: bron ${id} heeft een naam zonder plek (een "Stadhuis" elders is een ander gebouw)`);
  if (!sleutels.length && !plek && typeof inv.past !== 'function') throw new Error(`gebouwregister: bron ${id} kan geen gebouw herkennen (geef een sleutel, een plek of past())`);
  const gameplay = {};
  for (const r of ROLLEN) if (inv.gameplay && inv.gameplay[r] != null && inv.gameplay[r] !== false) gameplay[r] = inv.gameplay[r];
  let ring = null;
  if (Array.isArray(inv.ring) && inv.ring.length >= 3) ring = inv.ring.map((p) => [Number(p[0]), Number(p[1])]);
  else if (inv.voetafdruk) ring = rechthoekRing(inv.voetafdruk);
  return Object.freeze({
    id, soort, rang: RANG[soort], sleutels, plek, namen, ring, past: typeof inv.past === 'function' ? inv.past : null,
    builder: inv.builder ?? null, lod: inv.lod ?? null, look: inv.look ? Object.freeze({ ...inv.look }) : null,
    tags: Object.freeze([...new Set(lijst(inv.tags).map(String))].sort()), gameplay: Object.freeze(gameplay),
    prio: Number.isFinite(inv.prio) ? inv.prio : 0, reden: inv.reden ? String(inv.reden) : '',
  });
}

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

export function maakGebouwregister() {
  const bronnen = new Map(); // id -> bron
  let index = null; // { perSleutel, perCel, ongericht }

  function bouwIndex() {
    const perSleutel = new Map(), perCel = new Map(), ongericht = [];
    for (const b of [...bronnen.values()].sort((a, c) => cmp(a.id, c.id))) {
      for (const k of b.sleutels) { if (!perSleutel.has(k)) perSleutel.set(k, []); perSleutel.get(k).push(b); }
      if (b.plek) {
        const r = b.plek.r, i0 = Math.floor((b.plek.x - r) / CEL), i1 = Math.floor((b.plek.x + r) / CEL), j0 = Math.floor((b.plek.y - r) / CEL), j1 = Math.floor((b.plek.y + r) / CEL);
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = i + ',' + j; if (!perCel.has(k)) perCel.set(k, []); perCel.get(k).push(b); }
      }
      if (b.past) ongericht.push(b);
    }
    return (index = { perSleutel, perCel, ongericht });
  }

  // Welke bronnen passen bij dit gebouw, met de sterkte van de overeenkomst: sleutel 3, naam en plek 2, alleen plek 1, past() 0.
  function passend(gebouw) {
    const ix = index || bouwIndex();
    const uit = new Map();
    const zet = (bron, sterkte) => { if (!uit.has(bron.id) || uit.get(bron.id).sterkte < sterkte) uit.set(bron.id, { bron, sterkte }); };
    for (const k of sleutelsVan(gebouw)) for (const b of ix.perSleutel.get(k) || []) zet(b, 3);
    const c = middelpunt(gebouw);
    if (c) {
      const naam = gebouw.name || '', lm = gebouw.landmark || '';
      for (const b of ix.perCel.get(Math.floor(c[0] / CEL) + ',' + Math.floor(c[1] / CEL)) || []) {
        if (Math.hypot(b.plek.x - c[0], b.plek.y - c[1]) > b.plek.r) continue;
        if (b.namen.length) { if (b.namen.includes(naam) || (lm && b.namen.includes(lm))) zet(b, 2); } else zet(b, 1);
      }
    }
    for (const b of ix.ongericht) { let ok = false; try { ok = !!b.past(gebouw); } catch { ok = false; } if (ok) zet(b, 0); }
    return [...uit.values()];
  }

  // De volgorde: rang (gameplay eerst), dan prio (hoger eerst), dan sterkte van de overeenkomst, dan id. Vast en volledig.
  const orde = (a, b) => a.bron.rang - b.bron.rang || b.bron.prio - a.bron.prio || b.sterkte - a.sterkte || cmp(a.bron.id, b.bron.id);

  const api = {
    // Registreert een bron. Dezelfde id twee keer is een fout (twee plekken die denken dat ze hetzelfde model zijn), tenzij { vervang: true }.
    registreer(inv, { vervang = false } = {}) {
      const b = maakBron(inv);
      if (bronnen.has(b.id) && !vervang) throw new Error(`gebouwregister: bron ${b.id} is al geregistreerd`);
      bronnen.set(b.id, b);
      index = null;
      return b;
    },
    verwijder(id) { const ok = bronnen.delete(id); if (ok) index = null; return ok; },
    reset() { bronnen.clear(); index = null; },
    bron: (id) => bronnen.get(id) || null,
    alles: () => [...bronnen.values()].sort((a, b) => a.rang - b.rang || cmp(a.id, b.id)),

    // De keuze voor één gebouw: { winnaar, bronnen, reserve, velden, gameplay, lod, reden }.
    //  winnaar   de sterkste bron met een bouwer (het model), of null als geen enkele bron er een heeft (dan tekent de generator zelf);
    //  bronnen   alle passende bronnen op volgorde (de winnaar eerst);
    //  reserve   de zwakkere bronnen met een bouwer: wat een LOD als terugval mag gebruiken (het oude silhouet onder een hero), nooit
    //            een tweede model naast de winnaar;
    //  velden    per veld (builder, lod, look) de eerste bron op volgorde die het levert, en de tags van alle bronnen;
    //  gameplay  de rollen (woning, winkel, missie, interieur, bezit) van alle bronnen samen: een rol hoort bij het gebouw, niet bij het model;
    //  lod       de LOD-soort van de winnaar (zijn eigen, anders LOD_STANDAARD van zijn soort), anders 'building'.
    kies(gebouw) {
      const lijstP = passend(gebouw).sort(orde);
      const bn = lijstP.map((x) => x.bron);
      const winnaar = bn.find((b) => b.builder != null) || null;
      const reserve = winnaar ? bn.filter((b) => b !== winnaar && b.builder != null) : [];
      const eerste = (veld) => { const b = bn.find((x) => x[veld] != null); return b ? { waarde: b[veld], bron: b.id } : null; };
      const look = {}, lookBron = {};
      for (const b of [...bn].reverse()) if (b.look) for (const k of Object.keys(b.look)) { look[k] = b.look[k]; lookBron[k] = b.id; } // sterk laatst: overschrijft
      const rollen = {}, rolBron = {};
      for (const b of [...bn].reverse()) for (const r of Object.keys(b.gameplay)) { rollen[r] = b.gameplay[r]; rolBron[r] = b.id; }
      const tags = [...new Set(bn.flatMap((b) => b.tags))].sort();
      const lodBron = winnaar && winnaar.lod ? winnaar.lod : winnaar ? LOD_STANDAARD[winnaar.soort] : null;
      const lod = lodBron || (eerste('lod') ? eerste('lod').waarde : 'building');
      let reden;
      if (!bn.length) reden = 'geen bron: het gewone gebouw van de generator';
      else if (!winnaar) reden = `alleen rollen of uiterlijk (${bn.map((b) => b.id).join(', ')}): geen eigen model`;
      else {
        reden = `${winnaar.id} (${winnaar.soort}) wint`;
        const verslagen = bn.filter((b) => b !== winnaar && b.builder != null);
        if (verslagen.length) {
          const eerstVerslagen = verslagen[0];
          reden += winnaar.rang < eerstVerslagen.rang ? `: voorrang ${winnaar.soort} boven ${eerstVerslagen.soort}`
            : winnaar.prio !== eerstVerslagen.prio ? `: hogere prio dan ${eerstVerslagen.id}` : `: gelijke rang, de sterkste overeenkomst of de id beslist boven ${eerstVerslagen.id}`;
          if (verslagen.length > 1) reden += ` (en ${verslagen.length - 1} meer)`;
        }
        if (winnaar.reden) reden += ` — ${winnaar.reden}`;
      }
      return {
        sleutel: sleutelVan(gebouw), winnaar, bronnen: bn, reserve,
        velden: { builder: eerste('builder'), lod: eerste('lod'), look: { ...look }, lookBron, tags },
        gameplay: { ...rollen }, gameplayBron: rolBron, lod, reden,
      };
    },

    // De keuze voor een lijst gebouwen, in dezelfde volgorde: [{ gebouw, keuze }].
    kiesLijst(gebouwen) { return (gebouwen || []).map((gebouw) => ({ gebouw, keuze: api.kies(gebouw) })); },

    // Bronnen met een bouwer (een model) die op dezelfde plek staan: dezelfde sleutel, of middelpunten binnen DUBBEL_AFSTAND en meer dan
    // DUBBEL_OVERLAP van de kleinste voetafdruk gedekt. Een profiel is geen model en telt niet mee. Per paar: { a, b, reden, afstand,
    // overlap, zelfdeRang, beslist, winnaar }. beslist = de rang of de prio verschilt, dus kies() heeft een echte reden; een paar dat niet beslist
    // is (twee heroes van dezelfde prio) is een echte botsing: alleen de id beslist dan, en dat hoort een mens te doen. Een beslist paar
    // blijft zichtbaar in het rapport (het oude model wordt de reserve onder het nieuwe).
    // Een bron die alleen past() heeft (de oude koppelingen tijdens de migratie) heeft geen plek en blijft buiten beeld: zie onbepaald().
    // Optie { puntNabij: true }: een bron zonder echte voetafdruk (alleen een punt, zoals de tabellen van de hero-branches) telt als overlappend
    // zodra de middelpunten binnen DUBBEL_AFSTAND liggen, zoals de test van stad2 het deed.
    dubbel({ puntNabij = false } = {}) {
      const model = [...bronnen.values()].filter((b) => b.builder != null && b.soort !== 'profiel').sort((a, c) => cmp(a.id, c.id));
      const pt = (b) => (b.plek ? [b.plek.x, b.plek.y] : b.ring ? ringMidden(b.ring) : null);
      const ringVan = (b) => b.ring || (b.plek ? vierkant(b.plek.x, b.plek.y, STANDAARD_STRAAL) : null);
      const grid = new Map();
      const cel = (c) => Math.floor(c[0] / 128) + ',' + Math.floor(c[1] / 128);
      for (const b of model) { const c = pt(b); if (!c) continue; const k = cel(c); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(b); }
      const uit = [], gezien = new Set();
      const sleutelPaar = new Map();
      for (const b of model) for (const k of b.sleutels) { if (!sleutelPaar.has(k)) sleutelPaar.set(k, []); sleutelPaar.get(k).push(b); }
      const voegToe = (a, b, reden, afstand, overlap) => {
        const [x, y] = cmp(a.id, b.id) < 0 ? [a, b] : [b, a];
        const sl = `${x.id}|${y.id}`;
        if (gezien.has(sl)) return;
        gezien.add(sl);
        const w = [x, y].sort((p, q) => p.rang - q.rang || q.prio - p.prio || cmp(p.id, q.id))[0];
        uit.push({ a: x.id, b: y.id, reden, afstand, overlap, zelfdeRang: x.rang === y.rang, beslist: x.rang !== y.rang || x.prio !== y.prio, winnaar: w.id });
      };
      for (const [, groep] of [...sleutelPaar].sort((p, q) => cmp(p[0], q[0]))) for (let i = 0; i < groep.length; i++) for (let j = i + 1; j < groep.length; j++) voegToe(groep[i], groep[j], 'sleutel', null, null);
      for (const b of model) {
        const c = pt(b);
        if (!c) continue;
        const ci = Math.floor(c[0] / 128), cj = Math.floor(c[1] / 128);
        for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) for (const o of grid.get(`${ci + di},${cj + dj}`) || []) {
          if (cmp(o.id, b.id) <= 0) continue;
          const d = Math.hypot(pt(o)[0] - c[0], pt(o)[1] - c[1]);
          if (d >= DUBBEL_AFSTAND) continue;
          const ov = puntNabij && (!b.ring || !o.ring) ? 1 : overlapAandeel(ringVan(b), ringVan(o));
          if (ov > DUBBEL_OVERLAP) voegToe(b, o, 'overlap', Math.round(d * 10) / 10, Math.round(ov * 100) / 100);
        }
      }
      return uit.sort((p, q) => cmp(p.a + '|' + p.b, q.a + '|' + q.b));
    },
    // Bronnen met een bouwer die de plek niet laten zien (alleen past()): dubbel() kan ze niet controleren.
    onbepaald() { return [...bronnen.values()].filter((b) => b.builder != null && b.soort !== 'profiel' && !b.plek && !b.ring && !b.sleutels.length).map((b) => b.id).sort(); },

    // Tellingen voor het rapport en de test: aantal bronnen per soort en per LOD-soort, de dubbelen en de echte botsingen.
    rapport(opties) {
      const perSoort = Object.fromEntries(VOORRANG.map((s) => [s, 0])), perLod = {};
      for (const b of bronnen.values()) {
        perSoort[b.soort]++;
        const l = b.lod || LOD_STANDAARD[b.soort];
        perLod[l] = (perLod[l] || 0) + 1;
      }
      const d = api.dubbel(opties);
      return { bronnen: bronnen.size, perSoort, perLod: Object.fromEntries(Object.entries(perLod).sort((p, q) => cmp(p[0], q[0]))), dubbel: d.length, botsingen: d.filter((x) => !x.beslist).length, onbepaald: api.onbepaald().length };
    },
  };
  return api;
}

const vierkant = (x, y, r) => [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]];
const ringMidden = (R) => { let x = 0, y = 0; for (const p of R) { x += p[0]; y += p[1]; } return [x / R.length, y / R.length]; };

// Het standaardregister van het spel: de bronnen registreren zich hierop (de aansluiting volgt na de hero-merge, ADR 0090).
const STANDAARD = maakGebouwregister();
export const registreer = STANDAARD.registreer;
export const verwijder = STANDAARD.verwijder;
export const reset = STANDAARD.reset;
export const bron = STANDAARD.bron;
export const alles = STANDAARD.alles;
export const kies = STANDAARD.kies;
export const kiesLijst = STANDAARD.kiesLijst;
export const dubbel = STANDAARD.dubbel;
export const onbepaald = STANDAARD.onbepaald;
export const rapport = STANDAARD.rapport;
