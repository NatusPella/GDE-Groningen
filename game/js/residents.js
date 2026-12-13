// Vaste bewoners met een eigen dag (#1314, epic Levende stad): 72 mensen met een naam, een huis, een werkplek en een eigen
// ritme per dag van de week. Waar een anonieme wandelaar kiest uit het dagritme van de stad (dailyrhythm.js), volgt een bewoner
// zijn eigen rooster: 's ochtends van huis naar werk, tussen de middag naar een lunchplek bij werk, 's avonds naar zijn stamcafe
// of het park, 's nachts thuis. Je kunt iemand dus een hele dag volgen en elke dag klopt het weer.
//
// Puur en deterministisch: geen Math.random, geen klok, geen DOM. Het rooster volgt uit het zaad van het huis en de bewoner
// (alleen id en de plekken uit de wereld), dus een gast en de host bouwen dezelfde bewoners. pedroutes.js laat een wandelaar
// die onderweg is naar de plek van een bewoner diens identiteit overnemen (claimResident), en daarna kiest die wandelaar zijn
// bestemmingen uit het rooster (residentDest). Zonder passende wandelaar bestaat een bewoner alleen als rooster.
//
// Samen spelen: van de wereld (de host simuleert de wandelaars; een gast ziet ze via de snapshot). Het rooster is data uit de
// kalenderdag (weekdag) en de klok, dus gelijk bij host en gast. Zie docs/COOP-GAST.md, "Levende stad".

import { KENNEN_VAST, KENNEN_GOED } from './bekenden.js';
export const RESIDENT_COUNT = 72;
export const DAY_START = 6;   // een "rooster-dag" loopt van 06.00 tot 06.00 de volgende ochtend

// Voornamen: gewone Nederlandse voornamen, zonder achternaam, dus nooit een echt persoon.
const FIRST = ['Gerrit', 'Annelies', 'Wiebe', 'Hilda', 'Roelof', 'Marijke', 'Jelmer', 'Fenna', 'Sietse', 'Roos', 'Ate', 'Lieke', 'Harm', 'Tineke', 'Klaas', 'Nienke', 'Auke', 'Geertje', 'Bote', 'Iris',
  'Menno', 'Ellen', 'Douwe', 'Sanne', 'Rienk', 'Janna', 'Jurre', 'Wilma', 'Egbert', 'Hanneke', 'Siebren', 'Femke', 'Tjeerd', 'Anita', 'Remco', 'Yara', 'Evert', 'Mirjam', 'Ruud', 'Noor'];

// Soorten bewoners: werkplek, werkuren op een werkdag (null = geen), zaterdag, wat hij 's avonds doet.
// stam: waar hij 's avonds naartoe gaat (horeca of park); uit: gaat hij uit in het weekend (donderdag tot zaterdag)?
export const ARCHETYPES = {
  kantoor:    { weight: 22, work: 'werk',   shift: [8.5, 17.25], sat: null,          stam: 'horeca', uit: 0.3, label: 'kantoormedewerker' },
  winkel:     { weight: 16, work: 'winkel', shift: [9, 18],      sat: [9, 17],       stam: 'horeca', uit: 0.3, label: 'winkelmedewerker' },
  student:    { weight: 16, work: 'school', shift: [9.25, 16.5], sat: null,          stam: 'horeca', uit: 0.8, label: 'student' },
  horeca:     { weight: 12, work: 'horeca', shift: [15.5, 23.5], sat: [14, 24],       stam: 'park',   uit: 0.1, label: 'horecamedewerker' },
  zorg:       { weight: 10, work: 'werk',   shift: [7, 15.5],    sat: [7, 15.5],     stam: 'park',   uit: 0.1, label: 'zorgmedewerker' },
  gepensioneerd: { weight: 14, work: null,  shift: null,         sat: null,          stam: 'park',   uit: 0,   label: 'gepensioneerde' },
  nachtwerker:{ weight: 10, work: 'werk',   shift: [21, 29],      sat: null,          stam: 'park',   uit: 0,   label: 'nachtwerker' },
};
export const ARCHETYPE_IDS = Object.keys(ARCHETYPES);

