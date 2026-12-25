// Bedrijven (ontwerp docs/ontwerp/BEZIT-UI-24-11.md, onderdeel d): links je panden (naam, soort, per dag), rechts het detail met de beste volgende stap
// (renoveren als het onderhoud zakt), omzet en kosten als bon met schattingen, onderhoud als balk en waarde en verkoop. Wat te koop is staat op Te koop.
// Klanten (#1102): de dag rekent al uit hoeveel klanten de omzet waard is (business.stepDay, hoogstens 6 in beeld, zoals in het pand); dat staat hier met de klantenpot van de plaats,
// de verzadiging en het personeel, als schatting. De tevredenheid (businesssatisfaction.js, score 0 tot 100 met trend en redenen) is wat de winkel echt bijhoudt. Puur (scripts/bezitbedrijven_test.mjs).
// De knoppen met een bevestiging (renoveren, verkopen) komen kant en klaar van bezitui.js (renoHtml, verkoopHtml). Samen spelen: eigen bezit (#429).

import { icoon } from './icons.js';
import { euro } from './geldtekst.js';
import * as BZ from './business.js';
import { eigenPandPerDag, simDag } from './bezitrendement.js';
import { sellValue } from './bezitprijs.js';
import { escapeHtml as esc } from './htmlescape.js';
import { dots } from './dsvisual.js';

const staffDots = (have, need) => dots(need > 0 ? Math.min(10, Math.round((have / need) * 10)) : 0, 10, { label: 'Personeel tegenover wat nodig is' });
const upkeep = (q) => (q < 50 ? 'slecht' : q < 80 ? 'matig' : 'goed');
import { overview as tevredenOverzicht } from './businesssatisfaction.js';
import { candidates, wagePerDay, staffNeed, staffCapacity, staffWages, MAX_VISIBLE_CUSTOMERS } from './businessstaff.js';

const IC = (n, cls = 'bz-ic') => icoon(n, { cls });
const plus = (n) => (n >= 0 ? '+' : '−') + euro(Math.abs(n));
const SOORT_IC = { woning: 'thuis', bijgebouw: 'gebouw', beheer: 'kerk' };
const tussen = (t, ic) => `<h4 class="ds-z-tussenkop"><span>${esc(t)}</span>${ic ? IC(ic) : ''}</h4>`;
const bon = (regels, totaal) => `<div class="ds-z-bon bz-bon">${regels.map(([k, v, c]) => `<div class="ds-z-bon__regel"><span>${esc(k)}</span><span class="ds-z-bon__stippen"></span><span class="ds-z-bon__bedrag${c ? ` bz-${c}` : ''}">${esc(v)}</span></div>`).join('')}${totaal ? `<div class="ds-z-bon__totaal"><span>${esc(totaal[0])}</span><span class="ds-z-bon__stippen"></span><span class="ds-z-bon__bedrag">${esc(totaal[1])}</span></div>` : ''}</div>`;

export const pandNaam = (m) => `${String(m.kind.type).charAt(0).toUpperCase()}${String(m.kind.type).slice(1)} bij ${m.place}`;

// Omzet en kosten van een pand per speldag als schatting; null bij geen waarde. rentDay: de huur van rentView.
// Winkel en bedrijfsruimte: de echte dag (bezitrendement.simDag, met loon en derving), zodat de bon klopt met wat het dagrapport boekt (S12).
export function pandCijfers(biz, owned = 0, rentDay = null) {
  if (!biz || !(biz.p > 0)) return null;
  if (biz.cls === 'rent') {
    const mf = BZ.maintenanceFactor(biz.q), tax = BZ.taxPerDay(biz.p, owned);
    const omzet = Number.isFinite(rentDay) && rentDay > 0 ? rentDay : Math.round(biz.p * (BZ.RENT_RATES[biz.type] || BZ.RENT_RATES.woning) * mf);
    return { omzet, tax, opex: 0, loon: 0, derving: 0, netto: omzet - tax };
  }
  if (biz.cls !== 'shop' && biz.cls !== 'industry') return null;
  const s = simDag(biz, { owned: Math.max(1, owned | 0) });
  return { omzet: s.revenue, tax: s.tax, opex: s.opex, loon: s.wages, derving: s.waste, netto: s.net };
}

