// Contacten reageren op je naam, je wanted en het uur (golf4-g2-npc, bellenreactie.js, phone.js).
import fs from 'node:fs';
import { phoneReaction, PHONE_REACTION_IDS, ALL_PHONE_LINES } from '../game/js/bellenreactie.js';
let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL', name); } };
for (const id of PHONE_REACTION_IDS) {
  ok(phoneReaction(id, { wanted: 2 }) && /politie/i.test(phoneReaction(id, { wanted: 2 })), `${id}: wanted`);
  ok(phoneReaction(id, { score: 5 }) && phoneReaction(id, { score: 95 }) && phoneReaction(id, { hour: 3 }), `${id}: naam en uur`);
  ok(phoneReaction(id, { wanted: 0, score: 50, hour: 14 }) === null, `${id}: een gewone middag geen opmerking`);
  ok(phoneReaction(id, { wanted: 3, score: 5, hour: 2 }) === phoneReaction(id, { wanted: 3 }), `${id}: wanted gaat voor`);
}
ok(phoneReaction('onbekend', { wanted: 5 }) === null, 'een onbekend contact zegt niets');
ok(ALL_PHONE_LINES.every((l) => !/winter|sneeuw|ijs/i.test(l)), 'altijd zomer');
const src = fs.readFileSync(new URL('../game/js/phone.js', import.meta.url), 'utf8');
ok(src.includes('phoneReaction(c.contact.id') && src.includes('c.reageerde'), 'phone.js zet de reactie voor het antwoord, één keer per gesprek');
console.log(`bellenreactie_test: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
