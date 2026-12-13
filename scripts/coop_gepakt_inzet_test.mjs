// Samen spelen (#1597): een gast die gepakt wordt verliest ook zijn eigen verse buit en staat bekend bij de politie, per speler.
//   node scripts/coop_gepakt_inzet_test.mjs
import assert from 'node:assert/strict';
import { gastGepaktBoete } from '../game/js/coopgastneer.js';
import { noteBuit, bekendNu, BEKEND_S } from '../game/js/gepaktinzet.js';
import { bustFineIn } from '../game/js/economy.js';
import { scaleFine } from '../game/js/difficulty.js';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const wereld = (money) => { const msgs = []; return { money, time: 100, addMessage: (t) => msgs.push(t), msgs }; };

// met verse buit: boete en buit gaan eraf, bekendheid aan
const g = wereld(1000); noteBuit(g, 300, 90);
const boete = Math.floor(scaleFine(bustFineIn(3, 1000, null)));
gastGepaktBoete(g, { wanted: 3 });
ok(g.money === 1000 - boete - 300, `boete en buit eraf (${g.money})`);
ok(g.buit === null && bekendNu(g, 101) && g.bekendTot === 100 + BEKEND_S, 'buit leeg, acht minuten bekend');
ok(g.msgs.some((m) => /buit in beslag/.test(m)), 'de melding noemt de buit');

// zonder buit: alleen de bekendheid
const h = wereld(500); gastGepaktBoete(h, { wanted: 2 });
ok(bekendNu(h, 101) && h.msgs.some((m) => /bekend bij de politie/.test(m)), 'zonder buit: alleen bekendheid');

// tijdens een missie kost het niets
const m = wereld(800); noteBuit(m, 200, 90); gastGepaktBoete(m, { wanted: 4, m: 1 });
ok(m.money === 800 && !bekendNu(m, 101), 'missie: geen boete, geen beslag, niet bekend');

// per speler: de wereldstand van een andere gast verandert niet
const a = wereld(1000), b = wereld(1000); noteBuit(a, 100, 90); noteBuit(b, 100, 90);
gastGepaktBoete(a, { wanted: 1 });
ok(b.buit && b.buit.bedrag === 100 && !bekendNu(b, 101), 'een andere gast houdt zijn buit');
// nooit meer dan op zak
const c = wereld(50); noteBuit(c, 900, 90); gastGepaktBoete(c, { wanted: 5 });
ok(c.money >= 0, 'nooit een negatief saldo');
console.log(`coop_gepakt_inzet_test: ${n} ok`);