// ---- Beheer (#1102): de knoppen die de dag al gebruikt (business.stepDay), nu ook voor de speler ----
// Eerst zei de dagreden "stel iemand aan" of "iets lager", maar er was geen knop (S12). Per winkel: prijs, voorraad en openingstijd als stapper,
// het personeel met ontslaan, en drie sollicitanten van vandaag met hun loon. Bedrijfsruimte en woningen hebben geen knoppen.
const KNOP_TEKST = {
  pr: (v) => `${Math.round(v * 100)} (markt 100)`,
  st: (v) => `voor ${Math.round(v * 100)} van 100 klanten`,
  hr: (v) => (v > 0 ? `${v} uur, vanaf 08:00` : 'dicht'),
};
const knopStapper = (osm, key, v) => {
  const k = BZ.KNOBS[key];
  return `<div class="bz-knop" data-knop="${key}"><span class="bz-hulp">${esc(k.label)}</span><span class="ds-z-stapper"><button type="button" data-bkk="${key}" data-osm="${osm}" data-dir="-1" aria-label="${esc(k.label)} lager"${v <= k.lo ? ' disabled' : ''}>${IC('pijl_links')}</button>` +
    `<output><b>${esc(KNOP_TEKST[key](v))}</b></output><button type="button" data-bkk="${key}" data-osm="${osm}" data-dir="1" aria-label="${esc(k.label)} hoger"${v >= k.hi ? ' disabled' : ''}>${IC('pijl_rechts')}</button></span></div>`;
};
export const knopStap = (cfg, key, dir) => { const k = BZ.KNOBS[key]; return k ? BZ.setKnob(cfg, key, (cfg[key] ?? k.def) + Math.sign(dir) * k.step) : cfg; };

export function beheerHtml(m, day = 0) {
  const b = m && m.biz;
  if (!b || b.cls !== 'shop') return '';
  const cfg = BZ.normalizeCfg(b.cfg), osm = m.osm;
  const knoppen = ['pr', 'st', 'hr'].map((k) => knopStapper(osm, k, cfg[k])).join('');
  const nodig = staffNeed(b.m2), kracht = staffCapacity(cfg.staff);
  const staf = cfg.staff.length ? cfg.staff.map((s) => `<div class="bd-rij" data-staf="${esc(s.id)}"><span class="bd-naam"><b>${esc(s.name)}</b><span class="bd-feiten"><span>${esc(s.role)}</span><span>vaardigheid ${s.skill}</span><span>${euro(wagePerDay(s.skill, cfg.hr))} per dag</span></span></span>` +
    `<span class="bd-acties"><button type="button" class="ds-z-knop ds-z-knop--secundair" data-bkf="${esc(s.id)}" data-osm="${osm}">Ontslaan</button></span></div>`).join('') : '<p class="bz-hulp">Niemand in dienst: de winkel draait op een kwart.</p>';
  const vol = kracht >= nodig * 1.5;
  const sol = vol ? '<p class="bz-hulp">Genoeg handen: meer mensen leveren niets meer op.</p>' : candidates(osm, day, 3).filter((c) => !cfg.staff.some((s) => s.id === c.id)).map((c) => `<div class="bd-rij" data-kandidaat="${esc(c.id)}"><span class="bd-naam"><b>${esc(c.name)}</b><span class="bd-feiten"><span>vaardigheid ${c.skill}</span><span>${euro(wagePerDay(c.skill, cfg.hr))} per dag</span></span></span>` +
    `<span class="bd-acties"><button type="button" class="ds-z-knop" data-bkh="${esc(c.id)}" data-osm="${osm}">Aannemen</button></span></div>`).join('');
  return `<section class="bz-blok" data-beheer="${osm}">${tussen('Beheer', 'gereedschap')}<div class="bz-knoppen">${knoppen}</div>` +
    `<h4 class="ds-z-tussenkop"><span>Personeel ${staffDots(kracht, nodig)}</span></h4>${staf}<h4 class="ds-z-tussenkop"><span>Sollicitanten van vandaag</span></h4>${sol}</section>`;
}

