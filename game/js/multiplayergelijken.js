// Samen spelen als gelijken (#1690, vervolg op #1638): de Moi-toets, reizen naar een gekozen speler en de contextping. Pure regels, geen DOM,
// geen THREE, geen nieuw bericht: de Moi gaat als de vaste zin 'moi' (multiplayerphrases.js), het reizen als het bestaande 'reis'-verzoek
// (multiplayerreis.js) en de contextping als een gewone ping. Niets hiervan is een hostrecht: elke speler groet, reist en wijst zelf.
// Test: scripts/multiplayergelijken_test.mjs.
import { reisVerzoek } from './multiplayerreis.js';
import { KIJK_AFSTAND } from './coopping.js';

// ---- de Moi-toets (besluit 15-12, docs/BESLUITEN-0.72.md): één toets voor de vaste groet. De groet is een vaste zin zonder vrije tekst en valt dus onder
// dezelfde opt-in als de andere zinnen (instelling samenZinnen), met dempen en blokkeren per speler; er komt geen aparte opt-in bij. Wie hem uit heeft
// krijgt één keer per sessie een uitleg in plaats van een stille toets.
export const MOI_TOETS = 'z'; // vrij in het spel (T opent het wiel, 7 8 9 zijn pings); op een controller zit Moi op de pagina Groet van het wiel
export const MOI_ZIN = 'moi';
export const MOI_UITLEG = 'Zet Snelle zinnen aan in Instellingen om Moi te zeggen.';
// Wat doet de toets? 'zeg' | 'uitleg' | 'niets'. aan: staat samenZinnen aan; iemand: is er een ander om te groeten; uitgelegd: is de uitleg al getoond.
export function moiActie({ aan = false, iemand = false, uitgelegd = false, geblokkeerd = false } = {}) {
  if (geblokkeerd || !iemand) return 'niets';
  if (!aan) return uitgelegd ? 'niets' : 'uitleg';
  return 'zeg';
}

// ---- reizen naar een gekozen speler
export const REIS_AFSTAND_TE_VOET = 2.2;  // m naast de speler waar je landt
const REIS_AFSTAND_VOERTUIG = 4.5; // m naast zijn voertuig
const ok = (n) => Number.isFinite(n);

// Wie kun je kiezen? Alle andere spelers met een bekende plek, in de volgorde van de lijst. spelers: [{ slot, naam }]; lichamen: { slot: { x, y, inVeh } } (de
// figuren of het snapshot); ikSlot: wie jij bent. Iemand zonder plek (nog aan het laden) of in een eigen scherm (lokaal bezig) wordt niet aangeboden.
export function reisDoelen(spelers, lichamen, ikSlot) {
  const uit = [];
  for (const s of spelers || []) {
    if (!s || s.slot === ikSlot || !Number.isInteger(s.slot)) continue;
    const l = lichamen && lichamen[s.slot];
    if (!l || !ok(l.x) || !ok(l.y) || l.wacht || l.lokaal) continue;
    uit.push({ slot: s.slot, naam: String(s.naam || '').slice(0, 24), x: l.x, y: l.y, inVoertuig: !!(l.inVeh || l.inVehicle) });
  }
  return uit;
}

// Waar land je? Naast de speler, op een eigen kant per plek (twee spelers die naar dezelfde persoon reizen staan niet in elkaar). vrij(x, y) mag
// plekken afkeuren (gebouw, water, weg); er wordt rondgekeken, anders valt het terug op de plek van de speler zelf (de host verzet hem dan niet).
export function landingsplek(doel, ikSlot, vrij = null) {
  if (!doel || !ok(doel.x) || !ok(doel.y)) return null;
  const r = doel.inVoertuig ? REIS_AFSTAND_VOERTUIG : REIS_AFSTAND_TE_VOET;
  const begin = ((Number(ikSlot) || 0) * 2.399963) % (Math.PI * 2); // gulden hoek: elke plek een eigen kant
  for (let i = 0; i < 8; i++) {
    const a = begin + (i * Math.PI) / 4;
    const x = Math.round((doel.x + Math.cos(a) * r) * 10) / 10, y = Math.round((doel.y + Math.sin(a) * r) * 10) / 10;
    if (!vrij || vrij(x, y)) return { x, y };
  }
  return null;
}

const REIS_NAAR_TEKST = { geen: 'Die speler is niet te vinden.', plek: 'Daar kun je nu niet heen.', zelf: 'Je staat al bij jezelf.' };

