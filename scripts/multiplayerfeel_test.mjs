// Game feel per speler in Samen spelen (13-12): game/js/multiplayerfeel.js en de bedrading.
//   node scripts/multiplayerfeel_test.mjs
//
// Bewijst: (1) de klap van een voertuig gaat naar wie erin zit en naar niemand anders (de gastheer schudt niet meer mee als een
// gast botst); (2) de berichten 'klap' en 'rijbonus' zijn begrensd en een gast vertrouwt de gastheer niet; (3) een gast die
// rijdt krijgt rakelings, de reeks, de sprongbonus en de landing volgens dezelfde regels als de gastheer, met eigen afkoeling;
// (4) de bedrading in de bron staat er (coopnet.js, vehicleimpact.js, fx3d.js laden niet in Node).
import fs from 'node:fs';
import {
  impactAudience, blastStrength, BLAST_RANGE, klapBody, blastBody, landBody, klapFromNet, klapDue, KLAP_GAP_S,
  uitslagMoment, nearBody, jumpBody, rijbonusFromNet, rijbonusDue, RIJBONUS_MAX_NEAR, RIJBONUS_MAX_JUMP, makeGuestDriveFeel, guestDriveFeelTick,
} from '../game/js/multiplayerfeel.js';
import { reportImpact } from '../game/js/vehicleimpact.js';
import { vehicleLandFx, VEHICLE_LAND_MIN } from '../game/js/landfeel.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name} ${info}`); } };
const src = (f) => fs.readFileSync(new URL(`../game/js/${f}`, import.meta.url), 'utf8');

// --- 1. wie voelt de klap ------------------------------------------------------------------------
{
  const mijn = { id: 1, driver: 'player' };
  const vanGast = { id: 2, driver: 'player', coopBestuurder: 2 };
  const verkeer = { id: 3, driver: 'ai' };
  const gast2 = { slot: 2, inVeh: vanGast }, gast3 = { slot: 3, inVeh: null };
  const lijven = [[2, gast2], [3, gast3]];
  let w = impactAudience(mijn, verkeer, mijn, lijven);
  ok(w.host && w.slots.length === 0, 'de gastheer botst: alleen de gastheer');
  w = impactAudience(vanGast, verkeer, mijn, lijven);
  ok(!w.host && w.slots.join() === '2', 'een gast botst: alleen die gast, de gastheer niet', JSON.stringify(w));
  w = impactAudience(vanGast, null, null, lijven);
  ok(!w.host && w.slots.join() === '2', 'een gast botst terwijl de gastheer loopt');
  w = impactAudience(vanGast, mijn, mijn, lijven);
  ok(w.host && w.slots.join() === '2', 'een gast en de gastheer botsen op elkaar: allebei');
  w = impactAudience(vanGast, null, vanGast, lijven);
  ok(w.host && w.slots.join() === '2', 'de gastheer rijdt mee bij een gast: allebei');
  gast3.inVeh = mijn;
  w = impactAudience(mijn, null, mijn, lijven);
  ok(w.host && w.slots.join() === '3', 'een gast rijdt mee bij de gastheer: allebei');
  gast3.inVeh = vanGast;
  w = impactAudience(vanGast, verkeer, mijn, lijven);
  ok(!w.host && w.slots.join() === '2,3', 'twee gasten in één auto: beide, eenmaal');
  w = impactAudience(verkeer, null, mijn, lijven);
  ok(!w.host && w.slots.length === 0, 'verkeer onderling: niemand');
  w = impactAudience(mijn, null, mijn, null);
  ok(w.host, 'zonder lijst van gasten werkt het ook');
}

