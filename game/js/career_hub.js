// Overzicht > Loopbanen (#1393, 29-11): per loopbaan de rang en de volgende stap, de bedrijven van de speler en wat er nu bezig is.
// Eén lijst per groep, kort, met bestaande data (geen nieuwe opslag): het loopbaanprofiel (loopbaan.js), de loopbaankeuzes
// (career_choice_save.js, per speler), het bezit (bezitframe.js frameView), de lopende bijbaan (world.sideJob), de Te doen-lijst en
// de gebieden. buildCareerOverview en careerOverviewHtml zijn puur (scripts/career_hub_test.mjs); todoui.js voert de live data in.
// Samen spelen: alles is per speler (eigen loopbaanprofiel, eigen keuzes, eigen bezit); een gast ziet en kiest voor zichzelf.

import { icoon } from './icons.js';
import { escapeHtml as esc } from './htmlescape.js';
import { euro } from './geldtekst.js';
import { vakInfo, niveauVan, titelVan, eersteKlusGedaan, isGestart } from './loopbaan.js';
import { CAREER_CHOICE_MOMENTS } from './career_choice_data.js';
import { momentKey, handleCareerChoice } from './career_choice.js';
import { loadCareerChoiceProfile, saveCareerChoiceProfile, recordChoice, getLaterList } from './career_choice_save.js';
import { startCareerChain } from './career_chains.js';
import { chainOfVak } from './career_chains_data.js';

// De zes loopbanen van het Overzicht en welke vakken (loopbaan.js) erbij horen.
export const CAREER_GROUPS = Object.freeze([
  { id: 'boer', naam: 'Boer', icoon: 'boerderij', vakken: ['landbouw'] },
  { id: 'sport', naam: 'Sport en spel', icoon: 'spel', vakken: ['hengelen', 'padel', 'golf', 'race', 'buiten'] },
  { id: 'horeca', naam: 'Snackwagen en horeca', icoon: 'burger', vakken: ['horeca'] },
  { id: 'vervoer', naam: 'Taxi, bus en trein', icoon: 'bus', vakken: ['taxi', 'bus', 'trein'] },
  { id: 'water', naam: 'Water', icoon: 'boot', vakken: ['water'] },
  { id: 'lucht', naam: 'Lucht', icoon: 'helikopter', vakken: ['lucht'] },
]);

// De trigger (story.js) of de ketenkoppeling vult dit aan: fn({ moment, result }) start de dieper-in-keten van een loopbaan.
// Zonder starter bewaart "Verdiep" alleen de keuze (per speler); de keuze is dan al zichtbaar in het Overzicht.
let chainStarter = null;
let hostProfile = null;
export const setCareerHubProfile = (fn) => { hostProfile = typeof fn === 'function' ? fn : null; };
export const setCareerChainStarter = (fn) => { chainStarter = typeof fn === 'function' ? fn : null; };

const momentOfKey = (key) => CAREER_CHOICE_MOMENTS.find((m) => momentKey(m) === key) || null;

export function duurTekst(min) {
  const m = Number(min) || 0;
  if (m <= 0) return '';
  if (m < 60) return `ca. ${m} min`;
  return `ca. ${String(Math.round(m / 6) / 10).replace('.', ',')} uur`;
}

function vakStand(profiel, vak) {
  const v = profiel && profiel.vakken && profiel.vakken[vak];
  const xp = v ? Number(v.xp) || 0 : 0;
  const begonnen = !!(profiel && (isGestart(profiel, vak) || eersteKlusGedaan(profiel, vak)));
  return { vak, begonnen, niveau: niveauVan(xp), xp };
}

function nextStepText(moment, niveau) {
  const info = vakInfo(moment.loopbaan);
  const naam = info ? info.naam : moment.loopbaan;
  const duur = duurTekst(moment.duurTyp);
  const wat = moment.moment === 'rang' && info && info.titels[moment.rang] ? `Naar ${info.titels[moment.rang]}` : moment.moment === 'hoofdstuk' ? `Verder in ${naam}` : `Eerste stappen in ${naam}`;
  return duur ? `${wat}, ${duur}` : wat;
}

