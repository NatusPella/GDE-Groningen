// Samen spelen (G48, besluit eigenaar 11-12): elke speler kiest een eigen figuur, Tammo, Tessa of een eigen figuur;
// nooit twee keer dezelfde in beeld. Wie later aansluit krijgt een vrije, wisselen naar een bezette figuur kan niet
// (met een reden), en tijdens een missie wissel je niet. Pure regels plus een echte sessie over de geheugentransport.
//   node scripts/multiplayerfigure_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as F from '../game/js/multiplayerfigure.js';
import * as P from '../game/js/coopplayers.js';
import { avatarVan, avatarLook, lookMeshArgs } from '../game/js/coopspeler.js';
import { applyOwnFigure, companionTaken, ownAvatarDraw, ownFigure, metgezelSleutel } from '../game/js/coopclient.js';
import { createLink } from '../game/js/net/memtransport.js';
import * as N from '../game/js/coopnet.js';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };
const bron = (p) => fs.readFileSync(new URL('../game/js/' + p, import.meta.url), 'utf8');
const rij = (slot, fig, naam) => ({ slot, char: 'rik', avatar: { ...(fig ? { fig } : {}), ...(naam ? { naam } : {}) } });

// ---- de regels (multiplayerfigure.js)
t('figuur van een rij: het veld fig, anders de eigen figuur (een oude client, #455)', () => {
  assert.equal(F.figureOf(rij(1, 'anita')), 'anita');
  assert.equal(F.figureOf(rij(1)), 'own');
  assert.equal(F.figureOf({ slot: 1, char: 'tammo' }), 'own', 'char tammo in de lijst is nog geen figuurkeuze');
  assert.equal(F.figureOf(rij(1, 'tessa')), 'own', 'een onbekende waarde is de eigen figuur');
  assert.equal(F.figureOf(null), 'own');
});
t('Tammo en Tessa zijn van één speler; eigen figuren zijn nooit bezet', () => {
  const l = [rij(0, 'tammo', 'Mo'), rij(1, 'own', 'Sanne')];
  assert.equal(F.holderOf(l, 'tammo').slot, 0);
  assert.equal(F.holderOf(l, 'tammo', 0), null, 'je eigen figuur is niet bezet voor jezelf');
  assert.equal(F.holderOf(l, 'own'), null);
  assert.equal(F.holderOf(l, 'anita'), null);
});
t('wisselen naar een bezette figuur kan niet, met een duidelijke reden', () => {
  const l = [rij(0, 'tammo', 'Mo'), rij(1, 'anita', 'Sanne')];
  assert.equal(F.figureBlock(l, 1, 'tammo'), 'Tammo is al van Mo. Kies een andere figuur.');
  assert.equal(F.figureBlock(l, 0, 'anita'), 'Tessa is al van Sanne. Kies een andere figuur.');
  assert.equal(F.figureBlock(l, 1, 'own'), '');
  assert.equal(F.figureBlock(l, 1, 'anita'), '', 'wat je al bent mag altijd');
  assert.match(F.figureBlock(l, 1, 'own', { mission: true }), /missie/);
  assert.match(F.figureBlock(l, 1, 'own', { busy: true }), /bezig/);
  assert.match(F.figureBlock(l, 1, 'kat'), /bestaat niet/);
  assert.match(F.figureBlock([rij(0, 'tammo')], 1, 'tammo'), /al van een medespeler/, 'zonder naam: geen lege naam in de zin');
});
t('wie later aansluit krijgt een vrije figuur: zijn wens, de andere verhaalrol, of zijn eigen figuur', () => {
  assert.equal(F.freeFigure([rij(0, 'tammo')], 1, 'anita'), 'anita');
  assert.equal(F.freeFigure([rij(0, 'tammo')], 1, 'tammo'), 'anita');
  assert.equal(F.freeFigure([rij(0, 'tammo'), rij(1, 'anita')], 2, 'tammo'), 'own');
  assert.equal(F.freeFigure([rij(0, 'own')], 1, 'tammo'), 'tammo');
  assert.equal(F.freeFigure([], 1, undefined), 'own');
});
t('de keuzeknoppen: jouw figuur gekozen, bezette uit met de reden', () => {
  const k = F.figureChoices([rij(0, 'tammo', 'Mo'), rij(1, 'own', 'Sanne')], 1);
  assert.deepEqual(k.map((x) => [x.fig, x.chosen, x.free]), [['tammo', false, false], ['anita', false, true], ['own', true, true]]);
  assert.match(k[0].reason, /Tammo is al van Mo/);
  assert.deepEqual(k.map((x) => x.name), ['Tammo', 'Tessa', 'Eigen figuur']);
});
t('de wens van dit apparaat: lobby, dan instelling, dan wie je speelt', () => {
  assert.equal(F.figureWish({ lobbyWish: 'anita', setting: 'tammo', character: 'tammo' }), 'anita');
  assert.equal(F.figureWish({ lobbyWish: 'bram', setting: 'tammo' }), 'own', 'een figuur uit de lijst is je eigen figuur');
  assert.equal(F.figureWish({ setting: 'own', character: 'anita' }), 'own');
  assert.equal(F.figureWish({ setting: '', character: 'anita' }), 'anita');
  assert.equal(F.figureWish({}), 'tammo');
});
t('melding bij aansluiten alleen als je wens bezet was', () => {
  assert.equal(F.joinNotice('anita', 'anita'), '');
  assert.equal(F.joinNotice('tammo', 'anita', [rij(0, 'tammo', 'Mo')], 1), 'Tammo is al van Mo: je speelt als Tessa.');
  assert.equal(F.joinNotice('tammo', 'own', [rij(0, 'tammo', 'Mo')], 1), 'Tammo is al van Mo: je speelt als je eigen figuur.');
});
t('het lichaam: een verhaalfiguur is die rol, de eigen figuur houdt de verhaalrol van de save', () => {
  assert.equal(F.bodyCharacter('anita', 'tammo'), 'anita');
  assert.equal(F.bodyCharacter('own', 'anita'), 'anita');
  assert.equal(F.bodyCharacter('own', null), 'tammo');
});
t('de computermetgezel stapt uit beeld als een medespeler zijn rol is', () => {
  assert.equal(F.companionHidden([rij(0, 'tammo'), rij(1, 'anita')], 0, 'anita'), true);
  assert.equal(F.companionHidden([rij(0, 'tammo'), rij(1, 'own')], 0, 'anita'), false);
});
t('een lijst met twee keer Tessa (oude of kapotte host): de tweede wordt een eigen figuur', () => {
  const l = F.dedupeFigures([rij(0, 'anita'), rij(1, 'anita'), rij(2, 'tammo')]);
  assert.deepEqual(l.map(F.figureOf), ['anita', 'own', 'tammo']);
});
t('alle zinnen zijn Nederlands en kort', () => {
  const zinnen = [F.figureBlock([rij(0, 'tammo', 'Mo')], 1, 'tammo'), F.figureBlock([], 1, 'own', { mission: true }), F.figureBlock([], 1, 'own', { busy: true }), F.joinNotice('tammo', 'own', [rij(0, 'tammo', 'Mo')], 1)];
  for (const z of zinnen) { assert.ok(z && z.length < 90, z); assert.doesNotMatch(z, /figure|swap|player|anita/i); }
});

