// Catering voor de snackwagen (#1378): per speldag een paar opdrachten voor een feest (buurtfeest, bruiloft, bedrijfsfeest). Je neemt er een aan,
// levert de gevraagde kilo's van je eigen voorraad in de wagen (goederen van je boerderij, snackvan.FARM_GOODS) binnen een paar speldagen en krijgt een vast bedrag.
// Verlopen kost niets. Puur: geen DOM, geen THREE, geen klok, geen opslag en geen Math.random (scripts/snackcatering_test.mjs). Het aanbod komt uit de dag, zodat
// dezelfde dag altijd dezelfde opdrachten geeft, ook na een herstart. Het patroon is dat van boerderijcontracten.js.
//
// Samen spelen: per speler (#429): de opdrachten en de voorraad zijn van de eigen wagen; een gast die meewerkt (snacklive.workAlong) gebruikt jouw voorraad niet.
// De toestand zit in bezit.x.snack.cat (snackvan.normalizeSnack bewaart hem), een oude save krijgt hem leeg.

export const MAX_ACTIEF = 2;       // meer dan twee feesten tegelijk is te veel voor één wagen
export const MAX_HISTORIE = 10;
export const FEESTEN = {
  buurtfeest: { label: 'Buurtfeest', goed: 'aardappelen', kg: [40, 90], dagen: [2, 4], perKg: [7, 10] },
  bruiloft: { label: 'Bruiloft', goed: 'graan', kg: [25, 60], dagen: [3, 6], perKg: [16, 24] },
  bedrijfsfeest: { label: 'Bedrijfsfeest', goed: 'aardappelen', kg: [90, 160], dagen: [3, 5], perKg: [6, 9] },
};
export const FEEST_IDS = Object.keys(FEESTEN);

const dag0 = (x) => Math.max(0, Math.floor(Number.isFinite(x) ? x : 0));
const meng = (h) => { h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16; return h >>> 0; };
const ruis = (soort, dag, zout) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < soort.length; i++) h = Math.imul(h ^ soort.charCodeAt(i), 0x01000193);
  h = meng(h ^ Math.imul(dag + 1, 0x9e3779b1)); h = meng(h ^ Math.imul(zout + 1, 0x85ebca6b));
  return h / 4294967296;
};
const tussen = ([lo, hi], t) => lo + (hi - lo) * t;

// Het aanbod van een speldag: twee van de drie soorten (welke twee wisselt per dag).
export function aanbod(dag) {
  const d = dag0(dag);
  return FEEST_IDS.filter((id) => ruis(id, d, 9) > 0.34).slice(0, 2).map((id) => {
    const f = FEESTEN[id];
    const kg = Math.round(tussen(f.kg, ruis(id, d, 0)) / 5) * 5;
    const dagen = Math.round(tussen(f.dagen, ruis(id, d, 1)));
    const bedrag = Math.round(kg * tussen(f.perKg, ruis(id, d, 2)));
    return { id: `feest-${d}-${id}`, soort: id, label: f.label, goed: f.goed, kg, dagen, bedrag };
  });
}

export const leeg = (dag = 0) => ({ dag: dag0(dag), aanbod: aanbod(dag), actief: [], historie: [], klaar: 0 });

// Een nieuwe speldag: nieuw aanbod, verlopen opdrachten gaan naar de historie (geen boete). Geeft de verlopen opdrachten.
export function ververs(cat, dag) {
  const d = dag0(dag), verlopen = [];
  if (!cat) return verlopen;
  const blijft = [];
  for (const c of cat.actief) { if (c.tot < d) verlopen.push({ ...c, resultaat: 'verlopen' }); else blijft.push(c); }
  cat.actief = blijft;
  for (const c of verlopen) bewaar(cat, c);
  if (cat.dag !== d) { cat.dag = d; cat.aanbod = aanbod(d); }
  return verlopen;
}
function bewaar(cat, c) { cat.historie.push(c); while (cat.historie.length > MAX_HISTORIE) cat.historie.shift(); }

