// De openingstijden van OSM (de tag opening_hours) als pure module: parser, controle "open op dag en uur" en de melding bij een dichte deur.
// Geen THREE, geen DOM, geen klok: dag (0 = zondag, zoals calendar.js weekdayOf), uur (0..24) en feestdag komen van de aanroeper.
// Ondersteund (de syntaxis die in Groningen voorkomt): `24/7`, `Mo-Fr 09:00-18:00; Sa 09:00-17:00; Su off`, meerdere bereiken per dag
// (`Mo-Fr 09:00-12:00,13:00-18:00`), dagenlijsten en bereiken die rondlopen (`Fr-Mo`), `off`/`closed`, `open`, `PH off` en `PH 10:00-14:00`,
// regels die elkaar aanvullen met een komma (`Mo-Fr 09:00-18:00, Sa 10:00-16:00`), nachtzaken over middernacht (`18:00-02:00`, `20:00-04:00`),
// `10:00+` (open tot het einde van de dag), `sunrise-sunset` en `sunrise+01:00`, commentaar tussen aanhalingstekens, en maandbereiken
// (`Oct-Mar 10:00-16:00; Apr-Sep 09:00-18:00`). Altijd zomer (constitution 3): een regel met maanden telt alleen als juli erin valt, een regel met
// een datum (`Dec 25 off`) wordt overgeslagen, weekregels (`week 1-53`) en schoolvakanties (SH) idem. Feestdagen (PH) via de spelkalender:
// in de spelmaanden (aug/sep) valt geen nationale feestdag, dus PH_DAYS is leeg en een `PH off` verandert in het spel niets.
// Samen spelen: alles volgt uit de zonnetijd en de dag van de kalender, voor elke speler gelijk; er gaat niets over het net.

export const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']; // index = weekdayOf
const DAY_NL = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export const PH_DAYS = []; // spelkalender: dagen met een nationale feestdag (geen in aug/sep)
export const isPublicHoliday = (n) => PH_DAYS.includes(n);
// de zon in de zomer van Groningen (ruime benadering, zomertijd): opkomst en ondergang in uren
export const SUN = { rise: 5.75, set: 21.5 };

const DAY_RE = /^(mo|tu|we|th|fr|sa|su)\b/i;
const dayIdx = (s) => DAYS.findIndex((d) => d.toLowerCase() === s.slice(0, 2).toLowerCase());

// "09:00" | "9:00" | "9" | "sunrise" | "sunset" | "(sunrise+01:00)" -> uren, of null
function readTime(src, i, sun) {
  const rest = src.slice(i);
  let m = rest.match(/^\(?\s*(sunrise|sunset|dawn|dusk)\s*(?:([+-])\s*(\d{1,2}):(\d{2}))?\s*\)?/i);
  if (m) {
    const base = /rise|dawn/i.test(m[1]) ? sun.rise : sun.set;
    const off = m[2] ? (m[2] === '-' ? -1 : 1) * (Number(m[3]) + Number(m[4]) / 60) : 0;
    return { h: base + off, len: m[0].length };
  }
  m = rest.match(/^(\d{1,2}):(\d{2})/);
  if (m) {
    const h = Number(m[1]) + Number(m[2]) / 60;
    if (Number(m[1]) > 48 || Number(m[2]) > 59) return null;
    return { h, len: m[0].length };
  }
  m = rest.match(/^(\d{1,2})(?![\d:])/);
  if (m && Number(m[1]) <= 24) return { h: Number(m[1]), len: m[0].length };
  return null;
}

