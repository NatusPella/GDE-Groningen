// Handel in ingrediënten en de kermiswedstrijd tussen snackwagens (#1378, S8; #1379). Puur: geen DOM, geen netwerk, geen klok, geen Math.random (scripts/snackhandel_test.mjs).
//
// Handel (besluit eigenaar 13-12, #1380): tussen spelers alleen na een voorstel dat de ander accepteert. Dit bestand is de koppeling van de snackwagen aan het ene handelsprotocol van het spel,
// loopbaanhandel.js (aanbod, neem, levering, betaald, bevestig; niemand verliest geld of goederen, een herhaalde betaling boekt één keer). Er is geen tweede protocol: de voorraad in de wagen
// (snack.own.stock) is de stock van de handelaar, het geld is het geld van de speler. De openstaande handel (reserveringen, wachtende goederen, journaal) staat in snack.hd en gaat mee in de save,
// zodat een gereserveerde vracht nooit uit het spel verdwijnt.
// Samen spelen: per speler (#429), host en gast gelijk; de berichten lopen over het bezit-kanaal (bezitnet.js, 'snack-handel'). Valt de ander weg, dan zet de verkoper zijn reservering terug en
// vergeet de koper wat nog niet betaald was (weggevallen); een betaling die onderweg was wordt herhaald bij de volgende ontmoeting (heropen).
//
// Kermiswedstrijd: op een kermisdag vergelijken wagens hun verwachte verkoop; de beste krijgt een prijs. Tegen Us Mem Snacks en tegen medespelers die hun score stuurden.
import * as LH from './loopbaanhandel.js';

export const MAX_KG = 400;
export const MAX_PRIJS_PER_KG = 8;       // een redelijke bovengrens: de inkoop van een kilo ligt rond de anderhalve euro (snackvan.FARM_CREDIT_PER_KG)
export const MAX_OPEN = 4;               // openstaande aanbiedingen tegelijk per speler
export const ME = 'ik';
export const ID_RE = /^[A-Za-z0-9:_-]{1,40}$/;
const getal = (x, lo, hi, d = 0) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);

// ---- de toestand die meegaat in de save ----
export const nieuwHd = () => ({ reserve: {}, wacht: {}, aanbod: {}, journaal: {} });
const FASEN = new Set(['open', 'gereserveerd']), JFASEN = new Set(['gekozen', 'wacht', 'onderweg', 'gereserveerd', 'afgerekend', 'teruggezet', 'afgewezen', 'klaar']);
// Tolerant: rommel valt weg; heen en terug geeft hetzelfde. Een oude save heeft geen hd en krijgt hem leeg.
export function normaliseerHd(raw) {
  const hd = nieuwHd();
  if (!raw || typeof raw !== 'object') return hd;
  const goed = (g) => typeof g === 'string' && LH.GOED_RE.test(g);
  const heel = (x, max) => Math.round(getal(Number(x), 0, max, 0));
  for (const [id, a] of Object.entries(raw.aanbod || {}).slice(0, 40)) if (ID_RE.test(id) && a && goed(a.goed) && FASEN.has(a.fase) && heel(a.aantal, LH.MAX_AANTAL) >= 1) hd.aanbod[id] = { id, goed: a.goed, aantal: heel(a.aantal, LH.MAX_AANTAL), prijs: heel(a.prijs, LH.MAX_PRIJS), fase: a.fase };
  for (const [id, j] of Object.entries(raw.journaal || {}).slice(0, 80)) {
    if (!id || id.length > 60 || !j || (j.rol !== 'koper' && j.rol !== 'verkoper') || !JFASEN.has(j.fase) || !goed(j.goed)) continue;
    const c = { rol: j.rol, fase: j.fase, goed: j.goed, aantal: heel(j.aantal, LH.MAX_AANTAL), prijs: heel(j.prijs, LH.MAX_PRIJS) };
    if (j.rol === 'koper') c.van = Number.isInteger(j.van) ? j.van : 0; else c.met = Number.isInteger(j.met) ? j.met : 0;
    hd.journaal[id] = c;
  }
  for (const [id, n] of Object.entries(raw.reserve || {}).slice(0, 40)) if (hd.journaal[id] || hd.aanbod[id]) hd.reserve[id] = heel(n, LH.MAX_AANTAL);
  for (const id of Object.keys(raw.wacht || {}).slice(0, 40)) if (hd.journaal[id]) hd.wacht[id] = true;
  return hd;
}
// De handelaar van deze speler voor loopbaanhandel: de stock is de voorraad in de wagen zelf (dezelfde objecten, dus alles wat de handel doet staat meteen in de wagen).
export const speler = (hd, S, money) => ({ id: ME, money: getal(Number(money), 0, 1e9, 0), stock: S.own.stock, reserve: hd.reserve, wacht: hd.wacht, aanbod: hd.aanbod, journaal: hd.journaal });

// ---- de berichten: { op, id, goed, aantal, prijs } met op in aanbod, neem, levering, betaald, bevestig, weiger ----
export const OPS = ['aanbod', 'neem', 'levering', 'betaald', 'bevestig', 'weiger'];
const naarOp = (m) => (m ? { op: m.a, id: m.id, goed: m.goed, aantal: m.aantal, prijs: m.prijs } : null);