// De rij van één loopbaan: wie, rang, volgende stap en wat de knoppen doen.
export function careerRow(group, loopbaanProfiel, choice) {
  const stands = group.vakken.map((v) => vakStand(loopbaanProfiel, v));
  const gestart = stands.filter((s) => s.begonnen);
  const row = { id: group.id, naam: group.naam, icoon: group.icoon, begonnen: gestart.length > 0, rang: '', volgende: '', moment: null, key: '', staat: 'nieuw' };
  if (!gestart.length) { row.volgende = 'Nog niet begonnen'; return row; }
  const beste = gestart.reduce((a, b) => (b.xp > a.xp ? b : a));
  const info = vakInfo(beste.vak);
  row.rang = `${titelVan(beste.vak, beste.niveau)}, rang ${beste.niveau}`;
  row.vak = beste.vak;
  if (group.vakken.length > 1) row.rang = `${info.naam}: ${row.rang}`;
  const keuzes = (choice && choice.keuzes) || {};
  const kandidaten = CAREER_CHOICE_MOMENTS.filter((m) => group.vakken.includes(m.loopbaan) && Array.isArray(m.volgendeStappen) && m.volgendeStappen.length > 0 && m.duurTyp > 0)
    .filter((m) => { const s = stands.find((x) => x.vak === m.loopbaan); return s && s.begonnen && (m.moment !== 'rang' || s.niveau >= m.rang); })
    .filter((m) => !(keuzes[momentKey(m)] && keuzes[momentKey(m)].voltooid));
  const m = kandidaten[0];
  if (!m) { row.volgende = 'Nog geen volgende stap'; row.staat = 'geen'; return row; }
  const key = momentKey(m);
  const k = keuzes[key] && keuzes[key].keuze;
  row.moment = m; row.key = key;
  row.volgende = nextStepText(m, beste.niveau);
  row.staat = k === 'dieper' ? 'bezig' : k === 'later' ? 'later' : k === 'verder' ? 'verder' : 'open';
  return row;
}

// Alles voor de sectie. input: { loopbaanProfiel, choice, bezit, sideJob, todoItems, gebieden, early }
// early: [{ id, naam, knop, uitleg, plek, status }] uit career_early.js (alleen aanbiedingen met status 'beschikbaar' of 'gestart' komen in de lijst Nu al beginnen)
export function buildCareerOverview({ loopbaanProfiel = null, choice = null, bezit = null, sideJob = null, todoItems = [], gebieden = [], early = [] } = {}) {
  const loopbanen = CAREER_GROUPS.map((g) => careerRow(g, loopbaanProfiel, choice));
  const later = getLaterList(choice).map((key) => ({ key, moment: momentOfKey(key) })).filter((x) => x.moment)
    .map(({ key, moment }) => { const info = vakInfo(moment.loopbaan); return { key, naam: info ? info.naam : moment.loopbaan, duur: duurTekst(moment.duurTyp) }; });

  const bedrijven = [];
  if (bezit) {
    const plus = (n) => `${n >= 0 ? '+' : '−'}${euro(Math.abs(n))} per dag`;
    const rijen = bezit.rows || [];
    if (rijen.length) {
      const dag = rijen.reduce((s, r) => s + (r.incomeDay || 0), 0);
      const rijp = (bezit.punten || []).find((p) => p.code === 'rijp');
      bedrijven.push({ id: 'boerderij', naam: 'Boerderij en land', icoon: 'boerderij', status: rijp ? `${rijp.count} oogstklaar` : `${rijen.length} ${rijen.length === 1 ? 'veld' : 'velden'}`, omzet: plus(dag), goto: 'boerderij:boerderij' });
    }
    if ((bezit.panden || []).length) bedrijven.push({ id: 'bedrijven', naam: 'Bedrijven', icoon: 'winkel', status: `${bezit.panden.length} ${bezit.panden.length === 1 ? 'pand' : 'panden'}`, omzet: plus(bezit.panden.reduce((s, b) => s + (b.perDay || 0), 0)), goto: 'boerderij:bedrijven' });
    if ((bezit.wagens || []).length) bedrijven.push({ id: 'snack', naam: 'Snackwagen', icoon: 'burger', status: `${bezit.wagens.length} ${bezit.wagens.length === 1 ? 'wagen' : 'wagens'}`, omzet: plus(bezit.wagens.reduce((s, b) => s + (b.perDay || 0), 0)), goto: 'boerderij:bedrijven' });
  }

  const bezig = [];
  const jobTitel = sideJob && sideJob.active ? String(sideJob.label || 'Bijbaan') : '';
  if (jobTitel) bezig.push({ id: 'bijbaan', titel: jobTitel, sub: sideJob.progress ? String(sideJob.progress) : 'Dienst loopt', verder: sideJob.id ? 'job:' + sideJob.id : '' });
  for (const it of todoItems) {
    if (bezig.length >= 3) break;
    if (!it || it.status !== 'nu' || it.goal === 'story' || it.title === jobTitel) continue;
    bezig.push({ id: it.key, titel: String(it.title || ''), sub: String(it.meta || ''), verder: it.key });
  }
  for (const g of gebieden) {
    if (bezig.length >= 4) break;
    bezig.push({ id: 'gebied:' + g.naam, titel: g.naam, sub: `${g.klaar} van ${g.totaal} gedaan`, goto: 'veroverd' });
  }
  const vroeg = (early || []).filter((e) => e && (e.status === 'beschikbaar' || e.status === 'gestart'));
  return { loopbanen, later, bedrijven, bezig, vroeg };
}

