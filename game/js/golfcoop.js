// Golf samen spelen (#453): de pure kant. Geen DOM, geen THREE, geen netwerk (scripts/golfcoop_test.mjs).
// Wat hier staat:
//   deelnemers   wie de ronde speelt: de host en wie J zei op de uitnodiging (coopmeedoen.js), hoogstens MAX_GOLFSPELERS;
//   instap       een ronde heeft geen late instap: wie na het begin aansluit of J zegt kijkt mee;
//   besturing    richten en laden voor één speler (dezelfde regels voor de host en voor een gast);
//   slag         het bericht van een gast ('golfslag', gewoon JSON, geen nieuw formaat) en de controle ervan;
//   stand        wat de host aan de gasten laat zien (misc-tag MISC_GOLF in coopextra.js): de bal, wie aan de beurt is en de scorekaart.
// Eén bron van waarheid: de host. Een gast tekent alleen wat de host zegt en stuurt zijn eigen slag; de host rekent de bal uit
// (golfphysics.js), dus iedereen ziet dezelfde baan.

export const MAX_GOLFSPELERS = 4;
export const GOLF_V = 1;
export const MISC_GOLF = 8;   // de tag in coopextra.js (misc)
export const idVanSlot = (slot) => `p${slot}`;
export const slotVanId = (id) => (/^p\d+$/.test(String(id)) ? +String(id).slice(1) : -1);

// --- deelnemers ---------------------------------------------------------------------------------------------

export const naamVoorSlot = (roster, slot) => {
  const p = (roster || []).find((r) => r && r.slot === slot);
  const naam = p && typeof p.naam === 'string' ? p.naam.trim() : '';
  return naam ? naam.slice(0, 18) : `Speler ${slot + 1}`;
};

// De host speelt altijd mee; daarna wie J zei, op volgorde van plek. Wie niet meer past (meer dan MAX_GOLFSPELERS) kijkt mee.
// Gelijke namen krijgen een nummer erbij, zodat het scorebord ze uit elkaar houdt.
export function kiesDeelnemers(roster, meespelers) {
  const slots = [0, ...[...new Set(meespelers || [])].filter((s) => Number.isInteger(s) && s >= 1).sort((a, b) => a - b)].slice(0, MAX_GOLFSPELERS);
  const namen = slots.map((s) => naamVoorSlot(roster, s));
  return slots.map((slot, i) => {
    const dubbel = namen.filter((x) => x === namen[i]).length > 1;
    return { slot, naam: dubbel ? `${namen[i]} ${i + 1}` : namen[i] };
  });
}

// Een ronde: de deelnemers liggen vast zodra de eerste slag valt (of de uitnodiging klaar is). Daarna kijkt iedereen die erbij komt mee.
export function maakRonde(deelnemers) { return { deelnemers: deelnemers.map((d) => ({ ...d })), gestart: false, kijkers: [] }; }
export function begintRonde(r) { r.gestart = true; return r; }
export function instap(r, slot) {
  if (r.deelnemers.some((d) => d.slot === slot)) return 'speelt';
  if (r.gestart) { if (!r.kijkers.includes(slot)) r.kijkers.push(slot); return 'kijkt'; }   // geen late instap halverwege
  return 'wacht';
}
export const speeltMee = (r, slot) => !!r && r.deelnemers.some((d) => d.slot === slot);

// --- besturing: een speler richt en laadt -------------------------------------------------------------------------
export const CHARGE_PITCH = 1.5, CHARGE_PUTT = 1.7;   // seconden tot vol
export const TURN_PITCH = 0.5, TURN_PUTT = 0.32;      // rad per seconde
export const MIN_KRACHT = 0.04;

