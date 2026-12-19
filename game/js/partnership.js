// De maatschap: een gedeeld boerenbedrijf van meerdere spelers (Farming: maatschap en samen werken aan één veld). Puur: geen net, geen DOM, geen opslag, geen klok.
// Elke speler heeft zijn eigen erf (boerderij.js, per speler, #429). Een maatschap is daar bovenop: gezamenlijke percelen, machines en een kas, met rollen,
// een winstverdeling en beslissingen per stemming (stemregel.js: meer ja dan nee wint, bij gelijk wint de voorsteller).
//
// Geen host en geen eigenaar van de stand: de maatschap is een verzameling OPS die alleen groeit (een op heet `maak`, `lid`, `bes`, `stem`, `sluit`, `kas`,
// `uit`, `werk`, `verlaat`). Elke speler bewaart de hele verzameling in zijn eigen opslag (b.maatschap) en voegt ontvangen ops samen met `pasOp`
// (idempotent en onafhankelijk van de volgorde van aankomst). De afgeleide stand (`afgeleid`) volgt uit de ops op een vaste volgorde (logische tijd t, dan id),
// dus iedereen komt op dezelfde kas, percelen en leden uit, ook na een hostwissel, wegvallen of later aansluiten. Wie wegvalt houdt zijn aandeel: het staat in
// zijn eigen opslag en in die van de anderen, en een uitkering die hij miste boekt hij bij zijn volgende sessie zelf (één keer, `geboekt`).
import { stemBeslist, stemEind } from './stemregel.js';

export const VERSIE = 1;
export const MAX_LEDEN = 8;
export const MAX_OPS = 600;                       // een maatschap is klein: oudste uitkeringen en afgehandelde besluiten vallen af bij normaliseer
export const STEM_S = 120;                        // zo lang staat een stemming open voordat iemand hem mag sluiten (wie niet antwoordt telt als nee)
export const VERKOOP_FACTOR = 0.75;               // zoals percelen.VERKOOP_FACTOR: wat een verkocht perceel of een machine oplevert
export const ROLLEN = Object.freeze(['oprichter', 'maat', 'loonwerker']);   // een loonwerker stemt niet en heeft geen aandeel: hij werkt voor loon
export const MODI = Object.freeze(['gelijk', 'werk', 'instelbaar']);
export const BESLUIT_TYPEN = Object.freeze(['koop-perceel', 'koop-machine', 'verkoop-perceel', 'verkoop-machine', 'contract', 'verdeling', 'rol', 'lid-aan', 'lid-uit', 'naam']);
const ID = /^[0-9a-z]{3,16}$/;
const LID = /^[0-9a-f]{8}$/;

const clampInt = (x, lo, hi, d = 0) => (Number.isFinite(Number(x)) ? Math.max(lo, Math.min(hi, Math.round(Number(x)))) : d);
const tekst = (x, n = 24) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
export const lidIdOk = (x) => typeof x === 'string' && LID.test(x);

export const emptyState = () => ({ v: VERSIE, id: '', naam: '', leden: {}, aanvaard: {}, bes: {}, kas: {}, uit: {}, werk: {}, verlaat: {}, t: 0 });
const tikT = (s, t) => { const n = clampInt(t, 0, 1e9, 0); if (n > s.t) s.t = n; return n; };

// Een persoon-opslag (in b.maatschap): mijn lid-id, de maatschappen die ik ken en wat ik al boekte. Oud of kapot geeft leeg.
export const emptyPerson = () => ({ v: VERSIE, lid: '', actief: '', stand: {}, geboekt: {} });
export function normaliseerPersoon(raw) {
  const p = emptyPerson();
  if (!raw || typeof raw !== 'object') return p;
  if (lidIdOk(raw.lid)) p.lid = raw.lid;
  if (raw.stand && typeof raw.stand === 'object') {
    for (const id of Object.keys(raw.stand).slice(0, 4)) {
      const s = readState(raw.stand[id]);
      if (s) p.stand[s.id] = s;
    }
  }
  if (typeof raw.actief === 'string' && p.stand[raw.actief]) p.actief = raw.actief; else p.actief = Object.keys(p.stand)[0] || '';
  if (raw.geboekt && typeof raw.geboekt === 'object') for (const k of Object.keys(raw.geboekt).slice(-MAX_OPS)) if (/^[0-9a-z:.-]{3,40}$/.test(k)) p.geboekt[k] = true;
  return p;
}
// Een stand lezen (uit opslag of van het net): alleen geldige ops blijven; een kapotte maatschap is null.
export function readState(raw) {
  if (!raw || typeof raw !== 'object' || !ID.test(raw.id || '')) return null;
  const s = emptyState();
  try {
    const source = { ...emptyState(), ...raw };
    for (const k of ['leden', 'aanvaard', 'bes', 'kas', 'uit', 'werk', 'verlaat']) if (!source[k] || typeof source[k] !== 'object') source[k] = {};
    for (const b of Object.values(source.bes)) if (!b || typeof b !== 'object' || !b.stemmen || typeof b.stemmen !== 'object') return null;
    for (const op of alleOps(source)) pasOp(s, op);
    s.naam = tekst(raw.naam, 28) || s.naam;
  } catch (e) { return null; }
  s.t = Math.max(s.t, clampInt(raw.t, 0, 1e9, 0));
  return s.id ? s : null;
}

