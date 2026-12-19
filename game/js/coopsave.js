// Samen spelen (#95): wat een sessie onthoudt. Er is geen coöp-save en geen
// gedeelde save: iedereen houdt zijn eigen voortgang in zijn eigen save. Hier
// staat alleen de laatste kamercode of koppelcode van een gast, onder een eigen
// sleutel (KEYS.coopSession), zodat opnieuw verbinden snel gaat. Van een host
// wordt niets bewaard. Opslag wordt als argument meegegeven (localStorage-achtig).

import { runMigrations } from './savemigrate.js';
import { KEYS } from './storagekeys.js';
import { pasVerhaalToe } from './coopverhaal.js';
import { voegGebeurtenissenToe } from './coopbeloning.js';

export const SESSION_VERSION = 1;
export const SESSION_MIGRATIONS = {}; // stap n -> n + 1
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const CODE_RE = /^(?:[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}|GDE2-[0-9.:A-Z-]{10,60})$/;

export const newSession = () => ({ v: SESSION_VERSION, laatsteCode: '' });

// Bewaart alleen een code die er als kamercode of koppelcode uitziet.
export function toSession(prev, { code } = {}) {
  const s = isObj(prev) ? { ...prev } : newSession();
  s.v = SESSION_VERSION;
  s.laatsteCode = typeof code === 'string' && CODE_RE.test(code.trim().toUpperCase()) ? code.trim().toUpperCase() : '';
  return s;
}
export function parseSession(text) {
  let raw;
  try { raw = JSON.parse(text); } catch (e) { return null; }
  const r = runMigrations(raw, SESSION_MIGRATIONS, SESSION_VERSION, 1);
  if (!r) return null;
  return { v: SESSION_VERSION, laatsteCode: typeof r.data.laatsteCode === 'string' && CODE_RE.test(r.data.laatsteCode) ? r.data.laatsteCode : '' };
}
// Een directe code (GDE2-...) bevat het IP-adres van de gastheer. Dat wordt nooit opgeslagen of getoond (constitutie 10, #1011):
// het blijft alleen in het geheugen van deze run, zodat Opnieuw verbinden werkt zonder dat het adres op schijf of in een lijst komt.
// Wat een eerdere versie al bewaarde, wordt bij het lezen weggehaald.
const IP_CODE = /^GDE2-/;
let ipGeheugen = '';
export const isIpCode = (c) => typeof c === 'string' && IP_CODE.test(c);
export function readSession(storage) {
  try {
    const t = storage.getItem(KEYS.coopSession);
    const raw = t == null ? null : (() => { try { return JSON.parse(t); } catch (e) { return null; } })();
    if (raw && isIpCode(raw.laatsteCode)) { storage.setItem(KEYS.coopSession, JSON.stringify({ ...raw, laatsteCode: '' })); } // oude installatie: het adres van schijf
    const s = t == null ? newSession() : (parseSession(t) || newSession());
    if (isIpCode(s.laatsteCode)) s.laatsteCode = '';
    if (!s.laatsteCode && ipGeheugen) s.laatsteCode = ipGeheugen;
    return s;
  } catch (e) { return newSession(); }
}
export function writeSession(storage, s) {
  try {
    let uit = s;
    if (s && isIpCode(s.laatsteCode)) { ipGeheugen = s.laatsteCode; uit = { ...s, laatsteCode: '' }; }
    else if (s && s.laatsteCode) ipGeheugen = ''; // een nieuwe kamercode vervangt het directe adres
    storage.setItem(KEYS.coopSession, JSON.stringify(uit));
    return true;
  } catch (e) { return false; }
}
export function clearSession(storage) { ipGeheugen = ''; try { storage.removeItem(KEYS.coopSession); return true; } catch (e) { return false; } }

