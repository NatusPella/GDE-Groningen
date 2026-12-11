// Test voor game/js/spelstatus.js: kopband, strook Aandacht, verlies, vergelijking, vasthouden, uitslagbon en de naam van de hoofdpersoon.
import assert from 'node:assert/strict';
import { kopStatus, aandachtRegels, verliesSinds, verliesTekst, slotVergelijk, vraagtVasthouden, uitslagBon, sprekerNaam, zonderSpreker, GEZONDHEID_LAAG, LANG_GELEDEN_MIN, VASTHOUD_MS } from '../game/js/spelstatus.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

// kopband
let k = kopStatus({ money: 12840, health: 100, wanted: 0 });
eq([k.geld, k.gezond, k.gezocht, k.gezondLaag], ['€12.840', 100, 'Niet', false], 'gewone stand');
k = kopStatus({ money: 5, health: GEZONDHEID_LAAG - 1, wanted: 3 });
ok(k.gezondLaag && k.gezocht === '3 sterren' && k.sterren === 3, 'laag en gezocht');
eq(kopStatus({ wanted: 1 }).gezocht, '1 ster', 'enkelvoud');
eq(kopStatus({ money: NaN, health: undefined, wanted: 99 }).sterren, 5, 'NaN en te veel sterren worden begrensd');
eq(kopStatus({ money: -50 }).geld, '€0', 'geen negatief geld');
eq(kopStatus({ health: 140 }).gezond, 100, 'gezondheid begrensd');

// strook Aandacht
let a = aandachtRegels({});
eq([a.regels.length, a.meer], [0, 0], 'zonder bronnen verdwijnt de strook');
a = aandachtRegels({ ongelezen: 2, evenement: { naam: 'Kermis', sub: 'Grote Markt' }, minutenSindsOpslaan: 40 });
eq(a.regels.map((r) => r.soort), ['vandaag', 'nieuw', 'nu'], 'drie bronnen, drie regels');
ok(a.regels[1].kop === 'Je hebt 2 berichten', 'meervoud berichten');
a = aandachtRegels({ ongelezen: 1, evenement: { naam: 'Kermis' }, minutenSindsOpslaan: LANG_GELEDEN_MIN, max: 2 });
eq([a.regels.length, a.meer], [2, 1], 'meer dan het maximum telt als +n');
eq(aandachtRegels({ minutenSindsOpslaan: LANG_GELEDEN_MIN - 1 }).regels.length, 0, 'net opgeslagen is geen aandacht');
eq(aandachtRegels({ ongelezen: -3 }).regels.length, 0, 'negatief ongelezen telt niet');

// verlies
let v = verliesSinds({ speeltijd: 1700, money: 13480, missies: 4 }, { speeltijd: 1460, money: 12840, missies: 3 });
eq([v.min, v.geld, v.missies, v.leeg], [4, 640, 1, false], 'verschil sinds de save');
ok(verliesTekst(v, { missieNaam: 'Een middag op het terras' }).includes('+€640') && verliesTekst(v, { missieNaam: 'Een middag op het terras' }).includes('4 min'), 'tekst noemt minuten en geld');
v = verliesSinds({ speeltijd: 100, money: 10, missies: 1 }, { speeltijd: 5000, money: 900, missies: 9 });
ok(v.leeg && verliesTekst(v).startsWith('Je hebt sinds'), 'minder dan de save is geen verlies');
ok(verliesSinds({}, {}).leeg, 'lege invoer is leeg');

// vergelijking bij overschrijven
let c = slotVergelijk({ speeltijd: 18000, character: 'tammo' }, { speeltijd: 22000, character: 'tammo' });
ok(c.veilig && !c.waarschuwing, 'meer speeltijd in het nieuwe spel is veilig');
c = slotVergelijk({ speeltijd: 30000, character: 'tammo' }, { speeltijd: 22000, character: 'tammo' });
ok(!c.veilig && c.meerInOud && c.waarschuwing.includes('meer speeltijd'), 'meer speeltijd in de plek is een waarschuwing');
c = slotVergelijk({ speeltijd: 100, character: 'anita' }, { speeltijd: 200, character: 'tammo' });
ok(!c.veilig && c.anderVerhaal, 'een andere hoofdpersoon is een ander spel');

// vasthouden alleen bij het onomkeerbare
ok(vraagtVasthouden('overschrijven') && vraagtVasthouden('verwijderen') && vraagtVasthouden('terugzetten'), 'onomkeerbaar vraagt vasthouden');
ok(!vraagtVasthouden('laden') && !vraagtVasthouden('nieuw') && !vraagtVasthouden('afsluiten'), 'de rest niet');
eq(VASTHOUD_MS, 600, 'zelfde 600 ms als tweedruk.js');