// ---- de lijst van wie het spel opende (coopplayers.js)
t('zetAvatar: bij aansluiten een vrije figuur, later wisselen naar een bezette verandert niets', () => {
  const r = P.createRoster(8);
  P.zetAvatar(r, 0, { fig: 'tammo' });
  const p = P.wijsPlekToe(r, null);
  P.zetAvatar(r, p.slot, { fig: 'tammo', naam: 'Sanne' }, { join: true });
  assert.equal(F.figureOf(P.speler(r, p.slot)), 'anita', 'Tammo was bezet: hij kreeg Tessa');
  P.zetAvatar(r, p.slot, { fig: 'tammo' });
  assert.equal(F.figureOf(P.speler(r, p.slot)), 'anita', 'zonder join wordt een bezette figuur niet gezet');
});
t('zetFiguur: de host beslist; bezet, missie of bezig geeft de reden', () => {
  const r = P.createRoster(8);
  P.zetAvatar(r, 0, { fig: 'tammo', naam: 'Mo' });
  const p = P.wijsPlekToe(r, null); P.zetAvatar(r, p.slot, { fig: 'anita' }, { join: true });
  assert.deepEqual(P.zetFiguur(r, p.slot, 'tammo'), { ok: false, reason: 'Tammo is al van Mo. Kies een andere figuur.' });
  assert.equal(P.zetFiguur(r, p.slot, 'own', { mission: true }).ok, false);
  assert.deepEqual(P.zetFiguur(r, p.slot, 'own'), { ok: true, fig: 'own', changed: true });
  assert.equal(P.zetFiguur(r, 0, 'anita').ok, true, 'Tessa is vrij gekomen');
  assert.equal(P.zetFiguur(r, 9, 'own').ok, false, 'een plek die er niet is');
});
t('de figuur reist mee in het lijstbericht, ook als de lijst te groot is voor de avatars', () => {
  const r = P.createRoster(16);
  P.zetAvatar(r, 0, { fig: 'anita' });
  for (let i = 1; i < 16; i++) { const p = P.wijsPlekToe(r, null); P.zetAvatar(r, p.slot, { naam: 'Speler' + i + 'xxxxxxxx', fig: i === 1 ? 'tammo' : 'own' }, { join: true }); }
  for (const budget of [P.LIJST_BUDGET, 200]) {
    const l = P.leesLijstEvent(P.lijstEvent(r, budget));
    assert.ok(l, 'het bericht is te lezen (budget ' + budget + ')');
    assert.equal(F.figureOf(l.spelers[0]), 'anita'); assert.equal(F.figureOf(l.spelers[1]), 'tammo');
  }
  assert.ok(JSON.stringify(P.lijstEvent(r, 200)).length < 2048);
});
t('leesLijstEvent laat nooit twee keer dezelfde verhaalfiguur door', () => {
  const l = P.leesLijstEvent({ k: 'spelers', max: 4, lijst: [{ slot: 0, char: 'tammo', avatar: { fig: 'anita' } }, { slot: 1, char: 'rik', avatar: { fig: 'anita' } }, { slot: 2, char: 'bram', avatar: { fig: 'kat' } }] });
  assert.deepEqual(l.spelers.map(F.figureOf), ['anita', 'own', 'own']);
});

