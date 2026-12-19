// Overgangsbogen en tijdsduurtabel van de animatiebibliotheek (#1310, bouwt voort op animstate.js en animmachine.js).
// animstate.js kiest de toestand en geeft per overgang een mengduur (fade) en een lineaire mengfactor sm.k. Hier staat wat daarbij hoort:
//  - per overgang een boog (curve): 'soepel' (smoothstep, voor lopen, stoppen, zitten), 'uit' (snel weg van de oude houding, zacht
//    aankomen: voor acties zoals springen, bedienen en pakken) en 'lineair' (de loopruimte, waar de gewichten zelf al lineair zijn);
//  - de tijdsduurtabel: elke overgang valt in een klasse met een bovengrens: 'actie' en 'loop' hooguit 0,2 s (de eis van de issue: geen
//    abrupte sprongen en niet traag), 'herstel' hooguit 0,3 s (terug naar idle na een filmpje, een val, het opstaan of uitstappen: het lichaam
//    zoekt zijn rust), 'rustig' hooguit 0,5 s voor wie gaat zitten, zwemmen of klimmen (een lichaam dat van houding
//    wisselt mag wat langer), 'knip' alleen naar een cutscene (0 s, die neemt het beeld over);
//  - mengGewicht(k, boog): het gewicht van de nieuwe toestand op mengfactor k, zodat modularpeople.js de bogen gebruikt;
//  - bogenTabel() en tabelBevindingen(): de hele tabel als data en de controle op de grenzen, voor scripts/animovergangen_test.mjs.
// Pure data en logica, zonder three.js en zonder allocaties per beeld. Samen spelen: lokaal afgeleid; over het net gaat alleen encodeAnimState.
import { STATES, STATE_IDS, TRANSITIONS } from './animstate.js';

export const BOGEN = Object.freeze({
  lineair: (k) => k,
  soepel: (k) => k * k * (3 - 2 * k),
  uit: (k) => 1 - (1 - k) * (1 - k),
});

export const KLASSEN = Object.freeze({
  actie: { max: 0.2, boog: 'uit' },
  loop: { max: 0.2, boog: 'soepel' },
  herstel: { max: 0.3, boog: 'soepel' },
  rustig: { max: 0.5, boog: 'soepel' },
  knip: { max: 0, boog: 'lineair' },
});

const ACTIE = new Set(['jump', 'fall', 'land', 'knockdown', 'interact', 'pickup', 'push', 'crouch', 'emote', 'turn']);
const RUSTIG = new Set(['sit', 'swim', 'climb', 'enter', 'exit', 'drive', 'ride']);

// De klasse van een overgang: bepaald door de toestand waar hij heen gaat (en een paar uitzonderingen op waar hij vandaan komt).
export function klasseVan(from, to) {
  if (to === 'cutscene') return 'knip';
  if (to === 'idle' && (from === 'cutscene' || from === 'getup' || from === 'exit')) return 'herstel';
  if (from === 'knockdown') return 'herstel';
  if (from === 'sit' || from === 'swim' || from === 'climb') return 'rustig';
  if (RUSTIG.has(to)) return 'rustig';
  if (ACTIE.has(to)) return 'actie';
  return 'loop';
}

// Eén rij per overgang: { from, to, fade, klasse, boog }. from '*' blijft '*' (vanuit elke toestand).
export function bogenTabel() {
  return TRANSITIONS.map((t) => {
    const klasse = klasseVan(t.from, t.to);
    return { from: t.from, to: t.to, fade: t.fade, klasse, boog: KLASSEN[klasse].boog };
  });
}

// De boog van de lopende overgang (sm.prev -> sm.s); zonder bekende overgang de zachte boog.
const BY_PAIR = new Map();
for (const r of bogenTabel()) BY_PAIR.set(r.from + '>' + r.to, r.boog);
export function boogVoor(fromId, toId) {
  const from = STATE_IDS[fromId], to = STATE_IDS[toId];
  return BY_PAIR.get(from + '>' + to) || BY_PAIR.get('*>' + to) || 'soepel';
}

// Gewicht van de nieuwe toestand op mengfactor k (0..1) volgens de boog; de oude krijgt 1 min dit.
export function mengGewicht(k, boog = 'soepel') {
  const f = BOGEN[boog] || BOGEN.soepel;
  const x = k <= 0 ? 0 : k >= 1 ? 1 : k;
  return f(x);
}

// Het gewicht voor de machine nu (sm.prev, sm.s, sm.k); allocatievrij.
export const gewichtNu = (sm) => (sm.k >= 1 ? 1 : mengGewicht(sm.k, boogVoor(sm.prev, sm.s)));

// De controle op de tabel: elke overgang binnen de grens van zijn klasse en elke toestand met een doel én een uitweg.
export function tabelBevindingen() {
  const uit = [];
  for (const r of bogenTabel()) {
    const max = KLASSEN[r.klasse].max;
    if (r.fade > max + 1e-9) uit.push(`${r.from} -> ${r.to}: ${r.fade} s is meer dan de ${max} s van klasse ${r.klasse}`);
    if (r.klasse === 'knip' && r.fade !== 0 && r.to === 'cutscene') uit.push(`${r.from} -> ${r.to}: een knip heeft 0 s`);
    if (r.klasse !== 'knip' && !(r.fade > 0)) uit.push(`${r.from} -> ${r.to}: geen menging`);
  }
  for (const id of STATE_IDS) if (!(id in STATES)) uit.push('onbekende toestand ' + id);
  return uit;
}
