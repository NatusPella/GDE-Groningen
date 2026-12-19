// Samen spelen (golf2 p22b, #1583, #1585): fierljeppen, de koe-uitdaging en het skûtsje doet elke speler zelf, ook een gast. Elke client is een eigen
// proces, dus de hub van postgame.js (plekken, Jelle, een eigen boot of brommer met physics, eigen medailles en prijzengeld) draait per speler
// (gastTick); de anderen zien hem bezig. Hier: de pure regels (coopduel.js), het register, de eigen opslag van een gast, en in een echte sessie
// (host plus twee gasten over het geheugennet) het bezig-bericht in beide richtingen, de stille invoer naar de host tijdens een duel en de brug
// die een gast voor zijn eigen skûtsje aan de host vraagt. postgame.js laadt three.js van het web: daar kijkt een bronnencontrole naar.
//   node scripts/coop/duelgast_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../node3d.mjs'; // de nepbrowser (document, window) die de rest van het spel nodig heeft
import { installeerOpslag, startMem } from './netsessie.mjs';

installeerOpslag();
globalThis.window = globalThis.window || {};
const D = await import('../../game/js/coopduel.js');
const G = await import('../../game/js/coopgast.js');
const B = await import('../../game/js/coopbezig.js');
const S = await import('../../game/js/coopstatus.js');
const SV = await import('../../game/js/coopsave.js');
const C = await import('../../game/js/coopclient.js');
const MB = await import('../../game/js/movablebridges.js');
const bron = (p) => fs.readFileSync(new URL('../../game/js/' + p, import.meta.url), 'utf8');

let n = 0, fails = 0;
const t = async (naam, f) => { try { await f(); n++; console.log('  ok ' + naam); } catch (e) { fails++; n++; console.error('FAIL ' + naam + '\n  ' + String((e && e.stack) || e).split('\n').slice(0, 5).join('\n   ')); } };

await t('de drie duels zijn lokale minigames van een gast, met een naam voor de anderen en op werkt in het register', () => {
  assert.deepEqual(D.DUEL_IDS, ['fierljep', 'koe', 'skutsje']);
  for (const id of D.DUEL_IDS) {
    const bz = D.duelBezigId(id);
    assert.equal(bz, 'pg_' + id); assert.equal(D.duelVanBezigId(bz), id);
    assert.ok(G.GAST_ACTIVITEITEN.has(bz) && G.activiteitMagLokaal(bz), bz);
    assert.ok(G.LICHAAM_LOKAAL.has(bz), bz + ': zijn lichaam blijft op zijn eigen scherm');
    assert.deepEqual(G.bezigEvent(bz), { k: 'bezig', a: bz });
    assert.ok(B.BEZIG_NAAM[bz] && B.BEZIG_NAAM[bz].length > 5, bz + ': de anderen zien wat hij doet');
    assert.equal(S.samenStatus('minigame', bz), 'werkt', bz);
    assert.equal(B.bezigId(bz), bz);
  }
  assert.equal(D.duelVanBezigId('pg_bruggenrace'), null); assert.equal(D.duelVanBezigId('hengelen'), null); assert.equal(D.duelVanBezigId(null), null);
  assert.match(S.SAMEN_KAN_REGEL, /fierljeppen/); assert.match(S.SAMEN_KAN_REGEL, /koe-uitdaging/); assert.match(S.SAMEN_KAN_REGEL, /skûtsje-sprint/);
  // de rest die een voertuig van de wereld nodig heeft blijft nee (squad 22a)
  for (const id of ['racers', 'kermis', 'heli']) assert.equal(S.samenStatus('minigame', id), 'werkt', id); // sinds p22a (#1581, #1582, #1586) werken ze met een eigen voertuig per speler
});

await t('de hub is open per speler: het eigen slotbeeld of de ontwikkelaarsschakelaar; de host heeft geen extra recht', () => {
  assert.equal(D.hubOpenVoorSpeler({}), false);
  assert.equal(D.hubOpenVoorSpeler({ finale: true }), true);
  assert.equal(D.hubOpenVoorSpeler({ forced: true }), true);
  assert.equal(D.hubOpenVoorSpeler(), false);
});