// Een kleine, vaste toevalsgenerator per bewoner (mulberry32): zelfde invoer, zelfde rij.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const keyOf = (p) => `${Math.round(p.x * 10)},${Math.round(p.y * 10)}`;

// Een lijst op vaste volgorde (x, y): de wereld levert hem soms in een andere volgorde, het rooster niet.
function sorted(list) {
  const seen = new Set(), out = [];
  for (const p of list || []) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const k = keyOf(p);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ x: p.x, y: p.y });
  }
  return out.sort((a, b) => a.x - b.x || a.y - b.y);
}

// Het dichtstbijzijnde punt van een lijst binnen [min, max] meter van een plek, of null. skip: uit te sluiten plek.
function nearest(list, from, min, max, r = null, skip = null) {
  const cand = [];
  for (const p of list) {
    if (skip && p.x === skip.x && p.y === skip.y) continue;
    const d = dist(p, from);
    if (d >= min && d <= max) cand.push([d, p]);
  }
  if (!cand.length) return null;
  cand.sort((a, b) => a[0] - b[0] || a[1].x - b[1].x);
  // een van de drie dichtstbijzijnde (vast per bewoner), niet altijd de allereerste
  const n = Math.min(3, cand.length);
  return cand[r ? Math.floor(r() * n) : 0][1];
}

// pool: { huis, werk, winkel, horeca, park, school, station, uitgaan } met { x, y } per plek (pedroutes.js destPool).
// -> lijst bewoners; leeg als er geen huizen of geen werkplekken zijn.
export function buildRoster(pool, count = RESIDENT_COUNT, seed = 1) {
  const P = {};
  for (const k of ['huis', 'werk', 'winkel', 'horeca', 'park', 'school', 'station', 'uitgaan']) P[k] = sorted(pool && pool[k]);
  const homes = P.huis.length ? P.huis : sorted([...(P.winkel || []), ...(P.horeca || [])]);
  const workAll = [...P.werk, ...P.winkel];
  if (!homes.length || !workAll.length) return [];
  const total = ARCHETYPE_IDS.reduce((s, id) => s + ARCHETYPES[id].weight, 0);
  const out = [];
  for (let i = 0; i < count; i++) {
    const r = rng(hashStr(`bewoner#${seed}#${i}`));
    let pick = r() * total, arche = ARCHETYPE_IDS[0];
    for (const id of ARCHETYPE_IDS) { pick -= ARCHETYPES[id].weight; if (pick < 0) { arche = id; break; } }
    const A = ARCHETYPES[arche];
    const h = homes[Math.floor(r() * homes.length)];
    // een vaste plek in de buurt van het huispunt (een eigen voordeur), tot 35 m verderop
    const ha = r() * Math.PI * 2, hr = 6 + r() * 29;
    const home = { x: h.x + Math.cos(ha) * hr, y: h.y + Math.sin(ha) * hr };
    const workList = A.work === 'school' ? (P.school.length ? P.school : P.werk) : A.work === 'winkel' ? P.winkel : A.work === 'horeca' ? P.horeca : P.werk;
    const work = A.work ? (nearest(workList, home, 120, 650, r) || nearest(workList, home, 0, 1500, r) || workList[Math.floor(r() * workList.length)] || null) : null;
    const around = work || home;
    const lunch = nearest(P.horeca.length ? P.horeca : P.winkel, around, 30, 320, r) || nearest(P.winkel, around, 0, 600, r);
    const shop = nearest(P.winkel, home, 20, 500, r) || nearest(P.winkel, home, 0, 1500, r);
    const stam = A.stam === 'park' ? (nearest(P.park, home, 40, 900, r) || nearest(P.horeca, home, 30, 900, r)) : (nearest(P.horeca, home, 40, 900, r) || nearest(P.park, home, 40, 900, r));
    const out2 = P.uitgaan.length ? nearest(P.uitgaan, home, 0, 3000, r) : null;
    out.push({
      id: i, name: FIRST[Math.floor(r() * FIRST.length)], arche, label: A.label,
      home, work, lunch: lunch || null, shop: shop || null, stam: stam || null, uitgaan: out2 || null,
      goesOut: r() < A.uit, restDay: Math.floor(r() * 7), early: (r() - 0.5) * 0.9,   // eigen vrije dag en +- 27 min verschil in begintijd
      lunchHour: 12 + r() * 1.2, errandDay: Math.floor(r() * 7),
    });
  }
  return out;
}

