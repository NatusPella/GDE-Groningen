// De dieren die je houdt (#193): kopen, verzorgen, trainen en uitrusten, als pure regels op het
// dierenregister. Opslag onder de eigen sleutel gde-dieren-v1 (storagekeys.js), los van de save.
// De dierenhoek van de winkel (dierenhoek.js, via shops.js) roept dit aan. Besluit V10 (S12, #1463): alleen wat echt in de wereld
// bestaat, is te koop. Kat en hond lopen met je mee (pets.js); een koe of schaap gaat in de kudde van Bezit (livestock.js), niet hier.
// Andere dieren uit een oude opslag (paard, ezel, eend ...) bestonden nergens: migreer() geeft hun prijs terug.
import { dierById, HOUDEN } from './dierenregister.js';

// Huisdieren die je volgen (pets.js) en dieren die in de kudde van Bezit gaan (livestock.js-soort).
export const HUISDIER_IDS = ['kat', 'hond'];
export const KUDDE_SOORT = { koe: 'melkvee', schaap: 'schapen' };
export const VERWAARLOOSD = 25;            // onder deze verzorging blijft een huisdier thuis (pets.js)

export const STORE_VERSION = 1;
// hoeveel je er per plek kunt houden
export const PLEK_MAX = { erf: 6, huis: 2, vijver: 8, duiventil: 6 };
export const MAX_NAAM = 20;

export const leegBezit = () => ({ versie: STORE_VERSION, dieren: [] });

const schoon = (b) => {
  if (!b || b.versie !== STORE_VERSION || !Array.isArray(b.dieren)) return leegBezit();
  const dieren = [];
  for (const x of b.dieren.slice(0, 40)) {
    const d = x && dierById(x.id);
    if (!d || !d.kopen) continue;
    const ok = new Set(d.upgrades.map((u) => u.id));
    dieren.push({ uid: String(x.uid || '').slice(0, 20) || 'd' + dieren.length, id: d.id, naam: String(x.naam || d.naam).slice(0, MAX_NAAM), plek: HOUDEN.includes(x.plek) ? x.plek : d.kopen.houden, upgrades: (x.upgrades || []).filter((u) => ok.has(u)), verzorgd: Math.max(0, Math.min(100, +x.verzorgd || 0)) });
  }
  const dag = Math.floor(Number(b.dag));
  return { versie: STORE_VERSION, dieren, ...(dag > 0 && dag < 1e6 ? { dag } : {}) };   // dag: de laatste kalenderdag waarop de verzorging is afgeboekt
};

// Wat bij het laden echt moet bestaan (V10): huisdieren blijven, koe en schaap verhuizen naar de kudde (naarKudde, de aanroeper zet ze in Bezit
// of geeft het geld terug), de rest krijgt zijn koopprijs terug. Puur: geeft { bezit, naarKudde: [{ naam, sp, prijs }], terug: [{ naam, prijs }] }.
export function migreer(b) {
  const schoonB = schoon(b), naarKudde = [], terug = [];
  const dieren = schoonB.dieren.filter((x) => {
    if (HUISDIER_IDS.includes(x.id)) return true;
    const d = dierById(x.id), prijs = d && d.kopen ? d.kopen.prijs : 0;
    if (KUDDE_SOORT[x.id]) naarKudde.push({ naam: x.naam, sp: KUDDE_SOORT[x.id], prijs });
    else terug.push({ naam: x.naam, prijs });
    return false;
  });
  return { bezit: { ...schoonB, dieren }, naarKudde, terug };
}

// De dagelijkse verzorging (verval, 10 per dag) volgens de kalender: de eerste keer zet hij alleen de dag. Geeft { bezit, dagen }.
export function dagVerval(b, vandaag) {
  const d = Math.floor(Number(vandaag));
  if (!(d > 0)) return { bezit: b, dagen: 0 };
  if (!(b.dag > 0)) return { bezit: { ...b, dag: d }, dagen: 0 };
  const dagen = Math.max(0, Math.min(30, d - b.dag));
  if (!dagen) return { bezit: b, dagen: 0 };
  return { bezit: { ...verval(b, dagen), dag: d }, dagen };
}
export const volgt = (x) => !!x && HUISDIER_IDS.includes(x.id) && x.verzorgd >= VERWAARLOOSD;

export function loadBezit(store, key) {
  try { const raw = store && store.getItem(key); return raw ? schoon(JSON.parse(raw)) : leegBezit(); } catch { return leegBezit(); }
}
// #1591: wijzigingen via de dierenhoek en het aaien maken de wereldcache ongeldig.
// Een ander venster kan dezelfde opslag wijzigen; het storage-event dekt dat pad.
const revisions = new Map();
const revision = (key) => revisions.get(key) || 0;
const invalidate = (key) => revisions.set(key, revision(key) + 1);
if (typeof window !== 'undefined') window.addEventListener('storage', (event) => {
  if (event.key === null) for (const key of revisions.keys()) invalidate(key);
  else invalidate(event.key);
});