// De verkoper doet een voorstel aan één speler: goed, kilo's en prijs. { ok, bericht } of { ok: false, why }.
export function bied(P, { id, goed, aantal, prijs }) {
  const kg = Math.round(getal(Number(aantal), 0, MAX_KG, 0)), pr = Math.round(getal(Number(prijs), 0, MAX_KG * MAX_PRIJS_PER_KG, -1));
  if (!ID_RE.test(String(id)) || !(kg >= 1) || !(pr >= 0) || pr > kg * MAX_PRIJS_PER_KG) return { ok: false, why: 'onbekend' };
  if (Object.values(P.aanbod).filter((a) => a.fase === 'open').length >= MAX_OPEN) return { ok: false, why: 'vol' };
  const m = LH.biedAan(P, { id, goed, aantal: kg, prijs: pr });
  return m ? { ok: true, bericht: naarOp(m) } : { ok: false, why: ((P.stock[goed] || 0) < kg ? 'te-weinig' : 'al-gedaan') };
}
// De koper zegt ja op een inkomend voorstel (inkomend[id] = { van, goed, aantal, prijs }): er moet plek zijn in zijn wagen. { ok, bericht } of { ok: false, why }.
export function accepteer(P, inkomend, id, max) {
  const a = inkomend[id];
  if (!a) return { ok: false, why: 'onbekend' };
  if (P.money < a.prijs) return { ok: false, why: 'te-weinig-geld', tekort: a.prijs - P.money };
  if ((P.stock[a.goed] || 0) + a.aantal > max) return { ok: false, why: 'vol' };
  const m = LH.neem(P, { id, goed: a.goed, aantal: a.aantal, prijs: a.prijs }, a.van);
  if (!m) return { ok: false, why: 'al-gedaan' };
  delete inkomend[id];
  return { ok: true, bericht: naarOp(m), to: a.van };
}
// De koper zegt nee op een voorstel dat hij nog niet nam.
export function weigerInkomend(inkomend, id) {
  const a = inkomend[id];
  if (!a) return { ok: false, why: 'onbekend' };
  delete inkomend[id];
  return { ok: true, bericht: { op: 'weiger', id }, to: a.van };
}
// Een bericht van `van` verwerken. Geeft { uit: [{ bericht, to }], tekst } met wat terug te sturen is en wat de speler leest.
export function verwerk(P, inkomend, m, van) {
  const uit = [], stuur = (b) => { if (b) uit.push({ bericht: b, to: van }); };
  let tekst = null;
  const body = { id: m.id, goed: m.goed, aantal: m.aantal, prijs: m.prijs };
  if (m.op === 'aanbod') {
    if (!ID_RE.test(String(m.id)) || !LH.GOED_RE.test(String(m.goed)) || !(m.aantal >= 1 && m.aantal <= MAX_KG) || !(m.prijs >= 0 && m.prijs <= m.aantal * MAX_PRIJS_PER_KG) || P.journaal[m.id] || Object.keys(inkomend).length >= MAX_OPEN) stuur({ op: 'weiger', id: m.id });
    else { inkomend[m.id] = { van, goed: m.goed, aantal: m.aantal, prijs: m.prijs }; tekst = 'aanbod'; }
  } else if (m.op === 'neem') {
    const l = LH.levering(P, body, van);
    if (l) stuur(naarOp(l)); else stuur({ op: 'weiger', id: m.id });
  } else if (m.op === 'levering') {
    const w = LH.ontvang(P, { a: 'levering', ...body }, van);
    if (w) stuur(naarOp(w));
    else { const b = LH.betaal(P, m.id); stuur(naarOp(b)); if (b && b.a === 'weiger') tekst = 'geld'; }
  } else if (m.op === 'betaald') stuur(naarOp(LH.afrekenen(P, body, van)));
  else if (m.op === 'bevestig') { if (LH.bevestig(P, body)) tekst = 'klaar'; }
  else if (m.op === 'weiger') {
    const j = P.journaal[m.id];
    if (j && j.rol === 'verkoper') { if (!LH.zetTerug(P, m.id, { heropen: false })) { /* al afgerekend of onbekend: niets te doen */ } tekst = 'afgewezen'; }
    else if (j && j.rol === 'koper') { LH.geefOp(P, m.id); tekst = 'afgewezen'; }
    else if (P.aanbod[m.id]) { LH.trekIn(P, m.id); tekst = 'afgewezen'; }
  }
  return { uit, tekst };
}
// Iemand valt weg: de reserveringen terug, de wachtende goederen weg, inkomende voorstellen van hem vervallen. Geeft het aantal aangepaste posten.
export function wegGevallen(P, inkomend, ander) {
  for (const [id, a] of Object.entries(inkomend)) if (a.van === ander) delete inkomend[id];
  for (const [id, a] of Object.entries(P.aanbod)) if (a.fase === 'open' && !P.journaal[id]) { /* een open aanbod blijft staan voor wie het wil */ void id; }
  return LH.weggevallen(P, ander);
}
// Bij de volgende ontmoeting: de betalingen die nog niet bevestigd zijn, opnieuw te sturen.
export const heropen = (P, ander) => LH.open(P, ander).map((m) => naarOp(m));
// Voor het scherm: wat staat er open.
export function overzicht(P, inkomend) {
  return {
    inkomend: Object.entries(inkomend).map(([id, a]) => ({ id, ...a })),
    uit: Object.values(P.aanbod).filter((a) => a.fase === 'open').map((a) => ({ id: a.id, goed: a.goed, aantal: a.aantal, prijs: a.prijs })),
    bezig: Object.entries(P.journaal).filter(([, j]) => ['gekozen', 'wacht', 'onderweg', 'gereserveerd'].includes(j.fase)).map(([id, j]) => ({ id, rol: j.rol, goed: j.goed, aantal: j.aantal, prijs: j.prijs, fase: j.fase })),
  };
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