// --- 2. reportImpact met en zonder sessie ------------------------------------------------------
{
  const mk = () => ({ time: 5, particles: [], lastImpact: null });
  const v = { id: 2, driver: 'player', coopBestuurder: 2 };
  let w = mk();
  reportImpact(w, 1, 2, 14, true, null, v);
  ok(w.lastImpact && w.lastImpact.strength === 1 && w.particles.length === 1, 'alleen spelen: ongewijzigd, de klap is van de speler');
  w = mk(); const gezien = [];
  w.coopKlap = (s, a, b) => { gezien.push([s, a, b]); return false; };
  reportImpact(w, 1, 2, 7, true, null, v);
  ok(w.lastImpact === null && gezien.length === 1 && gezien[0][0] === 0.5 && gezien[0][1] === v, 'sessie: de klap van een gast zet lastImpact van de gastheer niet', JSON.stringify(w.lastImpact));
  ok(w.particles.length === 1, 'het deeltje in de wereld blijft (iedereen ziet de botsing)');
  w = mk(); w.coopKlap = () => true;
  reportImpact(w, 1, 2, 7, true, { id: 9 }, v);
  ok(w.lastImpact && w.lastImpact.other.id === 9, 'sessie: voelt de gastheer hem ook, dan staat lastImpact er');
  w = mk(); let aangeroepen = 0; w.coopKlap = () => { aangeroepen++; return true; };
  reportImpact(w, 1, 2, 7, false, null, v);
  ok(aangeroepen === 0 && w.lastImpact === null, 'geen speler betrokken: geen bericht');
  reportImpact(w, 1, 2, 7, true);
  ok(aangeroepen === 0 && w.lastImpact, 'een klap zonder voertuig (te voet) blijft van de speler zelf');
}

// --- 3. het bericht klap ---------------------------------------------------------------------------
{
  ok(klapBody(0.01) === null && klapBody(NaN) === null, 'een tikje is geen bericht');
  const b = klapBody(0.637);
  ok(b.k === 'klap' && b.s === 64, 'sterkte als geheel getal', JSON.stringify(b));
  const k = klapFromNet(b);
  ok(k && Math.abs(k.strength - 0.64) < 1e-9 && !k.land && !k.blast, 'heen en terug');
  ok(klapFromNet({ k: 'klap', s: 5000 }).strength === 1, 'een te grote sterkte wordt begrensd');
  ok(klapFromNet({ k: 'klap', s: -3 }) === null && klapFromNet({ k: 'klap', s: 'x' }) === null && klapFromNet({ k: 'klap' }) === null && klapFromNet(null) === null && klapFromNet({ k: 'omver', s: 5 }) === null, 'onzin valt af');
  ok(klapFromNet(blastBody(0.5)).blast === true, 'een ontploffing is gemerkt');
  ok(landBody(VEHICLE_LAND_MIN, false) === null, 'een zachte landing is geen bericht');
  const l = klapFromNet(landBody(7.26, true));
  ok(l && Math.abs(l.land - 7.3) < 1e-9 && l.small === true && l.strength === 0, 'een harde landing komt aan met zijn snelheid', JSON.stringify(l));
  ok(klapFromNet({ k: 'klap', l: 99999 }).land === 40 && klapFromNet({ k: 'klap', l: 0 }) === null, 'de landing is begrensd');
  const fx = vehicleLandFx(l.land, true, l.small);
  ok(fx && fx.dip < 0 && fx.haptic > 0.3, 'de landing geeft bij de gast een camerazakking en een trilling', JSON.stringify(fx));
  ok(vehicleLandFx(l.land, true, false, { cameraShake: 0 }).dip === 0, 'Schermschudden uit: geen zakking bij de gast');
  // tempo
  ok(klapDue(null, 1, 0.3), 'de eerste klap gaat altijd');
  ok(!klapDue({ t: 1, s: 0.3 }, 1.05, 0.35), 'schuren langs een muur: niet elke frame een bericht');
  ok(klapDue({ t: 1, s: 0.3 }, 1.05, 0.8), 'een duidelijk hardere klap gaat wel');
  ok(klapDue({ t: 1, s: 0.3 }, 1 + KLAP_GAP_S, 0.1), 'na de pauze weer');
  ok(klapDue({ t: 100, s: 1 }, 2, 0.1), 'de klok sprong terug (laden): niet voorgoed stil');
  // ontploffing op afstand
  ok(blastStrength(0) === 1 && blastStrength(BLAST_RANGE) === 0 && blastStrength(45) > blastStrength(55) && blastStrength(59) >= 0.15, 'een knal dichtbij is harder dan ver weg');
}