await t('de lokale-duelvlag: lichaam lokaal en invoer naar de host stil, en hij verloopt vanzelf', () => {
  const w = { time: 100, player: { x: 1, y: 2, character: 'anita' }, companion: { x: 9, y: 9 }, coopFigures: {} };
  assert.equal(D.duelLokaal(w), false);
  D.zetLokaalDuel(w);
  assert.equal(D.duelLokaal(w), true); assert.equal(C.eigenLichaamLokaal(w), true);
  w.player.x = 300; w.player.y = 400;
  C.applyHostState(w, 1, { players: [{ slot: 0, x: 50, y: 60, z: 0, angle: 0, alive: true, inVeh: false, vehicle: null, crouch: false, seat: 0, weapon: 0, attack: 0 }, { slot: 1, x: 10, y: 20, z: 0, angle: 0, alive: true, inVeh: false, vehicle: null, crouch: false, seat: 0, weapon: 0, attack: 0 }], shared: { wanted: 0 } }, null, 1 / 60);
  assert.deepEqual([w.player.x, w.player.y], [300, 400], 'zijn eigen boot of brommer wordt niet door de snapshot teruggezet');
  w.time += 1;
  assert.equal(D.duelLokaal(w), false); assert.equal(C.eigenLichaamLokaal(w), false);
  D.zetLokaalDuel(w); D.wisLokaalDuel(w);
  assert.equal(D.duelLokaal(w), false); assert.equal(C.eigenLichaamLokaal(w), false);
  w.coopLokaalDuel = NaN; assert.equal(D.duelLokaal(w), false, 'rommel telt niet');
  assert.equal(D.zetLokaalDuel(null), false);
});

await t('het brugbericht: alleen geldige getallen, de dichtstbijzijnde brug in bereik, en een tempo per gast', () => {
  assert.deepEqual(D.brugVraagEvent(10.04, 20.06), { k: 'brug', x: 10, y: 20.1 });
  assert.equal(D.leesBrugVraag({ k: 'brug', x: NaN, y: 1 }), null);
  assert.equal(D.leesBrugVraag({ k: 'brug', x: 1e9, y: 1 }), null);
  assert.equal(D.leesBrugVraag({ k: 'anders', x: 1, y: 1 }), null); assert.equal(D.leesBrugVraag(null), null);
  assert.deepEqual(D.leesBrugVraag({ k: 'brug', x: 5, y: -6 }), { x: 5, y: -6 });
  const bruggen = [{ x: 0, y: 0, len: 20 }, { x: 100, y: 0, len: 40 }, { x: 'x', y: 0 }];
  assert.equal(D.kiesBrug(bruggen, 3, 4), bruggen[0]);
  assert.equal(D.kiesBrug(bruggen, 100, 30), bruggen[1], 'het dek telt mee: een lange brug is ook van opzij te vragen');
  assert.equal(D.kiesBrug(bruggen, 500, 500), null); assert.equal(D.kiesBrug([], 0, 0), null); assert.equal(D.kiesBrug(null, 0, 0), null);
  const st = {};
  assert.equal(D.brugVraagMag(st, 1, 10), true); assert.equal(D.brugVraagMag(st, 1, 11), false); assert.equal(D.brugVraagMag(st, 1, 10 + D.BRUG_MIN_S + 0.1), true);
  assert.equal(D.brugVraagMag(st, 2, 11), true, 'een andere gast heeft zijn eigen tempo');
  assert.equal(D.brugVraagMag(st, 0, 99), false, 'de host vraagt zo niet'); assert.equal(D.brugVraagMag(null, 1, 1), false);
});

await t('de eigen opslag: wat een gast in zijn duels verdiende (postgame: medailles, uitbetaalde treden) komt in zijn eigen save, de rest blijft', () => {
  assert.ok(SV.GAST_VELDEN.includes('postgame'));
  const data = { money: 50, postgame: { v: 1, cleared: [], betaald: {} }, story: { cards: ['x'] } };
  const mine = { money: 80, postgame: { v: 1, cleared: ['fierljep'], betaald: { fierljep: 2 } }, story: { cards: ['host'] } };
  const next = SV.applyGuestChanges(data, mine, 0, []);
  assert.deepEqual(next.postgame.betaald, { fierljep: 2 }); assert.deepEqual(next.postgame.cleared, ['fierljep']);
  assert.equal(next.money, 80); assert.deepEqual(next.story, data.story, 'het verhaal van de host bewaart hij niet');
});

// ---- een echte sessie: host plus twee gasten over het geheugennet
const s = await startMem({ gasten: 2 });
const { step } = s; const [g1, g2] = s.gasten, hw = s.host;
await step(3);

