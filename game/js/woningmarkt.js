// De woningmarkt van één speler (#1409, golf 9): welke woningen deze speler huurt of heeft gekocht via het bord van woningaanbod.js. Puur datamodel plus
// één singleton voor de opslag (zoals startwoning.js): geen DOM, geen wereld, geen klok, geen Math.random (scripts/woningmarkt_test.mjs).
//
// Per speler (#429): het geld, de huur en de koop staan in de eigen save (veld woningmarkt); een gast koopt of huurt voor zichzelf. Er is geen blijvend
// verlies: kun je de huur niet betalen, dan loopt het contract gewoon af (zonder boete of schuld) en kun je later opnieuw huren.
// De eerste speldag huur betaal je bij het tekenen; daarna per speldag via dagHuur. Een koop is eenmalig en loopt via een gewoon bedrag (geen hypotheek).
export const MARKT_VERSIE = 1;
export const MAX_CONTRACTEN = 40;

const leeg = () => ({ v: MARKT_VERSIE, huur: {}, koop: {}, woon: null, dag: null });
const sleutelOk = (k) => typeof k === 'string' && k.length > 0 && k.length <= 40;
const getal = (v, d = 0) => (Number.isFinite(v) ? v : d);

// Tolerant lezen: een save zonder veld of met rommel geeft een lege markt; kapotte rijen vallen weg, de rest blijft.
export function readMarkt(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const uit = leeg();
  const neem = (van, naar, velden) => {
    if (!van || typeof van !== 'object') return;
    for (const k of Object.keys(van).slice(0, MAX_CONTRACTEN)) {
      const r = van[k];
      if (!sleutelOk(k) || !r || typeof r !== 'object') continue;
      const rij = { sinds: Math.max(0, Math.floor(getal(r.sinds))) };
      let goed = true;
      for (const f of velden) { rij[f] = Math.max(0, Math.round(getal(r[f], -1))); if (!(getal(r[f], -1) > 0)) goed = false; }
      if (Number.isFinite(r.x) && Number.isFinite(r.y)) { rij.x = Math.round(r.x * 10) / 10; rij.y = Math.round(r.y * 10) / 10; }   // waar de woning staat (voor de paal in de wereld)
      if (goed) naar[k] = rij;
    }
  };
  neem(s.huur, uit.huur, ['perDag']);
  neem(s.koop, uit.koop, ['prijs']);
  if (Number.isFinite(s.dag) && s.dag >= 0) uit.dag = Math.floor(s.dag);
  if (sleutelOk(s.woon) && (uit.huur[s.woon] || uit.koop[s.woon])) uit.woon = s.woon;
  return uit;
}

const sleutel = (id) => String(id);
const plek = (o) => (Number.isFinite(o.x) && Number.isFinite(o.y) && (o.x !== 0 || o.y !== 0) ? { x: Math.round(o.x * 10) / 10, y: Math.round(o.y * 10) / 10 } : {});
const aantal = (st) => Object.keys(st.huur).length + Object.keys(st.koop).length;
export const heeftWoning = (st, id) => { const s = readMarkt(st); return !!(s.huur[sleutel(id)] || s.koop[sleutel(id)]); };

// Huren: de eerste dag betaal je meteen. Geeft { ok, state, money } of { ok: false, reden }. reden: geen-aanbod, geen-huur, via-bezit, al-van-jou, geld, vol.
export function huur(state, offer, money, dag = 0) {
  const st = readMarkt(state);
  if (!offer || offer.id === undefined) return { ok: false, reden: 'geen-aanbod', state: st, money };
  if (offer.modus !== 'huur') return { ok: false, reden: 'geen-huur', state: st, money };
  if (offer.viaBezit) return { ok: false, reden: 'via-bezit', state: st, money };
  const k = sleutel(offer.id);
  if (st.huur[k] || st.koop[k]) return { ok: false, reden: 'al-van-jou', state: st, money };
  if (aantal(st) >= MAX_CONTRACTEN) return { ok: false, reden: 'vol', state: st, money };
  const perDag = Math.max(1, Math.round(offer.huurPerDag));
  if (getal(money) < perDag) return { ok: false, reden: 'geld', state: st, money };
  st.huur[k] = { sinds: Math.max(0, Math.floor(dag)), perDag, ...plek(offer) };
  if (st.dag === null) st.dag = Math.max(0, Math.floor(dag));
  if (!st.woon) st.woon = k;
  return { ok: true, state: st, money: money - perDag };
}

// Kopen: het hele bedrag in één keer.
export function koop(state, offer, money, dag = 0) {
  const st = readMarkt(state);
  if (!offer || offer.id === undefined) return { ok: false, reden: 'geen-aanbod', state: st, money };
  if (offer.modus !== 'koop') return { ok: false, reden: 'geen-koop', state: st, money };
  if (offer.viaBezit) return { ok: false, reden: 'via-bezit', state: st, money };
  const k = sleutel(offer.id);
  if (st.huur[k] || st.koop[k]) return { ok: false, reden: 'al-van-jou', state: st, money };
  if (aantal(st) >= MAX_CONTRACTEN) return { ok: false, reden: 'vol', state: st, money };
  const prijs = Math.max(1, Math.round(offer.prijs));
  if (getal(money) < prijs) return { ok: false, reden: 'geld', state: st, money };
  st.koop[k] = { sinds: Math.max(0, Math.floor(dag)), prijs, ...plek(offer) };
  if (!st.woon) st.woon = k;
  return { ok: true, state: st, money: money - prijs };
}

// Opzeggen van een huur (gratis, geen boete). Een koop blijft staan (verkopen loopt via Bezit).
export function zegOp(state, id) {
  const st = readMarkt(state);
  const k = sleutel(id);
  if (!st.huur[k]) return { ok: false, reden: 'geen-huur', state: st };
  delete st.huur[k];
  if (st.woon === k) st.woon = Object.keys(st.koop)[0] || Object.keys(st.huur)[0] || null;
  return { ok: true, state: st };
}