// st: { yaw, charge, charging } (verandert). inp: { ax: -1..1, fijn, laden }. Geeft de kracht van de slag als de speler loslaat, anders null.
export function bestuur(st, dt, inp, putt) {
  const slow = inp.fijn ? 0.25 : 1;
  st.yaw += (inp.ax || 0) * dt * (putt ? TURN_PUTT : TURN_PITCH) * slow;
  if (inp.laden) {
    st.charging = true;
    st.charge = Math.min(1, st.charge + dt / ((putt ? CHARGE_PUTT : CHARGE_PITCH) * (inp.fijn ? 1.8 : 1)));
    return null;
  }
  if (st.charging) {
    st.charging = false;
    const p = Math.max(MIN_KRACHT, st.charge);
    st.charge = 0;
    return p;
  }
  return null;
}

// --- het bericht van een gast ---------------------------------------------------------------------------------------
export const slagBericht = (yaw, power) => ({ k: 'golfslag', yaw: Math.round(yaw * 10000) / 10000, power: Math.round(power * 1000) / 1000 });
export function leesSlag(b) {
  if (!b || b.k !== 'golfslag' || !Number.isFinite(b.yaw) || !Number.isFinite(b.power)) return null;
  let yaw = b.yaw % (Math.PI * 2);
  if (yaw > Math.PI) yaw -= Math.PI * 2; else if (yaw < -Math.PI) yaw += Math.PI * 2;
  return { yaw, power: Math.max(MIN_KRACHT, Math.min(1, b.power)) };
}
// De host neemt alleen de slag aan van wie aan de beurt is, in de richtfase, en hoogstens één per beurt.
export function slagToegestaan(host, slot) {
  return !!host && host.fase === 'aim' && host.aanSlot === slot && slot >= 1 && !host.slagBinnen;
}
// Duurt een beurt van een gast te lang (of is hij weg), dan speelt de host de slag voor hem: recht op de vlag met de kracht van het streepje.
export const BEURT_MAX_S = 40;
export const BEURT_WEG_S = 8;
export const beurtVerlopen = (wachtS, verbonden) => wachtS >= (verbonden ? BEURT_MAX_S : BEURT_WEG_S);

// --- de stand voor de gasten (misc-tag) ------------------------------------------------------------------------------
// fase: 'aim' | 'bal' | 'landed' | 'baanKlaar' | 'uitnodigen' | 'klaar'
export const FASEN = ['aim', 'bal', 'landed', 'baanKlaar', 'uitnodigen', 'klaar'];
export const MAX_BANEN = 18;
const KOP = 12 + 8 + 2 + 8 + 8;   // kop: 11 bytes, het aantal spelers, bal (x, y, hoogte), de lie en de put

// st: { fase, baan, banen, par, aanSlot (-1 niemand), putt, kracht 0..1, mark 0..1, yaw, bal: { x, y, h }, lie: { x, y }, cup: { x, y }, pars: [], spelers: [{ slot, klaar, slagen, kaart: [slagen per baan, 0 = nog niet] }] }
export function codeerGolf(st) {
  if (!st || !(st.banen >= 1 && st.banen <= MAX_BANEN) || !st.spelers || !st.spelers.length) return null;
  const sp = st.spelers.slice(0, MAX_GOLFSPELERS), nb = st.banen;
  const b = new Uint8Array(KOP + nb + sp.length * (3 + nb));
  const v = new DataView(b.buffer);
  const u8 = (x) => Math.max(0, Math.min(255, Math.round(x)));
  const f = Number.isFinite;
  v.setUint8(0, GOLF_V);
  v.setUint8(1, Math.max(0, FASEN.indexOf(st.fase)));
  v.setUint8(2, u8(st.baan)); v.setUint8(3, nb); v.setUint8(4, u8(st.par));
  v.setUint8(5, st.aanSlot >= 0 ? u8(st.aanSlot) : 255);
  v.setUint8(6, (st.putt ? 1 : 0));
  v.setUint8(7, u8((f(st.kracht) ? st.kracht : 0) * 255)); v.setUint8(8, u8((f(st.mark) ? st.mark : 0) * 255));
  v.setInt16(9, Math.round(Math.max(-3.2, Math.min(3.2, f(st.yaw) ? st.yaw : 0)) * 10000));
  v.setUint8(11, sp.length);
  let o = 12;
  const fl = (x) => { v.setFloat32(o, f(x) ? x : 0); o += 4; };
  fl(st.bal.x); fl(st.bal.y); v.setInt16(o, Math.round(Math.max(-3, Math.min(300, f(st.bal.h) ? st.bal.h : 0)) * 100)); o += 2;
  fl(st.lie.x); fl(st.lie.y); fl(st.cup.x); fl(st.cup.y);
  for (let i = 0; i < nb; i++) v.setUint8(o++, u8((st.pars || [])[i] || 0));
  for (const s of sp) {
    v.setUint8(o++, u8(s.slot)); v.setUint8(o++, (s.klaar ? 1 : 0)); v.setUint8(o++, u8(s.slagen));
    for (let i = 0; i < nb; i++) v.setUint8(o++, u8((s.kaart || [])[i] || 0));
  }
  return b;
}