// ---- HTML (puur) ----
const ic = (n) => icoon(n, { cls: 'sp-ic' });

function loopbaanRijHtml(r) {
  const knoppen = [];
  if (r.moment && r.staat !== 'bezig') {
    knoppen.push(`<button type="button" class="ds-z-knop ds-z-knop--secundair" data-cc-verdiep="${esc(r.key)}">Verdiep</button>`);
    if (r.staat === 'open') knoppen.push(`<button type="button" class="ds-z-link" data-cc-later="${esc(r.key)}">Later</button>`);
  }
  const stand = r.staat === 'bezig' ? '<span class="ds-z-status ds-z-status--goed">Bezig met verdiepen</span>' : '';
  return `<div class="cc-rij${r.begonnen ? '' : ' cc-rij--uit'}" data-cc-loopbaan="${esc(r.id)}"><span class="cc-ic">${ic(r.icoon)}</span>` +
    `<span class="cc-tekst"><b>${esc(r.naam)}${r.rang ? ` · ${esc(r.rang)}` : ''}</b><span>${esc(r.volgende)}</span>${stand}</span>${knoppen.length ? `<span class="cc-knoppen">${knoppen.join('')}</span>` : ''}</div>`;
}

export function careerOverviewHtml(m) {
  if (!m) return '';
  const vroeg = m.vroeg || [];
  const heeftWat = m.loopbanen.some((r) => r.begonnen) || m.later.length || m.bedrijven.length || m.bezig.length || vroeg.length;
  if (!heeftWat) return '';
  const groep = (kop, inner, extra = '') => `<section class="cc-groep" aria-label="${esc(kop)}"><h3 class="ds-z-tussenkop">${esc(kop)}${extra}</h3>${inner}</section>`;
  let out = '';
  // Vroeg beginnen (career_early.js): boeren of voetballen kan al vanaf het Loket; na de start staat er "Bezig met verdiepen"
  if (vroeg.length) {
    out += groep('Nu al beginnen', vroeg.map((e) => `<div class="cc-rij" data-cc-vroeg-rij="${esc(e.id)}"><span class="cc-ic">${ic(e.id === 'boer' ? 'boerderij' : 'spel')}</span>` +
      `<span class="cc-tekst"><b>${esc(e.naam)}</b><span>${esc(e.uitleg || '')}</span>${e.status === 'gestart' ? '<span class="ds-z-status ds-z-status--goed">Je begon al: zie de kaart</span>' : ''}</span>` +
      `${e.status === 'beschikbaar' ? `<span class="cc-knoppen"><button type="button" class="ds-z-knop ds-z-knop--secundair" data-cc-vroeg="${esc(e.id)}">${esc(e.knop || 'Nu al beginnen')}</button></span>` : ''}</div>`).join(''));
  }
  out += groep('Loopbanen', m.loopbanen.map(loopbaanRijHtml).join(''));
  if (m.later.length) {
    out += groep('Nog te beslissen', m.later.map((l) => `<button type="button" class="cc-later" data-cc-kaart="${esc(l.key)}">${ic('pijl_rechts')}<span><b>${esc(l.naam)}</b><span>Verder of dieper?${l.duur ? ' ' + esc(l.duur) : ''}</span></span></button>`).join(''));
  }
  if (m.bedrijven.length) {
    out += groep('Bedrijven', m.bedrijven.map((b) => `<div class="cc-rij" data-cc-bedrijf="${esc(b.id)}"><span class="cc-ic">${ic(b.icoon)}</span><span class="cc-tekst"><b>${esc(b.naam)}</b><span>${esc(b.status)} · ${esc(b.omzet)}</span></span><span class="cc-knoppen"><button type="button" class="ds-z-knop ds-z-knop--secundair" data-goto-sub="${esc(b.goto)}">Beheren</button></span></div>`).join(''));
  }
  if (m.bezig.length) {
    out += groep('Bezig', m.bezig.map((b) => `<div class="cc-rij" data-cc-bezig="${esc(b.id)}"><span class="cc-ic">${ic('ronde')}</span><span class="cc-tekst"><b>${esc(b.titel)}</b>${b.sub ? `<span>${esc(b.sub)}</span>` : ''}</span><span class="cc-knoppen">${b.goto ? `<button type="button" class="ds-z-knop ds-z-knop--secundair" data-goto="${esc(b.goto)}">Verder</button>` : `<button type="button" class="ds-z-knop ds-z-knop--secundair" data-ov-verder="${esc(b.verder)}">Verder</button>`}</span></div>`).join(''), '<button type="button" class="ds-z-link" data-goto="todo">Alle opdrachten</button>');
  }
  return `<div class="cc-ov">${out}</div>`;
}

