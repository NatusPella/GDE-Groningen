// Het woningbord in het Bezit-scherm (#1409, golf 10): de laag tussen het Te koop-tabblad (bezitui.js) en de pure woningmarkt (woningaanbod.js, woningmarkt.js,
// woningbord.js). Puur: geen DOM, geen wereld, geen opslag; de aanroeper levert de rijen, de wijkzoeker, de markt en het geld van de SPELER ZELF en krijgt de
// nieuwe markt, het nieuwe geld en een melding terug (scripts/bezitwoningen_test.mjs).
// Samen spelen: iedere speler ziet hetzelfde aanbod (alles volgt uit de id) maar koopt en huurt met zijn eigen geld en in zijn eigen markt; geen hostrecht.
import { bordRond } from './woningaanbod.js';
import { bordHtml, redenTekst } from './woningbord.js';
import { huur, koop, zegOp, verhuis, readMarkt } from './woningmarkt.js';
import { euro } from './geldtekst.js';

// De markeringen voor de woningen van deze speler: byId(id) geeft de pandrij { x, y, h } of niets. Alleen eigen contracten; het aanbod van anderen krijgt geen paal.
export function woningMarkers(st, byId) {
  const s = readMarkt(st), uit = [];
  for (const modus of ['huur', 'koop']) {
    for (const k of Object.keys(s[modus])) {
      const row = typeof byId === 'function' ? byId(Number.isSafeInteger(Number(k)) ? Number(k) : k) : null;
      if (!row || !Number.isFinite(row.x) || !Number.isFinite(row.y)) continue;
      uit.push({ id: k, x: row.x, y: row.y, h: row.h, label: s.woon === k ? 'Hoofdwoning' : modus === 'huur' ? 'Huurwoning' : 'Jouw woning', sub: modus === 'huur' ? 'Huur per speldag' : 'Gekocht' });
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
  const o = bordAanbod(ctx.rows, ctx.x, ctx.y, ctx.wijkVan).find((a) => String(a.id) === id);
  if (d.wb === 'huur' || d.wb === 'koop') {
    const r = (d.wb === 'huur' ? huur : koop)(st, o, money, dag);
    return res(r, r.ok ? (d.wb === 'huur' ? `Je huurt ${o.naam}: ${euro(o.huurPerDag)} per dag, de eerste dag is betaald.` : `Je kocht ${o.naam} voor ${euro(o.prijs)}.`) : redenTekst(r.reden));
  }
  if (d.wb === 'zegop') { const r = zegOp(st, id); return res(r, r.ok ? 'Huur opgezegd, zonder boete.' : redenTekst(r.reden)); }
  if (d.wb === 'verhuis') { const r = verhuis(st, id); return res(r, r.ok ? 'Dit is nu je hoofdwoning.' : 'Dat lukt nu niet.'); }
  return { ok: false, state: st, money, text: '', sel: id };
}