export const heeft = (cat, id) => !!cat && (cat.actief.some((c) => c.id === id) || cat.historie.some((c) => c.id === id));
export const openAanbod = (cat) => (cat ? cat.aanbod.filter((a) => !heeft(cat, a.id)) : []);

// Een opdracht aannemen. { ok, opdracht } of { ok: false, why }.
export function neemAan(cat, id, dag) {
  const a = cat && cat.aanbod.find((x) => x.id === id);
  if (!a) return { ok: false, why: 'onbekend' };
  if (heeft(cat, id)) return { ok: false, why: 'al-gedaan' };
  if (cat.actief.length >= MAX_ACTIEF) return { ok: false, why: 'vol' };
  const c = { id: a.id, soort: a.soort, label: a.label, goed: a.goed, kg: a.kg, bedrag: a.bedrag, tot: dag0(dag) + a.dagen };
  cat.actief.push(c);
  return { ok: true, opdracht: { ...c } };
}

// Een opdracht leveren uit de voorraad in de wagen (stock = snack.own.stock, wordt verlaagd). Alles of niets: te weinig voorraad geeft { ok: false, why: 'te-weinig', tekort }.
export function lever(cat, stock, id, dag) {
  const c = cat && cat.actief.find((x) => x.id === id);
  if (!c) return { ok: false, why: 'onbekend' };
  if (c.tot < dag0(dag)) return { ok: false, why: 'verlopen' };
  const heb = (stock && stock[c.goed]) || 0;
  if (heb < c.kg) return { ok: false, why: 'te-weinig', tekort: c.kg - heb, goed: c.goed };
  const rest = heb - c.kg;
  if (rest > 0) stock[c.goed] = rest; else delete stock[c.goed];
  cat.actief = cat.actief.filter((x) => x !== c);
  bewaar(cat, { ...c, resultaat: 'klaar' });
  cat.klaar += 1;
  return { ok: true, bedrag: c.bedrag, kg: c.kg, label: c.label };
}

const getal = (x, lo, hi, d = 0) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);
function leesOpdracht(r, historie) {
  if (!r || typeof r !== 'object' || typeof r.id !== 'string' || r.id.length > 40 || !FEESTEN_OK(r.soort) || !(r.kg >= 1)) return null;
  const f = FEESTEN[r.soort];
  const c = { id: r.id, soort: r.soort, label: f.label, goed: f.goed, kg: Math.round(getal(r.kg, 1, 500, 0)), bedrag: Math.round(getal(r.bedrag, 0, 1e5, 0)), tot: Math.round(getal(r.tot, 0, 1e7, 0)) };
  if (!(c.kg > 0)) return null;
  if (historie) c.resultaat = r.resultaat === 'klaar' ? 'klaar' : 'verlopen';
  return c;
}
const FEESTEN_OK = (s) => typeof s === 'string' && Object.prototype.hasOwnProperty.call(FEESTEN, s);

// Uit opslag (of iets anders): altijd een geldige stand met het aanbod van deze dag.
export function normaliseer(raw, dag = 0) {
  const s = leeg(dag);
  if (!raw || typeof raw !== 'object') return s;
  const ids = new Set();
  for (const r of Array.isArray(raw.actief) ? raw.actief : []) { const c = leesOpdracht(r, false); if (c && !ids.has(c.id) && s.actief.length < MAX_ACTIEF) { ids.add(c.id); s.actief.push(c); } }
  for (const r of Array.isArray(raw.historie) ? raw.historie : []) { const c = leesOpdracht(r, true); if (c && !ids.has(c.id)) { ids.add(c.id); s.historie.push(c); } }
  s.historie = s.historie.slice(-MAX_HISTORIE);
  s.klaar = Math.round(getal(raw.klaar, 0, 1e6, 0));
  return s;
}
