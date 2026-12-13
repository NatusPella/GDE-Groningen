// Praat terug (golf4-g2-npc): toets 0 groet of spreekt de dichtstbijzijnde voorbijganger aan, sorry tegen een bellende getuige.
import fs from 'node:fs';
import { talkable, nearestTalkable, talkReply, sorryPlan, sorryFee, SORRY_FEE, FEAR_LINES, COLD_LINES, WARM_LINES, SORRY_REPLIES, SORRY_TEXT, TALK_REACH, TALK_PED_COOLDOWN_S, TALK_KEY } from '../game/js/praatterug.js';
import { GREET_LINES } from '../game/js/pedgreet.js';
import { SETS, pieceSlot } from '../game/js/clothingdata.js';
import { KEY_ACTIONS, WHEEL_ITEMS } from '../game/js/controls.js';
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name} ${info}`); } };
const ped = (o = {}) => ({ x: 2, y: 0, state: 'wander', speechUntil: 0, ...o });

// wie kun je aanspreken
ok(talkable(ped(), 10), 'een wandelaar kun je aanspreken');
for (const k of ['isCop', 'agent', 'scene', 'ragdoll', 'carry']) ok(!talkable(ped({ [k]: true }), 10), 'niet bij ' + k);
for (const s of ['dead', 'flee', 'call', 'knockedDown']) ok(!talkable(ped({ state: s }), 10), 'niet bij toestand ' + s);
ok(!talkable(ped({ speechUntil: 20 }), 10), 'niet midden in een lange zin');
ok(!talkable(ped({ _talkedAt: 5 }), 10), 'niet meteen opnieuw');
ok(talkable(ped({ _talkedAt: 5 }), 5 + TALK_PED_COOLDOWN_S + 1), 'na de afkoeltijd weer wel');
ok(!talkable(null, 0), 'niemand is niemand');

// de dichtstbijzijnde binnen bereik
const lijst = [ped({ x: 3, id: 'far' }), ped({ x: 1.2, y: 0.5, id: 'near' }), ped({ x: 30, id: 'veraf' }), ped({ x: 0.5, isCop: true, id: 'agent' })];
ok(nearestTalkable(lijst, 0, 0, 10).id === 'near', 'de dichtstbijzijnde wint, de agent telt niet');
ok(nearestTalkable([ped({ x: TALK_REACH + 0.5 })], 0, 0, 10) === null, 'te ver');
ok(nearestTalkable([], 0, 0, 10) === null && nearestTalkable(null, 0, 0, 10) === null, 'geen lijst, niemand');
ok(nearestTalkable([{ x: NaN, y: 0 }], 0, 0, 10) === null, 'onzin wordt overgeslagen');

// het antwoord: bang bij sterren, koel bij een slechte naam, anders warm met bestaande zinnen
const base = { speler: 'Tammo', hour: 10, streekId: null, y: 0, weer: 'helder', roll: 0.2, roll2: 0.9, roll3: 0.9 };
ok(FEAR_LINES.includes(talkReply({ ...base, sterren: 1 }).line), 'met sterren zijn mensen bang');
ok(talkReply({ ...base, sterren: 1 }).mood === 'bang' && talkReply({ ...base, sterren: 1 }).rep === 0, 'en je naam wint niets');
ok(COLD_LINES.includes(talkReply({ ...base, score: 10 }).line) && talkReply({ ...base, score: 10 }).mood === 'koel', 'bij een slechte naam zijn ze kortaf');
ok(GREET_LINES.includes(talkReply({ ...base, score: 50 }).line), 'een gewone voorbijganger zegt een gewone groet');
ok(talkReply({ ...base, score: 50 }).rep > 0, 'vriendelijk praten kan je naam iets geven');
ok(WARM_LINES.includes(talkReply({ ...base, score: 80, roll2: 0.1 }).line), 'met een goede naam zijn ze extra hartelijk');
const res = { id: 4, name: 'Hilda', arche: 'winkel' };
ok(talkReply({ ...base, res, gezien: 0, roll2: 0.1 }).line.includes('Hilda'), 'een bewoner noemt zijn naam');
ok(talkReply({ ...base, res, gezien: 4, roll2: 0.1 }).line.includes('Tammo'), 'een bekende noemt jouw naam');
const corps = SETS.find((s) => s.id === 'tammo:corps');
const worn = Object.fromEntries(corps.pieces.map((p) => [pieceSlot(p), p]));
ok(/colbert|Corpsbal|pappie/.test(talkReply({ ...base, worn, ch: 'tammo', roll3: 0.1 }).line), 'in Corpsbal gaat het over je kleren');
const gebabbel = talkReply({ ...base, roll2: 0.5, roll: 0.3 });
ok(gebabbel.line && gebabbel.line.length > 3, 'soms een opgevangen zin (gebabbel)');
for (let i = 0; i < 40; i++) { const r = talkReply({ ...base, roll: i / 40, roll2: (i * 7 % 40) / 40, roll3: (i * 3 % 40) / 40, score: 20 + (i % 5) * 15 }); ok(typeof r.line === 'string' && r.line.length > 2 && r.line.length < 90, 'elk antwoord is een zin'); }

// sorry zeggen tegen een bellende getuige
const call = { kind: 'shot', ped: { x: 2, y: 0 } };
ok(sorryPlan(call, { x: 0, y: 0 }, 500, 0).ok && sorryPlan(call, { x: 0, y: 0 }, 500, 0).fee === SORRY_FEE.shot, 'met genoeg geld lukt het');
ok(sorryPlan(call, { x: 0, y: 0 }, 50, 0).why === 'arm', 'te weinig geld');
ok(sorryPlan(call, { x: 0, y: 0 }, 500, 2).why === 'telaat', 'te laat als je al gezocht wordt');
ok(sorryPlan(call, { x: 30, y: 0 }, 500, 0).why === 'ver', 'je moet erbij staan');
ok(sorryPlan(null, { x: 0, y: 0 }, 500, 0).why === 'geen' && sorryPlan(call, null, 500, 0).why === 'geen', 'zonder getuige of speler niets');
ok(sorryFee('onbekend') === SORRY_FEE.default && sorryFee('boom') > sorryFee('bike'), 'het bedrag volgt het vergrijp');
ok(SORRY_TEXT.ok(120).includes('120') && SORRY_TEXT.arm(120).includes('120') && SORRY_TEXT.gast().includes('host'), 'meldingen noemen het bedrag');
ok(SORRY_REPLIES.length >= 3 && SORRY_REPLIES.every((l) => !/Grunn|winter|sneeuw/.test(l)), 'antwoorden van de getuige zijn schoon');

// de toets staat overal waar hij hoort: het toetsenbord, het wiel, het menu, de bedrading
ok(TALK_KEY === '0' && KEY_ACTIONS.some(([k]) => k === '0'), 'toets 0 is een aanpasbare actie');
ok(WHEEL_ITEMS.some((i) => i.id === 'groeten' && i.key === '0'), 'het actiewiel van de controller heeft Groeten');
const src = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
ok(src('main.js').includes('tryPraatTerug(world)'), 'main: toets 0 loopt mee in de voetketen');
ok(src('coopgastlokaal.js').includes('gastPraatTerug(world)') && src('coopgastlokaal.js').includes('updatePraatTerugGast(world, dt)'), 'een gast praat en groet lokaal');
ok(src('pedestrians.js').includes('export function witnessSorry') && src('pedestrians.js').includes('export function talkTo'), 'pedestrians: sorry en praten');
ok(!/hostOnly|alleen de host/i.test(src('praatteruglive.js').replace(/Sorry kan een gast niet[^\n]*/, '')), 'geen hostrecht');
console.log(`praatterug_test: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
