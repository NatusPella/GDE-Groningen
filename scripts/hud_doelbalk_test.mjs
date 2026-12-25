// De doelbalk (UI versie 2): node scripts/hud_doelbalk_test.mjs
import { goalStep, goalShort, goalSubShort, goalBearing } from '../game/js/hudgoal.js';

let fails = 0;
const ok = (c, name) => {
  if (!c) {
    fails++;
    console.log('FAIL', name);
  }
};

let s = goalStep('Praat met Berend', 'stap 2/4');
ok(s.total === 4 && s.done === 1 && s.next === 1 && s.sub === '', 'stap 2/4 is een klaar, een bezig, vier stippen');
s = goalStep('Vaar door', 'Positie 2/4 · Controlepunt 3/5');
ok(s.total === 5 && s.done === 2 && s.sub === 'Positie 2/4', 'controlepunt wordt stippen, de positie blijft tekst');
ok(goalStep('Fatbike', 'Geschept: 1/3').total === 0, 'een teller die geen stap is blijft tekst');
ok(goalStep('Lang', 'stap 3/40').total === 0, 'meer dan twaalf stappen: geen stippen');
ok(
  goalShort('Ga naar: Vismarkt', true) === 'Vismarkt' && goalShort('Ga naar: Vismarkt', false) === 'Ga naar: Vismarkt',
  'werkwoord weg alleen met richting',
);
ok(goalShort('Bezig: Soep bezorgen', false) === 'Soep bezorgen', 'Bezig valt weg');
ok(goalSubShort('Volg de gele route · 2,4 km', true) === '', 'route en afstand staan al in de balk');
ok(
  goalSubShort('je verhaalmissie wacht: De flat · wissen via Activiteiten of de kaart · 800 m', true) === '',
  'wachtend verhaal en de uitleg om te wissen staan niet in de balk',
);
ok(goalSubShort('Stap even uit de marker en weer terug', true).startsWith('Stap'), 'een aanwijzing blijft');
ok(goalBearing({ x: 0, y: 0 }, { x: 10, y: 0 }, { upYaw: 0 }) === 0, 'recht vooruit');
ok(goalBearing({ x: 0, y: 0 }, { x: 0, y: 10 }, { upYaw: 0 }) === 90, 'rechts op het scherm, zoals de minimap draait');

console.log(fails ? fails + ' FAIL' : 'hud_doelbalk: ALLES OK');
process.exitCode = fails ? 1 : 0;