// Eén regel (tussen puntkomma's) in stukken: { days: Set|null, ph, times: [[a,b]]|null (null = niet gezegd), off, skip }
function parseRule(raw, sun) {
  let s = raw.replace(/"[^"]*"/g, ' ').replace(/\s+/g, ' ').trim();
  const out = [];
  if (!s) return out;
  for (let guard = 0; s && guard < 12; guard++) {
    const r = { days: null, ph: false, times: null, off: false, skip: false, open: false };
    // maanden / weken / datums vóór de dagen
    for (;;) {
      const mo = s.match(/^(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)(?:\s+(\d{1,2})(?![\d:]))?(?:\s*-\s*(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)(?:\s+(\d{1,2})(?![\d:]))?)?\s*:?\s*/i);
      if (mo) {
        const a = MONTHS.indexOf(mo[1].toLowerCase()), b = mo[3] ? MONTHS.indexOf(mo[3].toLowerCase()) : a;
        const dated = !!(mo[2] || mo[4]);
        const juli = a <= b ? a <= 6 && 6 <= b : 6 >= a || 6 <= b;
        if (dated || !juli) r.skip = true;
        s = s.slice(mo[0].length).trim();
        if (s.startsWith(',')) s = s.slice(1).trim();
        continue;
      }
      const wk = s.match(/^week\s*[\d,\-/]+\s*:?\s*/i);
      if (wk) { r.skip = true; s = s.slice(wk[0].length).trim(); continue; }
      break;
    }
    if (/^24\/7\b/i.test(s)) { r.days = null; r.times = [[0, 24]]; s = s.slice(4).trim(); out.push(r); if (s.startsWith(',')) s = s.slice(1).trim(); continue; }
    // dagen
    let any = false;
    for (;;) {
      const ph = s.match(/^(PH|SH)\b\s*/i);
      if (ph) { if (/^ph/i.test(ph[1])) r.ph = true; else r.skip = true; any = true; s = s.slice(ph[0].length); }
      else if (DAY_RE.test(s)) {
        const a = dayIdx(s); s = s.slice(2);
        let b = a;
        const nth = s.match(/^\[[^\]]*\]/); // `Su[1]`: de eerste zondag van de maand; die uitzondering negeren we
        if (nth) { r.skip = true; s = s.slice(nth[0].length); }
        const rg = s.match(/^\s*-\s*(mo|tu|we|th|fr|sa|su)\b/i);
        if (rg) { b = dayIdx(rg[1]); s = s.slice(rg[0].length); }
        r.days = r.days || new Set(); any = true;
        for (let d = a; ; d = (d + 1) % 7) { r.days.add(d); if (d === b) break; }
        s = s.replace(/^\s+/, '');
      } else break;
      // een komma vóór nog een dag hoort bij deze regel; een komma vóór een tijd of iets anders niet
      const c = s.match(/^,\s*/);
      if (c && (DAY_RE.test(s.slice(c[0].length)) || /^(PH|SH)\b/i.test(s.slice(c[0].length)))) { s = s.slice(c[0].length); continue; }
      s = s.replace(/^\s+/, '');
      if (DAY_RE.test(s) || /^(PH|SH)\b/i.test(s)) continue; // `PH Mo-Su 11:00-22:00`, `SH Tu-Su 10:00+`
      break;
    }
    void any;
    s = s.trim();
    // tijden of off / closed / open
    const word = s.match(/^(off|closed|open|unknown)\b\s*/i);
    if (word) {
      const w = word[1].toLowerCase();
      if (w === 'off' || w === 'closed') r.off = true; else if (w === 'open') { r.times = [[0, 24]]; r.open = true; } else r.skip = true;
      s = s.slice(word[0].length).trim();
    } else {
      const spans = [];
      for (;;) {
        const t0 = readTime(s, 0, sun);
        if (!t0) break;
        s = s.slice(t0.len).replace(/^\s+/, '');
        let a = t0.h, b;
        if (s.startsWith('+')) { b = 24; s = s.slice(1).replace(/^\s+/, ''); if (a >= 24) a = 0; }
        else if (s.startsWith('-')) {
          s = s.slice(1).replace(/^\s+/, '');
          const t1 = readTime(s, 0, sun);
          if (!t1) return null;
          s = s.slice(t1.len).replace(/^\s+/, '');
          b = t1.h;
          if (s.startsWith('+')) s = s.slice(1).replace(/^\s+/, ''); // "09:00-18:00+" (ongeveer): de eindtijd telt
        } else { // een losse tijd (`Mo 09:00`): een uur lang
          b = a + 1;
        }
        if (b <= a) b += 24; // over middernacht
        spans.push([a, b]);
        const c = s.match(/^,\s*/);
        if (c && readTime(s, c[0].length, sun)) { s = s.slice(c[0].length); continue; }
        break;
      }
      s = s.replace(/^open\b\s*/i, ''); // `09:00-18:00 open`
      if (!spans.length && s && !/^[,;]/.test(s)) return null; // onleesbaar
      r.times = spans.length ? spans : null;
    }
    // een regel zonder dagen, tijden of woord (leeg) niet
    if (s.startsWith(',')) s = s.slice(1).trim(); // vervolg: een volgende, aanvullende regel
    else if (s) return null;
    out.push(r);
  }
  return out;
}