// --- 4. het bericht rijbonus -----------------------------------------------------------------------
{
  ok(nearBody(0, 10, 1) === null && jumpBody(0, 20) === null, 'niets geteld of verdiend: geen bericht');
  const r = rijbonusFromNet(nearBody(1, 12, 2));
  ok(r && r.kind === 'near' && r.counted === 1 && r.geld === 12 && r.n === 2, 'rakelings heen en terug', JSON.stringify(r));
  ok(rijbonusFromNet(nearBody(1, 0, 1)).geld === 0, 'een ruime pass telt mee voor de teller, zonder geld');
  const j = rijbonusFromNet(jumpBody(13, 24.4));
  ok(j && j.kind === 'jump' && j.geld === 13 && j.dist === 24, 'sprong heen en terug', JSON.stringify(j));
  ok(rijbonusFromNet({ k: 'rijbonus', t: 'r', c: 1, g: 99999, n: 1 }).geld === RIJBONUS_MAX_NEAR, 'een gastheer kan geen fortuin sturen (rakelings)');
  ok(rijbonusFromNet({ k: 'rijbonus', t: 's', g: 99999, d: 9 }).geld === RIJBONUS_MAX_JUMP, 'een gastheer kan geen fortuin sturen (sprong)');
  ok(rijbonusFromNet({ k: 'rijbonus', t: 'r', c: 500, g: 5, n: 1e9 }).counted === 3, 'de teller per bericht is begrensd');
  for (const fout of [null, {}, { k: 'rijbonus' }, { k: 'rijbonus', t: 'x', g: 5 }, { k: 'rijbonus', t: 'r', c: 1, g: -5 }, { k: 'rijbonus', t: 'r', c: 0, g: 5 }, { k: 'rijbonus', t: 's', g: 'veel', d: 1 }, { k: 'rijbonus', t: 's', g: 5, d: NaN }, { k: 'rijbonus', t: 'r', c: 1.5, g: 5 }])
    ok(rijbonusFromNet(fout) === null, 'onzin valt af', JSON.stringify(fout));
  ok(rijbonusDue(undefined, 5) && !rijbonusDue(5, 5.1) && rijbonusDue(5, 5.5) && rijbonusDue(50, 5), 'de rem van de gast op een stroom bonussen');
  // het ergste dat een kwaadwillende gastheer per minuut kan sturen blijft ver onder de geldnorm (€3.000 per uur = €50 per minuut werkt hij met 150 berichten)
  ok(RIJBONUS_MAX_NEAR <= 45 && RIJBONUS_MAX_JUMP <= 30, 'de plafonds volgen gamefeel.js');
}

