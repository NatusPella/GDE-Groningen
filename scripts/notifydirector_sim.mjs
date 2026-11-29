// Bewijs voor de meldingsregie (eigenaarsmelding 29-11: "soms heel veel meldingen na elkaar en dan een hele tijd niks"):
// een gesynthetiseerde speelsessie van 40 minuten (vaste zaad, dus herhaalbaar) met de echte meldingssoorten van de bronnen
// (prestatie, ontdekking, kaartonthulling, voertuig, geld, radio, telefoon, tip, stadsnieuws, missie, gevaar) en de echte blokkades
// (missie, filmscene, gesprek, achtervolging). De sessie gaat door de wachtrij ZONDER en MET de director; we meten wat de speler ziet:
//   - de grootste cluster: hoeveel niet-kritieke meldingen beginnen binnen 10 s;
//   - de langste stilte: de langste tijd zonder niet-kritieke melding terwijl er niets vasthield (open tijd);
//   - hoeveel meldingen er verloren gingen (vervallen) en hoeveel in het logboek staan.
//   node scripts/notifydirector_sim.mjs [--json]
import { createNoticeQueue, KINDS } from '../game/js/notifyqueue.js';
import { createDirector } from '../game/js/notifydirector.js';
import { pathToFileURL } from 'node:url';

const SESSION_S = 2400;
const STEP = 0.25;
const NONCRIT = (k) => !['danger', 'police', 'wanted'].includes(k);

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// De sessie: holds (naam, van, tot) en events (t, kind, text, keep?, prio?)
export function makeSession(seed = 29) {
  const r = rng(seed);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const holds = [];
  const events = [];
  let id = 0;
  const ev = (t, kind, text, extra = {}) => events.push({ t, kind, text: `${text} ${++id}`, ...extra });
  const missions = [200, 700, 1250, 1900];
  for (const m of missions) {
    const len = 200 + Math.floor(r() * 80);
    holds.push({ name: 'mission', from: m, to: m + len });
    // tijdens de missie vuren de bronnen gewoon door (ze wachten in de rij)
    for (let i = 0; i < 4; i++) ev(m + 20 + r() * (len - 40), pick(['sighted', 'phone', 'radio', 'hint', 'achievement']), 'Tijdens de missie', { keep: r() < 0.3 });
    ev(m + len + 0.5, 'money', 'Beloning');
    // de beloningskluit na de missie: prestaties, ontgrendeling, nieuwe buurt, voertuig, nieuws
    for (const k of ['achievement', 'achievement', 'achievement', 'unlock', 'sighted', 'sighted', 'vehicle', 'phone', 'radio']) ev(m + len + 1 + r() * 7, k, 'Na de missie', { keep: k === 'sighted' || k === 'achievement' });
  }
  for (const c of [480, 1500]) { holds.push({ name: 'cutscene', from: c, to: c + 60 }); for (let i = 0; i < 3; i++) ev(c + 5 + r() * 50, pick(['achievement', 'sighted', 'phone']), 'Tijdens de film'); }
  for (const c of [900, 2100]) { holds.push({ name: 'intensity', from: c, to: c + 70 }); for (let i = 0; i < 3; i++) ev(c + 5 + r() * 60, pick(['hint', 'radio', 'tip', 'sighted']), 'Tijdens de achtervolging'); ev(c + 10, 'danger', 'Gevaar'); }
  // vrij rondrijden: gemiddeld om de 28 s een melding, met drie ontdek-uitbarstingen (nieuw gebied: buurt, streek, gebied, voertuig, nieuws binnen 8 s)
  for (let t = 20; t < SESSION_S; t += 10 + r() * 36) ev(t, pick(['radio', 'phone', 'hint', 'tip', 'achievement', 'sighted', 'discovery', 'money', 'vehicle', 'area']), 'Onderweg', { keep: r() < 0.25 });
  for (const b of [380, 1100, 2000]) for (let i = 0; i < 6; i++) ev(b + r() * 8, pick(['sighted', 'sighted', 'area', 'radio', 'phone', 'achievement']), 'Nieuw gebied', { keep: true });
  events.sort((a, b) => a.t - b.t);
  return { holds, events };
}