await t('een gast meldt zijn duel: de host en de andere gast zien hem bezig; stopt hij, dan niet meer', async () => {
  const sl = g1.coopNet.session.slot;
  g1.coopNet.session.sendEvent(G.bezigEvent('pg_koe'));
  assert.ok(await step(4, () => hw.coopBezigVan && hw.coopBezigVan[sl] && g2.coopBezigVan && g2.coopBezigVan[sl]), 'host en medegast zien het');
  assert.equal(hw.coopBezigVan[sl].a, 'pg_koe'); assert.equal(g2.coopBezigVan[sl].a, 'pg_koe');
  g1.coopNet.session.sendEvent(G.bezigEvent(null));
  assert.ok(await step(4, () => !hw.coopBezigVan[sl] && !g2.coopBezigVan[sl]), 'weer vrij');
});

await t('de host speelt zelf een duel: de gasten zien hem bezig (gelijkwaardig)', async () => {
  assert.equal(typeof hw.coopHostBezig, 'function');
  assert.equal(hw.coopHostBezig('pg_skutsje'), true);
  assert.ok(await step(4, () => g1.coopBezigVan && g1.coopBezigVan[0] && g2.coopBezigVan && g2.coopBezigVan[0]), 'beide gasten zien plek 0');
  assert.equal(g1.coopBezigVan[0].a, 'pg_skutsje');
  hw.coopHostBezig(null);
  assert.ok(await step(4, () => !g1.coopBezigVan[0] && !g2.coopBezigVan[0]));
});

await t('tijdens een duel gaat zijn stuur niet naar de host (zijn lichaam bij de host staat stil); erna weer wel', async () => {
  const sess = g1.coopNet.session, ingang = [];
  const oud = sess.setInput.bind(sess); sess.setInput = (mx, my, b, yaw) => { ingang.push([mx, my]); return oud(mx, my, b, yaw); };
  g1.input.axis = () => [1, 0];
  await step(0.5);
  assert.ok(ingang.length && ingang.some(([mx, my]) => mx !== 0 || my !== 0), 'zonder duel stuurt hij gewoon');
  ingang.length = 0;
  for (let i = 0; i < 30; i++) { D.zetLokaalDuel(g1); await step(1 / 30); }
  assert.ok(ingang.length > 10 && ingang.every(([mx, my]) => mx === 0 && my === 0), 'in het duel: alleen nullen naar de host');
  ingang.length = 0;
  await step(1);
  assert.ok(ingang.some(([mx, my]) => mx !== 0 || my !== 0), 'het duel is voorbij: hij stuurt weer');
  g1.input.axis = () => [0, 0]; sess.setInput = oud;
});

await t('een gast vraagt een brug open voor zijn eigen skûtsje: de host draait de cyclus, op een brug in de buurt en met een tempo', async () => {
  const lijst = MB.getMovableBridges();
  const maak = (x, y) => ({ x, y, len: 20, half: 4, ux: 1, uy: 0, ax: x - 10, ay: y, state: 'closed', t: 0, flash: 0, cool: 0, boom: 0, open: 0, requests: 0, manual: false, boats: new Map(), still: new Map(), passed: new Set(), ignored: new Map(), aborted: 0, waitFor: null, snapped: null, name: 'Testbrug' });
  const dichtbij = maak(500, 500), ver = maak(900, 900);
  lijst.length = 0; lijst.push(dichtbij, ver);
  assert.equal(typeof g1.coopBrugVraag, 'function');
  assert.equal(g1.coopBrugVraag(dichtbij), true);
  assert.ok(await step(3, () => dichtbij.state !== 'closed'), 'de brug begon te openen: ' + dichtbij.state);
  assert.equal(ver.state, 'closed', 'een andere brug blijft dicht');
  const eerst = dichtbij.requests;
  assert.equal(g1.coopBrugVraag(dichtbij), false, 'niet elk beeld opnieuw (tempo bij de gast zelf)');
  await step(0.5);
  assert.equal(dichtbij.requests, eerst, 'de host kreeg geen tweede vraag');
  assert.equal(hw.coopBrugVraag === undefined || typeof hw.coopBrugVraag === 'function', true);
  lijst.length = 0;
});

