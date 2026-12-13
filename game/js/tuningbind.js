// De koppeling van de pimp-werkplaats aan het spel (epic Autotuning, #1155): welk bezit hoort bij een voertuig,
// wat zit er nu op, en het installeren (betalen via het kasboek, bewaren, op het voertuig zetten).
// De pure kant staat in tuningdraft.js, de weergave in tuningworkshopui.js.
import { KEYS } from './storagekeys.js';
import { getOwnedEntries, repaintVehicle } from './shops.js';
import { lookKind, sanitizeLook, lookCode, parseLook } from './vehiclelook.js';
import { loadLooks, saveLooks, withLook, lookOf, buildsOf, withBuild, withoutBuild } from './vehiclelookstore.js';
import { loadTuning, saveTuning, tuningEffects, tuningKind, sanitizeTuning } from './tuningplan.js';
import { makeState, canInstall } from './tuningdraft.js';
import { noteMoney } from './finance.js';
import { recordStat, getStat, setStatMax } from './achievements.js';
import { sterrenVanLook, sterBeloningen, sterTekst } from './sterren.js'; // sterren op je auto: een kleine eenmalige beloning per volle ster
import { markDirty } from './savehook.js';
import { pushAudioEvent } from './pedgeom.js';
import { sfxEvent } from './sfx/haken.js';

const FULL_BUILD = 12; // zoveel uiterlijkvelden tegelijk is een hele show
const store = () => (typeof localStorage !== 'undefined' ? localStorage : null);

// 'hero' voor de Escapade, de sleutel van het bezit voor een eigen voertuig, anders null (een gestolen auto kun je niet pimpen).
export function tuneId(v) {
  if (!v) return null;
  if (v.isHeroCar) return 'hero';
  const o = getOwnedEntries().find((e) => e.v === v || e.twin === v); // twin: de showroom-tweeling van een gast (shops.js gastTweelingen)
  return o ? o.key : null;
}
export const tuneKind = (v) => lookKind(v);
export const partsKindOf = (v) => tuningKind(v);

// Wat er nu op zit: { look, parts, body }.
export function readState(v) {
  const id = tuneId(v), kind = tuneKind(v) || 'auto';
  const looks = loadLooks(store(), KEYS.tuningLook), parts = loadTuning(store(), KEYS.tuning);
  return makeState({ look: lookOf(looks, id, kind), parts: parts[id] || {}, body: v.model && v.model.color }, kind, partsKindOf(v));
}
export function readBuilds(v) { return buildsOf(loadLooks(store(), KEYS.tuningLook), tuneId(v)); }

function pay(w, price) {
  if (price <= 0) return true;
  if (w.money < price) return false;
  noteMoney('Garage');
  w.money -= price;
  recordStat(w, 'purchases');
  recordStat(w, 'spent', price);
  return true;
}

// Installeert het concept `st` op v. Geeft { ok, text, tone } terug; bij een fout is er niets betaald of bewaard.
export function installState(w, v, st, ctx) {
  const id = tuneId(v), kind = tuneKind(v);
  if (!id || !kind) return { ok: false, text: 'Dit voertuig kan hier niet', tone: 'no' };
  const inst = readState(v);
  const check = canInstall(st, inst, ctx, w.money);
  if (!check.ok) return { ok: false, text: check.reason, tone: 'no' };
  if (!pay(w, check.quote.total)) return { ok: false, text: 'Te weinig geld', tone: 'no' };
  const looks = withLook(loadLooks(store(), KEYS.tuningLook), id, sanitizeLook(st.look, kind), kind);
  saveLooks(store(), KEYS.tuningLook, looks);
  const parts = loadTuning(store(), KEYS.tuning);
  const clean = sanitizeTuning(st.parts, partsKindOf(v));
  if (Object.keys(clean).length) parts[id] = clean; else delete parts[id];
  saveTuning(store(), KEYS.tuning, parts);
  v.tuning = tuningEffects(clean);
  const l = sanitizeLook(st.look, kind);
  if (Object.keys(l).length) v.look = l; else delete v.look;
  if (st.body && st.body !== (v.model && v.model.color)) repaintVehicle(w, v, st.body); // verandert het id: het beeld wordt opnieuw gebouwd
  else v.meshDirty = true;
  pushAudioEvent(w, { kind: 'impact', material: 'metal', strength: 0.5, x: v.x, y: v.y });
  sfxEvent(w, 'impact_wrench', v.x, v.y);   // SFX ronde 6: de slagmoersleutel van de werkplaats
  recordStat(w, 'tuneInstalls');
  recordStat(w, 'tuneParts', check.quote.changed);
  if (Object.keys(l).length >= FULL_BUILD) recordStat(w, 'tuneFullBuild'); // 'Hele show'
  markDirty('tuning');
  // sterren op je auto: de hoogste stand die deze speler ooit haalde bepaalt de eenmalige beloning (eigen levensstatistiek, per speler)
  const sterren = sterrenVanLook(l);
  const bel = sterBeloningen(getStat('tuneSterMax'), sterren);
  let sterRegel = '';
  if (bel.ster.length) {
    setStatMax(w, 'tuneSterMax', bel.hoogste);
    if (getStat('tuneSterMax') >= bel.hoogste && bel.geld > 0) { noteMoney('Sterren op je auto'); w.money += bel.geld; sterRegel = ` Je auto heeft ${sterTekst(sterren)}: €${bel.geld} van de club.`; }
  }
  const basis = check.quote.total > 0 ? 'Klaar! Henk veegt zijn handen af. Dat zijn ze weer' : 'Klaar! Terug naar standaard';
  return { ok: true, text: basis + sterRegel, tone: 'win', quote: check.quote };
}

// builds: opslaan op een plek, wissen
export function saveBuild(v, slot, naam, look) {
  const id = tuneId(v), kind = tuneKind(v);
  if (!id || !kind) return false;
  const next = withBuild(loadLooks(store(), KEYS.tuningLook), id, slot, naam, look, kind);
  return !!next && saveLooks(store(), KEYS.tuningLook, next);
}
export function deleteBuild(v, slot) {
  const id = tuneId(v);
  if (!id) return false;
  return saveLooks(store(), KEYS.tuningLook, withoutBuild(loadLooks(store(), KEYS.tuningLook), id, slot));
}