// ---- hoe iedereen je ziet (coopspeler.js)
t('avatar en model: Tammo of Tessa tekent het model van die rol met de eigen kleding; de eigen figuur zijn avatar', () => {
  const av = avatarVan({ avatar: { fig: 'anita', naam: 'Sanne' } }, 1);
  assert.equal(av.fig, 'anita'); assert.equal(av.naam, 'Sanne', 'het naamlabel blijft de naam van de speler');
  const look = avatarLook(av);
  assert.equal(look.story, 'anita');
  const APP = { tammo: { shirt: 1, skin: 2, character: 'tammo' }, anita: { shirt: 3, skin: 4, character: 'anita' } };
  const [shirt, skin, opts] = lookMeshArgs(look, APP);
  assert.equal(shirt, 3); assert.equal(skin, 4); assert.equal(opts.character, 'anita');
  const eigen = avatarVan({ avatar: { naam: 'Sanne' } }, 1);
  assert.equal(eigen.fig, 'own'); assert.equal(avatarLook(eigen).story, undefined);
  assert.notEqual(F.figureKey(av), F.figureKey(eigen), 'een andere figuur is een ander model');
});

// ---- het eigen lichaam (coopclient.js)
const wereld = (role, roster, slot = 0, extra = {}) => ({ coopRole: role, coopNet: { role, session: { slot } }, coopRoster: roster, player: { character: 'tammo' }, companion: { character: 'anita' }, coop: {}, ...extra });
t('applyOwnFigure zet je lichaam en, bij wie het spel opende, de computermetgezel op de andere rol', () => {
  const w = wereld('host', [rij(0, 'anita'), rij(1, 'own')]);
  assert.equal(applyOwnFigure(w), 'anita');
  assert.equal(w.player.character, 'anita'); assert.equal(w.companion.character, 'tammo');
  assert.equal(applyOwnFigure(w), null, 'geen verandering: geen melding');
  const g = wereld('client', [rij(0, 'tammo'), rij(1, 'anita')], 1);
  applyOwnFigure(g);
  assert.equal(g.player.character, 'anita'); assert.equal(g.companion.character, 'anita', 'op een gast is de metgezel de gastheer: niet aanraken');
  const solo = wereld('host', [rij(0, 'anita')], 0, { coopSolo: true });
  assert.equal(applyOwnFigure(solo), null, 'een sessie van één heeft geen figuurkeuze'); assert.equal(solo.player.character, 'tammo');
});
t('de eigen figuur: je lichaam is je avatar, je verhaalrol blijft', () => {
  const w = wereld('client', [rij(0, 'tammo'), { slot: 1, char: 'sanne', avatar: { fig: 'own', naam: 'Sanne' } }], 1, { player: { character: 'anita' } });
  applyOwnFigure(w);
  assert.equal(w.player.character, 'anita');
  assert.equal(ownFigure(w), 'own'); assert.equal(ownAvatarDraw(w).naam, 'Sanne');
  assert.equal(ownAvatarDraw(wereld('host', [rij(0, 'tammo')])), null, 'Tammo tekent scene3d zelf');
});
t('nooit twee keer Tessa: de computermetgezel van wie het spel opende stapt uit als een gast Tessa is', () => {
  assert.equal(companionTaken(wereld('host', [rij(0, 'tammo'), rij(1, 'anita')])), true);
  assert.equal(companionTaken(wereld('host', [rij(0, 'tammo'), rij(1, 'own')])), false);
  assert.equal(companionTaken(wereld('client', [rij(0, 'tammo'), rij(1, 'anita')], 1)), false, 'een gast heeft geen computermetgezel');
});
t('een gast ziet de gastheer als zijn figuur (model van Tammo met naamlabel)', () => {
  const g = wereld('client', [{ slot: 0, char: 'tammo', avatar: { fig: 'tammo', naam: 'Mo' } }, rij(1, 'anita')], 1);
  assert.match(metgezelSleutel(g), /^fig:tammo/);
});

