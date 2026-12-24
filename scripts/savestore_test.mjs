// De drie automatische saves en de eigen saves (besluit eigenaar 11-12): savestore.js (de store), savebewaard.js (terug in de plek van
// het spel) en de spel-id in saveslots.js. Raakt nooit echte opslag: alles draait op een opslag in het geheugen (memoryBackend, Mem).
//   node scripts/savestore_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SAVE_VERSION } from '../game/js/savemigrate.js';
import { ARC_ID } from '../game/js/storyarc.js';
import { slotKey, slotRecoveryKey, KEYS } from '../game/js/storagekeys.js';
import * as S from '../game/js/saveslots.js';
import * as ST from '../game/js/savestore.js';
import * as B from '../game/js/savebewaard.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0, fails = 0;
const ok = (c, name, info) => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== undefined ? ' ' + JSON.stringify(info) : ''}`); } };

class Mem {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
const save = (extra = {}) => ({ v: SAVE_VERSION, arc: ARC_ID, savedAt: 5000, money: 100, speeltijd: 60, missions: { index: 1, completed: [0], seen: [0] }, character: 'tammo', plek: 'Vismarkt', ...extra });
const PLAATJE = 'data:image/jpeg;base64,' + 'A'.repeat(400);
const stand = (spelId, speeltijd, extra = {}) => {
  const d = save({ spelId, speeltijd, savedAt: 1000 + speeltijd, ...extra });
  return { spelId, spelNaam: 'Mijn spel', text: JSON.stringify(d), speeltijd, summary: S.summarize(d), at: 1000 + speeltijd, run: 'r1', ...extra.o };
};

// --- spel-id ---
const id1 = ST.nieuwSpelId(() => 0.5, 1700000000000);
ok(ST.geldigSpelId(id1) && id1.startsWith('sp-'), 'een spel-id heeft een vaste vorm', id1);
ok(ST.nieuwSpelId() !== ST.nieuwSpelId(), 'twee nieuwe spellen krijgen een ander id');
ok(!ST.geldigSpelId('') && !ST.geldigSpelId('sp-<x>') && !ST.geldigSpelId(42), 'rommel is geen spel-id');
ok(ST.voorgesteldeNaam('Vismarkt', new Date(2026, 11, 11, 14, 32)) === 'Vismarkt 14:32', 'een eigen save heet naar de plek en het uur', ST.voorgesteldeNaam('Vismarkt', new Date(2026, 11, 11, 14, 32)));
ok(/^Savegame van 11 dec/.test(ST.voorgesteldeNaam('', new Date(2026, 11, 11, 9, 5))), 'zonder plek: de datum', ST.voorgesteldeNaam('', new Date(2026, 11, 11, 9, 5)));
ok(ST.schoneNaam('  <b>x</b>  ') === 'b x /b' && ST.schoneNaam('y'.repeat(99)).length === ST.NAAM_MAX, 'namen zonder opmaak en begrensd');

// --- de drie automatische saves ---
{
  const store = ST.makeSaveStore(ST.memoryBackend());
  const sp = ST.nieuwSpelId();
  let r = await store.autoPunt({ ...stand(sp, 10), thumb: PLAATJE });
  ok(r.ok && r.nieuw, 'de eerste automatische save komt erbij');
  r = await store.autoPunt(stand(sp, 100));
  ok(r.ok && !r.nieuw, 'binnen vijf minuten speeltijd wordt de nieuwste bijgewerkt');
  let l = await store.lijst(sp);
  ok(l.auto.length === 1 && l.auto[0].speeltijd === 100 && l.auto[0].thumb === PLAATJE, 'bijgewerkt: de nieuwe stand, het plaatje blijft', l.auto);
  r = await store.autoPunt(stand(sp, 250));
  r = await store.autoPunt(stand(sp, 320));
  ok(r.ok && r.nieuw, 'vijf minuten na het begin van de nieuwste komt er een nieuwe (ook al werd hij steeds bijgewerkt)');
  await store.autoPunt(stand(sp, 330), { force: true });
  await store.autoPunt(stand(sp, 340), { force: true });
  l = await store.lijst(sp);
  ok(l.auto.length === ST.AUTO_MAX, 'nooit meer dan drie', l.auto.length);
  ok(l.auto.map((a) => a.speeltijd).join() === '340,330,320', 'de laatste drie, nieuwste eerst', l.auto.map((a) => a.speeltijd));
  ok(l.auto[0].thumb === PLAATJE, 'een nieuwe zonder eigen plaatje neemt het vorige over (geen lege kaart)');
  r = await store.autoPunt({ ...stand(sp, 345), run: 'r2' });
  ok(r.nieuw, 'een andere speelbeurt (na laden) werkt de nieuwste nooit bij: de stand van voor het laden blijft');
  r = await store.autoPunt(stand(sp, 20));
  ok(r.nieuw, 'een oudere speeltijd (een oudere save geladen) werkt niets bij');
  ok((await store.autoPunt({ ...stand(sp, 1), text: '' })).why === 'kapot', 'zonder tekst wordt er niets bewaard');
  ok((await store.autoPunt({ ...stand('rommel', 1) })).why === 'kapot', 'zonder spel-id wordt er niets bewaard');
  const ander = ST.nieuwSpelId();
  await store.autoPunt(stand(ander, 10));
  ok((await store.lijst(sp)).auto.length === 3 && (await store.lijst(ander)).auto.length === 1, 'elk spel heeft zijn eigen drie');
}

// --- volgorde: snel na elkaar haalt niets elkaar in ---
{
  const store = ST.makeSaveStore(ST.memoryBackend());
  const sp = ST.nieuwSpelId();
  await Promise.all([10, 20, 30, 40].map((t) => store.autoPunt(stand(sp, t))));
  const l = await store.lijst(sp);
  ok(l.auto.length === 1 && l.auto[0].speeltijd === 40, 'vier autosaves tegelijk: de laatste staat er', l.auto.map((a) => a.speeltijd));
}

// --- eigen saves: onbeperkt, naam, overschrijven, hernoemen, verwijderen ---
{
  const be = ST.memoryBackend();
  const store = ST.makeSaveStore(be);
  const sp = ST.nieuwSpelId();
  const ids = [];
  for (let i = 0; i < 60; i++) ids.push((await store.eigenOpslaan({ ...stand(sp, i), naam: `Save ${i}`, thumb: PLAATJE })).id);
  let l = await store.lijst(sp);
  ok(l.eigen.length === 60 && new Set(ids).size === 60, 'zestig eigen saves: geen grens, geen dubbele id', l.eigen.length);
  ok(l.eigen[0].naam === 'Save 59', 'nieuwste eerst');
  ok(l.auto.length === 0, 'eigen saves tellen niet als automatische');
  const r = await store.eigenOpslaan({ ...stand(sp, 999), naam: 'Over de oude heen' }, { id: ids[3] });
  ok(r.ok && r.id === ids[3], 'overschrijven houdt de plek in de lijst');
  ok(JSON.parse((await store.haal(ids[3])).text).speeltijd === 999, 'en de nieuwe stand');
  ok((await store.eigenOpslaan(stand(sp, 1), { id: 'eigen-bestaat-niet' })).why === 'weg', 'overschrijven van een verwijderde save mislukt netjes');
  ok(await store.hernoem(ids[0], 'Voor de bruggen'), 'hernoemen lukt');
  ok((await store.haal(ids[0])).meta.naam === 'Voor de bruggen' && JSON.parse((await store.haal(ids[0])).text).spelId === sp, 'hernoemen raakt de save zelf niet');
  ok(!(await store.hernoem(ids[0], '   ')), 'een lege naam wordt niet bewaard');
  ok(await store.verwijder(ids[1]) && !(await store.haal(ids[1])), 'verwijderen');
  l = await store.lijst(sp);
  ok(l.eigen.length === 59, 'een minder');
  const zonderNaam = await store.eigenOpslaan(stand(sp, 5));
  ok(/Vismarkt/.test((await store.haal(zonderNaam.id)).meta.naam), 'zonder naam: de voorgestelde naam');
  // snelle save
  await store.snelOpslaan(stand(sp, 10));
  await store.snelOpslaan(stand(sp, 20));
  l = await store.lijst(sp);
  ok(l.snel && l.snel.speeltijd === 20 && l.eigen.length === 60, 'één snelle save per spel, F5 overschrijft hem');
  ok(await store.verwijderSpel(sp) === 61 && (await store.lijst(sp)).eigen.length === 0 && !(await store.lijst(sp)).snel, 'een verwijderd spel neemt al zijn saves mee');
}

// --- een volle opslag ---
{
  const store = ST.makeSaveStore(ST.memoryBackend({ quota: 3000 }));
  const sp = ST.nieuwSpelId();
  const groot = { ...stand(sp, 1), text: JSON.stringify(save({ spelId: sp, vulling: 'x'.repeat(2500) })) };
  ok((await store.eigenOpslaan(groot)).ok, 'de eerste past');
  const r = await store.eigenOpslaan(groot);
  ok(!r.ok && r.why === 'vol', 'de opslag is vol: de speler hoort het (en de vorige blijft)', r);
  ok((await store.lijst(sp)).eigen.length === 1, 'niets half geschreven');
  const auto = await store.autoPunt({ ...groot, run: 'x' });
  ok(!auto.ok && auto.why === 'vol', 'ook een automatische save meldt vol');
}
ok(ST.makeSaveStore(null) === null, 'zonder opslag geen store (de lopende save werkt gewoon)');

// --- terug in de plek van het spel (savebewaard.js) ---
{
  const ls = new Mem();
  const store = ST.makeSaveStore(ST.memoryBackend());
  const sp = ST.nieuwSpelId();
  const nu = save({ spelId: sp, speeltijd: 900, savedAt: 9000, money: 777 });
  S.createSlot(ls, 'Hoofdspel', 2);
  S.writeSlot(ls, 2, nu);
  S.createSlot(ls, 'Ander spel', 3);
  S.writeSlot(ls, 3, save({ spelId: ST.nieuwSpelId(), money: 5 }));
  ok(B.slotVanSpel(ls, sp) === 2 && B.spelIdVanSlot(ls, 2) === sp, 'de plek van een spel volgt de spel-id');
  const oud = await store.eigenOpslaan({ ...stand(sp, 100), naam: 'Oud' });
  let r = await B.plaatsBewaard(ls, store, oud.id, { now: 12345 });
  ok(r.ok && r.n === 2 && !r.nieuwePlek && r.data.speeltijd === 100, 'een eigen save gaat terug in de plek van zijn spel', r);
  ok(JSON.parse(ls.getItem(slotKey(2))).speeltijd === 100, 'de plek heeft nu die stand');
  ok(JSON.parse(ls.getItem(slotRecoveryKey(2))).money === 777, 'de stand van daarvoor is de herstelkopie');
  let l = await store.lijst(sp);
  ok(l.auto.length === 1 && JSON.parse((await store.haal(l.auto[0].id)).text).money === 777, 'en staat bij de automatische saves: een verkeerde keuze kost niets', l.auto);
  ok(JSON.parse(ls.getItem(slotKey(3))).money === 5, 'een ander spel wordt niet geraakt');
  r = await B.plaatsBewaard(ls, store, oud.id, { now: 12346 });
  l = await store.lijst(sp);
  ok(r.ok && l.auto.length === 1, 'staat die stand al bij de automatische saves, dan komt hij er niet dubbel bij', l.auto.length);
  // het spel is weg: een vrije plek met de naam van het spel
  const weg = ST.nieuwSpelId();
  const rec = await store.eigenOpslaan({ ...stand(weg, 50), spelNaam: 'Verdwenen spel' });
  r = await B.plaatsBewaard(ls, store, rec.id);
  ok(r.ok && r.nieuwePlek && S.nameOf(ls, r.n) === 'Verdwenen spel' && r.n !== 2 && r.n !== 3, 'het spel bestaat niet meer: een nieuwe plek met zijn naam', r);
  ok((await B.plaatsBewaard(ls, store, 'bestaat-niet')).why === 'weg', 'een verdwenen save');
  ok((await B.plaatsBewaard(ls, store, oud.id, { samen: true })).why === 'samen', 'niet tijdens Samen spelen');
  ok((await B.plaatsBewaard(ls, null, oud.id)).why === 'opslag', 'zonder store');
  const nieuwer = await store.eigenOpslaan({ ...stand(sp, 1), text: JSON.stringify(save({ spelId: sp, v: SAVE_VERSION + 1 })) });
  ok((await B.plaatsBewaard(ls, store, nieuwer.id)).why === 'nieuwer', 'een save van een nieuwere versie laadt niet en raakt de plek niet');
  ok(JSON.parse(ls.getItem(slotKey(2))).speeltijd === 100, 'de plek is ongewijzigd');
  const kapot = await store.eigenOpslaan({ ...stand(sp, 1), text: '{"v":1,' });
  ok((await B.plaatsBewaard(ls, store, kapot.id)).why === 'kapot', 'een kapotte save laadt niet');
  for (const w of ['samen', 'weg', 'nieuwer', 'vol', 'geen-store', 'gast', 'duif', 'rit', 'opslag', 'kapot']) ok(typeof B.bewaardFoutTekst(w) === 'string' && B.bewaardFoutTekst(w).length > 10, `een tekst voor ${w}`);
  ok(await B.verwijderSpelSaves(store, sp) > 0 && (await store.lijst(sp)).eigen.length === 0, 'een spel verwijderen neemt zijn saves mee');
}

// --- meer dan 8 plekken: dynamische plek 9 ---
{
  const ls = new Mem();
  for (let i = 1; i <= 8; i++) { S.createSlot(ls, 'Spel ' + i, i); S.writeSlot(ls, i, save({ spelId: ST.nieuwSpelId() })); }
  const store = ST.makeSaveStore(ST.memoryBackend());
  const rec = await store.eigenOpslaan(stand(ST.nieuwSpelId(), 5));
  const res = await B.plaatsBewaard(ls, store, rec.id);
  ok(res.ok && res.n === 9 && S.listSlots(ls).length === 9, 'met 8 plekken in gebruik wordt een 9e dynamische plek gemaakt zonder overschrijven');
}

// --- een kopie en een import zijn een eigen spel ---
{
  const ls = new Mem();
  const sp = ST.nieuwSpelId();
  S.createSlot(ls, 'Origineel', 1);
  S.writeSlot(ls, 1, save({ spelId: sp }));
  const c = S.copySlot(ls, 1);
  ok(c.ok && B.spelIdVanSlot(ls, c.n) !== sp && ST.geldigSpelId(B.spelIdVanSlot(ls, c.n)), 'een kopie krijgt een eigen spel-id (geen gedeelde saves)');
  const ex = S.exportSlot(ls, 1);
  const im = S.importAsNewSlot(ls, ex.text);
  ok(im.ok && B.spelIdVanSlot(ls, im.n) !== sp, 'een import ook');
  ok(B.slotVanSpel(ls, sp) === 1, 'het origineel houdt zijn id');
}

// --- een oude save zonder spel-id ---
{
  const ls = new Mem();
  S.createSlot(ls, 'Oud', 1);
  S.writeSlot(ls, 1, save());
  ok(B.spelIdVanSlot(ls, 1) === '' && S.readSlot(ls, 1).state === 'ok', 'een oude save zonder id laadt gewoon (het id komt bij de volgende save)');
}

// --- de bedrading (savegame.js kan in Node niet laden: three.js) ---
{
  const sg = fs.readFileSync(path.join(ROOT, 'game/js/savegame.js'), 'utf8');
  ok(/spelId: zorgSpelId\(\),/.test(sg), 'elke save draagt de spel-id');
  ok(/spelId = geldigSpelId\(d\.spelId\) \? d\.spelId : nieuwSpelId\(\);\s*speelbeurt = nieuwSpelId\(\);/.test(sg), 'laden: de id van de save en een nieuwe speelbeurt');
  ok(/if \(!manual && laatsteSave\) ringPunt\(laatsteSave, !!autoPunt\);/.test(sg), 'elke automatische save houdt de drie bij, een eigen save niet');
  ok(/saveGame\(w, \{ autoPunt: true \}\)/.test(sg), 'na een missie een nieuwe automatische save');
  ok(/bewaarStand\(world, \{ snel: true \}\)/.test(sg), 'F5 bewaart ook de snelle save');
  const home = fs.readFileSync(path.join(ROOT, 'game/js/home.js'), 'utf8');
  ok(/recordStat\(w, 'slept'\);\s*saveGame\(w, \{ toast: true, autoPunt: true \}\)/.test(home), 'slapen in je bed maakt een nieuwe automatische save');
  const idb = fs.readFileSync(path.join(ROOT, 'game/js/savestoreidb.js'), 'utf8');
  ok(/DB_NAAM = KEYS\.saveStore/.test(idb) && KEYS.saveStore === 'gde-saves', 'de database heet gde-* en staat in storagekeys.js (AGENTS.md)');
}

console.log(fails ? `savestore_test: ${fails}/${n} FAIL` : `savestore_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