await t('het skûtsje van een gast vaart voor de anderen: de host en de medegast zien hem varen, hij telt als boot voor de brug, en hij is weg bij stoppen', async () => {
  const V = await import('../../game/js/coopduelvoertuig.js');
  assert.equal(typeof g1.coopDuelPose, 'function');
  const hp = hw.player || (hw.players && hw.players[0]);
  const bx = (hp && Number.isFinite(hp.x) ? hp.x : 0) + 20, by = (hp && Number.isFinite(hp.y) ? hp.y : 0) + 5;
  assert.ok(Array.isArray(hw.vehicles), 'de host heeft een voertuigenlijst');
  const voor = hw.vehicles.length;
  g1.coopDuelPose(V.duelPoseEvent('skutsje', bx, by, 0.5, 6));
  assert.ok(await step(4, () => hw.vehicles.some((v) => v.coopDuelVolger)), 'de host heeft een volger');
  const v = hw.vehicles.find((q) => q.coopDuelVolger);
  assert.equal(v.coopDuelVolger, g1.coopNet.session.slot); assert.equal(v.isBoat, true); assert.equal(v.driver, 'moored');
  assert.equal(hw.vehicles.length, voor + 1);
  // hij beweegt: de volgende pose verschuift dezelfde volger, er komt geen tweede
  g1.coopDuelPose(V.duelPoseEvent('skutsje', bx + 8, by, 0.5, 6));
  assert.ok(await step(4, () => Math.abs(v.x - (bx + 8)) < 0.2), 'de volger vaart mee');
  assert.equal(hw.vehicles.filter((q) => q.coopDuelVolger).length, 1);
  // de andere gast ziet een boot in de snapshot van de host
  assert.ok(await step(5, () => g2.coopHost && g2.coopHost.voertuigen.some((q) => q.soort === 'boot' && Math.abs(q.x - (bx + 8)) < 3)), 'de medegast ziet het skûtsje');
  // een brug die dichtgaat wacht op hem zoals op elke boot van de host (hullUnderSpan kijkt in de voertuigenlijst van de host)
  const brug = { x: bx + 8, y: by, len: 20, half: 4, ux: 1, uy: 0, ax: bx - 2, ay: by, state: 'open', t: MB.AUTO.MIN_OPEN_S + 1, flash: 0, cool: 0, boom: 0, open: 1, requests: 0, manual: false, boats: new Map(), still: new Map(), passed: new Set(), r: { _open: true } };
  MB.stepBridge(brug, 0.1, hw);
  assert.equal(brug.state, 'open', 'het skûtsje van de gast ligt onder het dek: de brug blijft open');
  g1.coopDuelPose(V.duelPoseEvent('skutsje', bx + 300, by, 0.5, 6));
  assert.ok(await step(4, () => Math.abs(v.x - (bx + 300)) < 0.2), 'hij is voorbij de brug');
  MB.stepBridge(brug, 0.1, hw);
  assert.equal(brug.state, 'closing', 'zonder boot onder het dek gaat de brug dicht');
  // stopt hij: weg bij de host
  g1.coopDuelPose(V.duelPoseEvent(null));
  assert.ok(await step(4, () => !hw.vehicles.some((q) => q.coopDuelVolger)), 'de volger is weg');
  assert.equal(hw.vehicles.length, voor);
  // valt hij stil weg (geen pose meer): de host ruimt hem na een paar seconden zelf op
  g1.coopDuelPose(V.duelPoseEvent('moped', bx, by, 0, 3));
  assert.ok(await step(4, () => hw.vehicles.some((q) => q.coopDuelVolger && q.isScooter)), 'een brommer is ook een volger');
  assert.ok(await step(V.POSE_TTL_S + 4, () => !hw.vehicles.some((q) => q.coopDuelVolger)), 'zonder pose gaat hij weg');
});