// Een maatschap oprichten door jou (lid-id `ik`). Geeft de stand en de op om rond te sturen.
export function found(id, label, ik, ikNaam) {
  const op = { o: 'maak', id, naam: tekst(label, 28) || 'Maatschap', lid: ik, lnaam: tekst(ikNaam, 24) || 'Boer', t: 1 };
  const s = emptyState();
  pasOp(s, op);
  return { stand: s, op };
}

// --- ops samenvoegen (idempotent, volgorde onafhankelijk) -----------------------------------------------------------------------------------------
// Geeft true als de stand veranderde. Een ongeldige op wordt genegeerd.
export function pasOp(s, op) {
  if (!op || typeof op !== 'object') return false;
  switch (op.o) {
    case 'maak': {
      if (!ID.test(op.id || '') || !lidIdOk(op.lid)) return false;
      if (s.id && s.id !== op.id) return false;
      const isNew = !s.id;
      s.id = op.id; s.naam = s.naam || tekst(op.naam, 28);
      if (!s.leden[op.lid]) s.leden[op.lid] = { naam: tekst(op.lnaam, 24) || 'Boer', rol: 'oprichter', t: 1 };
      tikT(s, 1);
      return isNew;
    }
    case 'lid': {                                            // een uitgenodigde aanvaardt, of werkt zijn naam bij
      if (!lidIdOk(op.lid)) return false;
      const label = tekst(op.naam, 24) || 'Boer';
      if (s.aanvaard[op.lid] === label) return false;
      s.aanvaard[op.lid] = label;
      return true;
    }
    case 'bes': {
      if (!ID.test(op.id || '') || s.bes[op.id] || !BESLUIT_TYPEN.includes(op.type) || !lidIdOk(op.door)) return false;
      const kiezers = (Array.isArray(op.kiezers) ? op.kiezers : []).filter(lidIdOk).slice(0, MAX_LEDEN);
      if (!kiezers.length) return false;
      const t = tikT(s, op.t);
      s.bes[op.id] = { id: op.id, t, type: op.type, args: schoonArgs(op.type, op.args), door: op.door, kiezers, stemmen: { [op.door]: true }, sluit: false };
      if (s.los) { const wacht = s.los.filter((x) => x.b === op.id); s.los = s.los.filter((x) => x.b !== op.id); for (const x of wacht) pasOp(s, x); }
      return true;
    }
    case 'stem': {
      const b = s.bes[op.b];
      if (!b) return bewaarLos(s, op);
      if (!lidIdOk(op.lid) || !b.kiezers.includes(op.lid)) return false;
      if (b.stemmen[op.lid] !== undefined) return false;   // een stem staat vast; de voorsteller telt altijd als ja
      b.stemmen[op.lid] = op.ja === true;
      return true;
    }
    case 'sluit': { const b = s.bes[op.b]; if (!b) return bewaarLos(s, op); if (b.sluit) return false; b.sluit = true; return true; }
    case 'kas': {
      if (!ID.test(op.id || '') || s.kas[op.id] || !lidIdOk(op.lid) || !['inleg', 'opname'].includes(op.soort)) return false;
      const amount = clampInt(op.bedrag, 1, 1e7, 0);
      if (!amount) return false;
      s.kas[op.id] = { id: op.id, lid: op.lid, soort: op.soort, bedrag: amount, t: tikT(s, op.t) };
      return true;
    }
    case 'uit': {                                            // een verkoop: elke maat boekt zijn eigen deel van het bedrag (nieuw geld, één keer)
      if (!ID.test(op.id || '') || s.uit[op.id] || !lidIdOk(op.door)) return false;
      const gewichten = {};
      for (const l of Object.keys(op.gewichten || {}).slice(0, MAX_LEDEN)) if (lidIdOk(l)) gewichten[l] = clampInt(op.gewichten[l], 0, 1e6, 0);
      const workAfter = {};
      for (const l of Object.keys(op.werkNa || {}).slice(0, MAX_LEDEN)) if (lidIdOk(l)) workAfter[l] = clampInt(op.werkNa[l], 0, 1e7, 0);
      s.uit[op.id] = { id: op.id, t: tikT(s, op.t), door: op.door, bedrag: clampInt(op.bedrag, 0, 1e7, 0), gewichten, werkNa: workAfter, gewas: tekst(op.gewas, 16), kg: clampInt(op.kg, 0, 1e7, 0) };
      return true;
    }
    case 'werk': {                                           // het werkteller van een maat: groeit alleen (max)
      if (!lidIdOk(op.lid)) return false;
      const n = clampInt(op.n, 0, 1e7, 0);
      if (n <= (s.werk[op.lid] || 0)) return false;
      s.werk[op.lid] = n; return true;
    }
    case 'verlaat': {
      if (!ID.test(op.id || '') || s.verlaat[op.lid] || !lidIdOk(op.lid)) return false;
      s.verlaat[op.lid] = { id: op.id, lid: op.lid, t: tikT(s, op.t) };
      return true;
    }
    default: return false;
  }
}
// Een stem of sluiting die vóór zijn voorstel aankomt wordt even bewaard (hoogstens 30) en toegepast zodra het voorstel er is.
function bewaarLos(s, op) { if (!s.los) s.los = []; if (s.los.length < 30 && ID.test(op.b || '')) s.los.push(op); return false; }
function schoonArgs(type, a) {
  const o = a && typeof a === 'object' ? a : {};
  switch (type) {
    case 'koop-perceel': case 'verkoop-perceel': return { perceel: tekst(o.perceel, 40), prijs: clampInt(o.prijs, 0, 1e7, 0) };
    case 'koop-machine': case 'verkoop-machine': return { type: tekst(o.type, 24), uid: tekst(o.uid, 16), prijs: clampInt(o.prijs, 0, 1e7, 0) };
    case 'contract': return { id: tekst(o.id, 32), gewas: tekst(o.gewas, 16), kg: clampInt(o.kg, 0, 1e7, 0) };
    case 'verdeling': { const aandelen = {}; for (const l of Object.keys(o.aandelen || {}).slice(0, MAX_LEDEN)) if (lidIdOk(l)) aandelen[l] = clampInt(o.aandelen[l], 0, 100, 0); return { modus: MODI.includes(o.modus) ? o.modus : 'gelijk', aandelen }; }
    case 'rol': return { lid: lidIdOk(o.lid) ? o.lid : '', rol: ROLLEN.includes(o.rol) ? o.rol : 'maat' };
    case 'lid-aan': case 'lid-uit': return { lid: lidIdOk(o.lid) ? o.lid : '', naam: tekst(o.naam, 24) };
    case 'naam': return { naam: tekst(o.naam, 28) };
    default: return {};
  }
}

