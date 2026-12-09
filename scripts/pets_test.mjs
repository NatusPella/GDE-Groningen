// Huisdieren echt (besluit V10, #1463, S12): kat en hond volgen je (petfollow.js), de verzorging loopt per dag (dierenbezit.dagVerval),
// koe en schaap gaan in de kudde van Bezit, andere dieren uit een oude opslag krijgen hun prijs terug (dierenhoek.js), en de dierenhoek
// verkoopt alleen nog wat bestaat.   node scripts/pets_test.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import * as F from '../game/js/petfollow.js';
import * as B from '../game/js/dierenbezit.js';
import * as R from '../game/js/dierenregister.js';

let n = 0, fails = 0;
const t = async (name, fn) => { n++; try { await fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };
const nepOpslag = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem(k, v) { m.set(k, String(v)); }, removeItem: (k) => m.delete(k) }; };

await t('volgen: het dier komt achter je staan, draaft als je wegrent en springt naar je toe na een reis', () => {
  const v = F.nieuwVolger(0, 0);
  const p = { x: 10, y: 0, angle: 0 };
  for (let i = 0; i < 200; i++) F.volgStap(v, p, 0.05);
  const doel = F.doelVan(p, 1);
  assert.ok(Math.hypot(v.x - doel.x, v.y - doel.y) < 1, `staat bij het doel (${v.x.toFixed(1)}, ${v.y.toFixed(1)})`);
  assert.ok(Math.hypot(v.x - p.x, v.y - p.y) > 1, 'niet in je hielen');
  p.x = 25; let max = 0;
  for (let i = 0; i < 20; i++) { F.volgStap(v, p, 0.05); max = Math.max(max, v.speed); }
  assert.ok(max > F.VOLG.stap * 1.5, 'draaft bij een grote afstand');
  const r = F.volgStap(v, { x: 500, y: 500, angle: 1 }, 0.05);
  assert.ok(r.sprong && Math.hypot(v.x - 500, v.y - 500) < 3, 'springt na een reis');
  const r2 = F.volgStap(v, { x: 520, y: 500, angle: 0, inVehicle: true }, 0.05);
  assert.ok(r2.sprong, 'in een voertuig rijdt het mee');
});
await t('stilstaan: na een tijdje zit het; naast je dier stilstaan is aaien, één keer', () => {
  const p = { x: 0, y: 0, angle: 0 };
  const v = F.nieuwVolger(-1.8, 0.9);
  let aai = 0;
  for (let i = 0; i < 200; i++) if (F.volgStap(v, p, 0.05).aai) aai++;
  assert.equal(v.state, 'zit');
  assert.equal(aai, 1);
});
await t('verzorging: per kalenderdag 10 minder; onder 25 volgt het niet meer; aaien geeft 10', () => {
  let b = B.koop(B.leegBezit(), 'hond', 1000).bezit;
  let r = B.dagVerval(b, 5); assert.equal(r.dagen, 0, 'de eerste keer zet hij de dag'); b = r.bezit;
  assert.ok(B.volgt(b.dieren[0]));
  r = B.dagVerval(b, 9); b = r.bezit; assert.equal(r.dagen, 4); assert.equal(b.dieren[0].verzorgd, 20);
  assert.ok(!B.volgt(b.dieren[0]), 'verwaarloosd blijft thuis');
  b = B.aai(b, b.dieren[0].uid); assert.equal(b.dieren[0].verzorgd, 30); assert.ok(B.volgt(b.dieren[0]));
  const st = nepOpslag(); B.saveBezit(st, 'k', b); assert.equal(B.loadBezit(st, 'k').dag, 9, 'de dag blijft bewaard');
});
await t('migratie: kat en hond blijven, koe en schaap naar de kudde, de rest geld terug', () => {
  const st = nepOpslag();
  st.setItem('k', JSON.stringify({ versie: 1, dieren: [{ id: 'kat', uid: 'a' }, { id: 'koe', uid: 'b' }, { id: 'paard', uid: 'c' }, { id: 'eend', uid: 'd' }] }));
  const m = B.migreer(B.loadBezit(st, 'k'));
  assert.deepEqual(m.bezit.dieren.map((x) => x.id), ['kat']);
  assert.deepEqual(m.naarKudde.map((x) => x.sp), ['melkvee']);
  assert.equal(m.terug.reduce((s, x) => s + x.prijs, 0), R.dierById('paard').kopen.prijs + R.dierById('eend').kopen.prijs);
  assert.equal(B.migreer(m.bezit).terug.length, 0, 'een tweede keer doet niets');
});
await t('dierenhoek: alleen kat, hond en kudde-dieren; zonder weide is een koe uit; de migratie betaalt terug', async () => {
  globalThis.localStorage = nepOpslag();
  const DH = await import('../game/js/dierenhoek.js');
  const { KEYS } = await import('../game/js/storagekeys.js');
  const w = { money: 5000, msgs: [], addMessage(x) { this.msgs.push(x); } };
  const pay = (world, p) => (world.money >= p ? ((world.money -= p), true) : false);
  let secs = DH.dierenhoekSections(w, pay);
  const ids = secs[0].items.map((i) => i.id);
  assert.deepEqual(ids.sort(), ['dk-koe', 'dk-schaap', 'dr-hond', 'dr-kat']);
  assert.ok(secs[0].items.find((i) => i.id === 'dk-koe').disabled, 'zonder Bezit is de koe nog niet te koop');
  assert.match(secs[0].items.find((i) => i.id === 'dr-hond').buy(), /loopt met je mee/);
  assert.equal(w.money, 5000 - R.dierById('hond').kopen.prijs);
  // een oude opslag met een paard: geld terug, één keer
  localStorage.setItem(KEYS.dieren, JSON.stringify({ versie: 1, dieren: [{ id: 'paard', uid: 'p1' }] }));
  const voor = w.money;
  secs = DH.dierenhoekSections(w, pay);
  assert.equal(w.money, voor + R.dierById('paard').kopen.prijs);
  assert.match(w.msgs.join(' '), /terug/);
  DH.dierenhoekSections(w, pay); assert.equal(w.money, voor + R.dierById('paard').kopen.prijs, 'één keer');
  // met een kuddekoper: de koe gaat de kudde in
  let gekocht = null;
  DH.setKuddeKoper({ plek: () => ({ id: 'p', nieuw: true }), prijs: (sp) => (sp === 'melkvee' ? 1400 : 180), koop: (world, sp, prijs) => { gekocht = { sp, prijs }; world.money -= prijs; return { ok: true, text: 'Je kudde telt er nu 1.' }; } });
  secs = DH.dierenhoekSections(w, pay);
  const koe = secs[0].items.find((i) => i.id === 'dk-koe');
  assert.equal(koe.price, 1400); assert.equal(koe.disabled, '');
  assert.match(koe.buy(), /kudde/); assert.deepEqual(gekocht, { sp: 'melkvee', prijs: 1400 });
  DH.setKuddeKoper(null);
});
await t('de belofte van elke verbetering bestaat (geen meer melk, geen fluiten, geen wol om te verkopen)', () => {
  for (const id of ['kat', 'hond']) for (const u of R.dierById(id).upgrades) assert.doesNotMatch(u.effect, /fluit|spint|melk|wol/i, `${id}/${u.id}`);
  const src = readFileSync(new URL('../game/js/pets.js', import.meta.url), 'utf8');
  assert.match(src, /halsband/); assert.match(src, /belletje/); assert.match(src, /trainen/);
});
await t('de hond heeft een echt CC0-model en het spel tekent de huisdieren', () => {
  assert.ok(existsSync(new URL('../game/models/dieren/hond.json', import.meta.url)));
  const j = JSON.parse(readFileSync(new URL('../game/models/dieren/hond.json', import.meta.url), 'utf8'));
  assert.match(j.licentie, /CC0/); assert.ok(j.clips.walk && j.clips.run && j.clips.idle);
  assert.match(readFileSync(new URL('../game/models/dieren/LICENTIE.txt', import.meta.url), 'utf8'), /hond\.json/);
  assert.match(readFileSync(new URL('../game/js/main.js', import.meta.url), 'utf8'), /updatePets\(world, dt\)/);
  assert.match(readFileSync(new URL('../game/js/shops.js', import.meta.url), 'utf8'), /dierenhoekSections\(world, pay\)/);
});

console.log(fails ? `pets_test: ${fails} van ${n} mislukt` : `pets_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
