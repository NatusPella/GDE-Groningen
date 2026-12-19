// Klanttevredenheid van een winkel in Bezit (#1102, besluit eigenaar 19-12). Per winkel een score van 0 tot 100 die elke speldag naar wat de klanten
// van de winkel vinden toe groeit: de wachttijd (personeel genoeg voor de rij), de voorraad, de vakkennis van het personeel, de prijs en de schoonheid
// (onderhoud). De score stuurt de omzet (en dus het aantal klanten in beeld, business.visibleCustomers) en de bonus van een feestdag, en hij zakt als de
// winkel dicht moet. Puur: geen DOM, geen THREE, geen klok, geen opslag en geen Math.random (scripts/businesssatisfaction_test.mjs, balanstest erbij).
//
// Opslag: cfg.tv = { s: score, h: de scores van de laatste dagen (oudste eerst) } in de cfg van het pand (bezit.js bstate, per speler, #429). Een save zonder
// tv (alles van voor deze versie) begint op START en blijft gelijk werken: migratie is de default, er hoeft niets herschreven te worden.
// Samen spelen: de score is van het pand van die speler en rekent in zijn eigen dag; een medespeler ziet alleen de naam (geen bericht, geen nieuw protocol).
//
// ALLE getallen om bij te stellen staan in TEVREDEN hieronder; niets daarbuiten.

import { clamp, finite } from './bezithash.js';
import { SKILL_PAR } from './businessstaff.js';

export const TEVREDEN = Object.freeze({
  START: 80,            // een nieuwe of oude winkel begint hier (ongeveer waar een gewoon draaiende winkel op uitkomt: de rendementsschatting blijft kloppen)
  NEUTRAL: 80,          // op deze score doet de factor niets
  MAX_BONUS: 0.06,      // bij 100: hoogstens 6% meer omzet
  MAX_MALUS: 0.15,      // bij 0: hoogstens 15% minder omzet
  STEP: 0.12,           // aandeel van het gat naar het doel dat per speldag wordt overbrugd (een week verandert veel, een dag weinig)
  CLOSED_DROP: 4,       // punten eraf op een dag dat de winkel dicht is (staking, geen uren)
  FEEST_MIN: 0.5,       // een feestdag-bonus telt voor dit aandeel mee bij score 0 en volledig bij score 100
  HISTORY: 7,           // zoveel dagen houdt de trend bij
  TREND_EPS: 2,         // minder verschil dan dit in de hele geschiedenis heet stabiel
  GOED: 70, MATIG: 45,  // grenzen voor de woorden Tevreden, Gemiddeld, Ontevreden
  WEIGHTS: Object.freeze({ wachttijd: 0.25, voorraad: 0.25, personeel: 0.15, prijs: 0.2, schoonheid: 0.15 }),
});

// De redenen in volgorde van het scherm: wat de speler eraan kan doen staat in `tip` (zinnen zonder merk of persoon).
export const REDENEN = Object.freeze({
  wachttijd: { label: 'Wachttijd', tip: 'De rij is te lang: stel iemand aan.' },
  voorraad: { label: 'Voorraad', tip: 'Te vaak uitverkocht of te veel bedorven: stem de voorraad af op de vraag.' },
  personeel: { label: 'Personeel', tip: 'Het personeel kent het vak nog niet goed genoeg: neem een ervaren kracht aan.' },
  prijs: { label: 'Prijs', tip: 'De prijs wijkt af van wat klanten redelijk vinden.' },
  schoonheid: { label: 'Schoonheid', tip: 'De winkel ziet er verwaarloosd uit: renoveer.' },
});
export const REDEN_IDS = Object.keys(REDENEN);

const r1 = (v) => Math.round(v * 10) / 10;
const unit = (v, lo, hi) => clamp((finite(v, lo) - lo) / (hi - lo), 0, 1);

// Een score uit de cfg, ingeklemd; zonder tv de startscore.
export const scoreOf = (tv) => (tv && Number.isFinite(tv.s) ? clamp(r1(tv.s), 0, 100) : TEVREDEN.START);
// Zuiver een opgeslagen tv (ook uit een oude of kapotte save). Geeft null als er niets is om te bewaren.
export function normalizeTv(raw) {
  if (!raw || typeof raw !== 'object' || !Number.isFinite(raw.s)) return null;
  const h = Array.isArray(raw.h) ? raw.h.filter(Number.isFinite).slice(-TEVREDEN.HISTORY).map((v) => clamp(r1(v), 0, 100)) : [];
  return { s: clamp(r1(raw.s), 0, 100), h };
}