// Alle ops van een stand als lijst kleine ops, om te sturen (hello, laat aansluiten) of te bewaren.
export function alleOps(s) {
  const o = [];
  if (s.id) { const maker = Object.keys(s.leden).find((l) => s.leden[l].rol === 'oprichter') || Object.keys(s.leden)[0]; if (maker) o.push({ o: 'maak', id: s.id, naam: s.naam, lid: maker, lnaam: s.leden[maker].naam, t: 1 }); }
  for (const [l, n] of Object.entries(s.aanvaard)) o.push({ o: 'lid', lid: l, naam: n });
  for (const b of Object.values(s.bes)) {
    o.push({ o: 'bes', id: b.id, t: b.t, type: b.type, args: b.args, door: b.door, kiezers: b.kiezers });
    for (const [l, ja] of Object.entries(b.stemmen)) if (l !== b.door) o.push({ o: 'stem', b: b.id, lid: l, ja });
    if (b.sluit) o.push({ o: 'sluit', b: b.id });
  }
  for (const k of Object.values(s.kas)) o.push({ o: 'kas', ...k });
  for (const u of Object.values(s.uit)) o.push({ o: 'uit', ...u });
  for (const [l, n] of Object.entries(s.werk)) o.push({ o: 'werk', lid: l, n });
  for (const v of Object.values(s.verlaat)) o.push({ o: 'verlaat', ...v });
  return o;
}
export function mergeState(s, ander) { let n = 0; for (const op of alleOps(ander)) if (pasOp(s, op)) n++; return n; }

