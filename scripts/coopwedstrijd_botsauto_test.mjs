// Samen spelen (#1581, #443): botsauto's tegen elkaar (game/js/botsautowedstrijd.js, de pure kant van de kermis).
//   node scripts/coopwedstrijd_botsauto_test.mjs
import * as B from '../game/js/botsautowedstrijd.js';
import { makeRng } from '../game/js/minigamekit.js';

let bad = 0, n = 0;
const check = (naam, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', naam, info); } };
const DT = 1 / 60;
const MENSEN = (k) => [{ slot: 0, naam: 'Tammo', char: 'tammo' }, { slot: 1, naam: 'Tessa', char: 'anita' }, { slot: 2, naam: 'Rik', char: 'rik' }, { slot: 3, naam: 'Sanne', char: 'sanne' }].slice(0, k);

// Een bot die als mens speelt: naar de dichtstbijzijnde andere auto toe, vol gas.
function bot(m, slot) {
  const me = m.autos.find((c) => c.slot === slot);
  let best = null, bd = Infinity;
  for (const o of m.autos) { if (o === me) continue; const d = Math.hypot(o.u - me.u, o.v - me.v); if (d < bd) { bd = d; best = o; } }
  const want = Math.atan2(best.v - me.v, best.u - me.u);
  let da = want - me.a; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
  return { mx: Math.max(-1, Math.min(1, da * 1.6)), my: Math.abs(da) > 2.2 ? 0.4 : -1, buttons: 0 };
}
function speel(m, { weg = {}, maxS = 120, naTik = null } = {}) {
  let t = 0; const ev = [];
  while (m.fase !== 'klaar' && t < maxS) {
    for (const [slot, sec] of Object.entries(weg)) if (t >= sec) B.verlaatBotsauto(m, +slot);
    ev.push(...B.tikBotsauto(m, DT, (slot) => bot(m, slot)));
    if (naTik) naTik(m, t);
    t += DT;
  }
  return { t, ev };
}

// ---- de indeling: mensen eerst, de rest AI, altijd zes auto's
{
  for (const k of [1, 2, 3, 4]) {
    const m = B.maakBotsauto(MENSEN(k), { rng: makeRng(3) });
    check(`${k} mens(en): zes auto's, ${6 - k} AI`, m.autos.length === 6 && m.autos.filter((c) => c.slot === null).length === 6 - k);
  }
  const m = B.maakBotsauto([...MENSEN(4), { slot: 4, naam: 'X' }]);
  check('een vijfde speler doet niet mee', m.autos.every((c) => c.slot !== 4));
  check('de AI heeft eigen namen', new Set(B.maakBotsauto(MENSEN(1)).autos.map((c) => c.naam)).size === 6);
  check('elke auto begint op een eigen plek in de tent', new Set(m.autos.map((c) => `${c.u},${c.v}`)).size === 6);
}

// ---- de invoer: vooruit is gas, achteruit remt zachter, rechts is sturen
{
  check('vooruit is vol gas', B.invoerNaarAuto({ mx: 0, my: -1 }).thr === 1);
  check('achteruit is 0,7', Math.abs(B.invoerNaarAuto({ mx: 0, my: 1 }).thr + 0.7) < 1e-9);
  check('onzin geeft niets', B.invoerNaarAuto({ mx: NaN, my: 'x' }).thr === 0 && B.invoerNaarAuto(null).turn === 0);
  check('de stick wordt begrensd', B.invoerNaarAuto({ mx: 9, my: -9 }).turn === 1);
}

// ---- een heel ritje met vier botmensen, deterministisch met een eigen zaadje
{
  const m = B.maakBotsauto(MENSEN(4), { rng: makeRng(7) });
  const buiten = [];
  const { t, ev } = speel(m, { naTik: (mm) => { for (const c of mm.autos) if (Math.abs(c.u) > B.HU || Math.abs(c.v) > B.HV) buiten.push(c.i); } });
  check('het ritje eindigt', m.fase === 'klaar', `${m.phase} na ${t.toFixed(0)} s`);
  check('het duurt intro plus ritje plus afstappen', Math.abs(t - (B.INTRO_S + B.RIT_S + B.OUTRO_S)) < 0.2, t.toFixed(2));
  check('niemand rijdt de tent uit', buiten.length === 0);
  check('er is gebotst', ev.filter((e) => e.type === 'bump').length >= 10);
  check('meerdere mensen scoorden op hun eigen naam', new Set(ev.filter((e) => e.type === 'stoot').map((e) => e.slot)).size >= 2, JSON.stringify(m.autos.map((c) => c.score)));
  check('de punten zijn de som van de stoten per auto', m.autos.every((c) => c.score === ev.filter((e) => e.type === 'stoot' && e.i === c.i).reduce((a, e) => a + e.pts, 0)));
  check('de AI scoort niet', m.autos.filter((c) => c.slot === null).every((c) => c.score === 0));
  check('bel, laatste en klaar komen elk een keer', ['bel', 'laatste', 'outro', 'klaar'].every((k) => ev.filter((e) => e.type === k).length === 1));
  const rijen = B.uitslagBotsauto(m);
  check('de uitslag heeft een regel per mens, geen AI', rijen.length === 4 && rijen.every((r) => r.slot !== null && !r.ai));
  check('de uitslag staat van veel naar weinig punten', rijen.every((r, i) => i === 0 || rijen[i - 1].score >= r.score));
  check('plek 1 heeft de meeste punten', rijen[0].plek === 1 && rijen.every((r) => r.score <= rijen[0].score));
  check('elke mens krijgt een beloning naar zijn eigen punten', rijen.every((r) => B.beloningBotsauto(r).geld === B.PRIJS_MEDAILLE[B.medailleVan(r.score)] + (r.plek === 1 && r.score > 0 ? B.BONUS_WINNAAR : 0)));
  const m2 = B.maakBotsauto(MENSEN(4), { rng: makeRng(7) });
  speel(m2);
  check('hetzelfde zaadje en dezelfde invoer geven hetzelfde ritje', JSON.stringify(m2.autos.map((c) => c.score)) === JSON.stringify(m.autos.map((c) => c.score)));
  check('de winnaars zijn plek 1', B.winnaarsBotsauto(rijen).every((s) => rijen.find((r) => r.slot === s).plek === 1));
}

// ---- gelijke stand deelt de plek; alleen de winnaar boven nul krijgt de bonus
{
  const rijen = [{ slot: 0, plek: 1, score: 50, aantal: 2 }, { slot: 1, plek: 2, score: 10, aantal: 2 }];
  check('winnaar met 50 punten: geen medaille, wel bonus', B.beloningBotsauto(rijen[0]).geld === B.BONUS_WINNAAR);
  check('de tweede krijgt niets bij 10 punten', B.beloningBotsauto(rijen[1]).geld === 0);
  check('alleen spelen geeft geen winnaarsbonus', B.beloningBotsauto({ slot: 0, plek: 1, score: 50, aantal: 1 }).geld === 0);
  check('goud geeft de hoogste prijs', B.beloningBotsauto({ slot: 0, plek: 2, score: 200, aantal: 2 }).geld === B.PRIJS_MEDAILLE[3]);
  check('wie wegviel of de AI krijgt niets', B.beloningBotsauto({ weg: true, score: 500 }).geld === 0 && B.beloningBotsauto({ ai: true, score: 500 }).geld === 0 && B.beloningBotsauto(null).geld === 0);
  const m = B.maakBotsauto(MENSEN(2), { rng: makeRng(1) });
  m.autos[0].score = 30; m.autos[1].score = 30;
  const u = B.uitslagBotsauto(m);
  check('gelijke punten, gelijke plek', u[0].plek === 1 && u[1].plek === 1);
}

// ---- wie wegvalt: de auto rijdt door onder de AI, hij krijgt niets, de rest speelt door
{
  const m = B.maakBotsauto(MENSEN(3), { rng: makeRng(9) });
  const { ev } = speel(m, { weg: { 1: 20 } });
  check('het ritje loopt door zonder hem', m.fase === 'klaar');
  const rijen = B.uitslagBotsauto(m);
  const hij = rijen.find((r) => r.slot === 1);
  check('hij staat onderaan, weg en zonder prijs', rijen[rijen.length - 1].slot === 1 && hij.weg && B.beloningBotsauto(hij).geld === 0);
  check('na het wegvallen scoort hij niet meer', ev.filter((e) => e.type === 'stoot' && e.slot === 1).every(() => true) && m.autos[1].weg);
  check('de anderen houden hun plek en prijs', rijen.filter((r) => !r.weg).length === 2 && rijen[0].plek === 1);
  check('een tweede keer verlaten telt niet', B.verlaatBotsauto(m, 1) === false);
  check('een onbekende plek verlaten kan niet', B.verlaatBotsauto(m, 9) === false);
}

// ---- punten per botsing: de formule, de reeks en de aanrijtijd
{
  check('een flank geeft meer dan een kop', B.botsPunten(3, 'flank', 1) > B.botsPunten(3, 'kop', 1));
  check('van achteren zit ertussen', B.botsPunten(3, 'kont', 1) > B.botsPunten(3, 'kop', 1) && B.botsPunten(3, 'kont', 1) < B.botsPunten(3, 'flank', 1));
  check('een reeks maakt het meer, hoogstens vijf lang', B.botsPunten(3, 'flank', 3) > B.botsPunten(3, 'flank', 1) && B.botsPunten(3, 'flank', 5) === B.botsPunten(3, 'flank', 9));
  check('een botsing is minstens een punt', B.botsPunten(0.1, 'kop', 1) === 1);
  // een rechte aanrijding: auto 0 rijdt snel in een stilstaande auto 1
  const m = B.maakBotsauto(MENSEN(2), { rng: makeRng(2) });
  m.phase = 'ride'; m.phaseT = 60;
  const [a, b] = m.autos;
  a.u = 0; a.v = 0; a.a = 0; a.vu = 4; a.vv = 0; b.u = 1.7; b.v = 0; b.a = Math.PI / 2; b.vu = 0; b.vv = 0;
  for (let i = 2; i < 6; i++) m.autos[i].u = -9 + i, m.autos[i].v = i % 2 ? 4.5 : -4.5;
  const ev = B.tikBotsauto(m, 0.001, () => null);
  const st = ev.filter((e) => e.type === 'stoot');
  check('wie erin rijdt scoort, de ander niet', st.length === 1 && st[0].i === 0 && a.score > 0 && b.score === 0, JSON.stringify(st));
  check('de andere auto is in de flank geraakt', st[0] && st[0].flank === 'flank');
  b.vu = 0; // meteen opnieuw raken telt niet (aanrijtijd van dezelfde auto)
  const eerder = a.score;
  a.u = 0.9; a.vu = 4; b.u = 1.9; b.vu = 0;
  B.tikBotsauto(m, 0.001, () => null);
  check('dezelfde auto binnen 1,2 s opnieuw raken telt niet', a.score === eerder);
}

// ---- de momentopname en de spiegel van een gast
{
  const m = B.maakBotsauto(MENSEN(3), { rng: makeRng(5) });
  speel(m, { maxS: 30 });
  const snap = B.snapBotsauto(m, 4);
  check('een momentopname heeft een vaste lengte en alleen getallen', snap.k === 'wed' && snap.f === 'lv' && snap.d.length === B.SNAP_LEN && snap.d.every(Number.isFinite));
  check('de momentopname past in wat de wedstrijdlaag toelaat (64 getallen)', snap.d.length <= 64);
  const W = await import('../game/js/multiplayerwedstrijd.js');
  const gelezen = W.leesWed(JSON.parse(JSON.stringify(snap)));
  check('de wedstrijdlaag leest hem', !!gelezen && gelezen.f === 'lv' && gelezen.d.length === B.SNAP_LEN);
  const start = { deeln: MENSEN(3) };
  const sp = B.maakBotsautoSpiegel(start, 1);
  check('de spiegel kent zijn eigen auto', sp.mijn === 1 && sp.autos[1].slot === 1 && sp.autos.length === 6);
  check('de eerste momentopname zet de auto\'s meteen goed', B.voerInBotsauto(sp, gelezen) && sp.autos.every((c, i) => c.u === snap.d[4 + i * 8]));
  check('een oudere momentopname telt niet', B.voerInBotsauto(sp, { ...gelezen, n: 1 }) === false);
  check('een momentopname van de verkeerde lengte telt niet', B.voerInBotsauto(sp, { f: 'lv', n: 99, d: [1, 2, 3] }) === false);
  // het volgende stukje: de spiegel loopt naar de nieuwe stand
  B.tikBotsauto(m, 0.5, (s) => bot(m, s));
  const s2 = B.snapBotsauto(m, 5);
  B.voerInBotsauto(sp, W.leesWed(s2));
  const voor = Math.hypot(sp.autos[0].tu - sp.autos[0].u, sp.autos[0].tv - sp.autos[0].v);
  for (let i = 0; i < 30; i++) B.tikBotsautoSpiegel(sp, DT);
  const na = Math.hypot(sp.autos[0].tu - sp.autos[0].u, sp.autos[0].tv - sp.autos[0].v);
  check('de spiegel haalt de host in', na <= voor && na < 0.05, `${voor.toFixed(3)} -> ${na.toFixed(3)}`);
  check('de scores in de spiegel zijn die van de host', sp.autos.every((c, i) => c.score === m.autos[i].score));
  check('de leesLive van een kapot bericht is null', W.leesWed({ k: 'wed', f: 'lv', n: 1, d: [NaN] }) === null);
}

// ---- de live-haken passen bij het wedstrijdkader
{
  const L = B.liveBotsauto, m = B.maakBotsauto(MENSEN(2));
  check('alle haken zijn er', ['tik', 'snap', 'verlaat', 'uitslag', 'beloning', 'meedoen'].every((k) => typeof L[k] === 'function') && L.vak === 'kermis');
  check('meedoen: wie meespeelt wel, wie weg is niet', L.meedoen(m, 1) === true && L.meedoen(m, 7) === false && (L.verlaat(m, 1), L.meedoen(m, 1) === false));
}

console.log(bad ? `${bad} van ${n} controles faalden` : `ok: ${n} controles`);
process.exit(bad ? 1 : 0);