// --- 5. een gast die rijdt: dezelfde regels, eigen stand ---------------------------------------------
const car = (id, x, y, speed, extra = {}) => ({ id, x, y, angle: 0, speed, halfLen: 4.4, halfWid: 0.9, isBoat: false, wrecked: false, ...extra });
{
  const gf = makeGuestDriveFeel();
  const pv = car('g', 0, 0, 50 / 3.6, { coopBestuurder: 2, driver: 'player' });
  const o = car('o', 9, 2.9, 40 / 3.6);
  const riders = { 2: { slot: 2, v: pv } };
  const contacts = { head: 0, cap: 4, list: [{}, {}, {}, {}] };
  const uit = [];
  const send = (slot, body) => uit.push([slot, body]);
  const dt = 1 / 60;
  for (let i = 1; i <= 14 * 60; i++) { const t = i * dt; pv.x = (50 / 3.6) * t; o.x = 9 + (40 / 3.6) * t; guestDriveFeelTick(gf, t, riders, [pv, o], contacts, send); }
  ok(uit.length === 1 && uit[0][0] === 2 && uit[0][1].k === 'rijbonus' && uit[0][1].t === 'r' && uit[0][1].g >= 5, 'een gast die rakelings passeert krijgt precies één bonusbericht', JSON.stringify(uit));
  // twee gasten: elk hun eigen
  const gf2 = makeGuestDriveFeel(), a = car('a', 0, 0, 14, { coopBestuurder: 1 }), b = car('b', -40, 0, 14, { coopBestuurder: 2 }), o2 = car('o2', 9, 2.9, 11);
  const r2 = { 1: { slot: 1, v: a }, 2: { slot: 2, v: b } }, uit2 = [];
  for (let i = 1; i <= 40 * 60; i++) { const t = i * dt; a.x = 14 * t; b.x = -40 + 14 * t; o2.x = 9 + 11 * t; guestDriveFeelTick(gf2, t, r2, [a, b, o2], contacts, (s, body) => uit2.push(s + body.t)); }
  ok(uit2.sort().join() === '1r,2r', 'twee gasten langs dezelfde auto: elk één bonus', uit2.join());
  // een botsing breekt het: het contactlogboek van de host
  const gf3 = makeGuestDriveFeel(), c3 = car('c', 0, 0, 50 / 3.6, { coopBestuurder: 2 }), o3 = car('o3', 9, 2.9, 40 / 3.6), uit3 = [];
  const log = { head: 0, cap: 4, list: [{}, {}, {}, {}] };
  let geraakt = false;
  for (let i = 1; i <= 14 * 60; i++) {
    const t = i * dt; c3.x = (50 / 3.6) * t; o3.x = 9 + (40 / 3.6) * t;
    if (!geraakt && gf3.bySlot.get(2) && gf3.bySlot.get(2).feel.cand.size) { geraakt = true; log.list[log.head % 4] = { a: o3, b: c3 }; log.head++; }
    guestDriveFeelTick(gf3, t, { 2: { slot: 2, v: c3 } }, [c3, o3], log, (s, body) => uit3.push(body));
  }
  ok(geraakt && uit3.length === 0, 'botst de gast met die auto, dan is er geen rakelings', JSON.stringify(uit3));
  // sprong en landing
  const gf4 = makeGuestDriveFeel(), s4 = car('s', 0, 0, 20, { coopBestuurder: 3, airborne: false, vz: 0 }), uit4 = [];
  const r4 = { 3: { slot: 3, v: s4 } }, send4 = (s, body) => uit4.push(body);
  guestDriveFeelTick(gf4, 0, r4, [s4], contacts, send4);
  s4.airborne = true; s4.vz = -2; guestDriveFeelTick(gf4, 1, r4, [s4], contacts, send4);
  s4.vz = -8; guestDriveFeelTick(gf4, 2.1, r4, [s4], contacts, send4);
  s4.airborne = false; s4.vz = 0; s4.landHit = 0; s4.x = 24; // fx3d.js heeft landHit al gewist: de valsnelheid van het laatste beeld telt
  guestDriveFeelTick(gf4, 2.2, r4, [s4], contacts, send4);
  ok(uit4.length === 2 && uit4[0].k === 'klap' && uit4[0].l === 80 && uit4[1].k === 'rijbonus' && uit4[1].t === 's' && uit4[1].g === 13 && uit4[1].d === 24, 'een sprong: de landing en de bonus voor de gast', JSON.stringify(uit4));
  s4.airborne = true; s4.vz = -1; guestDriveFeelTick(gf4, 9, r4, [s4], contacts, send4);
  s4.airborne = false; s4.landHit = 1.5; guestDriveFeelTick(gf4, 9.1, r4, [s4], contacts, send4);
  ok(uit4.length === 2, 'een hobbel: geen bericht');
  // uitgestapt: de stand gaat weg, ander voertuig: kandidaten weg
  guestDriveFeelTick(gf4, 10, {}, [s4], contacts, send4);
  ok(gf4.bySlot.size === 0, 'niemand rijdt: geen stand meer');
  ok(guestDriveFeelTick(makeGuestDriveFeel(), 1, null, [], contacts, send4) === 0 && guestDriveFeelTick(makeGuestDriveFeel(), 1, undefined, [], null, send4) === 0, 'geen sessie: niets te doen');
  // het logboek loopt door terwijl niemand rijdt en verwerkt daarna geen oude botsingen
  const gf5 = makeGuestDriveFeel(), log5 = { head: 1000, cap: 4, list: [{}, {}, {}, {}] };
  guestDriveFeelTick(gf5, 1, {}, [], log5, send4);
  ok(gf5.cursor === 1000, 'de cursor volgt het logboek', gf5.cursor);
}