await t('pure: ongeldige poses worden niet gelezen, het eigen exemplaar wordt niet dubbel getekend en een skûtsje van de host bij de kade telt als dezelfde boot', async () => {
  const V = await import('../../game/js/coopduelvoertuig.js');
  assert.equal(V.leesDuelPose({ k: 'duelpose', s: 'tank', x: 1, y: 1, a: 0 }), null);
  assert.equal(V.leesDuelPose({ k: 'duelpose', s: 'skutsje', x: NaN, y: 1, a: 0 }), null);
  assert.equal(V.leesDuelPose({ k: 'duelpose', s: 'skutsje', x: 1e9, y: 1, a: 0 }), null);
  assert.deepEqual(V.leesDuelPose({ k: 'duelpose', s: 0 }), { weg: true });
  assert.equal(V.leesDuelPose({ k: 'anders' }), null);
  assert.equal(V.leesDuelPose({ k: 'duelpose', s: 'moped', x: 1, y: 2, a: 0, v: 999 }).v, 60, 'snelheid begrensd');
  const eigen = { x: 100, y: 100, isBoat: true };
  const lijst = [{ soort: 'boot', x: 101, y: 100 }, { soort: 'boot', x: 140, y: 100 }, { soort: 'auto', x: 100, y: 101 }];
  const rest = V.zonderEigenVolger(lijst, eigen);
  assert.equal(rest.length, 2); assert.ok(rest.some((q) => q.x === 140) && rest.some((q) => q.soort === 'auto'), 'alleen de eigen boot valt weg');
  assert.equal(V.zonderEigenVolger(lijst, null), lijst);
  assert.equal(V.hostSkutsjeBij([{ soort: 'boot', x: 10, y: 10 }], 12, 12), true);
  assert.equal(V.hostSkutsjeBij([{ soort: 'boot', x: 500, y: 10 }], 12, 12), false);
  assert.equal(V.hostSkutsjeBij([{ soort: 'auto', x: 10, y: 10 }], 12, 12), false);
  assert.equal(V.hostSkutsjeBij(null, 0, 0), false);
});

await t('een gast die de sessie verlaat midden in een duel: het duel stopt, zijn boot of brommer is weg en de vlag is uit (hij speelt weer in zijn eigen spel)', async () => {
  let gestopt = 0; g2.postgameActions = { stop: () => { gestopt++; return true; } };
  D.zetLokaalDuel(g2); assert.equal(D.duelLokaal(g2), true);
  s.N.stopCoopNet(g2);
  assert.equal(gestopt, 1); assert.equal(D.duelLokaal(g2), false); assert.ok(!(g2.coopLichaamLokaal > g2.time));
  let nogEens = 0; g1.postgameActions = { stop: () => { nogEens++; } };
  s.N.stopCoopNet(g1);
  assert.equal(nogEens, 0, 'zonder duel is er niets te stoppen');
});

await t('in de bron: gastTick, de gastlus, de gast-takken van postgame.js en het skûtsje', () => {
  assert.match(bron('main.js'), /id: 'postgame'[^\n]*tick: updatePostgame, gastTick: true/, 'tickActivityKindsGast roept de hub aan');
  const gl = bron('coopgastlokaal.js');
  assert.match(gl, /updateActivitiesGast\(dt, world\) \|\| postgameGastBezig\(world\)/, 'een lopend duel is bezig, ook voor de host');
  assert.match(gl, /mag\('postgame'\) && tryPostgameInteract\(world\)/, 'E bij een plek van Jelle start het duel, behalve als je in een voertuig van een ander zit');
  const pg = bron('postgame.js');
  assert.match(pg, /if \(gast && !isDuel\(def\.id\) && def\.id !== FJORD_ID\) continue;/, 'een gast heeft de drie duels en zijn eigen snackwagen: de bruggenrace is een wedstrijd');
  assert.match(pg, /dayWage\(w\);[^\n]*\n\s*if \(!gast\) updateGuide\(dt, w\);/, 'de dagomzet is van de eigen opslag van elke speler, de gps van het eigen spel van wie het opende');
  assert.match(pg, /else if \(gast\) gastStap\(dt, w\);/, 'zijn eigen lichaam of voertuig draait zijn eigen physics');
  assert.match(pg, /if \(r\.gastStart\) gastOpruimen\(r\);/, 'zijn boot of brommer weg en zijn lichaam terug op de plek die de host kent');
  assert.match(pg, /hubOpenVoorSpeler\(\{ forced, finale \}\)/);
  const sk = bron('pg_skutsje.js');
  assert.match(sk, /w\.coopRole === 'client' \? null : w\.companion/, 'de metgezel van een gast is het lichaam van de host');
  assert.equal((sk.match(/requestOpening\(/g) || []).length, 1, 'alle brugvragen gaan via vraagBrug');
  const cn = bron('coopnet.js');
  assert.match(cn, /'brug': \(world, body, van, n\) => \{ return !!n && n\.role === 'host' && van >= 1 && brugHost\(world, n, van, body\)/);
  assert.match(cn, /duelLokaal\(world\)\) s\.setInput\(0, 0, 0, m\.yaw\)/);
});

console.log(`duelgast_test: ${n - fails}/${n} ${fails ? 'MISLUKT' : 'ok'}`);
process.exit(fails ? 1 : 0);