export function leesGolf(b) {
  if (!(b instanceof Uint8Array) || b.length < KOP + 1) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (v.getUint8(0) !== GOLF_V) return null;   // een nieuwere versie: overslaan
  const fase = FASEN[v.getUint8(1)], baan = v.getUint8(2), nb = v.getUint8(3);
  if (!fase || nb < 1 || nb > MAX_BANEN || baan > nb) return null;
  const n = v.getUint8(11);
  if (n < 1 || n > MAX_GOLFSPELERS || b.length !== KOP + nb + n * (3 + nb)) return null;
  let o = 12;
  const fl = () => { const x = v.getFloat32(o); o += 4; return x; };
  const bal = { x: fl(), y: fl(), h: 0 }; bal.h = v.getInt16(o) / 100; o += 2;
  const lie = { x: fl(), y: fl() }, cup = { x: fl(), y: fl() };
  if (![bal.x, bal.y, bal.h, lie.x, lie.y, cup.x, cup.y].every(Number.isFinite)) return null;
  const pars = []; for (let i = 0; i < nb; i++) pars.push(v.getUint8(o++));
  const spelers = [];
  for (let k = 0; k < n; k++) {
    const slot = v.getUint8(o++), klaar = !!(v.getUint8(o++) & 1), slagen = v.getUint8(o++), kaart = [];
    for (let i = 0; i < nb; i++) kaart.push(v.getUint8(o++));
    spelers.push({ slot, klaar, slagen, kaart });
  }
  const aan = v.getUint8(5);
  return {
    fase, baan, banen: nb, par: v.getUint8(4), aanSlot: aan === 255 ? -1 : aan, putt: !!(v.getUint8(6) & 1),
    kracht: v.getUint8(7) / 255, mark: v.getUint8(8) / 255, yaw: v.getInt16(9) / 10000, bal, lie, cup, pars, spelers,
  };
}

// Scorekaart van een speler uit de kaart van de stand: de cellen zoals golfhud.js scoreCel ze vraagt ({ done, strokes, par, n })
export const kaartRijen = (st, s) => s.kaart.map((x, i) => ({ n: i + 1, par: st.pars[i], strokes: x, done: x > 0 }));
export const relatief = (st, s) => s.kaart.reduce((a, x, i) => a + (x > 0 ? x - st.pars[i] : 0), 0);

// Wat een gast nu van de host weet: de laatste golfstand uit de misc-stukjes (coopextra.js), of null als er geen ronde loopt of het bericht te oud is.
// Het gelezen resultaat blijft aan het stukje hangen, zodat het niet elk beeld opnieuw wordt gelezen.
export function golfStandVan(world) {
  const e = world && world.coopExtra, m = e && e.misc && e.misc.get(MISC_GOLF);
  if (!m || !(world.time - e.at < 3) || !(world.time - m.at < 4)) return null;
  if (m.golf === undefined) m.golf = leesGolf(m.data);
  return m.golf;
}