// ---- Klanten en personeel (#1102): wat de omzet verklaart ----
// Een winkel van een gemiddelde dag (stepDay zonder event): klanten in beeld, de klantenpot (woningen in de plaats), de verzadiging en het personeel. null bij geen winkel.
export function klantenCijfers(m, day = 0, owned = 1) {
  const b = m && m.biz;
  if (!b || b.cls !== 'shop') return null;
  const cfg = BZ.normalizeCfg(b.cfg), houses = m.houses > 0 ? m.houses : 1500;
  const rep = BZ.stepDay(b, { day, town: { id: m.place, name: m.place, houses }, sameType: m.sameType | 0, owned: Math.max(1, owned | 0), event: {} }).report;
  const f = rep.factors || {};
  return {
    open: !!rep.open, klanten: Math.min(MAX_VISIBLE_CUSTOMERS, rep.customers | 0), max: MAX_VISIBLE_CUSTOMERS, houses,
    verzadiging: Number.isFinite(f.verzadiging) ? f.verzadiging : 1, anderen: m.sameType | 0,
    tevreden: tevredenOverzicht(cfg.tv, (rep.satisfaction && rep.satisfaction.scores) || {}),
    mensen: cfg.staff.length, nodig: staffNeed(b.m2), kracht: staffCapacity(cfg.staff), loon: staffWages(cfg.staff, cfg.hr), reden: rep.reason || '',
  };
}
// Alles bij elkaar over je panden: omzet, loon, mensen in dienst en klanten in beeld. Alleen wat de dag werkelijk rekent.
export function bedrijvenTotaal(mine = [], day = 0, owned = 1) {
  const t = { winkels: 0, mensen: 0, loon: 0, klanten: 0 };
  for (const m of mine) { const k = klantenCijfers(m, day, owned); if (!k) continue; t.winkels++; t.mensen += k.mensen; t.loon += k.loon; t.klanten += k.klanten; }
  return t;
}
const TREND_TEKST = { stijgend: 'stijgend', dalend: 'dalend', stabiel: 'stabiel' };
export function tevredenheidHtml(m, day = 0, owned = 1) {
  const k = klantenCijfers(m, day, owned);
  if (!k || !k.tevreden) return '';
  const t = k.tevreden, pct = Math.max(0, Math.min(100, t.score));
  const pijl = t.trend === 'stijgend' ? '↑' : t.trend === 'dalend' ? '↓' : '→';
  const rijen = t.redenen.map((r) => `<div class="bz-reden" data-reden="${esc(r.id)}"><span>${esc(r.label)}</span><span class="ds-z-balk${r.score < 50 ? ' ds-z-balk--laag' : ''}" style="--ds-z-w:${r.score}%"><span class="ds-z-balk__baan"><span class="ds-z-balk__vul"></span></span></span><b>${r.score}%</b></div>`).join('');
  const tips = t.redenen.filter((r) => r.tip).slice(0, 2).map((r) => `<p class="bz-hulp">${esc(r.tip)}</p>`).join('');
  const effect = t.factor === 1 ? 'geen invloed op de omzet' : t.factor > 1 ? 'meer omzet' : 'minder omzet';
  return `<section class="bz-blok" data-tevredenheid="${m.osm}">${tussen('Tevredenheid', 'spelers')}` +
    `<div class="ds-z-balk${pct < 45 ? ' ds-z-balk--laag' : ''}" style="--ds-z-w:${pct}%"><span class="ds-z-balk__baan"><span class="ds-z-balk__vul"></span></span><span class="ds-z-balk__label">${t.score} · ${esc(t.woord)} ${pijl}</span></div>` +
    // trend, redenen en tips achter "Waarom" (progressieve onthulling): het Bedrijven-scherm blijft binnen zijn tekstbudget (boerderij_tekstmassa_test)
    `<details class="bz-meer"><summary>Waarom</summary><p class="bz-hulp">Trend: ${pijl} ${esc(TREND_TEKST[t.trend])} (${effect}).</p>${rijen}${tips}</details></section>`;
}
export function klantenHtml(m, day = 0, owned = 1) {
  const k = klantenCijfers(m, day, owned);
  if (!k) return '';
  const pot = k.anderen > 0 ? `${Math.round(k.verzadiging * 10)} van de 10 klanten uit de pot (je hebt ${k.anderen} ${k.anderen === 1 ? 'andere winkel' : 'andere winkels'} van dit soort in ${m.place})` : 'De hele klantenpot van de plaats';
  return `<section class="bz-blok" data-klanten="${m.osm}">${tussen('Klanten en personeel', 'spelers')}<dl class="bz-feiten">` +
    `<dt>Klanten in beeld</dt><dd>${k.open ? `${k.klanten} van hoogstens ${k.max}` : 'Gesloten: niemand'}</dd>` +
    `<dt>Klantenpot</dt><dd>${esc(pot)}</dd>` +
    `<dt>Personeel</dt><dd>${k.mensen} in dienst ${staffDots(k.kracht, k.nodig)}</dd>` +
    `<dt>Loon</dt><dd>${euro(k.loon)} per dag</dd></dl>${k.reden ? `<p class="bz-hulp">${esc(k.reden)}</p>` : ''}</section>`;
}

