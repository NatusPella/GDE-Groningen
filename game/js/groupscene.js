// Samen spelen (#1710): scenes, dialogen, pauzes en missie-entiteiten per groep. Puur (importeert alleen storygroups.js).
// Principe: wat bij een missie of scene van groep A hoort, is van groep A. Groep B en een vrije speler zien het hooguit als achtergrond, en worden
// er nooit door vastgehouden. De wereld pauzeert dus niet globaal: een filmpje, een dialoog of een uiPaused-scherm pauzeert alleen de leden van de groep.
// Zitten alle verbonden spelers in die groep, dan is het gedrag gelijk aan het oude (iedereen pauzeert, het filmpje gaat naar iedereen).
import { groupOf, groups, groupIdOf, allTogether, connectedMembers } from './storygroups.js';

export const SCENE_KINDS = ['cutscene', 'dialogue', 'ui']; // cutscene: filmpje (lokale tijd bevriest), dialogue: gesprek, ui: pauzescherm van de groep
const MAX_SCENE_SEC = 600; // een scene die zo lang niet eindigt (verbinding weg) vervalt, zodat een groep niet voor altijd vastzit

// ---- scenes en dialogen per groep
// Eén scene tegelijk per groep; een tweede begint pas als de eerste klaar is (een vervangend bedrijf van dezelfde scene mag met `replace`).
export function startScene(reg, gid, { id, kind = 'cutscene' } = {}, nu = 0, { replace = false } = {}) {
  const g = reg && reg.groups[gid];
  if (!g || !Number.isFinite(id) || !SCENE_KINDS.includes(kind)) return false;
  if (g.scene && !replace) return false;
  g.scene = { id, kind, since: nu };
  reg.rev++;
  return true;
}
export function endScene(reg, gid, id = null) {
  const g = reg && reg.groups[gid];
  if (!g || !g.scene || (id != null && g.scene.id !== id)) return false;
  g.scene = null; reg.rev++;
  return true;
}
// Een scene die te lang duurt, vervalt (de afzender viel weg).
export function expireScenes(reg, nu) {
  const out = [];
  for (const g of groups(reg)) if (g.scene && nu - g.scene.since > MAX_SCENE_SEC) { out.push({ group: g.id, id: g.scene.id }); g.scene = null; reg.rev++; }
  return out;
}
export const sceneOf = (reg, slot) => { const g = groupOf(reg, slot); return g ? g.scene : null; };
// Wie moet de scene van deze groep ontvangen en ziet hem? Alleen de verbonden leden; `except` laat de afzender weg (een gast speelt zijn eigen kopie).
export function sceneRecipients(reg, gid, connected, except = null) {
  const g = reg && reg.groups[gid];
  return g ? connectedMembers(g, connected).filter((s) => s !== except) : null;
}
// Voor de netwerklaag: null = naar iedereen (geen register, of alle spelers zitten in één groep: het oude gedrag), anders de lijst slots.
export function recipientsFor(reg, fromSlot, connected, except = null) {
  if (!reg || allTogether(reg, connected)) return null;
  const gid = groupIdOf(reg, fromSlot);
  if (!gid) return null;
  return sceneRecipients(reg, gid, connected, except);
}

// Stuurt een bericht naar de lijst slots (null = naar iedereen, het oude gedrag); de host zelf (0) speelt lokaal en krijgt niets over het net.
export function sendTo(announce, body, slots) {
  if (!slots) return announce(body);
  let ok = true;
  for (const s of slots) if (s !== 0) ok = announce(body, s) && ok;
  return ok;
}
export { allTogether };