// De score per reden (0 tot 1) uit de omzetfactoren van business.stepDay (f.voorraad, f.personeel, f.prijs, f.onderhoud) en het personeel.
// Het personeel zelf (vakkennis) komt uit de lijst: zonder mensen is het 0.
export function reasonScores(f, staff) {
  const list = Array.isArray(staff) ? staff : [];
  const avg = list.length ? list.reduce((s, p) => s + clamp(finite(p && p.skill, 0), 0, 100), 0) / list.length : 0;
  return {
    wachttijd: unit(f && f.personeel, 0.25, 1),
    voorraad: unit(f && f.voorraad, 0.3, 1),
    personeel: unit(avg, 0, SKILL_PAR),
    prijs: unit(f && f.prijs, 0.2, 1),
    schoonheid: unit(f && f.onderhoud, 0.6, 1),
  };
}
// Het doel van de dag (0 tot 100): het gewogen gemiddelde van de redenen.
export function targetScore(scores) {
  let t = 0;
  for (const id of REDEN_IDS) t += TEVREDEN.WEIGHTS[id] * clamp(finite(scores && scores[id], 0), 0, 1);
  return clamp(100 * t, 0, 100);
}

// De omzetfactor van een score: 1 op NEUTRAL, tot 1 + MAX_BONUS bij 100 en tot 1 − MAX_MALUS bij 0.
export function revenueFactor(score) {
  const s = clamp(finite(score, TEVREDEN.START), 0, 100), n = TEVREDEN.NEUTRAL;
  const f = s >= n ? 1 + TEVREDEN.MAX_BONUS * ((s - n) / (100 - n)) : 1 - TEVREDEN.MAX_MALUS * ((n - s) / n);
  return Math.round(f * 1000) / 1000;
}
// Hoeveel van een feestdagbonus (revMult boven 1) de winkel meekrijgt bij deze score: een tevreden winkel vangt de drukte, een ontevreden mist een deel.
export const feestShare = (score) => TEVREDEN.FEEST_MIN + (1 - TEVREDEN.FEEST_MIN) * clamp(finite(score, TEVREDEN.START), 0, 100) / 100;
export const feestMult = (revMult, score) => (revMult > 1 ? Math.round((1 + (revMult - 1) * feestShare(score)) * 1000) / 1000 : revMult);

// Eén speldag: de nieuwe tv. closed: de winkel was dicht (geen scores van die dag, wel een kleine terugval).
export function stepScore(tv, scores, { closed = false } = {}) {
  const cur = normalizeTv(tv) || { s: TEVREDEN.START, h: [] };
  const s = closed ? cur.s - TEVREDEN.CLOSED_DROP : cur.s + (targetScore(scores) - cur.s) * TEVREDEN.STEP;
  const h = [...cur.h, cur.s].slice(-TEVREDEN.HISTORY);
  return { s: clamp(r1(s), 0, 100), h };
}

// Het beeld voor het beheerscherm: score, woord, trend en de redenen (zwakste eerst, met een tip als ze onder 0,6 zitten).
export function overview(tv, scores) {
  const cur = normalizeTv(tv) || { s: TEVREDEN.START, h: [] };
  const delta = cur.h.length ? cur.s - cur.h[0] : 0;
  const trend = delta > TEVREDEN.TREND_EPS ? 'stijgend' : delta < -TEVREDEN.TREND_EPS ? 'dalend' : 'stabiel';
  const word = cur.s >= TEVREDEN.GOED ? 'Tevreden' : cur.s >= TEVREDEN.MATIG ? 'Gemiddeld' : 'Ontevreden';
  const redenen = REDEN_IDS.map((id) => {
    const v = clamp(finite(scores && scores[id], 0), 0, 1);
    return { id, label: REDENEN[id].label, score: Math.round(v * 100), tip: v < 0.6 ? REDENEN[id].tip : '' };
  }).sort((a, b) => a.score - b.score);
  return { score: Math.round(cur.s), woord: word, trend, delta: r1(delta), redenen, factor: revenueFactor(cur.s) };
}