// Eigen voortgang van een gast: het verhaal van de host bewaart hij niet, maar wat hij in
// de wereld van de host verdiende (coöp-beloningen) komt in zijn eigen save, in de
// actieve slot (saveslots.js). Pure functie: geeft een nieuwe save terug, of null als er
// niets te doen is. Het geld blijft een geheel getal en nooit negatief.
// Wat een gast in de wereld van de host zelf doet (winkelen, eten, #291) verandert zijn eigen geld en spullen; die velden
// komen in zijn eigen save, de rest van die save (verhaal, plek, personage, missies) blijft zoals hij was.
// Uitzondering (#566): `shops.hero` is de heldenauto van de gastheer in diens wereld; die schade blijft van de gastheer.
// #1464: ook wat hij verkende (de wijken en landmarks; het album zit in prestaties), anders was dat weg na een sessie die hij afsloot.
// G38: ook zijn eigen maag (honger): die is van de speler, niet van de wereld.
// Playtest 19-12: ook zijn eigen ontdekte kaart (kaart, fogmasklive.js): wat hij in de wereld van een ander zag, is van hem.
export const GAST_VELDEN = ['money', 'health', 'armor', 'weapon', 'ammo', 'stats', 'shops', 'meubels', 'financien', 'prestaties', 'wijken', 'visitedLandmarks', 'honger', 'postgame', 'kaart'];
// data = de save in de slot, mine = de toestand van de gast nu (savegame.js serialize), earned = verdiend in deze sessie,
// ids = de gebeurtenis-ids die hij in deze sessie kreeg (coopbeloning.js): ze gaan mee zijn eigen save in (#429).
// Geeft de nieuwe save, of null als er niets te bewaren is. Het geld blijft een geheel getal en nooit negatief.
export function applyGuestChanges(data, mine, earned = 0, ids = []) {
  if (!isObj(data)) return null;
  let next = { ...data };
  if (isObj(mine)) for (const k of GAST_VELDEN) if (mine[k] !== undefined) next[k] = mine[k];
  // #566: in de wereld van de gastheer staat de heldenauto van de gastheer in world.vehicles, en dus in
  // `shops.hero` van deze momentopname. Die schade hoort niet in de eigen save: de eigen auto staat opzij
  // en zijn eigen schade blijft precies zoals hij was. Zonder heldenauto in de eigen save komt er ook geen.
  if (isObj(mine) && isObj(mine.shops) && isObj(data.shops)) {
    const eigen = isObj(data.shops.hero) ? data.shops.hero : undefined;
    next.shops = { ...next.shops };
    if (eigen === undefined) delete next.shops.hero; else next.shops.hero = eigen;
  }
  if (!isObj(mine) || !Number.isFinite(mine.money)) {
    const e = Math.floor(Number(earned));
    const base = Number.isFinite(data.money) && data.money >= 0 ? Math.floor(data.money) : 0;
    next.money = Number.isFinite(e) && e > 0 ? base + e : base;
  }
  next.money = Math.max(0, Math.floor(Number(next.money) || 0));
  next.moneyBackup = next.money;
  // G16: de evenementen die de gast meemaakte, samen met die in zijn eigen save (nooit minder: begon hij de sessie zonder zijn
  // eigen lijst, dan gaat er niets verloren)
  if (isObj(mine) && Array.isArray(mine.evenementen)) {
    const oud = Array.isArray(data.evenementen) ? data.evenementen : [];
    const samen = [...new Set([...oud, ...mine.evenementen].filter((id) => typeof id === 'string' && id))];
    if (samen.length !== oud.length) next.evenementen = samen;
  }
  if (Array.isArray(ids) && ids.length) next = voegGebeurtenissenToe(next, ids) || next;
  return JSON.stringify(next) === JSON.stringify(data) ? null : next;
}

// De prestaties van een gast (#429): de opdrachten die hij meespeelde staan in zijn eigen prestaties als gedaan, zonder
// tijd of medaille (die zijn van de wereld van de gastheer). Pure functie: dezelfde save terug als er niets bij komt.
export function applyGuestAchievements(data, ids) {
  if (!isObj(data) || !Array.isArray(ids) || !ids.length) return data;
  const p = isObj(data.prestaties) ? data.prestaties : {};
  const unlocked = Array.isArray(p.unlocked) ? p.unlocked.filter((id) => typeof id === 'string' && id) : [];
  const nieuw = [];
  for (const id of ids) if (typeof id === 'string' && id && !unlocked.includes(id) && !nieuw.includes(id)) nieuw.push(id);
  if (!nieuw.length) return data;
  return { ...data, prestaties: { ...p, unlocked: [...unlocked, ...nieuw] } };
}

export function applyGuestEarnings(data, earned) {
  const e = Math.floor(Number(earned));
  if (!isObj(data) || !Number.isFinite(e) || e <= 0) return null;
  const base = Number.isFinite(data.money) && data.money >= 0 ? Math.floor(data.money) : 0;
  return { ...data, money: base + e, moneyBackup: base + e };
}

// De verhaalstap van een opdracht die de gast meespeelde en die lukte, in zijn eigen opgeslagen spel (#429): de stap als gedaan, de
// stappen ervoor als overgeslagen, de missies als doorlopen. Pure functie: { save, status, overgeslagen, bonus } of null als er niets te schrijven is.
// Het geld van de overgeslagen missies (bonus) telt de aanroeper bij zijn geld op; dit schrijft alleen het verhaal en de missies.
export const applyGuestStory = pasVerhaalToe;