export function bedrijvenHtml({ mine = [], sel = null, day = 0, owned = 0, rentView = () => null, renoHtml = () => '', verkoopHtml = () => '', melding = '' }) {
  if (!mine.length) return '';
  const metCijfers = mine.map((m) => { const rv = rentView(m.biz, day); return { m, c: pandCijfers(m.biz, owned, rv && rv.rentDay), rv }; });
  const huidig = metCijfers.find((x) => x.m.osm === sel) || metCijfers[0];
  const totaal = metCijfers.reduce((s, x) => s + (x.c ? x.c.netto : 0), 0);
  const rijen = metCijfers.map((x) => `<div class="bz-rij${x === huidig ? ' bz-rij--sel' : ''}" ${x === huidig ? 'aria-current="true"' : ''}><button type="button" class="bz-rij__knop" data-bk="kies" data-osm="${x.m.osm}"><span class="bz-ikoon">${IC(SOORT_IC[x.m.biz.type] || (x.m.biz.cls === 'shop' ? 'winkel' : 'gebouw'), 'bz-ic bz-ic--l')}</span>` +
    `<span class="bz-rij__tekst"><b>${esc(pandNaam(x.m))}</b><small>${esc(x.m.biz.cls === 'rent' ? (x.rv ? (x.rv.empty ? 'Leeg: huurder gezocht' : 'Verhuurd') : 'Woning') : 'Winkel of bedrijf')} · onderhoud ${upkeep(x.m.biz.q)}</small></span>` +
    `<span class="bz-rij__waarde">${x.c ? `<b class="bz-getal ${x.c.netto >= 0 ? 'bz-plus' : 'bz-min'}">${plus(x.c.netto)}</b><small>per dag (±)</small>` : ''}</span></button></div>`).join('');
  const tot = bedrijvenTotaal(mine, day, owned || 1);
  const totaalRegel = tot.winkels ? `<p class="bz-hulp" data-bedrijventotaal="1">${tot.winkels} ${tot.winkels === 1 ? 'winkel' : 'winkels'} · ${tot.mensen} in dienst (${euro(tot.loon)} loon per dag) · ${tot.klanten} klanten in beeld</p>` : '';
  const links = `<div class="bz-links"><div class="bz-lijst"><div class="bz-lijst__kop"><h4 class="ds-z-tussenkop"><span>Panden · ${mine.length}</span></h4><span class="bz-hulp">${plus(totaal)} per dag (±)</span></div>${totaalRegel}<div class="bz-lijst__rijen ds-scroll" data-onder="1">${rijen}</div></div>` +
    `<button type="button" class="ds-z-knop ds-z-knop--secundair" data-goto-sub="boerderij:tekoop">Panden te koop bekijken</button></div>`;
  const { m, c, rv } = huidig, b = m.biz, kosten = renoHtml(m);
  const heeftReno = BZ.renovationCost(b) > 0;
  const hero = `<section class="bz-hero">${tussen(heeftReno ? 'Beste volgende stap' : 'Dit pand is in orde')}<div class="bz-actie">${heeftReno ? `<span class="bz-hulp">Het onderhoud is ${upkeep(b.q)}: een laag onderhoud drukt wat het pand oplevert.</span>${kosten}` : '<span class="bz-hulp">Niets te doen: het onderhoud is op niveau.</span>'}</div></section>`;
  const cijfers = c ? bon([[b.cls === 'rent' ? 'Huur (±)' : 'Omzet na inkoop (±)', euro(c.omzet)], ['Belasting', `−${euro(c.tax)}`, 'min'], ...(c.opex ? [['Lopende kosten', `−${euro(c.opex)}`, 'min']] : []), ...(c.loon ? [['Loon personeel', `−${euro(c.loon)}`, 'min']] : []), ...(c.derving ? [['Bedorven voorraad', `−${euro(c.derving)}`, 'min']] : [])], ['Netto per dag (±)', plus(c.netto)]) : '<p class="bz-hulp">Geen schatting beschikbaar.</p>';
  const detail = `<div class="bz-detail"><div class="bz-kopregel"><div><h3 class="bz-detail__titel">${esc(pandNaam(m))}</h3><span class="bz-hulp">${Math.round(b.m2)} m2${rv && rv.text ? ` · ${esc(rv.text)}` : ''}</span></div></div>${hero}` +
    `<div class="bz-raster2"><section class="bz-blok">${tussen('Omzet en kosten', 'bon')}${cijfers}</section><section class="bz-blok">${tussen('Onderhoud', 'gereedschap')}<div class="ds-z-balk${b.q < 50 ? ' ds-z-balk--laag' : ''}" style="--ds-z-w:${Math.round(b.q)}%"><span class="ds-z-balk__baan"><span class="ds-z-balk__vul"></span></span><span class="ds-z-balk__label">${Math.round(b.q)}%</span></div></section></div>` +
    `<section class="bz-blok">${tussen('Waarde en verkoop', 'geld')}<dl class="bz-feiten"><dt>Waarde</dt><dd>${euro(b.p)}</dd><dt>Verkoopt voor</dt><dd>${euro(sellValue(b.p))}</dd></dl>${verkoopHtml(m)}</section>${klantenHtml(m, day, owned || 1)}${tevredenheidHtml(m, day, owned || 1)}${beheerHtml(m, day)}${melding ? `<p class="bd-melding" aria-live="polite">${esc(melding)}</p>` : ''}</div>`;
  return `<div class="bz-md bz-md--bedrijven">${links}${detail}</div>`;
}