export const CAREER_OVERVIEW_CSS = `
.cc-ov{display:flex;flex-direction:column;gap:14px;min-width:0}
.cc-groep{min-width:0}
.cc-rij,.cc-later{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 0;border-bottom:1px solid var(--ds-rand,#d8d0bd);min-width:0}
.cc-rij--uit{opacity:.65}
.cc-ic{flex:0 0 auto;display:inline-flex;width:28px;justify-content:center}
.cc-tekst{flex:1 1 180px;display:flex;flex-direction:column;gap:2px;min-width:0;overflow-wrap:anywhere}
.cc-tekst>span{color:var(--ds-tx-zacht,#6b6455);font-size:var(--ds-t-hulp)}
.cc-knoppen{display:flex;align-items:center;gap:10px;flex:0 0 auto}
.cc-ov .ds-z-knop,.cc-ov .ds-z-link,.cc-later{min-height:44px}
.cc-ov .ds-z-link{display:inline-flex;align-items:center}
.cc-ov .ds-z-knop{padding:4px 14px}
.cc-later{width:100%;background:none;border:0;border-bottom:1px solid var(--ds-rand,#d8d0bd);text-align:left;cursor:pointer;font:inherit;color:inherit;flex-wrap:nowrap}
.cc-later>span{display:flex;flex-direction:column;gap:2px}
.cc-ov button:focus-visible{outline:3px solid var(--ds-focus,#1d1b17);outline-offset:2px}
`;

// ---- acties ----
function afterChoice(moment, keuze, world) {
  const prof = (hostProfile && hostProfile()) || loadCareerChoiceProfile();   // het profiel van het verhaal zelf, zodat de trigger zijn stand niet terugschrijft (geen verouderde kopie)
  recordChoice(prof, moment, keuze);
  saveCareerChoiceProfile(prof);
  const result = handleCareerChoice({ moment, keuze });
  if (keuze === 'dieper') {
    if (chainStarter) { try { chainStarter({ moment, result, world }); } catch (e) { console.warn('loopbaanketen starten mislukt', e); } }
    else { try { startCareerChain(chainOfVak(moment.loopbaan), prof); } catch (e) { console.warn('loopbaanketen starten mislukt', e); } }   // zonder starter: de keten gaat toch aan (de vlag per speler)
  }
  if (world && world.addMessage && result.ok && keuze !== 'later') world.addMessage(result.message, 3);
  return result;
}

// Klik in de sectie: Verdiep, Later of een uitgestelde keuzekaart. api: { rerender(), close(), showCard(moment, onChoice) }.
export function careerOverviewClick(target, world, api) {
  const vroeg = target.closest && target.closest('[data-cc-vroeg]');
  if (vroeg) { if (api.startEarly) api.startEarly(vroeg.dataset.ccVroeg); api.rerender(); return true; }
  const verdiep = target.closest && target.closest('[data-cc-verdiep]');
  if (verdiep) { const m = momentOfKey(verdiep.dataset.ccVerdiep); if (m) afterChoice(m, 'dieper', world); api.rerender(); return true; }
  const later = target.closest('[data-cc-later]');
  if (later) { const m = momentOfKey(later.dataset.ccLater); if (m) afterChoice(m, 'later', world); api.rerender(); return true; }
  const kaart = target.closest('[data-cc-kaart]');
  if (kaart) {
    const m = momentOfKey(kaart.dataset.ccKaart);
    if (m && api.showCard) { if (api.close) api.close(); api.showCard(m, (mm, keuze) => afterChoice(mm, keuze, world)); }
    return true;
  }
  return false;
}
