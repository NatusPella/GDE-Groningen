// Golf 4: een potje padel alleen draait op dezelfde simulatie als het potje met anderen (padelmatch.js), met één mens en drie
// stoelen van de computer. Dit bewaakt: de slagsoorten uit de situatie (smash, bandeja, lob), de paren per baan, de moeilijkheid,
// het maatje dat achter dekt, de gast die zijn eigen poppetje voorspelt en de gelijke setlengte.
//   node scripts/padel_solo_test.mjs
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as P from '../game/js/padelmatch.js';
import { PADEL_PAREN, PADEL_STIJLEN, aiProfiel, paarVoorPlek, PADEL_NIVEAUS, MAATJE } from '../game/js/padelprofielen.js';
import { SET_GAMES, COURT } from '../game/js/padelrules.js';
import { makeRng } from '../game/js/minigamekit.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let bad = 0, n = 0;
const check = (naam, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', naam, info); } };
const DT = 1 / 60;
const MENS = [{ slot: 0, naam: 'Tammo', char: 'tammo' }];
const clamp1 = (x) => Math.max(-1, Math.min(1, x));

// de bot van padel.js (window.__padel.auto), hier met een eigen teller
function bot(m, tik) {
  const s = m.stoelen.find((x) => x.slot === 0), b = m.ball;
  let tu = s.hu, tv = s.hv, sw = false;
  if (b && m.phase === 'rally' && b.live && b.hitter !== s.team) { const q = b.crossed ? b : m.pred || b; tu = q.u; tv = q.v; sw = Math.hypot(b.u - s.u, b.v - s.v) < 1.4; }
  if (m.phase === 'serve' && m.serverStoel === s.i) sw = true;
  const du = tu - s.u, dv = tv - s.v, d = Math.hypot(du, dv) || 1, stil = d < 0.2;
  return { mx: stil ? 0 : clamp1(du / d), my: stil ? 0 : -clamp1(dv / d), buttons: sw && tik % 2 === 0 ? 2 : 0 };
}
function speel(m, maxS = 700) {
  let t = 0, tik = 0; const ev = [];
  while (m.fase !== 'klaar' && t < maxS) { ev.push(...P.tikPadel(m, DT, () => bot(m, tik))); t += DT; tik++; }
  return { t, ev };
}

// --- 1. gelijke setlengte ----------------------------------------------------------------------
check('solo en samen spelen even lang: dezelfde set', P.GAMES_TE_WINNEN === SET_GAMES && P.MATCH_CAP === 240);
{
  const bron = readFileSync(path.join(ROOT, 'game/js/padel.js'), 'utf8');
  check('padel.js heeft geen eigen setlengte of eigen tijdslimiet meer', !/const GAMES_TO_WIN|MATCH_CAP = /.test(bron));
}

// --- 2. een potje alleen, elk paar en elk niveau, loopt af -----------------------------------------
{
  let alles = true, info = '';
  const tellers = {};
  for (const paar of PADEL_PAREN) for (const niveau of PADEL_NIVEAUS) {
    const m = P.maakPadel(MENS, { rng: makeRng(7), profiel: aiProfiel(paar, niveau), aiNamen: [paar.namen[0], 'Tessa', paar.namen[1]] });
    const r = speel(m);
    const ok = m.fase === 'klaar' && r.t < 700 && Number.isFinite(m.games[0] + m.games[1]);
    if (!ok) { alles = false; info += ` ${paar.id}/${niveau}:${m.fase}@${r.t.toFixed(0)}`; }
    tellers[`${paar.id}/${niveau}`] = m.bestRally;
    check(`${paar.id}/${niveau}: de namen van de tegenstanders staan in het bord`, m.namen[1] === `${paar.namen[0]} en ${paar.namen[1]}`, m.namen[1]);
  }
  check('elk paar en elk niveau speelt het potje uit', alles, info);
}

// --- 3. de tegenstander volgt de moeilijkheid --------------------------------------------------
{
  const w = PADEL_PAREN[0];
  const o = aiProfiel(w, 'ontspannen'), s = aiProfiel(w, 'standaard'), u = aiProfiel(w, 'uitdagend');
  check('ontspannen mist vaker dan uitdagend', o.miss > s.miss && s.miss > u.miss, `${o.miss} ${s.miss} ${u.miss}`);
  check('uitdagend is sneller en slaat harder', u.speed > s.speed && s.speed > o.speed && u.pace < s.pace, `${u.speed} ${s.speed} ${o.speed}`);
  check('het standaardniveau is de tabel van de stijl zelf', s.miss === PADEL_STIJLEN.allround.miss && s.smash === PADEL_STIJLEN.allround.smash);
  check('een onbekend niveau valt terug op standaard', JSON.stringify(aiProfiel(w, 'onzin')) === JSON.stringify(s));
  // gemeten: tegen een ontspannen paar mist de computer eerder, dus de rally's en het potje duren korter (zelfde bot, zelfde zaden)
  const duur = (niveau) => { let som = 0; for (let z = 1; z <= 10; z++) som += speel(P.maakPadel(MENS, { rng: makeRng(z), profiel: aiProfiel(w, niveau) })).t; return som / 10; };
  const to = duur('ontspannen'), tu = duur('uitdagend');
  check('een potje tegen een ontspannen paar duurt korter dan tegen een uitdagend paar (10 potjes elk)', to < tu, `${to.toFixed(0)} s tegen ${tu.toFixed(0)} s`);
}

// --- 4. een paar per baan -----------------------------------------------------------------------
{
  check('de eerste baan houdt de vaste gasten', paarVoorPlek('padel-0', { eerste: true }).id === 'vaste');
  check('dezelfde baan geeft altijd hetzelfde paar', paarVoorPlek('echt-padel-12').id === paarVoorPlek('echt-padel-12').id);
  const ids = new Set(Array.from({ length: 60 }, (_, i) => paarVoorPlek(`echt-padel-${i}`).id));
  check('verschillende banen geven verschillende paren (minstens vier van de zes)', ids.size >= 4, [...ids].join(','));
  check('elk paar heeft twee verschillende namen en een stijl uit de tabel', PADEL_PAREN.every((p) => p.namen[0] !== p.namen[1] && PADEL_STIJLEN[p.stijl]));
  check('elk nieuw paar heeft twee uiterlijken en regels voor beide namen', PADEL_PAREN.filter((p) => p.id !== 'vaste').every((p) => p.looks && p.looks.length === 2));
  const net = (id) => { const m = P.maakPadel(MENS, { profiel: aiProfiel(PADEL_PAREN.find((p) => p.id === id), 'standaard') }); return m.stoelen.filter((s) => s.team === 1).map((s) => Math.abs(s.hv)); };
  const vN = net('netspelers'), vM = net('muur');
  check('netspelers staan beiden aan het net, de muur beiden achter', Math.max(...vN) < 5 && Math.min(...vM) > 7, `${vN} | ${vM}`);
}

// --- 5. slagsoorten uit de situatie, geen vier knoppen -------------------------------------------
{
  check('een hoge bal voor de servicelijn is een smash', P.slagSoort({ z: 2.1, vNet: 3 }) === 'smash');
  check('een hoge bal achter de servicelijn is een bandeja', P.slagSoort({ z: 2.1, vNet: COURT.SERVICE + 1 }) === 'bandeja');
  check('een lage bal is een gewone slag, met Rennen erbij een lob', P.slagSoort({ z: 0.9, vNet: 3 }) === '' && P.slagSoort({ z: 0.9, vNet: 3, lob: true }) === 'lob');
  const pl = (s, q = 0.7) => P.slagPlan(s, q);
  check('een lob blijft langer in de lucht en landt dieper dan een gewone slag', pl('lob').T > pl('').T && pl('lob').vt > pl('').vt);
  check('een smash is de snelste bal, een bandeja de veiligste (kleinste spreiding)', pl('smash').T < pl('').T && pl('bandeja').su < pl('').su && pl('bandeja').sv < pl('').sv);
  check('een goede smash is sneller dan een slechte', P.slagPlan('smash', 1).T < P.slagPlan('smash', 0).T);
  // de kwaliteit: dichtbij en op heuphoogte is goed, ver weg en te laat is slecht
  const goed = P.slagKwaliteit({ d: 0.75, z: 1.05 }), slecht = P.slagKwaliteit({ d: 1.4, z: 0.2, laat: 0.1 });
  check('slagKwaliteit: de ideale slag is bijna 1, een slechte onder 0.4', goed > 0.95 && slecht < 0.4, `${goed} ${slecht}`);
  check('een smash heeft zijn ideale hoogte boven het hoofd', P.slagKwaliteit({ d: 0.75, z: 2.05, soort: 'smash' }) > P.slagKwaliteit({ d: 0.75, z: 1.05, soort: 'smash' }));
  // in een echt potje komen smash en lob voor, en de events dragen de soort
  const m = P.maakPadel(MENS, { rng: makeRng(3), profiel: { ...PADEL_STIJLEN.meppers, lob: 0.6 } });
  const r = speel(m);
  const soorten = new Set(r.ev.filter((e) => e.type === 'pala').map((e) => e.soort));
  check('een potje geeft pala-gebeurtenissen met een soort (serve, smash of lob)', soorten.has('serve') && (soorten.has('smash') || soorten.has('lob')), [...soorten].join(','));
  check('elke pala-gebeurtenis heeft een stoel en een kwaliteit voor trilling en toon', r.ev.filter((e) => e.type === 'pala').every((e) => Number.isInteger(e.s) && e.q >= 0 && e.q <= 1));
  check('glasgebeurtenissen dragen de kracht voor de camerastoot', r.ev.filter((e) => e.type === 'glas').every((e) => e.k >= 0 && e.k <= 1));
}

// --- 6. het maatje dekt achter ----------------------------------------------------------------------
{
  const m = P.maakPadel(MENS, { rng: makeRng(5) });
  const mens = m.stoelen.find((s) => s.slot === 0), maatje = m.stoelen.find((s) => s.team === 0 && s.slot === null);
  check('het maatje is van de ploeg van de mens en speelt het vaste maatjesprofiel', !!maatje && m.ai[0] === MAATJE);
  m.phase = 'rally'; m.phaseT = 99; mens.v = -2; m.ball = { live: false, u: 0, v: 0, z: 1, vu: 0, vv: 0, vz: 0, hitter: 1, bounces: 0 };
  for (let i = 0; i < 400; i++) { mens.v = -2; mens.u = 0; P.tikPadel(m, DT, () => ({ mx: 0, my: 0, buttons: 0 })); m.phase = 'rally'; m.phaseT = 99; }
  const netV = Math.abs(maatje.v);
  for (let i = 0; i < 900; i++) { mens.v = -2; mens.u = 0; P.tikPadel(m, DT, () => ({ mx: 0, my: 0, buttons: 0 })); m.phase = 'rally'; m.phaseT = 99; }
  check('komt de mens naar het net, dan zakt het maatje naar de achterlijn', maatje.achter === true && Math.abs(maatje.v) > 6.5, `${netV} ${maatje.v} ${maatje.achter}`);
  for (let i = 0; i < 900; i++) { mens.v = -8.5; mens.u = 0; P.tikPadel(m, DT, () => ({ mx: 0, my: 0, buttons: 0 })); m.phase = 'rally'; m.phaseT = 99; }
  check('gaat de mens terug naar achter, dan komt het maatje weer naar voren', maatje.achter === false && Math.abs(maatje.v) < 4, `${maatje.v} ${maatje.achter}`);
}

// --- 7. de gast voorspelt zijn eigen poppetje ----------------------------------------------------------
{
  const mensen = [{ slot: 0, naam: 'Host', char: 'tammo' }, { slot: 1, naam: 'Gast', char: 'anita' }];
  const m = P.maakPadel(mensen, { rng: makeRng(9) });
  const sp = P.maakPadelSpiegel({ deeln: mensen }, 1);
  check('de spiegel kent zijn eigen stoel', sp.mijnStoel >= 0 && sp.stoelen[sp.mijnStoel].slot === 1);
  const me = sp.stoelen[sp.mijnStoel];
  sp.phase = 'rally'; me.u = me.tu = 0; me.v = me.tv = me.team === 0 ? -6 : 6;
  const F = me.team === 0 ? 1 : -1;
  const u0 = me.u;
  // de host heeft een oude stand (staat stil); de gast loopt meteen met zijn eigen toets
  for (let i = 0; i < 12; i++) P.tikPadelSpiegel(sp, DT, { mx: 1, my: 0, buttons: 0 });
  check('de eigen toets verplaatst het eigen poppetje in hetzelfde beeld, niet pas na een momentopname', F * (me.u - u0) > 0.2, `${me.u - u0}`);
  const before = me.u;
  for (let i = 0; i < 12; i++) P.tikPadelSpiegel(sp, DT, null);
  check('zonder eigen toets trekt de momentopname hem terug naar de host', Math.abs(me.u - me.tu) < Math.abs(before - me.tu), `${me.u} ${me.tu}`);
  // een sprong (serve-opstelling) volgt de host direct
  me.tu = F * 4; me.tv = me.team === 0 ? -9.2 : 9.2;
  for (let i = 0; i < 60; i++) P.tikPadelSpiegel(sp, DT, { mx: -1, my: 0, buttons: 0 });
  check('bij een grote sprong volgt de gast de host tot binnen de sprongafstand, hoe hij ook drukt', Math.hypot(me.u - me.tu, me.v - me.tv) <= P.GAST_EIGEN_SPRONG + 0.1, `${me.u} ${me.tu}`);
  // de andere stoelen en de bal blijven van de host
  const ander = sp.stoelen.find((s) => s !== me);
  ander.tu = 3; ander.tv = 3; for (let i = 0; i < 90; i++) P.tikPadelSpiegel(sp, DT, { mx: 1, my: 1, buttons: 2 });
  check('de eigen toets verplaatst alleen het eigen poppetje', Math.hypot(ander.u - 3, ander.v - 3) < 0.2);
}

// --- 8. de gast hoort en voelt wat hij ziet -------------------------------------------------------------
{
  const mensen = [{ slot: 0, naam: 'Host', char: 'tammo' }, { slot: 1, naam: 'Gast', char: 'anita' }];
  const m = P.maakPadel(mensen, { rng: makeRng(11) });
  const sp = P.maakPadelSpiegel({ deeln: mensen }, 1);
  const tikAls = (tik) => { P.tikPadel(m, DT, (slot) => bot2(m, slot, tik)); };
  function bot2(mm, slot, tik) { const s = mm.stoelen.find((x) => x.slot === slot), b = mm.ball; let tu = s.hu, tv = s.hv, sw = false; if (b && mm.phase === 'rally' && b.live && b.hitter !== s.team) { const q = b.crossed ? b : mm.pred || b; tu = q.u; tv = q.v; sw = Math.hypot(b.u - s.u, b.v - s.v) < 1.4; } if (mm.phase === 'serve' && mm.serverStoel === s.i) sw = true; const du = tu - s.u, dv = tv - s.v, d = Math.hypot(du, dv) || 1; const F = s.team === 0 ? 1 : -1; return { mx: d < 0.2 ? 0 : clamp1(F * du / d), my: d < 0.2 ? 0 : -clamp1(F * dv / d), buttons: sw && tik % 2 === 0 ? 2 : 0 }; }
  const types = {};
  let seq = 0, tik = 0, t = 0;
  while (m.fase !== 'klaar' && t < 120) {
    tikAls(tik++); t += DT;
    if (tik % 5 === 0) { P.voerInPadel(sp, P.snapPadel(m, ++seq)); for (const e of sp.ev.splice(0)) types[e.type] = (types[e.type] || 0) + 1; }
  }
  check('de gast leidt slagen, stuiten en glas of gaas af uit de momentopnamen', (types.pala || 0) > 3 && (types.plop || 0) > 1 && ((types.glas || 0) + (types.gaas || 0)) > 0, JSON.stringify(types));
  check('de lijst van gebeurtenissen van de gast blijft klein', sp.ev.length <= 12);
}

console.log(bad ? `padel_solo: ${bad} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(bad ? 1 : 0);