// --- 6. de bedrading ------------------------------------------------------------------------------------
{
  const net = src('coopnet.js'), veh = src('vehicle.js'), fx = src('fx3d.js'), imp = src('vehicleimpact.js');
  ok(/world\.coopKlap = \(sterkte, a, b\)/.test(net) && /world\.coopKnal = /.test(net), 'de host zet de haken');
  ok(/world\.coopKlap = null; world\.coopKnal = null; world\.coopLandKlap = null;/.test(net), 'de haken gaan weg als de sessie stopt');
  ok(/'klap': \(world, body, van, n\) =>/.test(net) && /'rijbonus': \(world, body, van, n\) =>/.test(net), 'de gast verwerkt klap en rijbonus');
  ok(/'klap': \(world, body, van, n\) => \{[^}]*n\.role !== 'client'/.test(net) && /'rijbonus': \(world, body, van, n\) => \{[^}]*n\.role !== 'client'/.test(net), 'alleen een gast neemt ze aan (een host negeert ze)');
  ok(/guestDriveFeelTick\(/.test(net), 'de host draait de rijregels voor elke gast die rijdt');
  ok(/world\.coopKlap\(strength, a, b\)/.test(imp), 'reportImpact vraagt wie de klap voelt');
  ok((veh.match(/reportImpact\([^\n]*, (v|a, b)\);/g) || []).length >= 4, 'vehicle.js geeft het voertuig mee', (veh.match(/reportImpact\(/g) || []).length);
  ok(!/reportImpact\(world, [^\n]*v\.driver === 'player'\);/.test(veh + src('pedestrians.js') + src('breakables.js')), 'geen botsmelding meer die alleen naar de bestuurdersvlag kijkt');
  ok(/if \(world\.coopKnal\) world\.coopKnal\(v\.x, v\.y\)/.test(veh), 'een ontploffing meldt zich aan elke gast');
  ok(/function guestLanding/.test(fx) && /if \(world\.coopLandKlap && world\.coopLandKlap !== landKlapSeen\) guestLanding\(world\)/.test(fx), 'fx3d.js speelt de landing van een gast');
  ok(/const mine = v\.driver === 'player' && \(!\(v\.coopBestuurder > 0\)/.test(fx), 'de landing van een gast zakt de camera van de gastheer niet in');
}

// --- 7. de uitslag van een gezamenlijke opdracht als moment bij elke meespeler ---------------------------------
{
  const { momentVanBanner, mayMomentTonen } = await import('../game/js/bigmoment.js').catch(() => ({}));
  const g = uitslagMoment({ ok: true, label: 'De pinautomaat', deel: 600.9 });
  ok(g && g.kind === 'pass' && g.reward === 600 && g.missie === 'De pinautomaat', 'gelukt: het moment met je eigen deel', JSON.stringify(g));
  const m = uitslagMoment({ ok: false, label: 'De pinautomaat', reden: 'de Escapade is foetsie' });
  ok(m && m.kind === 'fail' && m.reward === 0 && m.reason === 'de Escapade is foetsie', 'mislukt: het moment zonder beloning');
  ok(uitslagMoment({ ok: true, label: 'X', deel: 5, meedoenNee: true }) === null, 'wie niet meedeed krijgt geen moment');
  ok(uitslagMoment({ ok: false, gestopt: true, label: 'X' }) === null, 'gestopt voor iedereen is geen uitslag');
  ok(uitslagMoment({ ok: true, label: '   ' }) === null && uitslagMoment({ ok: true }) === null && uitslagMoment() === null, 'zonder naam geen moment');
  ok(uitslagMoment({ ok: true, label: 'X', deel: -50 }).reward === 0 && uitslagMoment({ ok: true, label: 'X', deel: 'veel' }).reward === 0, 'een onzinbedrag wordt nul');
  ok(uitslagMoment({ ok: true, label: 'a'.repeat(500) }).missie.length === 80, 'de naam is begrensd');
  if (momentVanBanner && mayMomentTonen) {
    const mv = momentVanBanner(g);
    ok(mv.soort === 'geslaagd' && mv.titel === 'De pinautomaat' && mv.beloning === 600, 'bigmoment maakt er dezelfde kaart van als bij de gastheer', JSON.stringify(mv));
    ok(momentVanBanner(m).soort === 'mislukt' && momentVanBanner(m).beloning === 0, 'een mislukte opdracht toont geen beloning');
    ok(mayMomentTonen({ gast: true, gezamenlijk: true, deelnemer: true }) === true && mayMomentTonen({ gast: true, gezamenlijk: true, deelnemer: false }) === false, 'een gast ziet het moment alleen als meespeler');
  } else ok(false, 'bigmoment.js laadt in Node');
  const net = src('coopnet.js');
  ok(/showBigMoment\(\{ \.\.\.momentVanBanner\(um\), gast: true, gezamenlijk: true, deelnemer: true \}\)/.test(net) && /hapticEvent\(um\.kind\)/.test(net), 'coopnet.js toont het moment en geeft de tik bij de uitslag');
  ok(/const deedMee = /.test(net), 'alleen wie meedeed');
}

console.log(`multiplayerfeel_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
