// Pure test van het gedeelde missiefeedback-component (#1544) en de padel-stap met cooldown (#1546): scripts/missiefeedback_test.mjs
import assert from 'node:assert/strict';
import { formatRest, voortgangTekst, wachtRegel, bezetRegel, maatStaat, MAAT_DREMPELS, deelKlaarTekst, missieFeedbackModel } from '../game/js/missiefeedback.js';
import { isPadelStap, padelStapVoortgang, baanRest, kiesBaan } from '../game/js/padelstatus.js';
import { soepHudModel, soepOordeel, soepMaat } from '../game/js/soepstatus.js';
import { simHudHtml } from '../game/js/simhud.js';

// tijd en tekst
assert.equal(formatRest(30), '0:30'); assert.equal(formatRest(239.2), '4:00'); assert.equal(formatRest(-5), '0:00'); assert.equal(formatRest(0.1), '0:01');
assert.equal(voortgangTekst(1, 2, 'potjes'), '1 van 2 potjes'); assert.equal(voortgangTekst(5, 2), '2 van 2'); assert.equal(voortgangTekst(3, 0, 'ritten'), '3 ritten');
assert.equal(wachtRegel({ wat: 'Volgend potje', restS: 30 }), 'Volgend potje over 0:30');
assert.equal(bezetRegel('Baan', 239), 'Baan bezet: nog 3:59'); assert.equal(bezetRegel('Baan', 0), 'Baan bezet');

// de maat: drempels eerlijk en meetbaar
assert.equal(maatStaat(1), 'goed'); assert.equal(maatStaat(MAAT_DREMPELS.goed), 'goed'); assert.equal(maatStaat(0.59), 'let-op');
assert.equal(maatStaat(MAAT_DREMPELS.letOp), 'let-op'); assert.equal(maatStaat(0.29), 'laag'); assert.equal(maatStaat(NaN), 'laag');

// meldingen na een deel
assert.match(deelKlaarTekst({ n: 1, van: 2 }), /Potje 1 van 2 gespeeld\. Nog 1 te gaan: ga direct door/);
assert.match(deelKlaarTekst({ n: 1, van: 2, wacht: { restS: 30, reden: 'de baan is even bezet' } }), /over 0:30/);
assert.match(deelKlaarTekst({ n: 2, van: 2 }), /Opdracht klaar/);

// het model: wachten wint van de maat, de meter loopt leeg, de zin zegt reden en tijd
const wacht = missieFeedbackModel({ id: 'x', titel: 'Speel 2 potjes', voortgang: { n: 1, van: 2, eenheid: 'potjes' }, wacht: { reden: 'Even bijkomen', wat: 'Volgend potje', restS: 30, totaalS: 60 }, maat: { naam: 'm', fractie: 1 } });
assert.equal(wacht.primair.waarde, '1/2'); assert.equal(wacht.meter.pct, 50); assert.equal(wacht.meter.label, '0:30'); assert.match(wacht.nu, /Even bijkomen\. Volgend potje over 0:30/);
const geenWacht = missieFeedbackModel({ id: 'x', titel: 't', wacht: { restS: 0 }, nu: 'Ga door', maat: { naam: 'Soep', fractie: 0.5 } });
assert.equal(geenWacht.nu, 'Ga door'); assert.equal(geenWacht.meter.staat, 'let-op'); assert.match(geenWacht.meter.label, /let op/, 'de staat staat ook in woorden');
assert.equal(missieFeedbackModel(null), null);
assert.match(simHudHtml(wacht), /Volgend potje over 0:30/, 'de strook toont het model');

// #1546 padel: potje 1, cooldown, potje 2, stapvoltooiing
const stap = { id: 'h3x-padel', kind: 'activity', goal: { type: 'padel', rounds: 2 } };
assert.ok(isPadelStap(stap)); assert.ok(isPadelStap({ id: 's-padel' })); assert.ok(!isPadelStap({ id: 'M01', kind: 'mission' })); assert.equal(padelStapVoortgang({ id: 'M01' }, {}, 0), null);
const basis = { matches: 3 };
let matches = 3, nu = 1000;
const baan = { x: 10, y: 0, nextAt: 0 };
assert.deepEqual(padelStapVoortgang(stap, basis, matches), { n: 0, van: 2, klaar: false });
// potje 1 klaar: de baan krijgt een cooldown van 240 s
matches++; baan.nextAt = nu + 240;
let v = padelStapVoortgang(stap, basis, matches);
assert.deepEqual(v, { n: 1, van: 2, klaar: false }, 'potje 1 telt mee, de stap is nog niet klaar');
assert.equal(baanRest({ nextAt: baan.nextAt, nu, stapActief: true }), 0, 'in de stap blokkeert de cooldown het volgende potje niet');
assert.equal(baanRest({ nextAt: baan.nextAt, nu, stapActief: false }), 240, 'buiten een stap geldt de cooldown, met tijd');
assert.equal(kiesBaan([baan], { x: 0, y: 0 }, { nu, stapActief: true }), baan, 'de navigatie wijst naar de baan: hij is bruikbaar');
// potje 2 direct (zonder de cooldown af te wachten): de stap is af
nu += 20; matches++;
v = padelStapVoortgang(stap, basis, matches);
assert.deepEqual(v, { n: 2, van: 2, klaar: true }, 'potje 2 maakt de stap af');
// geen basis (stap nog niet begonnen): nooit klaar, geen verrekening met oude potjes
assert.equal(padelStapVoortgang(stap, {}, 99).klaar, false);
// potjes van voor het begin van de stap tellen niet mee
assert.equal(padelStapVoortgang(stap, { matches: 5 }, 5).n, 0);
// een stap van één potje (de standaard): rounds ontbreekt
assert.equal(padelStapVoortgang({ id: 'x', goal: { type: 'padel' } }, { matches: 0 }, 1).klaar, true);