// Parse naar { ok, always, week: [7 x [[a,b]]], ph: [[a,b]]|null, text }. Onleesbaar: { ok: false, reason }.
export function parseOpeningHours(text, { sun = SUN } = {}) {
  if (typeof text !== 'string' || !text.trim()) return { ok: false, reason: 'leeg' };
  const t = text.trim();
  if (/^24\/7$/i.test(t)) return { ok: true, always: true, week: Array.from({ length: 7 }, () => [[0, 24]]), ph: null, text: t };
  const week = Array.from({ length: 7 }, () => []);
  let ph = null;
  let wrote = false;
  for (const part of t.split('||')[0].split(';')) {
    if (!part.trim()) continue;
    // een regel voor een datum of jaar (`2026 Dec 31 off`, `Dec 25-26 12:00-21:30`, `Jan 01 ...`): seizoenen en datums negeren we (altijd zomer)
    if (/^(\d{4}\b|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?![\d:]))/i.test(part.trim())) continue;
    const rules = parseRule(part, sun);
    if (rules === null) return { ok: false, reason: 'onleesbaar: ' + part.trim() };
    let additive = false;
    for (const r of rules) {
      if (r.skip) { additive = true; continue; }
      const days = r.days ? [...r.days] : (r.ph ? [] : [0, 1, 2, 3, 4, 5, 6]);
      const val = r.off ? [] : r.times ? r.times : null;
      if (val === null) { additive = true; continue; } // "Mo-Fr" zonder tijd: niets te doen
      for (const d of days) week[d] = additive && week[d].length && !r.off ? week[d].concat(val) : val.slice();
      if (r.ph) ph = additive && ph && !r.off ? ph.concat(val) : val.slice();
      wrote = true; additive = true; // een volgende regel na de komma vult aan
    }
  }
  if (!wrote) return { ok: false, reason: 'geen tijden' };
  for (let d = 0; d < 7; d++) week[d].sort((x, y) => x[0] - y[0]);
  const always = week.every((w) => w.length === 1 && w[0][0] <= 0 && w[0][1] >= 24) && ph === null;
  return { ok: true, always, week, ph, text: t };
}

// de bereiken van een dag ([[a, b]], b boven 24 = na middernacht)
export function intervalsOn(spec, day, holiday = false) {
  if (!spec || !spec.ok) return [];
  if (holiday && spec.ph) return spec.ph;
  return spec.week[((day % 7) + 7) % 7];
}
// is het open op dag (0 = zondag) om uur (0..24)? holiday / prevHoliday: valt vandaag / gisteren op een feestdag
export function isOpenAt(spec, day, hour, { holiday = false, prevHoliday = false } = {}) {
  if (!spec || !spec.ok) return true;
  if (spec.always) return true;
  const h = ((Number(hour) % 24) + 24) % 24;
  for (const [a, b] of intervalsOn(spec, day, holiday)) if (h >= a && h < Math.min(b, 24)) return true;
  for (const [, b] of intervalsOn(spec, day - 1, prevHoliday)) if (b > 24 && h < b - 24) return true;
  return false;
}

export const hhmm = (x) => { const m = Math.round((((x % 24) + 24) % 24) * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const spansText = (spans) => spans.map(([a, b], i) => `${i ? 'van' : 'van'} ${hhmm(a)} tot ${hhmm(b >= 24 && b % 24 === 0 ? 24 : b)}`.replace('tot 00:00', 'tot 24:00')).join(' en ');

// de eerstvolgende opening vanaf dag/uur: { dayOffset, spans } of null (nooit)
export function nextOpening(spec, day, hour, { holidayOf = () => false } = {}) {
  if (!spec || !spec.ok) return null;
  const h = ((Number(hour) % 24) + 24) % 24;
  for (let off = 0; off < 8; off++) {
    const d = (day + off) % 7;
    const spans = intervalsOn(spec, d, holidayOf(off)).filter(([a, b]) => (off > 0 ? true : a > h));
    if (spans.length) return { dayOffset: off, day: d, spans };
  }
  return null;
}
// "Gesloten. Open van 09:00 tot 21:00." / "Gesloten. Morgen open van ... ." / "Gesloten. Open op zaterdag van ... ." / "Gesloten."
export function closedLine(spec, day, hour, ctx = {}) {
  const nx = nextOpening(spec, day, hour, ctx);
  if (!nx) return 'Gesloten.';
  const t = spansText(nx.spans);
  if (nx.dayOffset === 0) return `Gesloten. Open ${t}.`;
  if (nx.dayOffset === 1) return `Gesloten. Morgen open ${t}.`;
  return `Gesloten. Open op ${DAY_NL[nx.day]} ${t}.`;
}
// "Open van 09:00 tot 18:00" voor de huidige dag (de HUD of een bordje); '' als de dag dicht is
export function todayLine(spec, day, ctx = {}) {
  const spans = intervalsOn(spec, day, !!ctx.holiday);
  if (!spans.length) return '';
  if (spans.length === 1 && spans[0][0] <= 0 && spans[0][1] >= 24) return 'Open: altijd';
  return `Open ${spansText(spans)}`;
}

// de tag van een OSM-element: opening_hours, anders die van de keuken (een restaurant met alleen een keukentijd)
export function openingTagOf(tags = {}) {
  return tags.opening_hours || tags['opening_hours:kitchen'] || null;
}