// ---- pauze en bezig
// Pauzeert deze speler (hard: het scherm staat stil) door een scene of dialoog? Alleen als zijn eigen groep er een heeft.
export const pausedFor = (reg, slot) => { const s = sceneOf(reg, slot); return !!s; };
// Mag de wereldsimulatie voor iedereen stilstaan? Alleen als alle verbonden spelers in de groep met de scene zitten (anders loopt de wereld door voor de anderen).
export function worldMayPause(reg, connected, gid) {
  const c = Array.isArray(connected) ? connected : [];
  if (!reg || !gid) return false;
  const g = reg.groups[gid];
  if (!g) return false;
  return c.length > 0 && c.every((s) => g.members.includes(s));
}
// Een filmpje van een andere groep is geen reden om te wachten: playerBusy('cinematic') telt alleen de eigen groep (en de eigen lokale scene).
export function busyForSlot(reg, slot, reasons = ['cinematic']) {
  const s = sceneOf(reg, slot);
  if (s && reasons.includes('cinematic')) return { busy: true, why: 'cinematic' };
  const g = groupOf(reg, slot);
  if (g && g.story.mission && (reasons.includes('mission') || reasons.includes('missionPhase'))) return { busy: true, why: 'mission' };
  return { busy: false, why: null };
}
// Mag deze speler een missie of bijbaan starten? Alleen zijn eigen groep telt: een lopende missie van een andere groep blokkeert niemand
// (verzoekBlok keek nog naar de wedstrijd of het filmpje van de host). Zijn groep zelf: één lopende missie tegelijk, en niet midden in een scene.
export function mayStartMission(reg, slot) {
  const g = groupOf(reg, slot);
  if (!g) return { ok: false, why: 'geen groep' };
  if (g.scene) return { ok: false, why: 'scene' };
  if (g.story.mission) return { ok: false, why: 'missie' };
  return { ok: true, why: null };
}

// ---- NPC's, voertuigen en doelen van een missie (eigendom en zichtbaarheid)
// Een entiteit van een missie draagt de groep en de run (storygroups.story.run) die hem maakte. Andere groepen zien hem als achtergrond zonder te botsen
// of er iets mee te doen: geen blokkade (een voertuig of NPC van groep A staat niet in de weg van groep B) en geen interactie.
export const makeEntity = (gid, run, kind, name) => ({ group: gid, run, kind, name, key: spawnKey(gid, run, name) });
export const spawnKey = (gid, run, name) => `${gid}|${run}|${name}`;
export function visibility(reg, ent, slot) {
  if (!ent || !ent.group) return { visible: true, solid: true, interact: true, own: false, shared: true }; // een wereldobject (geen missie): voor iedereen gelijk
  const mine = groupIdOf(reg, slot) === ent.group;
  // Een vrije speler zonder groep bestaat in het register niet (iedereen heeft minstens zijn eigen groep); dan is alles van anderen.
  return { visible: true, solid: mine, interact: mine, own: mine, shared: false, ghost: !mine };
}
// De doelen op de kaart: de eigen groep vol, de andere groepen gedempt (zoals coopmissie.kaartDoelen, maar nu per groep van de speler zelf).
export function mapTargets(reg, slot, targets) {
  const gid = groupIdOf(reg, slot);
  return (targets || []).map((t) => ({ ...t, own: !t.group || t.group === gid, alpha: !t.group || t.group === gid ? 1 : 0.5 }))
    .sort((a, b) => Number(b.own) - Number(a.own));
}

// Het spawnregister: één exemplaar per (groep, run, naam). Twee groepen die dezelfde missie spelen hebben elk hun eigen run, dus elk hun eigen exemplaar
// (dat is bedoeld); dezelfde groep die twee keer vraagt, krijgt het bestaande exemplaar (geen dubbele spawn). De host is geen eigenaar: elke speler kan
// ruimen als zijn groep eindigt, het register zelf staat in de momentopname.
export function createSpawnRegister() { return { keys: new Map() }; }
export function claim(sr, ent) {
  if (!sr || !ent || !ent.key) return { fresh: false };
  if (sr.keys.has(ent.key)) return { fresh: false, entity: sr.keys.get(ent.key) };
  sr.keys.set(ent.key, ent);
  return { fresh: true, entity: ent };
}
// De run van een groep eindigt (missie klaar, groep opgeheven of samengevoegd): geef de keys vrij om te despawnen.
export function releaseRun(sr, gid, run) {
  const out = [];
  if (!sr) return out;
  for (const [k, e] of sr.keys) if (e.group === gid && e.run === run) { out.push(e); sr.keys.delete(k); }
  return out;
}
export function releaseRunAnyGroup(sr, run) {
  const out = [];
  if (!sr || !run) return out;
  for (const [k, e] of sr.keys) if (e.run === run) { out.push(e); sr.keys.delete(k); }
  return out;
}
// Wie ziet wat in zijn eigen wereld: de entiteiten waar deze speler iets mee mag (eigen groep) en de achtergrond (de rest).
export function entitiesFor(reg, sr, slot) {
  const own = [], other = [];
  if (!sr) return { own, other };
  for (const e of sr.keys.values()) (visibility(reg, e, slot).own ? own : other).push(e);
  return { own, other };
}