// de navigatie wijst niet naar een baan die bezet is als er een vrije is, en anders naar de kortste wachttijd
const dichtbij = { id: 'a', x: 5, y: 0, nextAt: nu + 100 }, ver = { id: 'b', x: 400, y: 0, nextAt: 0 }, ver2 = { id: 'c', x: 300, y: 0, nextAt: nu + 30 };
assert.equal(kiesBaan([dichtbij, ver], { x: 0, y: 0 }, { nu, stapActief: false }), ver, 'de vrije baan wint van de dichtstbijzijnde bezette');
assert.equal(kiesBaan([dichtbij, ver2], { x: 0, y: 0 }, { nu, stapActief: false }), ver2, 'allemaal bezet: de kortste wachttijd');
assert.equal(kiesBaan([dichtbij, ver], { x: 0, y: 0 }, { nu, stapActief: true }), dichtbij, 'in de stap is elke baan bruikbaar: de dichtstbijzijnde');
assert.equal(kiesBaan([], { x: 0, y: 0 }, { nu, stapActief: false }), null);

// #1544 soep: het morsmodel, de meter en het eindoordeel
const s0 = { drops: 3, done: 1, spill: 0, maxSpill: 4 };
const m0 = soepHudModel(s0);
assert.equal(m0.primair.waarde, '1/3'); assert.equal(m0.meter.pct, 100); assert.equal(m0.meter.staat, 'goed'); assert.ok(!m0.slecht); assert.match(m0.nu, /fooi blijft intact/);
const m1 = soepHudModel({ ...s0, spill: 2 }); // 50% over
assert.equal(m1.meter.pct, 50); assert.equal(m1.meter.staat, 'let-op'); assert.match(m1.nu, /gemorst/);
const m2 = soepHudModel({ ...s0, spill: 3.2 }); // 20% over
assert.equal(m2.meter.staat, 'laag'); assert.ok(m2.slecht); assert.match(m2.nu, /bijna leeg/);
assert.match(soepHudModel(s0, { knoeiNu: true }).nu, /Gemorst!/); assert.ok(soepHudModel(s0, { knoeiNu: true }).slecht);
assert.equal(soepHudModel(null), null);
assert.match(soepOordeel(s0), /Geen druppel/); assert.match(soepOordeel({ ...s0, spill: 2 }), /50% van de soep gemorst/);
assert.match(simHudHtml(m1), /Soep in de pan/);
// de gecombineerde maat (eigenaar 12-12): de slechtste van soep en tijd, met de naam van wat nu weegt
assert.deepEqual(soepMaat(0.9, null), { fractie: 0.9, naam: 'Soep in de pan' }, 'zonder klok telt alleen de soep');
assert.deepEqual(soepMaat(0.9, { restS: 20, totaalS: 100 }), { fractie: 0.2, naam: 'Tijd' }, 'de tijd weegt zwaarder dan de soep');
assert.deepEqual(soepMaat(0.4, { restS: 80, totaalS: 100 }), { fractie: 0.4, naam: 'Soep in de pan' }, 'de soep weegt zwaarder');
const mt = soepHudModel(s0, { tijd: { restS: 10, totaalS: 100 } });
assert.equal(mt.meter.staat, 'laag'); assert.equal(mt.meter.naam, 'Tijd'); assert.ok(mt.slecht); assert.match(mt.nu, /klok loopt bijna af/);
assert.equal(soepHudModel(s0, { tijd: { restS: 90, totaalS: 100 } }).meter.staat, 'goed', 'ruim op tijd en geen morsen: goed');

console.log('missiefeedback_test: OK');
