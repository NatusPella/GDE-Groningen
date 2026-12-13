// Samen spelen (#95): planning van de figuren van andere spelers (game/js/coopfigures.js).
import assert from 'node:assert/strict';
import * as F from '../game/js/coopfigures.js';
import { ensureFigure } from '../game/js/coopclient.js';

let n = 0;
const t = (name, f) => { f(); n++; };

t('nieuwe figuren worden toegevoegd, bestaande behouden, verdwenen opgeruimd', () => {
  const w = {}; ensureFigure(w, 2, 'bram'); ensureFigure(w, 3, 'lotte');
  for (const f of Object.values(w.coopFigures)) { f.x = 1; f.y = 2; }
  let p = F.planFigures([], w.coopFigures);
  assert.deepEqual(p.add.map((f) => f.slot), [2, 3]); assert.deepEqual(p.remove, []);
  p = F.planFigures([2, 3, 5], w.coopFigures);
  assert.deepEqual(p.keep.map((f) => f.slot), [2, 3]); assert.deepEqual(p.remove, [5]); assert.deepEqual(p.add, []);
  delete w.coopFigures[3];
  assert.deepEqual(F.planFigures([2, 3], w.coopFigures).remove, [3]);
});
t('figuren zonder positie of personage tellen niet mee; geen figuren is geen werk', () => {
  assert.deepEqual(F.planFigures([], { 2: { slot: 2, char: 'rik', x: NaN, y: 0 }, 3: { slot: 3, x: 1, y: 1 } }), { add: [], keep: [], remove: [] });
  assert.deepEqual(F.planFigures([], undefined), { add: [], keep: [], remove: [] });
});
t('een andere speler op dezelfde plek vraagt een nieuw model', () => {
  assert.equal(F.needsRebuild('bram', { char: 'bram' }), false); assert.equal(F.needsRebuild('bram', { char: 'rik' }), true);
});
t('loopsnelheid uit verplaatsing; een teleport telt niet; eerste frame is 0', () => {
  assert.equal(F.walkSpeed(null, { x: 1, y: 1 }, 0.016), 0);
  assert.ok(Math.abs(F.walkSpeed({ x: 0, y: 0 }, { x: 0.1, y: 0 }, 0.05) - 2) < 1e-9);
  assert.equal(F.walkSpeed({ x: 0, y: 0 }, { x: 500, y: 0 }, 0.016), 0);
  assert.equal(F.walkSpeed({ x: 0, y: 0 }, { x: 1, y: 0 }, 0), 0);
});
t('label: naam en kleur van de speler', () => {
  const w = {}; const f = ensureFigure(w, 2, 'sanne');
  assert.deepEqual(F.labelSpec(f), { tekst: 'Sanne', kleur: '#5bd6a0' });
  assert.deepEqual(F.labelSpec({}), { tekst: '?', kleur: '#ffffff' });
  assert.deepEqual(F.labelSpec({ avatar: { naam: 'Bouwer', kleur: '#123456' } }), { tekst: 'Bouwer', kleur: '#123456' });
});
t('anderen worden als online-avatar gepland, nooit als Tammo of Tessa (#455)', () => {
  const w = {}; const f = ensureFigure(w, 0);
  assert.equal(f.char, f.avatar.char); assert.notEqual(f.char, 'tammo'); assert.notEqual(f.char, 'anita');
  assert.equal(F.figuurChar(f), f.avatar.char);
  assert.equal(F.needsRebuild(f.char, { avatar: { char: f.char } }), false);
});
t('een medespeler die richt (bovenlijflaag aim) houdt zijn wapen gericht, ook op het scherm van de ander', () => {
  assert.equal(F.remoteAim({ coopWapen: 'shotgun', coopUpper: 8 }), 'shotgun');
  assert.equal(F.remoteAim({ coopWapen: 'shotgun', coopUpper: 0 }), null);
  assert.equal(F.remoteAim({ coopWapen: 'shotgun', coopUpper: 1 }), null);   // dragen is geen richten
  assert.equal(F.remoteAim({ coopWapen: null, coopUpper: 8 }), null);
  assert.equal(F.remoteAim(null), null);
});
t('#1474: het naamlabel staat bij het hoofd: net boven pet of haar, niet een halve meter erboven', () => {
  const onder = F.LABEL_Y - 0.45 / 2; // het kaartje is 0,45 hoog (avatarlabel3d.js)
  assert.ok(onder >= 1.82 && onder <= 1.95, `onderkant ${onder}`);
});
{
  const P = await import('../game/js/coopplayers.js');
  const { avatarVan } = await import('../game/js/coopspeler.js');
  t('#1474: de gastheer zonder eigen avatar is geen kloon van een gast: plek 0 heeft een eigen figuur die geen gast krijgt', () => {
    const host = avatarVan({ slot: 0, char: 'tammo' }, 0);
    assert.equal(host.char, P.HOST_FIGUUR);
    const r = P.createRoster(16); for (let i = 0; i < 15; i++) P.wijsPlekToe(r);
    const gasten = P.lijst(r).slice(1).map((x) => avatarVan(x, x.slot).char);
    assert.ok(!gasten.includes(host.char), 'geen gast met de figuur van de gastheer');
    assert.equal(new Set(gasten).size, 15, 'vijftien gasten, vijftien figuren');
    assert.equal(avatarVan({ slot: 1 }, 1).char, 'sanne', 'de terugval van de andere plekken blijft zoals hij was');
  });
}
const fsMod = await import('node:fs');
t('#1350: een neergeslagen medespeler wordt eenmaal een lappenpop, blijft liggen en staat op als het snapshot dat zegt', () => {
  const f = { slot: 2 };
  assert.equal(F.ligStand(f, false), 'staat');
  assert.equal(F.ligStand(f, true), 'val', 'net neer: maak de pop');
  f.ragdoll = { dead: true };
  assert.equal(F.ligStand(f, true), 'ligt'); assert.equal(F.ligStand(f, true), 'ligt', 'geen tweede pop');
  assert.notEqual(f.state, 'alive', 'zolang hij neer is lost ragdoll.js de pop niet op');
  assert.equal(F.ligStand(f, false), 'op'); assert.equal(f.state, 'alive', 'state alive: ragdoll.js laat de pop los');
  f.ragdoll = null;
  assert.equal(F.ligStand(f, false), 'staat');
  assert.equal(F.ligStand(f, true), 'val', 'een tweede keer neer: weer een pop');
  assert.equal(F.ligStand(null, true), 'staat');
  const bron = fsMod.readFileSync(new URL('../game/js/coopfigures3d.js', import.meta.url), 'utf8');
  assert.match(bron, /knockDown\(f, world, \{ kind: 'collapse', dead: true \}\)/);
  assert.match(bron, /f\.coopPop && f\.ragdoll[^\n]*driveRagdoll\(f, e\.mesh, world, dt\)/, 'alleen de eigen pop; een gevechtsragdoll bij de gastheer blijft zoals hij was');
});
t('een medespeler krijgt voeten-IK op een helling of trap: grondvraag per voet, alleen dichtbij en alleen als hij loopt (#1350)', () => {
  const map = { elev: { has: true }, surfaceAt: (x, y, st) => ({ z: (st.z || 0) + (y > 0 ? 0.2 : 0) }) };
  const g = F.voetGrond(map, { gz: 1, z: 0 }, 5);
  assert.equal(typeof g, 'function');
  assert.equal(g(0, 1), 1.2); assert.equal(g(0, -1), 1);
  assert.equal(F.voetGrond(map, { gz: 1, z: 0 }, 80), null, 'ver weg: geen IK');
  assert.equal(F.voetGrond(map, { swimming: true }, 1), null, 'zwemmend: geen IK');
  assert.equal(F.voetGrond(map, { coopDown: true }, 1), null, 'neer: geen IK');
  assert.equal(F.voetGrond(map, { coopVoertuig: true }, 1), null, 'in een voertuig: geen IK');
  assert.equal(F.voetGrond(map, { z: 0.5 }, 1), null, 'in de lucht (sprong): geen IK');
  assert.equal(F.voetGrond({ elev: { has: false }, surfaceAt: () => ({ z: 0 }) }, {}, 1), null, 'zonder hoogtekaart: geen IK');
  assert.equal(F.voetGrond(null, {}, 1), null);
  const bron = fsMod.readFileSync(new URL('../game/js/coopfigures3d.js', import.meta.url), 'utf8');
  assert.match(bron, /plantFeet\(e\.mesh, g, 1\)/, 'de figuur wordt geplant na de loopanimatie');
});
console.log(`coopfigures_test: ${n}/${n} ok`);
