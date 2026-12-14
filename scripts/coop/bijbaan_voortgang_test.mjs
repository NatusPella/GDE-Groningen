// Samen spelen (#1609, audit-samenspelen B3): wie een ronde bij een ander werkt, boekt rondes, verdiensten en baanniveau in zijn EIGEN voortgang.
// De host stuurt de baan (job) mee in het bericht 'beloning'; de gast boekt het eenmalig per gebeurtenis-id via sideJobActions.boekGastRonde.
//   node scripts/coop/bijbaan_voortgang_test.mjs
import '../node3d.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const S = await import('../../game/js/sidejobs.js');
let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
const eq = (a, b, m) => { n++; assert.equal(a, b, m); };

eq(S.jobLevel('bezorger'), 1, 'een nieuwe save begint op niveau 1');
eq(S.boekGastRonde('bestaat-niet', 50), null, 'een onbekende baan boekt niets');
const eerste = S.boekGastRonde('bezorger', 40);
ok(eerste && eerste.voor === 1, 'de eerste ronde bij een ander wordt geboekt');
let rec = S.getSideJobSave().jobs.bezorger;
eq(rec.rounds, 1, 'rondeteller van de gast');
eq(rec.earned, 40, 'verdiensten van de gast');
for (let i = 0; i < 12; i++) S.boekGastRonde('bezorger', 40);
ok(S.jobLevel('bezorger') >= 2, 'na genoeg rondes bij een ander haalt de gast niveau 2 (dealerontgrendeling is haalbaar)');
rec = S.getSideJobSave().jobs.bezorger;
eq(rec.rounds, 13, '13 rondes geboekt');

// de bedrading: bericht en ontvanger
const net = readFileSync(new URL('../../game/js/coopnet.js', import.meta.url), 'utf8');
ok(/\{ job: extra\.job\.slice/.test(net), 'payGuest stuurt de baan mee');
ok(/boekGastRonde\(body\.job/.test(net), 'de gast boekt de ronde in zijn eigen voortgang');
const bb = readFileSync(new URL('../../game/js/coopbijbaan.js', import.meta.url), 'utf8');
ok(/job: id \}/.test(bb), 'bijbaanBeloning noemt de baan in de beloning');
const sj = readFileSync(new URL('../../game/js/sidejobs.js', import.meta.url), 'utf8');
ok(/boekGastRonde: \(id, geld\)/.test(sj), 'sideJobActions biedt boekGastRonde');
console.log(`bijbaan_voortgang_test: ${n} controles ok`);
