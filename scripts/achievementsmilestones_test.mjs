// Kleding als beloning (S12, #1482): de helft en alles van een prestatiecategorie leggen een kledingstuk in de kast van
// Tammo en Anita.   node scripts/achievementsmilestones_test.mjs
import assert from 'node:assert/strict';
import * as M from '../game/js/achievementsmilestones.js';
import { parsePiece } from '../game/js/clothingdata.js';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const A = await import('../game/js/achievements.js');
const C = await import('../game/js/clothing.js');

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };

t('elke categorie heeft twee bestaande stukken, allemaal verschillend', () => {
  const alle = Object.values(M.MILESTONE_PIECES).flat();
  for (const [cat] of A.CATEGORIES) assert.ok(M.MILESTONE_PIECES[cat], cat);
  for (const p of alle) assert.ok(parsePiece(p), p);
  assert.equal(new Set(alle).size, alle.length);
});
t('pure regel: de helft geeft het eerste stuk, alles het tweede, nooit twee keer', () => {
  assert.deepEqual(M.newMilestones('missies', 3, 8, []), []);
  assert.deepEqual(M.newMilestones('missies', 4, 8, []).map((m) => m.level), ['half']);
  assert.deepEqual(M.newMilestones('missies', 8, 8, ['missies:half']).map((m) => m.level), ['vol']);
  assert.deepEqual(M.newMilestones('missies', 8, 8, ['missies:half', 'missies:vol']), []);
  assert.match(M.milestoneText({ level: 'half' }, 'Missies', 'Stadjerspet (stadjersgroen)'), /De helft van de prestaties van Missies.*Stadjerspet/);
});
t('in het spel: de helft van een categorie halen legt het stuk in beide kasten, met een melding', () => {
  const msgs = [];
  const w = { addMessage: (x) => msgs.push(x) };
  const cat = 'politie';
  const ids = A.ACHIEVEMENTS.filter((a) => a.cat === cat).map((a) => a.id);
  const stuk = M.MILESTONE_PIECES[cat][0];
  assert.ok(!C.ownsPiece('tammo', stuk));
  for (let i = 0; i < Math.ceil(ids.length / 2); i++) A.unlockAchievement(w, ids[i], { silent: i < Math.ceil(ids.length / 2) - 1 });
  assert.ok(C.ownsPiece('tammo', stuk) && C.ownsPiece('anita', stuk), 'beide personages');
  assert.ok(msgs.some((m) => /prestaties van Politie gehaald/.test(m)), msgs.join(' | '));
  assert.ok(!C.ownsPiece('tammo', M.MILESTONE_PIECES[cat][1]), 'het tweede stuk pas bij alles');
});

// G16 (voortgang 0.70): grote verzamelprestaties leggen zelf een stuk in de kast
t('prestatiestukken: bestaande prestaties en stukken, niet dezelfde als de mijlpalen', () => {
  const mijl = new Set(Object.values(M.MILESTONE_PIECES).flat());
  const ids = new Set(A.ACHIEVEMENTS.map((a) => a.id));
  for (const [id, p] of Object.entries(M.ACHIEVEMENT_PIECES)) {
    assert.ok(ids.has(id), id);
    assert.ok(parsePiece(p), p);
    assert.ok(!mijl.has(p), `${p} is ook een mijlpaalstuk`);
  }
  assert.equal(new Set(Object.values(M.ACHIEVEMENT_PIECES)).size, Object.keys(M.ACHIEVEMENT_PIECES).length, 'allemaal verschillend');
  for (const id of ['eierbal_alle', 'dorpseierbal_alle', 'gebied_gemeente', 'gebied_provincie']) assert.ok(M.ACHIEVEMENT_PIECES[id], id);
});
t('in het spel: alle eierballen legt het stuk in beide kasten, met een melding', () => {
  const msgs = [];
  const w = { addMessage: (x) => msgs.push(x) };
  const stuk = M.ACHIEVEMENT_PIECES.eierbal_alle;
  assert.ok(!C.ownsPiece('anita', stuk));
  A.unlockAchievement(w, 'eierbal_alle');
  assert.ok(C.ownsPiece('tammo', stuk) && C.ownsPiece('anita', stuk), 'beide personages');
  assert.ok(msgs.some((m) => /^Eierbalkoning: in je kast ligt nu /.test(m)), msgs.join(' | '));
});

console.log(fails ? `achievementsmilestones_test: ${fails} van ${n} mislukt` : `achievementsmilestones_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