// Reis naar speler `slot`. Een gast vraagt het via het gewone reisverzoek (wie het spel opende controleert, niets kost); wie het spel opende verzet zijn
// eigen lichaam via world.coopReisPlek (de reisscène van het spel zet die haak). Geeft { ok, reden }.
export function reisNaarSpeler(world, slot, { spelers, lichamen, ikSlot = 0, vrij = null } = {}) {
  if (slot === ikSlot) return { ok: false, reden: 'zelf' };
  const doel = reisDoelen(spelers, lichamen, ikSlot).find((d) => d.slot === slot);
  if (!doel) return { ok: false, reden: 'geen' };
  const spot = landingsplek(doel, ikSlot, vrij);
  if (!spot) return { ok: false, reden: 'plek' };
  const n = world && world.coopNet;
  if (n && n.role === 'client') return reisVerzoek(world, spot, 0) ? { ok: true, reden: 'ok', spot } : { ok: false, reden: 'plek' };
  if (world && typeof world.coopReisPlek === 'function') return world.coopReisPlek(spot) === false ? { ok: false, reden: 'plek' } : { ok: true, reden: 'ok', spot };
  return { ok: false, reden: 'plek' };
}

// De keuzelijst uit de wereld, voor wie het spel opende en voor een gast gelijk: de rijen van de spelerslijst (world.coopSpelers, met plek en naam) en de
// partnerstanden (world.coopPartners: plek, status). Iemand die neer is of weg wordt niet aangeboden (reisDoelen slaat wie 'wacht' of 'lokaal' is over).
// Geeft { spelers, lichamen, ikSlot, doelen } zodat een kaartscherm de doelen toont en reisNaarSpeler(world, slot, keuzes) uitvoert. Geen DOM.
export function reisKeuzes(world) {
  const rijen = (world && Array.isArray(world.coopSpelers) ? world.coopSpelers : []).filter((r) => r && Number.isInteger(r.slot));
  const partners = world && Array.isArray(world.coopPartners) ? world.coopPartners : [];
  const ikRij = rijen.find((r) => r.jij);
  const ikSlot = ikRij ? ikRij.slot : 0;
  const spelers = rijen.filter((r) => !r.jij).map((r) => ({ slot: r.slot, naam: r.naam }));
  const lichamen = {};
  for (const r of rijen) {
    if (r.jij) continue;
    const p = partners.find((q) => q && q.slot === r.slot);
    if (!p || !p.zichtbaar || !ok(p.x) || !ok(p.y)) continue;
    lichamen[r.slot] = { x: p.x, y: p.y, inVeh: p.status === 'voertuig' || p.status === 'rijdt', wacht: p.status === 'neer' || p.status === 'weg' };
  }
  return { spelers, lichamen, ikSlot, doelen: reisDoelen(spelers, lichamen, ikSlot) };
}
// Reis naar speler `slot` met de keuzes uit de wereld. Een melding als het niet lukt (REIS_NAAR_TEKST); geeft { ok, reden }.
export function reisNaarSpelerUitWereld(world, slot, { vrij = null } = {}) {
  const r = reisNaarSpeler(world, slot, { ...reisKeuzes(world), vrij });
  if (!r.ok && world && typeof world.addMessage === 'function' && REIS_NAAR_TEKST[r.reden]) world.addMessage(REIS_NAAR_TEKST[r.reden], 3);
  return r;
}

// ---- de contextping: 'Kijk daar' wijst op wat je ziet in plaats van altijd 25 m vooruit. kandidaten: [{ x, y, gewicht, soort }] (een kaartdoel weegt
// zwaarder dan een voertuig); alleen wat binnen de kijkkegel en de afstand valt telt, het zwaarste dichtbij wint. Zonder kandidaat: 25 m vooruit.
const CONTEXT_KEGEL = 0.45;    // rad aan weerszijden van waar je naar kijkt (ongeveer 26 graden)
export const CONTEXT_MAX_M = 70;
const CONTEXT_MIN_M = 3;       // wat je al aanraakt hoef je niet aan te wijzen
export function contextPlek(lichaam, kandidaten) {
  if (!lichaam || !ok(lichaam.x) || !ok(lichaam.y)) return null;
  const hoek = ok(lichaam.angle) ? lichaam.angle : 0;
  let best = null, bs = 0;
  for (const k of kandidaten || []) {
    if (!k || !ok(k.x) || !ok(k.y)) continue;
    const dx = k.x - lichaam.x, dy = k.y - lichaam.y, d = Math.hypot(dx, dy);
    if (d < CONTEXT_MIN_M || d > CONTEXT_MAX_M) continue;
    const verschil = Math.abs(((Math.atan2(dy, dx) - hoek + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI);
    if (verschil > CONTEXT_KEGEL) continue;
    const score = (ok(k.gewicht) ? k.gewicht : 1) / (1 + d / 20) * (1 - verschil / (CONTEXT_KEGEL * 2));
    if (score > bs) { bs = score; best = { x: k.x, y: k.y, soort: k.soort || 'doel' }; }
  }
  return best || { x: lichaam.x + Math.cos(hoek) * KIJK_AFSTAND, y: lichaam.y + Math.sin(hoek) * KIJK_AFSTAND, soort: 'vooruit' };
}
