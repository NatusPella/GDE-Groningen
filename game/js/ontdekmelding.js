// De ene ontdekmelding (#1415, 28-11). Een nieuwe buurt, streek, woonplaats, dorp, bezienswaardigheid, uitkijkpunt, voertuig of plek
// komt als een regel tekst bovenin beeld: geen kader, geen kaart, geen film. Dat is dezelfde plek en hetzelfde uiterlijk als de plaatsnaam
// (.hud-place in hud_panel.js: een kopje, de naam groot, een regel eronder, ruimte gelaten voor de doelbalk en de berichtkaart).
//
// Voorheen had elke ontdekking een eigen manier: een wijkkaart linksonder met een stempel "Moi!" (cinematics.js, bigmoment.js), een
// HUD-kaart "Nieuw gebied" of "Verkend" (gebiedenlive.js, explorationlive.js), een filmpje "Ontdekt" per bezienswaardigheid, een
// berichtkaart "Garage" en de plaatsnaam zelf. Die komen nu allemaal hier langs:
//   - één wachtrij (notifyqueue.js, soort 'ontdek'): een rij als er meer zijn, nooit tijdens laadscherm, cutscene, gesprek, open menu of
//     een resultaatkaart; een lopende missie houdt eerste ontdekkingen vast (ze vervallen niet);
//   - één timing: 4,6 tot 7 s (ontdekDuur), met een zachte in- en uitfade (hud_panel.css);
//   - ontdubbeling: dezelfde plek binnen een paar minuten krijgt niet twee meldingen, ook niet als twee bronnen hem melden;
//   - Nederlandse tekst, hooguit een korte regel; lokaal per speler (Samen spelen: een gast en de opener zien elk hun eigen ontdekkingen,
//     er gaat niets over het net, wie later aansluit of wegvalt begint met een lege rij).
// De pure helft (soorten, maakOntdekking, ontdekDuur, maakOntdekGeheugen) heeft geen DOM; de dunne DOM-helft zet de tekst in het
// element dat hud_panel.js aanmeldt (koppelOntdekking). Tests: scripts/ontdekmelding_test.mjs.
import { enqueueNotice } from './notifyqueue.js';
import { isOverlayHeld } from './overlayhold.js';

// soort: het kopje (kick), de groep waarbinnen dubbelen worden onderdrukt, en of de ontdekking nooit verloren mag gaan
// (bewaar: een eerste keer die niet mag vervallen als de rij vol of de speler lang bezig is).
export const ONTDEK_SOORTEN = Object.freeze({
  buurt: { kick: 'Nieuwe buurt', groep: 'plaats', bewaar: true },
  streek: { kick: 'Nieuwe streek', groep: 'plaats', bewaar: true },
  gebied: { kick: 'Nieuw gebied', groep: 'plaats', bewaar: true },
  dorp: { kick: 'Ommeland', groep: 'plaats', bewaar: false },
  plek: { kick: 'Grunn', groep: 'plaats', bewaar: false },
  bezienswaardigheid: { kick: 'Ontdekt', groep: 'plaats', bewaar: true },
  ommelanden: { kick: 'Buiten de stad', groep: 'plaats', bewaar: true },
  uitkijkpunt: { kick: 'Uitkijkpunt', groep: 'uitkijkpunt', bewaar: true },
  streekstempel: { kick: 'Streek verkend', groep: 'streekstempel', bewaar: true },
  garage: { kick: 'Nieuw voertuig', groep: 'garage', bewaar: true },
});

export const ONTDEK_MIN_S = 4.6;     // de fade erin, de tekst, de fade eruit (de CSS-animatie hud-place loopt even lang)
export const ONTDEK_MAX_S = 7;       // ook een lange regel blijft niet langer dan dit
export const ONTDEK_DUBBEL_S = 600;  // dezelfde plek (zelfde groep) niet binnen 10 minuten opnieuw
export const MAX_NAAM = 40;
export const MAX_REGEL = 110;
export const MAX_EXTRA = 70;

const knip = (s, max) => {
  const t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
};

// De genormaliseerde melding, of null als er niets te melden valt (geen naam of een onbekende soort).
// inv: { soort, naam, regel?, extra?, kick?, key? }. kick overschrijft het kopje van de soort (een bezienswaardigheid noemt zijn wijk).
export function maakOntdekking(inv) {
  if (!inv || typeof inv !== 'object') return null;
  const def = ONTDEK_SOORTEN[inv.soort];
  const naam = knip(inv.naam, MAX_NAAM);
  if (!def || !naam) return null;
  const kick = inv.kick === '' ? '' : knip(inv.kick || def.kick, 28);
  const regel = knip(inv.regel, MAX_REGEL);
  const extra = knip(inv.extra, MAX_EXTRA);
  const sleutel = String(inv.key || '').trim() || naam.toLowerCase();
  return { soort: inv.soort, groep: def.groep, bewaar: !!def.bewaar, kick, naam, regel, extra, sleutel: `${def.groep}:${sleutel}` };
}

// Hoe lang de melding staat: 2 s plus de tekens van naam, regel en extra met 15 tekens per seconde, tussen 4,6 en 7 s.
export function ontdekDuur(m) {
  if (!m) return ONTDEK_MIN_S;
  const tekens = (m.naam || '').length + (m.regel || '').length + (m.extra || '').length;
  const s = 2 + tekens / 15;
  return Math.round(Math.min(ONTDEK_MAX_S, Math.max(ONTDEK_MIN_S, s)) * 10) / 10;
}

