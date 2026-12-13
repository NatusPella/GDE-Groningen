// Handel in ingrediënten en de kermiswedstrijd tussen snackwagens (#1378, S8). Puur: geen DOM, geen netwerk, geen klok, geen Math.random (scripts/snackhandel_test.mjs).
//
// Handel (besluit eigenaar 13-12, #1380): tussen spelers alleen na een voorstel dat de ander accepteert. De verkoper stuurt een voorstel (goed, kilo's, prijs), de koper
// zegt ja of nee; pas na een ja gaat er iets over: de koper zet de prijs vooraf apart (borg), de verkoper levert uit zijn voorraad in de wagen, en bij een nee of een mislukte
// levering krijgt de koper zijn borg terug. Niemand kan iets van een ander afpakken: elke speler past alleen zijn eigen voorraad en zijn eigen geld aan.
// Samen spelen: per speler (#429); de berichten lopen over het bezit-kanaal (bezitnet.js, 'snack-handel'). Valt de ander weg voor de levering, dan loopt het voorstel af
// (VOORSTEL_DAGEN) en krijgt de koper zijn borg terug bij het verlopen.
//
// Kermiswedstrijd: op een kermisdag vergelijken wagens hun verwachte verkoop; de beste krijgt een prijs. Alleen of tegen Us Mem Snacks, of tegen medespelers.

export const VOORSTEL_DAGEN = 2;
export const MAX_KG = 400;
export const MAX_PRIJS_PER_KG = 8;       // een redelijke bovengrens: de inkoop van een kilo ligt rond de anderhalve euro (snackvan.FARM_CREDIT_PER_KG)
export const MAX_OPEN = 4;               // openstaande voorstellen tegelijk per speler

const getal = (x, lo, hi, d = 0) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);
export const ID_RE = /^[A-Za-z0-9:_-]{1,40}$/;

// Een voorstel schoonmaken: { id, good, kg, prijs } of null bij onzin.
export function schoon(m, goederen) {
  if (!m || typeof m !== 'object' || !ID_RE.test(String(m.id)) || !goederen.includes(m.good)) return null;
  const kg = Math.round(getal(Number(m.kg), 0, MAX_KG, 0)), prijs = Math.round(getal(Number(m.prijs), 0, MAX_KG * MAX_PRIJS_PER_KG, -1));
  if (!(kg >= 1) || !(prijs >= 0) || prijs > kg * MAX_PRIJS_PER_KG) return null;
  return { id: String(m.id), good: m.good, kg, prijs };
}

// ---- de verkoper ----
// Een voorstel doen: de voorraad in de wagen moet er zijn. Er verandert niets aan de voorraad tot de koper ja zegt.
export function doeVoorstel(open, S, v, dag, to) {
  if (!v) return { ok: false, why: 'onbekend' };
  if (open.filter((x) => x.rol === 'verkoper').length >= MAX_OPEN) return { ok: false, why: 'vol' };
  if (((S.own.stock || {})[v.good] || 0) < v.kg) return { ok: false, why: 'te-weinig' };
  if (open.some((x) => x.id === v.id)) return { ok: false, why: 'al-gedaan' };
  open.push({ ...v, rol: 'verkoper', to, tot: dag + VOORSTEL_DAGEN });
  return { ok: true };
}
// De koper zegt ja: de verkoper levert uit zijn voorraad als die er nog is. Geeft { ok, prijs, kg } (aan de verkoper uit te betalen) of { ok: false } (stuur 'nee').
export function verwerkJa(open, S, id) {
  const i = open.findIndex((x) => x.id === id && x.rol === 'verkoper');
  if (i < 0) return { ok: false, why: 'onbekend' };
  const v = open[i];
  open.splice(i, 1);
  const heb = (S.own.stock || {})[v.good] || 0;
  if (heb < v.kg) return { ok: false, why: 'te-weinig' };
  const rest = heb - v.kg;
  if (rest > 0) S.own.stock[v.good] = rest; else delete S.own.stock[v.good];
  return { ok: true, prijs: v.prijs, kg: v.kg, good: v.good };
}

