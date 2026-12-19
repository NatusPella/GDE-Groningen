// De animatietabel van animstate.js als gewone toestandsmachine (#1605 punt 33, audit toestandsmachines 13-12, ADR 0051).
// ADR 0051 zegt 'één machine voor elke mens'; statemachine.js validateMachine keurde de vorm van animstate.js nog af: toestanden zonder
// uitweg en 'enter' dat bleef hangen. Hier staat de omzetting, puur en zonder wereld: animDefinition() bouwt uit STATES en TRANSITIONS
// een definitie die validateMachine goedkeurt, zonder dat animstate.js (en dus het netwerk-id van elke toestand) verandert.
//  - een toestand die loopt (loop) wacht op de parameters van de mens (waitsForPlayer);
//  - een one-shot krijgt maxS = 2 x zijn duur + 0,5 s met onTimeout naar idle (de tijd is een vangnet; stepAnimState kijkt zelf naar done);
//  - een val (knockdown) wacht: wie uitgeschakeld blijft (dood, opgepakt) blijft liggen.
// bereikbaarheid(scenarios) draait de echte stepAnimState over een lijst parametersets en meldt welke toestanden nooit voorkwamen:
// zo kan een test aantonen dat elke toestand met parameters die het spel echt zet bereikbaar is (scripts/animmachine_test.mjs).
// Samen spelen: lokale data; over het net gaat alleen encodeAnimState.
import { STATES, STATE_IDS, TRANSITIONS, createAnimState, stepAnimState, stateName } from './animstate.js';
import { validateMachine } from './statemachine.js';

export function animDefinition() {
  const states = {};
  for (const id of STATE_IDS) {
    const st = STATES[id];
    if (id === 'knockdown' || st.loop) states[id] = { waitsForPlayer: true };
    else states[id] = { maxS: Math.round((2 * (st.dur || 1) + 0.5) * 100) / 100, onTimeout: 'idle' };
  }
  const seen = new Set();
  const transitions = [];
  for (const t of TRANSITIONS) {
    const key = t.from + '>' + t.to;
    if (seen.has(key)) continue;           // enter -> drive voor twee voertuigsoorten telt als één rand
    seen.add(key);
    transitions.push([t.from, 'naar-' + t.to, t.to]);
  }
  return { name: 'animstate', initial: 'idle', states, transitions };
}

// Alle bevindingen van validateMachine voor de animatietabel (leeg = gezond).
export const animBevindingen = () => validateMachine(animDefinition());

// Welke toestanden kwamen in deze scenario's voor? scenarios: [{ p: parameters, secs }]. Geeft { gezien: Set, gemist: [ids] }.
export function bereikbaarheid(scenarios, dt = 1 / 30) {
  const sm = createAnimState();
  const gezien = new Set([stateName(sm)]);
  for (const sc of scenarios) {
    for (let t = 0; t < (sc.secs || 1); t += dt) {
      stepAnimState(sm, sc.p, dt);
      gezien.add(stateName(sm));
    }
  }
  return { gezien, gemist: STATE_IDS.filter((id) => !gezien.has(id)) };
}