// --- stemmen --------------------------------------------------------------------------------------------------------------------------------------
export function stemTelling(b) {
  let ja = 0, nee = 0;
  for (const l of b.kiezers) { if (b.stemmen[l] === true) ja++; else if (b.stemmen[l] === false) nee++; }
  return { ja, nee, wacht: b.kiezers.length - ja - nee };
}
// De uitslag: 'ja', 'nee' of null (loopt nog). Bij gelijk wint de voorsteller (hij telt als ja). Gesloten: wie niets zei telt als nee.
export function besluitUitslag(b) {
  const { ja, nee, wacht } = stemTelling(b);
  return b.sluit ? stemEind(ja, nee, wacht) : stemBeslist(ja, nee, wacht);
}
// Een voorstel doen: kiezers zijn de leden met een stem op dit moment. Geeft de op (stuur hem rond en pas hem lokaal toe) of null.
export function stelVoor(s, ik, type, args, id) {
  const a = afgeleid(s);
  const lid = a.leden[ik];
  if (!lid || lid.rol === 'loonwerker' || !BESLUIT_TYPEN.includes(type) || !ID.test(id || '') || s.bes[id]) return null;
  const kiezers = Object.keys(a.leden).filter((l) => a.leden[l].rol !== 'loonwerker');
  const op = { o: 'bes', id, t: s.t + 1, type, args, door: ik, kiezers };
  return pasOp(s, op) ? op : null;
}
export function stem(s, ik, besId, ja) {
  const op = { o: 'stem', b: besId, lid: ik, ja: ja === true };
  return pasOp(s, op) ? op : null;
}
export function sluitStemming(s, besId) { const op = { o: 'sluit', b: besId }; return pasOp(s, op) ? op : null; }