// ---- de koper ----
export function ontvangVoorstel(open, v, dag, from) {
  if (!v) return { ok: false, why: 'onbekend' };
  if (open.filter((x) => x.rol === 'koper').length >= MAX_OPEN) return { ok: false, why: 'vol' };
  if (open.some((x) => x.id === v.id)) return { ok: false, why: 'al-gedaan' };
  open.push({ ...v, rol: 'koper', from, tot: dag + VOORSTEL_DAGEN, borg: false });
  return { ok: true };
}
// De koper accepteert: de prijs gaat als borg apart (de aanroeper haalt het geld weg als ok), er moet plek zijn in de wagen. { ok, borg } of { ok: false, why }.
export function accepteer(open, S, id, geld, max) {
  const v = open.find((x) => x.id === id && x.rol === 'koper');
  if (!v) return { ok: false, why: 'onbekend' };
  if (v.borg) return { ok: false, why: 'al-gedaan' };
  if (geld < v.prijs) return { ok: false, why: 'te-weinig-geld', tekort: v.prijs - geld };
  if (((S.own.stock || {})[v.good] || 0) + v.kg > max) return { ok: false, why: 'vol' };
  v.borg = true;
  return { ok: true, borg: v.prijs, voorstel: { ...v } };
}
export function weiger(open, id) {
  const i = open.findIndex((x) => x.id === id && x.rol === 'koper' && !x.borg);
  if (i < 0) return { ok: false, why: 'onbekend' };
  open.splice(i, 1);
  return { ok: true };
}
// De levering komt binnen (na een ja): de goederen in de wagen, de borg gaat op. { ok } of { ok: false } (negeer wat niet bij een eigen ja hoort).
export function ontvangLevering(open, S, id, max) {
  const i = open.findIndex((x) => x.id === id && x.rol === 'koper' && x.borg);
  if (i < 0) return { ok: false, why: 'onbekend' };
  const v = open[i];
  open.splice(i, 1);
  const nu = (S.own.stock || {})[v.good] || 0;
  S.own.stock[v.good] = Math.min(max, nu + v.kg);
  return { ok: true, good: v.good, kg: v.kg };
}
// Het nee van de verkoper (geen voorraad): de borg komt terug.
export function ontvangNee(open, id) {
  const i = open.findIndex((x) => x.id === id && x.rol === 'koper' && x.borg);
  if (i < 0) return { ok: false, why: 'onbekend' };
  const v = open[i];
  open.splice(i, 1);
  return { ok: true, terug: v.prijs };
}
// Een nieuwe speldag: verlopen voorstellen vallen weg; een koper met borg krijgt die terug. Geeft de terug te betalen borg.
export function verval(open, dag) {
  let terug = 0;
  for (let i = open.length - 1; i >= 0; i--) {
    if (open[i].tot >= dag) continue;
    if (open[i].rol === 'koper' && open[i].borg) terug += open[i].prijs;
    open.splice(i, 1);
  }
  return terug;
}

// ---- de kermiswedstrijd ----
export const PRIJZEN = [300, 150, 75];     // eerste, tweede en derde plek
// entries: [{ naam, score, id }]. Gelijke scores delen de hogere plek niet: de volgorde van binnenkomst beslist (stabiel). Geeft de lijst met plek en prijs.
export function kermisUitslag(entries) {
  const lijst = (Array.isArray(entries) ? entries : []).filter((e) => e && Number.isFinite(e.score)).map((e, i) => ({ ...e, i }));
  lijst.sort((a, b) => b.score - a.score || a.i - b.i);
  return lijst.map((e, k) => ({ id: e.id, naam: e.naam, score: Math.round(e.score), plek: k + 1, prijs: PRIJZEN[k] || 0 }));
}
// Wat Us Mem Snacks laat zien op een kermisdag: een rustig, voorspelbaar getal uit zijn aantal plekken (zodat een goede wagen hem kan verslaan).
export const usMemScore = (aantalPlekken) => Math.round(40 + 22 * getal(aantalPlekken, 0, 30, 0));
