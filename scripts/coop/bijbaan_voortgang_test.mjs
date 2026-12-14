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

// beste reeks en dienstrecord van de gast zelf (#1609): de host stuurt de stand van de dienst mee
let melding = [];
const hoog = S.boekGastRonde('bezorger', 40, { reeks: 5, dienst: 300 });
rec = S.getSideJobSave().jobs.bezorger;
eq(rec.bestStreak, 5, 'de beste reeks van de gast is die van de dienst waar hij aan meewerkte');
S.boekGastRonde('bezorger', 40, { reeks: 2, dienst: 100 });
eq(S.getSideJobSave().jobs.bezorger.bestStreak, 5, 'een lagere reeks verlaagt zijn record niet');
S.boekGastRonde('bezorger', 40);
eq(S.getSideJobSave().jobs.bezorger.bestStreak, 5, 'zonder stand (oude host) blijft het record staan');
S.boekGastRonde('bezorger', 40, { reeks: 'x', dienst: -4 });
eq(S.getSideJobSave().jobs.bezorger.bestStreak, 5, 'rommel in de stand verandert niets');

// de bedrading: bericht en ontvanger
const net = readFileSync(new URL('../../game/js/coopnet.js', import.meta.url), 'utf8');
ok(/\{ job: extra\.job\.slice/.test(net), 'payGuest stuurt de baan mee');
ok(/boekGastRonde\(body\.job/.test(net), 'de gast boekt de ronde in zijn eigen voortgang');
const bb = readFileSync(new URL('../../game/js/coopbijbaan.js', import.meta.url), 'utf8');
ok(bb.includes('job: id, ...'), 'bijbaanBeloning noemt de baan in de beloning');
const sj = readFileSync(new URL('../../game/js/sidejobs.js', import.meta.url), 'utf8');
ok(sj.includes('boekGastRonde: (id, geld, stand)'), 'sideJobActions biedt boekGastRonde');
// K1: wie N zei op Meedoen? staat niet op de beloningskaart
ok(bb.includes('hostMee && world.coopToonBeloning') && bb.includes('...(hostMee ? [0] : []), ...betaald'), 'de beloningskaart toont de host alleen als hij J zei');
ok(bb.includes('reeks: stand.reeks, dienst: stand.dienst'), 'bijbaanBeloning stuurt reeks en dienstrecord mee');
ok(net.includes('Number(extra.reeks) > 0') && net.includes('reeks: Number(body.reeks), dienst: Number(body.dienst)'), 'payGuest en de ontvanger dragen reeks en dienst');
ok(sj.includes('const stand = { reeks:') && sj.includes('res.coopSlots : null, stand)'), 'completeRound geeft de stand van de dienst door');
ok(net.includes('drukNu() * bekendFactor(world'), 'de bekendheid na een arrestatie telt mee in de politiedruk van de gast');
const C = await import('../../game/js/coopbijbaan.js');
ok(C.hostMeeBijbaan({ keuze: { 0: 'nee' }, id: 'x', rest: 5, actief: true }) !== undefined, 'hostMeeBijbaan bestaat');
console.log(`bijbaan_voortgang_test: ${n} controles ok`);