export function simulate(session, level /* null = zonder director */) {
  const { holds, events } = session;
  const active = (name, t) => holds.some((h) => h.name === name && t >= h.from && t < h.to);
  let t = 0;
  const held = (ignore = []) => ['mission', 'cutscene', 'intensity'].filter((n) => active(n, t) && !ignore.includes(n));
  const director = level ? createDirector({ levelOf: () => level }) : null;
  const q = createNoticeQueue({ held, director });
  const shown = [];
  let i = 0;
  for (t = 0; t < SESSION_S; t += STEP) {
    q.tick(STEP); // eerst de klok, dan de nieuwe meldingen van deze stap
    while (i < events.length && events[i].t <= t) {
      const e = events[i++];
      q.push(e.kind, { key: e.text, text: e.text, keep: e.keep, prio: e.prio, duration: 4, show: () => shown.push({ t, kind: e.kind, key: e.text }) });
    }
  }
  const non = shown.filter((s) => NONCRIT(s.kind)).map((s) => s.t);
  let cluster = 0;
  for (let a = 0; a < non.length; a++) { let b = a; while (b + 1 < non.length && non[b + 1] - non[a] < 10) b++; cluster = Math.max(cluster, b - a + 1); }
  // open tijd tussen twee meldingen: het stuk dat een blokkade vasthield telt niet als stilte
  const openGap = (t1, t2) => { let g = 0; for (let x = t1; x < t2; x += STEP) { t = x; if (held().length === 0) g += STEP; } return g; };
  let silence = 0;
  const edges = [0, ...non, SESSION_S];
  for (let a = 0; a + 1 < edges.length; a++) silence = Math.max(silence, openGap(edges[a], edges[a + 1]));
  const seen = new Set(shown.map((x) => x.key));
  const lost = {};
  for (const e of events) if (NONCRIT(e.kind) && !seen.has(e.text)) { const c = createDirector().categoryOf({ kind: e.kind, keep: e.keep, prio: e.prio }); lost[c] = (lost[c] || 0) + 1; }
  const st = q.state();
  const gaps = non.slice(1).map((x, k) => x - non[k]);
  return {
    gezien: non.length, cluster10: cluster, stilteOpen: Math.round(silence), verlopen: st.expired + st.capped + st.folded,
    verloren: lost, gemist: director ? director.getLog().length : 0,
    perMinuut: Math.round((non.length / (SESSION_S / 60)) * 10) / 10, langsteTussenpoos: Math.round(Math.max(0, ...gaps)),
    events: events.filter((e) => NONCRIT(e.kind)).length,
  };
}

export function report(seed = 29) {
  const s = makeSession(seed);
  return { voor: simulate(s, null), veel: simulate(s, 'veel'), normaal: simulate(s, 'normaal'), weinig: simulate(s, 'weinig'), belangrijk: simulate(s, 'belangrijk') };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const rep = report();
  if (process.argv.includes('--json')) console.log(JSON.stringify(rep, null, 1));
  else {
    console.log(`sessie van ${SESSION_S / 60} min, ${rep.voor.events} meldingen aangeboden`);
    console.log('niveau       gezien  cluster/10s  stilte(open,s)  niet gezien  per min   niet gezien per categorie');
    for (const [k, v] of Object.entries(rep)) console.log(`${k.padEnd(12)} ${String(v.gezien).padStart(6)} ${String(v.cluster10).padStart(12)} ${String(v.stilteOpen).padStart(15)} ${String(Object.values(v.verloren).reduce((a, b) => a + b, 0)).padStart(11)} ${String(v.perMinuut).padStart(8)}   ${JSON.stringify(v.verloren)}`);
  }
}