// ---- een echte sessie (geheugentransport): host, gasten, wisselen, weggaan
const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const toets = () => ({ wasPressed: () => false, isDown: () => false, axis: () => [0, 0] });
const mkWorld = (character) => ({ player: { x: 0, y: 0, angle: 0, character, vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: character === 'tammo' ? 'anita' : 'tammo', vx: 0, vy: 0, radius: 0.4 }, coop: { local: true }, money: 0, wanted: 0, camYaw: 0, time: 0, clock: 12, messages: [], addMessage(m) { this.messages.push(m); }, input: toets() });
function sessie() {
  const hw = mkWorld('tammo'), gs = [];
  N.startHost(hw, INFO, { seed: 5 });
  const step = (secs) => {
    for (let k = 0; k < Math.round(60 * secs); k++) {
      N.tickCoopNet(hw, 1 / 60);
      for (const g of gs) { if (g.gw.coopNet) N.tickCoopNet(g.gw, 1 / 60); g.link.advance(1 / 60); g.gw.time += 1 / 60; }
      hw.time += 1 / 60;
    }
  };
  const gast = (character, opts = {}) => {
    const link = createLink({ latency: 0.02, jitter: 0, loss: 0, seed: 11 + gs.length * 7 });
    N.addGuest(hw, link.a);
    const gw = mkWorld(character);
    N.startClient(gw, link.b, INFO, opts);
    const g = { gw, link }; gs.push(g); step(1.5); return gw;
  };
  return { hw, gs, step, gast };
}
const figVan = (w, slot) => F.figureOf((w.coopRoster || []).find((x) => x.slot === slot));

