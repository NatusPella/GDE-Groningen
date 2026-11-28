// When the credits roll (game/js/ending.js): only after the finale, every
// story mission passed and every post-game challenge done, and only once.
//   node scripts/ending_test.mjs
import { endingProgress, creditsDue, endingLeftText, creditsMoment, aftitelingDue } from '../game/js/ending.js';
import { STEPS, stepAvailable, nextStoryStep, missionIndexOf, FINALE_PART } from '../game/js/storyarc.js';

let n = 0, fails = 0;
const ok = (cond, name, info = '') => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

const codes = STEPS.filter((s) => s.kind === 'mission' && s.mission && stepAvailable(s)).map((s) => s.id);
ok(codes.length > 0, 'the story has built missions', String(codes.length));
const missions = (open = []) => codes.map((code) => ({ code, title: code, passed: !open.includes(code) }));
const CH = [['bruggen', true], ['fierljep', true], ['skutsje', true], ['fjord', false], ['koe', false]];
const challenges = (left = []) => CH.map(([id, jelle]) => ({ id, name: id, jelle, cleared: !left.includes(id) }));

const all = endingProgress({ finale: true, missions: missions() }, challenges());
ok(all.done && all.count === 0, 'everything done');
ok(creditsDue(all), 'credits roll when everything is done');
ok(!creditsDue(all, { seen: true }), 'credits roll only once');
ok(!creditsDue(all, { busy: true }), 'credits wait while something else runs');
ok(endingLeftText(all) === '', 'nothing left to say');

const noFinale = endingProgress({ finale: false, missions: missions() }, challenges());
ok(!noFinale.done && !creditsDue(noFinale), 'no credits before the finale has played');

const lastOne = endingProgress({ finale: true, missions: missions() }, challenges(['koe']));
ok(!lastOne.done && lastOne.count === 1 && !creditsDue(lastOne), 'one challenge left: no credits yet');
ok(endingLeftText(lastOne) === '1 uitdaging', 'one challenge left: text', endingLeftText(lastOne));

const skipped = endingProgress({ finale: true, missions: missions([codes[0], codes[codes.length - 1]]) }, challenges());
ok(!skipped.done && skipped.missions.length === 2, 'skipped missions keep the credits back');
ok(endingLeftText(skipped) === '2 missies', 'missions text', endingLeftText(skipped));

const mixed = endingProgress({ finale: true, missions: missions([codes[0]]) }, challenges(['bruggen', 'skutsje', 'fjord']));
ok(mixed.count === 4, 'mixed count', String(mixed.count));
ok(endingLeftText(mixed) === '2 uitdagingen van Jelle, 1 andere uitdaging en 1 missie', 'mixed text', endingLeftText(mixed));

// --- 28-11: de aftiteling rolt achter de epiloog; het 'alles gehaald'-moment is dan een kort slotbeeld
ok(creditsMoment(all, { aftiteling: true }) === 'slotbeeld', "alles gedaan na de aftiteling achter de epiloog: alleen een slotbeeld");
ok(creditsMoment(all, {}) === 'volledig', 'een save zonder die aftiteling krijgt op dat moment de volledige credits, zoals voorheen');
ok(creditsMoment(all, { aftiteling: true, seen: true }) === null && creditsMoment(all, { busy: true }) === null, 'het slotbeeld komt één keer en wacht tot het rustig is');
ok(creditsMoment(lastOne, { aftiteling: true }) === null && creditsMoment(noFinale, { aftiteling: true }) === null, 'niet vóór alles gedaan is en niet vóór de epiloog');
ok(aftitelingDue({}) && !aftitelingDue({ aftiteling: true }), 'de aftiteling achter de epiloog rolt één keer');
// een save die al voorbij het slot is, speelt de finalekaart niet opnieuw en krijgt dus niet ineens een aftiteling tijdens het spelen
const done = new Set(STEPS.filter((s) => !s.part || s.part !== 'nazomer').map((s) => s.id));
const gehaald = new Set(STEPS.filter((s) => done.has(s.id) && s.kind === 'mission').map((s) => missionIndexOf(s.mission)));
const allePassed = (i) => gehaald.has(i);
const metKaart = nextStoryStep((id) => done.has(id), allePassed, () => true);
ok(metKaart && !metKaart.end && STEPS.find((s) => s.id === metKaart.id).part === 'nazomer', 'voorbij het slot met de kaart gezien: de volgende stap is de nazomer, geen finalekaart', metKaart && (metKaart.id || metKaart.end));
const zonderKaart = nextStoryStep((id) => done.has(id), allePassed, () => false);
ok(zonderKaart && zonderKaart.end === FINALE_PART && zonderKaart.finale, 'zonder de kaart gezien: de finalekaart met de aftiteling komt precies hier');

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