// Maakt van de blokken een aaneengesloten dag van 06.00 tot 30.00: een ontbrekend blok (een bewoner zonder stamcafe) wordt het
// vorige blok verlengd, een overlap wordt afgeknipt.
function seal(blocks, home) {
  const out = [];
  for (const b of blocks) {
    const prev = out[out.length - 1];
    if (!prev) { if (b.from > DAY_START) out.push({ from: DAY_START, to: b.from, kind: 'huis', place: home }); out.push({ ...b, from: Math.max(b.from, DAY_START) }); continue; }
    if (b.from > prev.to) prev.to = b.from;
    const from = Math.max(b.from, prev.to);
    if (b.to > from + 0.01) out.push({ ...b, from });
  }
  if (!out.length) return [{ from: DAY_START, to: 30, kind: 'huis', place: home }];
  out[out.length - 1].to = 30;
  return out;
}

// ---- het rooster per weekdag (0 zondag .. 6 zaterdag) -----------------------------------------------------------------
// Blokken [van, tot, soort, plek], uren op de rooster-dag (06 tot 30). Zonder gat: elk uur valt in één blok.
const _cache = new WeakMap();
export function residentSchedule(res, weekday) {
  let per = _cache.get(res);
  if (!per) { per = []; _cache.set(res, per); }
  const wd = ((weekday % 7) + 7) % 7;
  if (per[wd]) return per[wd];
  const A = ARCHETYPES[res.arche];
  const blocks = [];
  const add = (from, to, kind, place) => { if (to > from + 0.01 && place) blocks.push({ from, to, kind, place }); };
  const weekend = wd === 0 || wd === 6;
  const work = res.work;
  const free = wd === res.restDay;
  let shift = !work || free ? null : weekend ? (wd === 6 ? A.sat : null) : A.shift;
  if (A.label === 'horecamedewerker' && wd === 1) shift = null;   // maandag dicht
  const night = res.arche === 'nachtwerker';
  const fridayish = wd === 4 || wd === 5 || wd === 6;   // do, vr, za (de avond erna loopt door tot 06.00)
  const e = res.early;
  let t = DAY_START;
  const home = res.home;

  if (night) {
    // slaapt overdag, werkt 's nachts: 21.00 tot 05.00
    if (shift) {
      add(t, 11, 'huis', home);
      add(11, 12.5, 'winkel', res.shop || home);
      add(12.5, 20, 'huis', home);
      add(20, 21 + e * 0.3, 'huis', home);
      add(21 + e * 0.3, 29, A.work, work);
      add(29, 30, 'huis', home);
    } else {
      add(t, 11, 'huis', home); add(11, 13, 'winkel', res.shop || home); add(13, 17, 'huis', home);
      add(17, 19.5, 'park', res.stam || home); add(19.5, 30, 'huis', home);
    }
    return (per[wd] = seal(blocks, home));
  }

  if (shift) {
    const [s0, s1] = shift, s = s0 + e;
    const lunchAt = s0 < 12 && s1 > 14 ? Math.max(s + 2, Math.min(res.lunchHour, s1 - 2)) : null;
    add(t, s - 0.35, 'huis', home);   // 20 minuten eerder weg: het loopje naar werk
    if (lunchAt && res.lunch) {
      add(s - 0.35, lunchAt, A.work, work);
      add(lunchAt, lunchAt + 0.75, 'horeca', res.lunch);
      add(lunchAt + 0.75, s1, A.work, work);
    } else {
      add(s - 0.35, s1, A.work, work);
    }
    const out = s1 + 0.1;
    if (A.work === 'horeca') {
      // na het werk direct naar huis
      add(out, 30, 'huis', home);
    } else if (weekend) {
      add(out, 18.5, 'winkel', res.shop || home);
      add(18.5, 19.5, 'huis', home);
      add(19.5, 23, 'horeca', res.stam || home);
      add(23, 30, 'huis', home);
    } else {
      // woon-werk: soms een boodschap (eigen dag), soms direct naar huis; 's avonds stamcafe of park
      const errand = wd === res.errandDay && res.shop;
      let u = out;
      if (errand) { add(u, u + 0.7, 'winkel', res.shop); u += 0.7; }
      add(u, 19, 'huis', home);
      const evening = (A.stam === 'horeca' && wd !== 1 && wd !== 2) || (fridayish && res.goesOut);
      if (fridayish && res.goesOut && res.uitgaan) {
        add(19, 20.5, 'horeca', res.stam || home);
        add(20.5, 28.5, 'uitgaan', res.uitgaan);
        add(28.5, 30, 'huis', home);
      } else if (evening && res.stam) {
        add(19, 21.75, A.stam === 'park' ? 'park' : 'horeca', res.stam);
        add(21.75, 30, 'huis', home);
      } else {
        add(19, 30, 'huis', home);
      }
    }
    return (per[wd] = seal(blocks, home));
  }

  // vrije dag (weekend, rustdag, gepensioneerd): later op, boodschap, park, terras, uitgaan
  add(t, 9.5 + e, 'huis', home);
  add(9.5 + e, 11.2, 'winkel', res.shop || home);
  add(11.2, 12.5, 'park', res.stam && A.stam === 'park' ? res.stam : (res.lunch || home));
  add(12.5, 14, 'horeca', res.lunch || res.stam || home);
  add(14, 16.5, A.label === 'gepensioneerde' ? 'park' : 'winkel', A.label === 'gepensioneerde' ? (res.stam || home) : (res.shop || home));
  add(16.5, 18.5, 'huis', home);
  if (fridayish && res.goesOut && res.uitgaan) {
    add(18.5, 20, 'horeca', res.stam || home);
    add(20, 28.5, 'uitgaan', res.uitgaan);
    add(28.5, 30, 'huis', home);
  } else if (res.stam && (weekend || A.label === 'gepensioneerde' || wd === res.restDay)) {
    add(18.5, 21.5, A.stam === 'park' ? 'park' : 'horeca', res.stam);
    add(21.5, 30, 'huis', home);
  } else {
    add(18.5, 30, 'huis', home);
  }
  return (per[wd] = seal(blocks, home));
}