// --- de afgeleide stand -----------------------------------------------------------------------------------------------------------------------------
// De kas, de percelen, de machines, de leden en de rest, uit alle ops op logische tijd. Een besluit dat niet kan (te weinig kas) vervalt voor iedereen gelijk.
export function afgeleid(s) {
  const a = { leden: {}, kas: 0, percelen: [], machines: [], contracten: [], modus: 'gelijk', aandelen: {}, inleg: {}, afgekeurd: [], uitstap: {}, naam: s.naam };
  for (const [l, d] of Object.entries(s.leden)) a.leden[l] = { naam: d.naam, rol: d.rol };
  const timeline = [];
  for (const b of Object.values(s.bes)) timeline.push({ t: b.t, id: b.id, soort: 'bes', b });
  for (const k of Object.values(s.kas)) timeline.push({ t: k.t, id: k.id, soort: 'kas', k });
  for (const v of Object.values(s.verlaat)) timeline.push({ t: v.t, id: v.id, soort: 'verlaat', v });
  timeline.sort((x, y) => x.t - y.t || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  const inleg = (l) => (a.inleg[l] || (a.inleg[l] = { in: 0, uit: 0 }));
  const assetValue = () => a.percelen.reduce((z, p) => z + Math.round(p.prijs * VERKOOP_FACTOR), 0) + a.machines.reduce((z, m) => z + Math.round(m.prijs * VERKOOP_FACTOR), 0);
  const vertrek = (l, id) => {                                         // een maat gaat weg
    if (!a.leden[l]) return;
    const ik = inleg(l), recht = Math.max(0, ik.in - ik.uit);
    const totaal = Object.keys(a.leden).reduce((z, x) => z + Math.max(0, inleg(x).in - inleg(x).uit), 0);
    const worth = a.kas + assetValue();
    let uitbetaling = totaal > 0 ? Math.min(recht, Math.floor(worth * recht / totaal)) : 0;   // zijn aandeel in de waarde, hoogstens wat hij inlegde (winst gaat via uitkeringen)
    while (a.kas < uitbetaling && (a.percelen.length || a.machines.length)) {        // te weinig kas: verkoop het oudste bezit tegen de verkoopfactor
      const p = a.percelen.shift() || a.machines.shift();
      a.kas += Math.round(p.prijs * VERKOOP_FACTOR);
    }
    uitbetaling = Math.min(uitbetaling, a.kas);
    a.kas -= uitbetaling; ik.uit += uitbetaling;
    a.uitstap[l] = { id, bedrag: uitbetaling };
    delete a.leden[l];
  };
  for (const e of timeline) {
    if (e.soort === 'kas') {
      const k = e.k, ik = inleg(k.lid);
      if (!a.leden[k.lid]) continue;
      if (k.soort === 'inleg') { a.kas += k.bedrag; ik.in += k.bedrag; }
      else if (k.bedrag <= ik.in - ik.uit && k.bedrag <= a.kas) { a.kas -= k.bedrag; ik.uit += k.bedrag; }
      else a.afgekeurd.push(k.id);
    } else if (e.soort === 'verlaat') {
      vertrek(e.v.lid, `verlaat:${e.v.id}`);
    } else {
      const b = e.b;
      if (besluitUitslag(b) !== 'ja') continue;
      const g = b.args;
      const ok = (cond) => { if (!cond) a.afgekeurd.push(b.id); return cond; };
      switch (b.type) {
        case 'koop-perceel': if (ok(a.kas >= g.prijs && g.perceel && !a.percelen.some((p) => p.perceel === g.perceel))) { a.kas -= g.prijs; a.percelen.push({ perceel: g.perceel, prijs: g.prijs }); } break;
        case 'koop-machine': if (ok(a.kas >= g.prijs && g.uid && !a.machines.some((m) => m.uid === g.uid))) { a.kas -= g.prijs; a.machines.push({ type: g.type, uid: g.uid, prijs: g.prijs }); } break;
        case 'verkoop-perceel': { const i = a.percelen.findIndex((p) => p.perceel === g.perceel); if (ok(i >= 0)) { a.kas += Math.round(a.percelen[i].prijs * VERKOOP_FACTOR); a.percelen.splice(i, 1); } break; }
        case 'verkoop-machine': { const i = a.machines.findIndex((m) => m.uid === g.uid); if (ok(i >= 0)) { a.kas += Math.round(a.machines[i].prijs * VERKOOP_FACTOR); a.machines.splice(i, 1); } break; }
        case 'contract': if (g.id && !a.contracten.some((c) => c.id === g.id)) a.contracten.push({ id: g.id, gewas: g.gewas, kg: g.kg }); break;
        case 'verdeling': a.modus = g.modus; a.aandelen = g.aandelen; break;
        case 'rol': if (ok(!!a.leden[g.lid])) a.leden[g.lid].rol = g.rol; break;
        case 'lid-aan': if (ok(g.lid && s.aanvaard[g.lid] !== undefined && Object.keys(a.leden).length < MAX_LEDEN && !a.leden[g.lid])) a.leden[g.lid] = { naam: s.aanvaard[g.lid] || g.naam || 'Boer', rol: 'maat' }; break;
        case 'lid-uit': if (ok(!!a.leden[g.lid] && Object.keys(a.leden).length > 1)) vertrek(g.lid, `uit:${b.id}`); break;
        case 'naam': a.naam = g.naam || a.naam; break;
        default: break;
      }
    }
  }
  return a;
}

// --- winstverdeling -----------------------------------------------------------------------------------------------------------------------------------
// De gewichten waarmee een verkoop wordt verdeeld, volgens de modus: gelijk (elke maat 1), werk (naar het werk sinds de vorige uitkering) of instelbaar (de
// aandelen uit de stemming). Een loonwerker krijgt niets uit de winst (hij werd al per vak betaald).
export function workBaseline(s) {
  const laatste = Object.values(s.uit).sort((x, y) => y.t - x.t || (x.id < y.id ? 1 : -1))[0];
  return laatste ? laatste.werkNa : {};
}
export function gewichten(s, a = afgeleid(s)) {
  const maten = Object.keys(a.leden).filter((l) => a.leden[l].rol !== 'loonwerker');
  const w = {};
  if (a.modus === 'instelbaar') for (const l of maten) w[l] = clampInt(a.aandelen[l], 0, 100, 0);
  else if (a.modus === 'werk') { const basis = workBaseline(s); for (const l of maten) w[l] = Math.max(0, (s.werk[l] || 0) - (basis[l] || 0)); }
  else for (const l of maten) w[l] = 1;
  if (!Object.values(w).some((x) => x > 0)) for (const l of maten) w[l] = 1;       // niemand werkte of niets ingesteld: gelijk
  return w;
}
// Een bedrag verdelen over gewichten in hele euro's, exact (grootste rest eerst, bij gelijk de laagste lid-id): de som is altijd het bedrag.
export function splitAmount(amount, w) {
  const ids = Object.keys(w).sort();
  const som = ids.reduce((z, l) => z + w[l], 0);
  const uit = {};
  if (!(amount > 0) || !(som > 0)) { for (const l of ids) uit[l] = 0; return uit; }
  let rest = Math.round(amount);
  const delen = ids.map((l) => { const exact = (Math.round(amount) * w[l]) / som; const vloer = Math.floor(exact); rest -= vloer; uit[l] = vloer; return { l, frac: exact - vloer }; });
  delen.sort((x, y) => y.frac - x.frac || (x.l < y.l ? -1 : 1));
  for (let i = 0; rest > 0 && delen.length; i = (i + 1) % delen.length, rest--) uit[delen[i].l]++;
  return uit;
}
// Een verkoop van de gezamenlijke oogst: de op voor het net en het bedrag per lid. Het geld komt van de markt (nieuw geld), elke maat boekt zijn eigen deel.
export function verkoopUitkering(s, door, amount, id, t, { gewas = '', kg = 0 } = {}) {
  const a = afgeleid(s);
  if (!a.leden[door] || !ID.test(id || '') || s.uit[id]) return null;
  const w = gewichten(s, a);
  const workAfter = {};
  for (const l of Object.keys(a.leden)) workAfter[l] = s.werk[l] || 0;
  const op = { o: 'uit', id, t: Math.max(s.t + 1, t || 0), door, bedrag: Math.round(amount), gewichten: w, werkNa: workAfter, gewas, kg };
  return pasOp(s, op) ? op : null;
}
export const shareOf = (u, lid) => (u ? (splitAmount(u.bedrag, u.gewichten)[lid] || 0) : 0);

// Wat deze speler nog moet boeken (nieuw geld): zijn deel van elke uitkering en de uitbetaling bij vertrek die hij nog niet boekte. `persoon.geboekt` houdt dat vast.
export function dueBookings(s, persoon) {
  const uit = [];
  for (const u of Object.values(s.uit)) {
    const sl = `u:${s.id}:${u.id}`;
    const d = shareOf(u, persoon.lid);
    if (d > 0 && !persoon.geboekt[sl]) uit.push({ sleutel: sl, bedrag: d, soort: 'oogst' });
  }
  const a = afgeleid(s);
  const v = a.uitstap[persoon.lid];
  if (v && v.bedrag > 0 && !persoon.geboekt[`v:${s.id}:${v.id}`]) uit.push({ sleutel: `v:${s.id}:${v.id}`, amount: v.bedrag, soort: 'uitstap' });
  return uit;
}
export function markBooked(persoon, normKey) { persoon.geboekt[normKey] = true; }

// Samenvatting voor het Boerderij-overzicht: wie werkt waar, de kas en de verdeling.
export function summary(s, werkPerLid = {}) {
  const a = afgeleid(s);
  const w = gewichten(s, a), som = Object.values(w).reduce((x, y) => x + y, 0) || 1;
  return {
    id: s.id, naam: a.naam, kas: a.kas, modus: a.modus, percelen: a.percelen.map((p) => p.perceel), machines: a.machines.map((m) => m.type), contracten: a.contracten.length,
    leden: Object.keys(a.leden).map((l) => ({ lid: l, naam: a.leden[l].naam, rol: a.leden[l].rol, aandeel: Math.round(100 * (w[l] || 0) / som), werk: s.werk[l] || 0, bezigOp: werkPerLid[l] || '', inleg: (a.inleg[l] && a.inleg[l].in - a.inleg[l].uit) || 0 })),
    open: Object.values(s.bes).filter((b) => besluitUitslag(b) === null).map((b) => ({ id: b.id, type: b.type, door: b.door })),
  };
}