export function loadPetOwnershipVersioned(store, key, cache) {
  const version = revision(key);
  if (cache.b && cache.version === version && cache.store === store && cache.key === key) return cache.b;
  cache.b = loadBezit(store, key);
  cache.version = version;
  cache.store = store;
  cache.key = key;
  // Ook een lege cache moet bij het wissen van alle opslag worden vernieuwd.
  if (!revisions.has(key)) revisions.set(key, version);
  return cache.b;
}
export function saveBezit(store, key, b) {
  try { if (!store) return false; store.setItem(key, JSON.stringify(schoon(b))); invalidate(key); return true; } catch { return false; }
}

export const aantalOp = (b, plek) => b.dieren.filter((x) => x.plek === plek).length;

// Kan dit dier gekocht worden? Geeft null of de reden waarom niet.
export function koopBlokkade(b, id, geld) {
  const d = dierById(id);
  if (!d) return 'Onbekend dier';
  if (!d.kopen) return d.reden || 'Niet te koop';
  if (aantalOp(b, d.kopen.houden) >= PLEK_MAX[d.kopen.houden]) return 'Daar is geen plek meer voor';
  if (geld < d.kopen.prijs) return 'Te weinig geld';
  return null;
}

// Koop: geeft { bezit, prijs, dier } of { fout }. Geen bijwerking op het origineel.
export function koop(b, id, geld, naam = null) {
  const fout = koopBlokkade(b, id, geld);
  if (fout) return { fout };
  const d = dierById(id);
  const n = b.dieren.filter((x) => x.id === id).length + 1;
  const dier = { uid: id + n + 'x' + b.dieren.length, id, naam: (naam || (n > 1 ? `${d.naam} ${n}` : d.naam)).slice(0, MAX_NAAM), plek: d.kopen.houden, upgrades: [], verzorgd: 60 };   // een nieuw dier is tevreden, niet meteen 'verwaarloosd'
  return { bezit: { ...b, versie: STORE_VERSION, dieren: [...b.dieren, dier] }, prijs: d.kopen.prijs, dier };
}

// Een verbetering (verzorgen, trainen, accessoire) kopen voor een dier uit het bezit.
export function upgradeBlokkade(b, uid, upgradeId, geld) {
  const x = b.dieren.find((e) => e.uid === uid);
  if (!x) return 'Onbekend dier';
  const u = dierById(x.id).upgrades.find((e) => e.id === upgradeId);
  if (!u) return 'Onbekende verbetering';
  if (upgradeId !== 'verzorgen' && upgradeId !== 'voer' && x.upgrades.includes(upgradeId)) return 'Zit er al op';
  if (geld < u.prijs) return 'Te weinig geld';
  return null;
}
export function upgrade(b, uid, upgradeId, geld) {
  const fout = upgradeBlokkade(b, uid, upgradeId, geld);
  if (fout) return { fout };
  const u = dierById(b.dieren.find((e) => e.uid === uid).id).upgrades.find((e) => e.id === upgradeId);
  const dieren = b.dieren.map((x) => {
    if (x.uid !== uid) return x;
    // verzorgen en voer zijn herhaalbaar: ze vullen de verzorging aan; de rest is eenmalig
    if (upgradeId === 'verzorgen' || upgradeId === 'voer') return { ...x, verzorgd: Math.min(100, x.verzorgd + 25) };
    return { ...x, upgrades: [...x.upgrades, upgradeId] };
  });
  return { bezit: { ...b, versie: STORE_VERSION, dieren }, prijs: u.prijs, upgrade: u };
}

// Het dier raakt een beetje uit de verzorging per speeldag.
export const verval = (b, dagen = 1) => ({ ...b, versie: STORE_VERSION, dieren: b.dieren.map((x) => ({ ...x, verzorgd: Math.max(0, x.verzorgd - 10 * dagen) })) });
// Aaien (pets.js, {E} bij je huisdier): een klein beetje verzorging, één keer per dag (de aanroeper houdt de dag bij).
export const aai = (b, uid) => ({ ...b, dieren: b.dieren.map((x) => (x.uid === uid ? { ...x, verzorgd: Math.min(100, x.verzorgd + 10) } : x)) });
export const stemming = (x) => (x.verzorgd >= 60 ? 'tevreden' : x.verzorgd >= 25 ? 'gaat wel' : 'verwaarloosd');