// Het blok waar een bewoner nu in zit. hour 0..24 (klok), weekday 0..6 van de kalenderdag. Na middernacht hoort de nacht nog
// bij de rooster-dag ervoor (zoals dailyrhythm.js effectiveWeekday).
export function residentBlock(res, hour, weekday) {
  let h = Number.isFinite(hour) ? ((hour % 24) + 24) % 24 : 12;
  let wd = Number.isInteger(weekday) ? ((weekday % 7) + 7) % 7 : 3;
  if (h < DAY_START) { h += 24; wd = (wd + 6) % 7; }
  const blocks = residentSchedule(res, wd);
  for (let i = 0; i < blocks.length; i++) if (h >= blocks[i].from && h < blocks[i].to) return blocks[i];
  return blocks.length ? blocks[blocks.length - 1] : null;
}

// Waar hij nu hoort te zijn: { x, y, kind } of null.
export function residentDest(res, hour, weekday) {
  const b = residentBlock(res, hour, weekday);
  return b ? { x: b.place.x, y: b.place.y, kind: b.kind } : null;
}

// Beschrijving voor de test en de beeldpagina: "08.40 werk, 12.30 horeca ...".
export function describeDay(res, weekday) {
  return residentSchedule(res, weekday).map((b) => `${String(Math.floor(b.from % 24)).padStart(2, '0')}.${String(Math.round((b.from % 1) * 60)).padStart(2, '0')} ${b.kind}`).join(', ');
}