t('sessie: de host is Tammo; een gast die ook Tammo wil krijgt Tessa en leest waarom', () => {
  const s = sessie();
  assert.equal(figVan(s.hw, 0), 'tammo');
  const g = s.gast('tammo');
  assert.equal(figVan(s.hw, 1), 'anita');
  assert.equal(g.player.character, 'anita', 'het lichaam van de gast is Tessa');
  assert.ok(g.messages.some((m) => /Tammo is al van .*: je speelt als Tessa\./.test(m)), g.messages.join(' | '));
  assert.equal(companionTaken(s.hw), true, 'de computer-Tessa van de host staat niet meer in beeld');
  N.stopCoopNet(g); N.stopCoopNet(s.hw);
});
t('sessie: een gast die Tessa vraagt in de lobby krijgt Tessa, zonder extra melding', () => {
  const s = sessie();
  const g = s.gast('tammo', { wens: 'anita' });
  assert.equal(figVan(s.hw, 1), 'anita');
  assert.ok(!g.messages.some((m) => /al van/.test(m)));
  N.stopCoopNet(g); N.stopCoopNet(s.hw);
});
t('sessie: de derde speler krijgt zijn eigen figuur als Tammo en Tessa bezet zijn', () => {
  const s = sessie(); s.gast('anita');
  const g3 = s.gast('anita');
  assert.equal(figVan(s.hw, 2), 'own');
  assert.equal(ownFigure(g3), 'own');
  const figs = s.hw.coopRoster.map((r) => F.figureOf(r)).filter(F.isStoryFigure);
  assert.equal(new Set(figs).size, figs.length, 'nooit twee keer dezelfde');
  for (const g of s.gs) N.stopCoopNet(g.gw); N.stopCoopNet(s.hw);
});
t('sessie: wisselen naar een bezette figuur kan niet; na het vrijgeven wel, en het lichaam volgt', () => {
  const s = sessie(); const g = s.gast('anita');
  const nee = N.requestFigure(g, 'tammo');
  assert.equal(nee.ok, false); assert.match(nee.reason, /Tammo is al van/);
  assert.equal(N.requestFigure(s.hw, 'own').ok, true, 'de host kiest zijn eigen figuur');
  s.step(0.5);
  assert.equal(figVan(g, 0), 'own', 'de gast ziet de nieuwe lijst');
  assert.equal(N.requestFigure(g, 'tammo').pending, true);
  s.step(0.5);
  assert.equal(figVan(s.hw, 1), 'tammo');
  assert.equal(g.player.character, 'tammo');
  assert.ok(g.messages.some((m) => m === 'Je speelt nu als Tammo.'));
  assert.equal(companionTaken(s.hw), false, 'de host is zijn eigen figuur met verhaalrol Tammo: zijn metgezel Tessa is van niemand');
  N.stopCoopNet(g); N.stopCoopNet(s.hw);
});
t('sessie: de host weigert een figuur die net bezet raakte (twee vragen tegelijk) met figuurNee', () => {
  const s = sessie(); s.gast('anita'); const g2 = s.gast('anita');
  assert.equal(figVan(s.hw, 2), 'own');
  N.requestFigure(s.hw, 'own'); s.step(0.5);
  // gast 1 en gast 2 vragen allebei Tammo; de eerste krijgt hem, de tweede leest waarom niet
  N.requestFigure(s.gs[0].gw, 'tammo'); N.requestFigure(g2, 'tammo'); s.step(0.8);
  const tammos = s.hw.coopRoster.filter((r) => F.figureOf(r) === 'tammo');
  assert.equal(tammos.length, 1);
  const verliezer = tammos[0].slot === 1 ? g2 : s.gs[0].gw;
  assert.ok(verliezer.messages.some((m) => /Tammo is al van/.test(m)), verliezer.messages.join(' | '));
  for (const g of s.gs) N.stopCoopNet(g.gw); N.stopCoopNet(s.hw);
});
t('sessie: tijdens een missie (Meedoen: ja) wisselt een gast niet; de host controleert het ook', () => {
  const s = sessie(); const g = s.gast('anita');
  g.coopGroep = { id: 'M05', deelnemer: true };
  const r = N.requestFigure(g, 'own');
  assert.equal(r.ok, false); assert.match(r.reason, /missie/);
  g.coopGroep = null;
  s.hw.coopNet.meedoen.opdracht = 'M05'; s.hw.coopNet.meedoen.keuze = { 1: 'ja' };
  N.handleEvent(s.hw, { k: 'figuur', f: 'own' }, 1);
  assert.equal(figVan(s.hw, 1), 'anita', 'de host zet hem niet om');
  N.stopCoopNet(g); N.stopCoopNet(s.hw);
});
t('sessie: wie weggaat geeft zijn figuur vrij; de computermetgezel komt terug in beeld', () => {
  const s = sessie(); const g = s.gast('anita');
  assert.equal(companionTaken(s.hw), true);
  N.stopCoopNet(g); s.step(1);
  assert.equal(s.hw.coopRoster.length, 1);
  assert.equal(companionTaken(s.hw), false);
  assert.equal(g.player.character, 'anita', 'de gast is weer wie hij in zijn eigen spel was');
  assert.equal(g.player.coopFig, null);
  N.stopCoopNet(s.hw);
});
t('sessie: een oude gast zonder figuurveld is zijn eigen figuur (zoals #455)', () => {
  const r = P.createRoster(4); P.zetAvatar(r, 0, { fig: 'tammo' });
  const p = P.wijsPlekToe(r, null); P.zetAvatar(r, p.slot, { naam: 'Oud' }, { join: true });
  assert.equal(F.figureOf(P.speler(r, p.slot)), 'own');
});

// ---- bedrading
t('bedrading: de hub geeft bij aansluiten een vrije figuur, scene3d tekent de figuur en verbergt de dubbele metgezel', () => {
  assert.match(bron('net/hub.js'), /zetAvatar\(hub\.roster, p\.slot, hello\.avatar, \{ join: true \}\)/);
  const sc = bron('scene3d.js');
  assert.match(sc, /companionTaken\(world\) \? null : world\.companion/);
  assert.match(sc, /ownAvatarDraw\(world\)/);
  assert.match(bron('coopfigures3d.js'), /lookMeshArgs\(look,/);
  assert.match(bron('coopspelersui.js'), /requestFigure\(world, fig\)/);
  assert.match(bron('story.js'), /if \(w\.coop && w\.coop\.fixedChars\) return; \/\/ coöp/, 'het verhaal wisselt in een sessie geen lichaam');
});

console.log(fails ? `${fails} van ${n} mislukt` : `multiplayerfigure_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
