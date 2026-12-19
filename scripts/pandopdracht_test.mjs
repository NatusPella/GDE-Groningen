// Een opdracht in een pand (#1163): de toestandsautomaat van een missiestap 'pand' (binnen, blijf, bij, uit), de plek van een voorwerp in
// de hal, en dat missions.js de stap kent.
// node scripts/pandopdracht_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const P = await import('../game/js/pandopdracht.js');
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const run = (st, frames) => { const S = P.pandNew(); let last = null; for (const [inp, secs] of frames) for (let t = 0; t < secs * 10; t++) { last = P.stepPand(S, st, inp, 0.1); if (last.status === 'done') return { S, last, klaar: true }; } return { S, last, klaar: false }; };
const buiten = { inside: null, near: false }, winkel = { inside: { kind: 'winkel', sub: 'bakker' }, near: false }, kroeg = { inside: { kind: 'horeca', sub: 'kroeg' }, near: false };

ok(P.pandPast({}, winkel.inside) && P.pandPast({ pandKind: 'winkel' }, winkel.inside) && !P.pandPast({ pandKind: 'horeca' }, winkel.inside) && !P.pandPast({ pandSub: 'kroeg' }, winkel.inside) && !P.pandPast({}, null), 'het pand past bij soort en subsoort');
// binnen: kort binnen is genoeg, buiten niet
ok(run({ taak: 'binnen', pandKind: 'winkel' }, [[buiten, 5]]).klaar === false, 'buiten blijft de stap open');
ok(run({ taak: 'binnen', pandKind: 'winkel' }, [[buiten, 2], [winkel, 3]]).klaar === true, 'naar binnen telt');
ok(run({ taak: 'binnen', pandKind: 'winkel' }, [[kroeg, 5]]).klaar === false, 'het verkeerde pand telt niet');
ok(run({ taak: 'binnen', pandKind: 'winkel' }, [[kroeg, 1]]).last.hint === 'Dit is niet het goede pand.', 'het verkeerde pand geeft een Nederlandse hint');
// blijf: de tijd telt alleen binnen, en wie weggaat begint opnieuw
const blijf = { taak: 'blijf', pandKind: 'winkel', time: 6 };
ok(run(blijf, [[winkel, 4]]).klaar === false && run(blijf, [[winkel, 7]]).klaar === true, 'blijf: pas klaar na de tijd');
ok(run(blijf, [[winkel, 4], [buiten, 1], [winkel, 4]]).klaar === false, 'blijf: wie tussendoor weggaat begint opnieuw');
// bij: alleen als je bij het voorwerp staat
const bij = { taak: 'bij', bij: 'counter', time: 1, pandKind: 'winkel' };
ok(run(bij, [[winkel, 6]]).klaar === false, 'bij: binnen alleen is niet genoeg');
ok(run(bij, [[winkel, 2], [{ ...winkel, near: true }, 2]]).klaar === true, 'bij: bij de toonbank staan telt');
ok(run(bij, [[winkel, 2]]).last.hint === 'Ga bij het voorwerp staan.', 'bij: hint in het Nederlands');
// uit: na de taak weer naar buiten
const uit = { taak: 'binnen', uit: true, pandKind: 'winkel' };
ok(run(uit, [[winkel, 5]]).klaar === false && run(uit, [[winkel, 3], [buiten, 1]]).klaar === true, 'uit: pas klaar na het naar buiten gaan');
// voorwerpPlek: het dichtstbijzijnde van een soort in de hal
const frame = { ox: 100, oy: 200, tx: 1, ty: 0, nx: 0, ny: 1 };
const plan = { frame, layout: { items: [{ type: 'counter', u: 2, v: 1, w: 1, d: 1, face: 0 }, { type: 'counter', u: 6, v: 1, w: 1, d: 1, face: 0 }, { type: 'table', u: 4, v: 3, w: 1, d: 1, face: 0 }] } };
const v = P.voorwerpPlek(plan, 'counter', 103, 199);
ok(v && Number.isFinite(v.x + v.y + v.d) && v.d < 5, 'voorwerpPlek geeft het dichtstbijzijnde voorwerp', JSON.stringify(v));
ok(P.voorwerpPlek(plan, 'bed', 0, 0) === null && P.voorwerpPlek(null, 'counter', 0, 0) === null, 'geen voorwerp of geen plan geeft null');
// de speler en de wereld: de stap eindigt met 'done'
const w = { addMessage() {} };
ok(typeof P.updatePandStage === 'function', 'updatePandStage bestaat');
const src = fs.readFileSync(new URL('../game/js/missions.js', import.meta.url), 'utf8');
ok(/case 'pand':/.test(src) && /updatePandStage\(dt, world, st, S\) === 'done'/.test(src), 'missions.js kent de stap pand en gaat door bij done');
console.log(`pandopdracht_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