// ---- een vast gezicht en een naam in de groet (golf4-g2, audit3 pakket A) ---------------------------------------------------
// Een bewoner ziet er altijd hetzelfde uit: zaad, shirtkleur en huidskleur komen uit zijn id en naam, niet uit de wandelaar die hem
// toevallig speelt. De wandelaar neemt ze over bij het claimen (pedroutes.js applyResidentLook); de gast krijgt het zaad via de
// snapshot (coopextra.js uiterlijk.zaad) en bouwt dezelfde mens. Puur: geen toeval, geen klok.
export function residentLook(res) {
  const h = hashStr('uiterlijk#' + (res ? res.id : 0) + '#' + (res ? res.name : ''));
  const h2 = hashStr('kleur#' + (res ? res.id : 0) + '#' + (res ? res.name : ''));
  return { seed: (h % 100000) / 100, clothing: h2 % 4096, skin: (h2 >>> 12) % 4096 };
}
const WORK_PHRASE = {
  kantoor: 'Ik zit op kantoor.', winkel: 'Ik werk in de winkel.', student: 'Ik studeer hier.', horeca: 'Ik werk in de horeca.',
  zorg: 'Ik werk in de zorg.', gepensioneerd: 'Ik geniet van mijn pensioen.', nachtwerker: "Ik werk 's nachts.",
};
export { KENNEN_VAST, KENNEN_GOED };   // zoveel dagen ontmoet: dan ken je elkaar, dan ben je goede bekenden (bekenden.js)
// Wat een bewoner zegt als hij je groet. gezien = hoe vaak deze speler hem eerder tegenkwam (bekenden.js), naam = de naam van de speler.
// Onbekend: zijn eigen naam en wat hij doet. Bekend: jouw naam. Goede bekende: een zin die laat merken dat hij je mist of kent.
export function residentGreeting(res, speler, gezien = 0, roll = 0) {
  if (!res || !res.name) return null;
  const naam = speler ? String(speler) : '';
  if (gezien >= KENNEN_GOED && naam) return [`Daar is ${naam} weer!`, `Moi ${naam}! Lang niet gezien?`, `${naam}! Alles goed?`][Math.floor(Math.max(0, Math.min(0.999, roll)) * 3)];
  if (gezien >= KENNEN_VAST && naam) return `Moi ${naam}!`;
  return `Moi! ${res.name} hier. ${WORK_PHRASE[res.arche] || ''}`.trim();
}

// ---- wandelaars nemen een bewoner over ---------------------------------------------------------------------------------
// Een wandelaar die vlak bij een bewoner loopt die nu onderweg hoort te zijn (zijn blok-plek ligt 40 tot 500 m verderop), wordt
// die bewoner. Een bewoner heeft hooguit één wandelaar tegelijk: claimed (wereldtijd laatst gezien) vervalt na CLAIM_TTL.
export const CLAIM_TTL = 6;
const CLAIM_MIN = 40, CLAIM_MAX = 500;
export function claimResident(roster, ped, hour, weekday, worldTime, rollFn = null) {
  if (!roster || !roster.length) return null;
  let best = null, bestD = Infinity;
  for (let i = 0; i < roster.length; i++) {
    const res = roster[i];
    if (res.seenT !== undefined && worldTime - res.seenT < CLAIM_TTL) continue;   // al bezet
    const d0 = residentDest(res, hour, weekday);
    if (!d0) continue;
    const d = Math.hypot(d0.x - ped.x, d0.y - ped.y);
    if (d < CLAIM_MIN || d > CLAIM_MAX) continue;
    // de bewoner moet ook echt in de buurt zijn: zijn vorige plek (het blok ervoor) ligt dichter bij de wandelaar dan 600 m
    const prev = residentDest(res, hour - 0.5, weekday);
    const dp = prev ? Math.hypot(prev.x - ped.x, prev.y - ped.y) : d;
    const score = Math.min(d, dp) + (rollFn ? rollFn() * 30 : 0);
    if (score < bestD) { bestD = score; best = res; }
  }
  if (!best) return null;
  best.seenT = worldTime;
  ped.resId = best.id;
  return best;
}
export function touchResident(roster, ped, worldTime) {
  if (ped.resId === undefined || ped.resId === null) return;
  const res = roster && roster[ped.resId];
  if (res) res.seenT = worldTime;
}
export function releaseResident(roster, ped) {
  const res = roster && ped.resId !== undefined && ped.resId !== null ? roster[ped.resId] : null;
  if (res) res.seenT = undefined;
  ped.resId = null;
}
