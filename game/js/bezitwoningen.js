// Het woningbord in het Bezit-scherm (#1409, golf 10): de laag tussen het Te koop-tabblad (bezitui.js) en de pure woningmarkt (woningaanbod.js, woningmarkt.js,
// woningbord.js). Puur: geen DOM, geen wereld, geen opslag; de aanroeper levert de rijen, de wijkzoeker, de markt en het geld van de SPELER ZELF en krijgt de
// nieuwe markt, het nieuwe geld en een melding terug (scripts/bezitwoningen_test.mjs).
// Samen spelen: iedere speler ziet hetzelfde aanbod (alles volgt uit de id) maar koopt en huurt met zijn eigen geld en in zijn eigen markt; geen hostrecht.
import { bordRond, isWoning } from './woningaanbod.js';
import { bordHtml, redenTekst } from './woningbord.js';
import { huur, koop, zegOp, verhuis, verkoop, readMarkt } from './woningmarkt.js';
import { euro } from './geldtekst.js';

// De markeringen voor de woningen van deze speler, op de plek die het contract onthoudt. Alleen eigen contracten; het aanbod van anderen krijgt geen paal.
export function woningMarkers(st) {
  const s = readMarkt(st), uit = [];
  for (const modus of ['huur', 'koop']) {
    for (const k of Object.keys(s[modus])) {
      const row = s[modus][k];
      if (!Number.isFinite(row.x) || !Number.isFinite(row.y)) continue;   // een contract uit een oude save zonder plek krijgt geen paal
      uit.push({ id: k, x: row.x, y: row.y, h: 6, label: s.woon === k ? 'Hoofdwoning' : modus === 'huur' ? 'Huurwoning' : 'Jouw woning', sub: modus === 'huur' ? 'Huur per speldag' : 'Gekocht' });
    }
  }
  return uit;
}
// Een getal dat verandert als de contracten of de hoofdwoning veranderen (voor bezitVersion, zodat de palen opnieuw gepland worden).
export function woningVersie(st) {
  const s = readMarkt(st);
  let v = 0;
  for (const k of [...Object.keys(s.huur), ...Object.keys(s.koop)]) v = (v * 31 + k.length * 7 + Number(k.charCodeAt(k.length - 1))) | 0;
  return (v + (s.woon ? 131 : 0) + Object.keys(s.huur).length * 3) | 0;
}

// De pandindex van Bezit bevat GEEN gewone woningen (scripts/world/bezit_index.mjs: RESIDENTIAL valt weg), dus de rijen van het bord komen uit de kaart zelf:
// map.buildingsNear(x, y, r) geeft de gebouwen met { osm, type, pts, h }. Hier worden het woonpanden met een echte OSM-id als rij { osm, x, y, m2, type, h }.
const ringM2 = (pts) => { let a = 0; for (let i = 0, n = pts.length; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };
export function kaartRijen(map, x, y, r = 900, max = 400) {
  if (!map || typeof map.buildingsNear !== 'function') return [];
  const gezien = new Set(), uit = [];
  for (const b of map.buildingsNear(x, y, r) || []) {
    if (!b || !Number.isSafeInteger(b.osm) || b.osm <= 0 || !isWoning(b.type) || !Array.isArray(b.pts) || b.pts.length < 3 || gezien.has(b.osm)) continue;
    let sx = 0, sy = 0, k = 0;
    for (const p of b.pts) { if (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) { sx += p[0]; sy += p[1]; k++; } }
    if (k < 3) continue;
    gezien.add(b.osm);
    uit.push({ osm: b.osm, x: sx / k, y: sy / k, m2: Math.round(ringM2(b.pts)), type: b.type, h: Number.isFinite(b.h) ? b.h : 6 });
  }
  return uit.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y) || a.osm - b.osm).slice(0, max);
}

export const BORD_STRAAL = 800;   // meter rond de speler
export const BORD_MAX = 12;

export const bordAanbod = (rows, x, y, wijkVan) => bordRond(rows, x, y, { straal: BORD_STRAAL, max: BORD_MAX, wijkVan });

// De sectie voor onder de lijst Te koop: kop plus het bord.
export function woningenSectie({ rows = [], x = 0, y = 0, wijkVan = () => '', st = null, money = 0, sel = null } = {}) {
  const aanbod = bordAanbod(rows, x, y, wijkVan);
  return `<section class="bz-woningen" data-bz-woningen="1"><h4 class="ds-z-tussenkop"><span>Woningen te koop of te huur</span></h4>${bordHtml({ aanbod, sel, st: readMarkt(st), money })}</section>`;
}

// Eén knop van het bord. d: { wb: 'kies'|'koop'|'huur'|'zegop'|'verhuis', id }. ctx: { rows, x, y, wijkVan, st, money, dag }.
// Geeft { ok, state, money, text, sel }; bij kies verandert alleen sel. Het aanbod wordt opnieuw uit de rij berekend, nooit uit de knop.
export function woningActie(d, ctx = {}) {
  const st = readMarkt(ctx.st), money = Number.isFinite(ctx.money) ? ctx.money : 0, dag = ctx.dag || 0;
  const id = String(d && d.id);
  const res = (r, text) => ({ ok: !!r.ok, state: r.state || st, money: Number.isFinite(r.money) ? r.money : money, text, sel: id });
  if (!d || d.wb === 'kies') return { ok: true, state: st, money, text: '', sel: id };
  if (d.wb === 'verkoop') { const r = verkoop(st, id, money); return res(r, r.ok ? `Verkocht voor ${euro(r.opbrengst)}.` : redenTekst('niet-van-jou')); }
  const o = bordAanbod(ctx.rows, ctx.x, ctx.y, ctx.wijkVan).find((a) => String(a.id) === id);
  if (d.wb === 'huur' || d.wb === 'koop') {
    const r = (d.wb === 'huur' ? huur : koop)(st, o, money, dag);
    return res(r, r.ok ? (d.wb === 'huur' ? `Je huurt ${o.naam}: ${euro(o.huurPerDag)} per dag, de eerste dag is betaald.` : `Je kocht ${o.naam} voor ${euro(o.prijs)}.`) : redenTekst(r.reden));
  }
  if (d.wb === 'zegop') { const r = zegOp(st, id); return res(r, r.ok ? 'Huur opgezegd, zonder boete.' : redenTekst(r.reden)); }
  if (d.wb === 'verhuis') { const r = verhuis(st, id); return res(r, r.ok ? 'Dit is nu je hoofdwoning.' : 'Dat lukt nu niet.'); }
  return { ok: false, state: st, money, text: '', sel: id };
}