// uitslagbon
let b = uitslagBon({ busted: true, boete: 120, geld: 12840, missieNaam: 'Een middag op het terras' });
eq([b.over, b.opnieuw, b.regels[0].waarde], ['€12.720', true, '−€120'], 'opgepakt: boete eraf');
b = uitslagBon({ busted: true, boete: 0, geld: 50 });
ok(b.regels[0].waarde === 'geen' && b.over === '€50' && !b.opnieuw, 'gratis arrestatie (geleende missieauto)');
b = uitslagBon({ busted: false, geld: 12840 });
ok(b.over === '€12.840' && b.regels[0].waarde === 'gratis', 'neergaan kost niets');
b = uitslagBon({ busted: false, geld: 10, herstelEscapade: 50 });
ok(b.regels.some((r) => r.waarde === 'nieuw €50'), 'total loss van de Escapade kost geld');
ok(uitslagBon({ busted: true, boete: 999, geld: 10 }).over === '€0', 'nooit onder nul');
ok(uitslagBon({ busted: false, geld: 10, zoekniveau: 2 }).regels.some((r) => r.label === 'Zoekniveau' && r.waarde === 'gewist'), 'neergaan met sterren: de bon zegt dat het zoekniveau weg is');
ok(!uitslagBon({ busted: false, geld: 10 }).regels.some((r) => r.label === 'Zoekniveau'), 'zonder sterren geen regel over het zoekniveau');

// de naam van de hoofdpersoon in de recap
eq([sprekerNaam('tammo'), sprekerNaam('anita'), sprekerNaam(undefined)], ['Tammo', 'Anita', 'Tammo'], 'naam volgt de gekozen hoofdpersoon');
eq(zonderSpreker('Anita: Honderdvijftig euro verdienen.'), 'Honderdvijftig euro verdienen.', 'voorvoegsel van de spreker eraf');
eq(zonderSpreker('Tammo : Eerst geld.'), 'Eerst geld.', 'ook met een spatie');
eq(zonderSpreker('Zonder voorvoegsel.'), 'Zonder voorvoegsel.', 'zonder voorvoegsel blijft hetzelfde');


// S1 (#1475): neergaan met sterren kost de boete van een arrest; de bon zegt dat en rekent het af
b = uitslagBon({ busted: false, boete: 120, geld: 1000, zoekniveau: 2 });
ok(b.regels.some((r) => r.label === 'Boete (gezocht)' && r.soort === 'min') && !b.regels.some((r) => r.label === 'Ziekenhuis'), 'neergaan met sterren: een boete in plaats van een gratis ziekenhuis');
eq(b.over, '€880', 'de boete gaat van het geld af');
b = uitslagBon({ busted: false, boete: 0, geld: 1000 });
ok(b.regels.some((r) => r.label === 'Ziekenhuis' && r.waarde === 'gratis'), 'zonder rekening (geen geld) staat het ziekenhuis als gratis');
// G40 (besluit eigenaar 11-12): flauwgevallen zonder sterren kost de ziekenhuisrekening, en de bon noemt hem zo (niet "Boete (gezocht)")
b = uitslagBon({ busted: false, boete: 80, geld: 800 });
ok(b.regels.some((r) => r.label === 'Ziekenhuisrekening' && r.waarde === '−€80') && !b.regels.some((r) => r.label === 'Boete (gezocht)'), 'zonder sterren: de ziekenhuisrekening op de bon');
eq(b.over, '€720', 'de rekening gaat van het geld af');
// opgepakt: spullen en wapens houd je, de bon zegt het
ok(uitslagBon({ busted: true, boete: 60, geld: 500 }).regels.some((r) => r.label === 'Spullen en wapens' && r.waarde === 'houd je'), 'opgepakt: de bon zegt dat je spullen en wapens houdt');
{
  const { requestRespawn } = await import('../game/js/world.js');
  const { bustFine, hospitalBill, HOSPITAL_MAX } = await import('../game/js/economy.js');
  const w = (wanted) => ({ wanted, money: 1000, player: { inVehicle: null }, pendingRespawn: null, addMessage() {} });
  const a = w(2); requestRespawn(a);
  eq(a.pendingRespawn.moneyPenalty, bustFine(2, 1000), 'requestRespawn: dood met twee sterren kost de arrestboete');
  const c = w(0); requestRespawn(c);
  eq(c.pendingRespawn.moneyPenalty, hospitalBill(1000), 'requestRespawn: flauwgevallen zonder sterren kost de ziekenhuisrekening (G40)');
  eq([hospitalBill(1000), hospitalBill(50000), hospitalBill(0), hospitalBill(-5), hospitalBill(NaN)], [100, HOSPITAL_MAX, 0, 0, 0], 'ziekenhuisrekening: een tiende, hoogstens het plafond, nooit negatief');
  const z = { wanted: 0, money: 0, player: { inVehicle: null }, pendingRespawn: null, addMessage() {} }; requestRespawn(z);
  ok(!(z.pendingRespawn.moneyPenalty > 0), 'requestRespawn: zonder geld kost flauwvallen niets');
  const d = w(3); d.player.inVehicle = { missionCar: true }; requestRespawn(d);
  ok(!(d.pendingRespawn.moneyPenalty > 0), 'requestRespawn: in een geleende missieauto gratis, net als het arrest');
  const e = w(2); requestRespawn(e, { busted: true, moneyPenalty: 77 });
  eq(e.pendingRespawn.moneyPenalty, 77, 'een arrest houdt zijn eigen boete');
}
console.log(`spelstatus_test: ${n} controles ok`);
