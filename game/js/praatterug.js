// Praat terug (golf4-g2-npc, audit3 pakket B): één toets (0) om de dichtstbijzijnde voorbijganger te groeten of aan te spreken, en
// "Sorry, hier" om een getuige die belt om te praten in plaats van te slaan. Pure regels, Node-safe, zonder wereld: praatteruglive.js
// stuurt ze aan. Het antwoord komt uit wat er al is: de bewonersgroet (residents.js), de groetzinnen (pedgreet.js), de zinnen op je
// kleren (outfitreact.js) en het opgevangen gebabbel (gebabbel.js, één spreker); er is geen nieuwe opname nodig.
//
// Samen spelen: lokaal per speler. Wie het spel opende praat met de voorbijgangers van zijn eigen wereld; een gast praat met de
// voorbijgangers uit de snapshot van de host, met zijn eigen naam, tellers en geld, en zet het antwoord als los tekstballonnetje.
// Het "Sorry" van een getuige kost geld van de speler zelf. De getuige is van de wereld van de host, dus een gast vraagt de host hem te sussen
// (multiplayersorry.js, #1692): de host rekent met de plek, het geld en de sterren van die gast en betaalt niets; de gast betaalt zelf bij het antwoord.
import { GREET_LINES } from './pedgreet.js';
import { residentGreeting } from './residents.js';
import { outfitLine } from './outfitreact.js';
import { rollGebabbel, partOf, wetOf, areaOf } from './gebabbel.js';

export const TALK_REACH = 3.4;          // m
export const TALK_PED_COOLDOWN_S = 25;  // dezelfde voorbijganger antwoordt niet steeds
export const TALK_GAP_S = 1.2;          // nooit een salvo
export const TALK_SHOW_S = 3.6;
export const TALK_KEY = '0';

export const FEAR_LINES = ['Alsjeblieft, ik wil geen gedoe.', 'Ik heb niks gezien!', 'Blijf bij me uit de buurt, hè?'];
export const COLD_LINES = ['Wat moet je van mij?', 'Loop maar door, hè.', 'Ik heb weinig met je te maken.'];
const COLD_BELOW = 30;           // reputatie waaronder mensen kortaf zijn
const WARM_FROM = 60;            // en vanaf hier vriendelijk
export const WARM_LINES = ['Fijn dat je even stilstaat.', 'Jou ken ik van de krant, toch? Goeie dingen.', 'Mooi dat je er bent, hoor!'];

const pick = (list, roll) => list[Math.floor(Math.max(0, Math.min(0.999999, Number.isFinite(roll) ? roll : 0)) * list.length)];

// Kan deze voorbijganger nu aangesproken worden? (een agent, iemand in een scène, op de grond of aan de telefoon niet)
export function talkable(p, now) {
  if (!p || p.isCop || p.agent || p.scene || p.ragdoll || p.carry) return false;
  if (p.state === 'dead' || p.state === 'flee' || p.state === 'call' || p.state === 'knockedDown') return false;
  if ((p.speechUntil || 0) > now + 1.5) return false;
  return !((now - (p._talkedAt ?? -99)) < TALK_PED_COOLDOWN_S);
}

// De dichtstbijzijnde voorbijganger binnen bereik (of null). peds: lijst met { x, y, ... }.
export function nearestTalkable(peds, px, py, now, reach = TALK_REACH) {
  let best = null, bestD = reach * reach;
  for (const p of peds || []) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const d = (p.x - px) * (p.x - px) + (p.y - py) * (p.y - py);
    if (d > bestD || !talkable(p, now)) continue;
    best = p; bestD = d;
  }
  return best;
}

// Wat de voorbijganger antwoordt. ctx: { res (bewoner of null), speler (naam), gezien (dagen ontmoet), score (reputatie), sterren,
// worn (je kleren), ch (personage), hour, streekId, y, weer (kind), roll, roll2, roll3 }. Geeft { line, mood, rep } waarbij rep de
// verandering van je naam is (hoogstens iets kleins; de aanroeper begrenst het tot één keer per speldag).
export function talkReply(ctx = {}) {
  const { res = null, speler = '', gezien = 0, score = 50, sterren = 0, worn = null, ch = null, hour = 12, streekId = null, y = 0, weer = null } = ctx;
  const roll = ctx.roll ?? 0, roll2 = ctx.roll2 ?? 0, roll3 = ctx.roll3 ?? 0;
  if (sterren > 0) return { line: pick(FEAR_LINES, roll), mood: 'bang', rep: 0 };
  if (score < COLD_BELOW) return { line: pick(COLD_LINES, roll), mood: 'koel', rep: 0 };
  if (res && roll2 < 0.7) return { line: residentGreeting(res, speler, gezien, roll), mood: 'warm', rep: 0.3 };
  const kleren = worn && roll3 < 0.4 ? outfitLine(worn, roll, ch) : null;
  if (kleren) return { line: kleren, mood: 'warm', rep: 0.3 };
  if (score >= WARM_FROM && roll2 < 0.35) return { line: pick(WARM_LINES, roll), mood: 'warm', rep: 0.3 };
  if (roll2 < 0.55) {
    const g = rollGebabbel(areaOf(streekId, y), partOf(hour), wetOf(weer, hour), () => roll, [], 1);
    const l = g && g.lines && g.lines[0] ? g.lines[0][1] : null;
    if (l) return { line: l, mood: 'neutraal', rep: 0.3 };
  }
  return { line: pick(GREET_LINES, roll), mood: 'warm', rep: 0.3 };
}

// ---- "Sorry, hier": een getuige die belt omkopen, zonder geweld ----
// Wat de getuige wil zien, naar wat je deed. De som gaat van jouw portemonnee naar zijn zak; een bedrag onder het bedrag lukt niet.
export const SORRY_FEE = { shot: 120, boom: 200, hit: 100, theft: 150, bike: 60, default: 80 };
export function sorryFee(kind) { return SORRY_FEE[kind] || SORRY_FEE.default; }
export const SORRY_REACH = 4.2;   // m: je moet erbij staan
// Kan dit? call = { kind, ped } (het lopende telefoontje), speler { x, y }, geld, sterren (al gezocht: te laat).
export function sorryPlan(call, speler, money, sterren = 0, korting = 1) {
  if (!call || !call.ped || !speler) return { ok: false, why: 'geen' };
  if (sterren > 0) return { ok: false, why: 'telaat' };
  if (Math.hypot(call.ped.x - speler.x, call.ped.y - speler.y) > SORRY_REACH) return { ok: false, why: 'ver' };
  const fee = Math.max(1, Math.round(sorryFee(call.kind) * (korting > 0 && korting < 1 ? korting : 1))); // #1618: een bekende vraagt minder (kennissen.js sorryKorting)
  if (!(money >= fee)) return { ok: false, why: 'arm', fee };
  return { ok: true, fee };
}
export const SORRY_REPLIES = ['Nou, vooruit dan. Ik heb niks gezien.', 'Dat is aardig van je. Vergeten is het.', 'Oké, ik bel niet. Maar doe het niet nog eens.'];
export const SORRY_TEXT = {
  ok: (fee) => `Sorry, hier is €${fee}. Hij belt niet.`,
  arm: (fee) => `Je hebt geen €${fee} bij je om het goed te maken.`,
  ver: () => 'Ga bij de bellende getuige staan om sorry te zeggen.',
  telaat: () => 'Te laat: de politie is al onderweg.',
};
export const sorryReply = (roll) => pick(SORRY_REPLIES, roll);