// Verkopen van een gekochte woning (alleen een koop uit het woningbord; gesynthetiseerde woningen verkoop je via Bezit): je krijgt VERKOOP_DEEL van wat je betaalde.
// Geen schuld en geen boete; een huur kun je alleen opzeggen. Geeft { ok, state, money, opbrengst } of { ok: false, reden: 'niet-van-jou' }.
export const VERKOOP_DEEL = 0.9;
export const verkoopWaarde = (c) => Math.round(getal(c && c.prijs) * VERKOOP_DEEL);
export function verkoop(state, id, money) {
  const st = readMarkt(state);
  const k = sleutel(id);
  if (!st.koop[k]) return { ok: false, reden: 'niet-van-jou', state: st, money: getal(money) };
  const opbrengst = verkoopWaarde(st.koop[k]);
  delete st.koop[k];
  if (st.woon === k) st.woon = Object.keys(st.koop)[0] || Object.keys(st.huur)[0] || null;
  return { ok: true, state: st, money: getal(money) + opbrengst, opbrengst };
}

// Je hoofdwoning: een woning die jij huurt of bezit.
export function verhuis(state, id) {
  const st = readMarkt(state);
  const k = sleutel(id);
  if (!st.huur[k] && !st.koop[k]) return { ok: false, reden: 'niet-van-jou', state: st };
  st.woon = k;
  return { ok: true, state: st };
}

// De huur van dagen speldagen: elk contract betaalt per dag zolang je geld hebt; wie niet kan betalen, verliest dat contract (geen boete, geen schuld).
// Geeft { state, money, betaald, vervallen: [id] }. Een contract wordt in volgorde van sinds betaald, zodat de uitkomst niet van de sleutelvolgorde afhangt.
export function dagHuur(state, money, dagen = 1) {
  const st = readMarkt(state);
  let m = getal(money), betaald = 0;
  const vervallen = [];
  const keys = Object.keys(st.huur).sort((a, b) => st.huur[a].sinds - st.huur[b].sinds || (a < b ? -1 : 1));
  for (let d = 0; d < Math.max(0, Math.floor(dagen)); d++) {
    for (const k of keys) {
      if (!st.huur[k]) continue;
      const p = st.huur[k].perDag;
      if (m >= p) { m -= p; betaald += p; } else { delete st.huur[k]; vervallen.push(k); if (st.woon === k) st.woon = Object.keys(st.koop)[0] || Object.keys(st.huur)[0] || null; }
    }
  }
  return { state: st, money: m, betaald, vervallen };
}

// De huur in het dagrapport van Bezit: voegt { huur: -betaald } toe en telt het van net af; zonder rapport (een speler zonder land of pand) maakt het een eigen
// rapport van de dagen die zijn betaald. Geen huur betaald: het rapport blijft zoals het was.
export function huurInRapport(rep, tik, dagNu = 0) {
  const b = tik && Number.isFinite(tik.betaald) ? Math.round(tik.betaald) : 0;
  if (b <= 0) return rep || null;
  if (rep && typeof rep === 'object') return { ...rep, huur: -b, net: (Number.isFinite(rep.net) ? rep.net : 0) - b };
  const dagen = Math.max(1, Math.floor(getal(tik.dagen, 1)));
  return { from: Math.max(0, Math.floor(getal(dagNu)) - dagen + 1), to: Math.floor(getal(dagNu)), days: dagen, huur: -b, net: -b };
}

// De dagtik (#1409): de huur van elke speldag sinds de laatste tik (hoogstens MAX_INHAAL_DAGEN), per contract vanaf zijn tekendag. De eerste dag betaalde je bij het
// tekenen. Geeft { state, money, betaald, vervallen: [id], dagen }; een niet te betalen contract vervalt zonder schuld. dagNu: de speldag van nu.
export const MAX_INHAAL_DAGEN = 30;
export function tikHuur(state, money, dagNu) {
  const st = readMarkt(state);
  const nu = Math.max(0, Math.floor(getal(dagNu)));
  const van = st.dag === null ? nu : Math.min(st.dag, nu);
  let m = getal(money), betaald = 0;
  const vervallen = [];
  const keys = Object.keys(st.huur).sort((a, b) => st.huur[a].sinds - st.huur[b].sinds || (a < b ? -1 : 1));
  const dagen = Math.min(MAX_INHAAL_DAGEN, nu - van);
  for (let d = 1; d <= dagen; d++) {
    const dag = nu - dagen + d;
    for (const k of keys) {
      const c = st.huur[k];
      if (!c || c.sinds >= dag) continue;                         // de tekendag zelf is al betaald
      if (m >= c.perDag) { m -= c.perDag; betaald += c.perDag; } else { delete st.huur[k]; vervallen.push(k); if (st.woon === k) st.woon = Object.keys(st.koop)[0] || Object.keys(st.huur)[0] || null; }
    }
  }
  st.dag = nu;
  return { state: st, money: m, betaald, vervallen, dagen };
}

export function marktSave(state) {
  const st = readMarkt(state);
  if (!aantal(st)) return undefined;                         // een speler die niets deed houdt een save zonder veld, zoals vroeger
  return { v: st.v, huur: st.huur, koop: st.koop, woon: st.woon, ...(st.dag !== null ? { dag: st.dag } : {}) };
}

let stand = leeg();
export const getMarkt = () => stand;
export const setMarkt = (st) => { stand = readMarkt(st); return stand; };
export const getMarktSave = () => marktSave(stand);
export function loadMarkt(raw) { stand = readMarkt(raw); return stand; }
