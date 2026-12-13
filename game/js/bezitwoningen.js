// Het woningbord in het Bezit-scherm (#1409, golf 10): de laag tussen het Te koop-tabblad (bezitui.js) en de pure woningmarkt (woningaanbod.js, woningmarkt.js,
// woningbord.js). Puur: geen DOM, geen wereld, geen opslag; de aanroeper levert de rijen, de wijkzoeker, de markt en het geld van de SPELER ZELF en krijgt de
// nieuwe markt, het nieuwe geld en een melding terug (scripts/bezitwoningen_test.mjs).
// Samen spelen: iedere speler ziet hetzelfde aanbod (alles volgt uit de id) maar koopt en huurt met zijn eigen geld en in zijn eigen markt; geen hostrecht.
import { bordRond } from './woningaanbod.js';
import { bordHtml, redenTekst } from './woningbord.js';
import { huur, koop, zegOp, verhuis, readMarkt } from './woningmarkt.js';
import { euro } from './geldtekst.js';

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