// De zin voor een schermlezer: kopje en naam (de regel eronder is de toelichting).
export const ontdekVoorlezen = (m) => (m ? (m.kick ? `${m.kick}. ${m.naam}` : m.naam) : '');

// Het geheugen van wat al gemeld is: per groep en sleutel de tijd van de laatste keer. Puur: de klok komt van buiten (seconden).
export function maakOntdekGeheugen(venster = ONTDEK_DUBBEL_S) {
  const gezien = new Map();
  return {
    // is dit al gemeld binnen het venster?
    dubbel(m, nu) {
      if (!m) return true;
      const t = gezien.get(m.sleutel);
      return t !== undefined && nu - t < venster;
    },
    onthoud(m, nu) { if (m) gezien.set(m.sleutel, nu); },
    vergeet() { gezien.clear(); },
    get grootte() { return gezien.size; },
  };
}

// --- de DOM-helft -----------------------------------------------------------------------------------------------------------------
const geheugen = maakOntdekGeheugen();
const nuS = () => (typeof performance !== 'undefined' && performance.now ? performance.now() / 1000 : Date.now() / 1000);
let els = null;      // { el, kick, naam, regel, extra, voorlezen }
let aan = false;
let verbergT = 0;

// hud_panel.js meldt het element van de plaatsnaam aan: de ene plek waar ontdekkingen verschijnen.
export function koppelOntdekking(e) {
  els = e || null;
  aan = false;
  clearTimeout(verbergT);
}

// Staat er nu een ontdekking in beeld? (De HUD-regels tellen hem als de plaatsnaam, zone B.)
export const ontdekAan = () => aan;

const zet = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };

function verberg() {
  aan = false;
  clearTimeout(verbergT);
  if (els && els.el) els.el.classList.remove('on');
}

function toon(m, meer) {
  if (!els || !els.el) return false;
  const el = els.el;
  zet(els.kick, m.kick);
  zet(els.naam, m.naam);
  zet(els.regel, m.regel);
  // een rij die samengevouwen is meldt dat er nog meer waren: "en 2 meer"
  const extra = meer > 0 ? [m.extra, `en ${meer} meer`].filter(Boolean).join(' · ') : m.extra;
  zet(els.extra, extra);
  const dur = ontdekDuur(m);
  if (el.style && el.style.setProperty) el.style.setProperty('--pl-dur', `${dur}s`);
  aan = true;
  el.classList.remove('on');
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => { if (aan) el.classList.add('on'); });
  else el.classList.add('on');
  clearTimeout(verbergT);
  verbergT = setTimeout(verberg, dur * 1000 + 100);
  if (els.voorlezen) { try { els.voorlezen(ontdekVoorlezen(m)); } catch (e) { /* geen schermlezer is geen ramp */ } }
  return true;
}

// Meld een ontdekking. opt: { ready?(): bool (de bron wacht tot dit waar is), voor?(): bool (vlak voor het tonen: false = niet meer
// van toepassing, de melding vervalt stil en onDrop volgt), na?(getoond): void (de bron markeert nu pas als gezien: getoond is true als hij
// echt in beeld kwam, false als dezelfde plek al gemeld was), onDrop?(): de melding is vervallen zonder getoond te zijn }.
// Geeft 'ongeldig', 'dubbel' of de uitkomst van de wachtrij ('shown', 'waiting', 'merged').
export function meldOntdekking(inv, opt = {}) {
  const m = maakOntdekking(inv);
  if (!m) return 'ongeldig';
  if (geheugen.dubbel(m, nuS())) {
    if (typeof opt.na === 'function') { try { opt.na(false); } catch (e) { /* de bron ruimt zelf op */ } }
    return 'dubbel';
  }
  return enqueueNotice('ontdek', {
    key: m.sleutel,
    surface: 'ontdek',
    text: `${m.naam} ${m.regel}`,
    duration: ontdekDuur(m),
    keep: m.bewaar,
    ready: () => !isOverlayHeld('locatie') && (typeof opt.ready === 'function' ? opt.ready() : true),
    show: (it) => {
      // twee bronnen die dezelfde plek melden: wie als tweede aan de beurt komt, valt stil weg
      const weg = (getoond) => { if (!getoond && typeof opt.onDrop === 'function') { try { opt.onDrop(); } catch (e) { /* idem */ } } };
      if (geheugen.dubbel(m, nuS())) { if (typeof opt.na === 'function') { try { opt.na(false); } catch (e) { /* idem */ } } return; }
      if (typeof opt.voor === 'function' && opt.voor() === false) return weg(false);
      if (!toon(m, it && it.more ? it.more : 0)) return weg(false);
      geheugen.onthoud(m, nuS());
      if (typeof opt.na === 'function') { try { opt.na(true); } catch (e) { /* de melding staat al */ } }
    },
    until: () => !aan,
    cut: verberg,
    onDrop: opt.onDrop,
  });
}

// Voor tests en een nieuw spel: het geheugen leeg.
export function resetOntdekking() { geheugen.vergeet(); verberg(); }
