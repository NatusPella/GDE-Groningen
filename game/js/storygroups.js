// Samen spelen (#1708, #1710): parallelle verhalen. De registry van story groups: wie speelt met wie, en welke verhaalstand elke groep heeft.
// Doel van de eigenaar (19-12): alles samen, of ieder zijn eigen verhaal alsof je alleen speelt, met de anderen alleen in dezelfde wereld.
// Twee of meer groepen spelen tegelijk totaal verschillende missies. De host is alleen het netwerkknooppunt (verbinding en doorsturen); hij
// heeft geen recht en is niet het verhaal (ADR 0069). Daarom staat de verhaalstand per groep in dit register, en de host houdt hooguit een kopie:
// elke speler kan het register als momentopname krijgen en doorgeven (hostwissel #439, snapshot()/restore()/renumber()).
//
// Puur: geen DOM, geen netwerk, geen imports. Slots zijn de plekken van de sessie (0 is wie de sessie opende, zonder enige betekenis hier).
// Versie: SG_VERSION staat in elk bericht en in de momentopname. Een oudere client kent het bericht niet en negeert het (onbekend `k`); een nieuwere
// client leest een oudere momentopname zonder `groepen` als "iedereen speelt zijn eigen verhaal".
//
// Een story group:
//   { id, members: [slot], label, story: { step, mission, label, run, since, joined: [slot] }, scene: null | { id, kind, since },
//     clock: null | { offset }, away: [slot] }
//   - story.run is de instantie van de lopende missie van deze groep: NPC's, voertuigen en doelen dragen die (groupscene.js), zodat twee groepen die
//     dezelfde missie spelen elk hun eigen exemplaar hebben en niemand een ander blokkeert of dubbel spawnt.
//   - story.joined is wie bij het begin van de huidige stap erbij was of later meedeed; zij krijgen de beloning (#429).
//   - auto: de groep die een opdracht losmaakte (followMissionGroups) en na de opdracht terugkeert; null bij een eigen keuze (Mijn eigen verhaal blijft zo).
//   - away: leden die tijdelijk weg zijn (verbinding verbroken); ze houden hun plek in de groep tot ze definitief weggaan.
// Per speler (#429): own[slot] = { step, mission, label } is zijn eigen voortgang. Voegt hij zich bij een andere groep, dan wordt zijn eigen stand
// geparkeerd (parked[slot]) en komt terug als hij "Mijn eigen verhaal" kiest zonder groepsstand.

export const SG_VERSION = 1;
export const MAX_GROUPS = 8;
export const MAX_MEMBERS = 16;
export const MAX_SLOT = 63;
export const INVITE_SEC = 20;      // een uitnodiging "Samen met ..." vervalt na zoveel seconden zonder antwoord (geen antwoord is nee)
export const MAX_INVITES = 12;
export const MISSION_GRACE_S = 20; // zoveel seconden wacht een nieuwe host op de opdrachtgroepen na een hostwissel
export const OWN_LABEL = 'Mijn eigen verhaal';

const LABEL_MAX = 80, MISSION_MAX = 48;
const text = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const isSlot = (s) => Number.isInteger(s) && s >= 0 && s <= MAX_SLOT;
const uniq = (list) => [...new Set((Array.isArray(list) ? list : []).filter(isSlot))].sort((a, b) => a - b);
const copyStory = (s) => ({ step: s.step, mission: s.mission, label: s.label, run: s.run, since: s.since, joined: s.joined.slice() });
const emptyStory = (nu = 0) => ({ step: 0, mission: null, label: '', run: '', since: nu, joined: [] });

export function createRegistry() {
  return { v: SG_VERSION, rev: 0, hub: 0, groups: {}, order: [], of: {}, own: {}, parked: {}, invites: [], seq: 0, runSeq: 0 };
}
const touch = (reg) => { reg.rev++; return reg; };

// ---- lookup
export const groupOf = (reg, slot) => (reg && reg.of[slot] != null ? reg.groups[reg.of[slot]] || null : null);
export const groupIdOf = (reg, slot) => { const g = groupOf(reg, slot); return g ? g.id : null; };
export const groups = (reg) => (reg ? reg.order.map((id) => reg.groups[id]).filter(Boolean) : []);
export const sameGroup = (reg, a, b) => { const g = groupOf(reg, a); return !!g && g.members.includes(b); };
export const isSolo = (reg, slot) => { const g = groupOf(reg, slot); return !!g && g.members.length === 1; };
export const connectedMembers = (g, connected) => (g ? g.members.filter((s) => !connected || connected.includes(s)) : []);
// Je medespelers in dezelfde groep (zonder jezelf): wie jouw missie, scène en beloning deelt.
export const teammates = (reg, slot) => { const g = groupOf(reg, slot); return g ? g.members.filter((s) => s !== slot) : []; };
// Zitten alle verbonden spelers in één groep? Dan werkt alles zoals het was (één verhaal voor iedereen).
export function allTogether(reg, connected) {
  const c = uniq(connected && connected.length ? connected : []);
  if (!reg || !c.length) return true;
  const ids = new Set(c.map((s) => groupIdOf(reg, s)));
  return ids.size === 1 && !ids.has(null);
}

function newGroup(reg, members, story, nu) {
  if (reg.order.length >= MAX_GROUPS) return null;
  const id = `g${++reg.seq}`;
  const g = { id, members: uniq(members), label: '', story: story || emptyStory(nu), scene: null, clock: null, away: [], auto: null };
  if (!g.story.run) g.story.run = nextRun(reg);
  g.story.joined = uniq([...g.story.joined, ...g.members]);
  reg.groups[id] = g; reg.order.push(id);
  for (const s of g.members) reg.of[s] = id;
  return g;
}
function nextRun(reg) { return `r${++reg.runSeq}`; }
function dropGroup(reg, id) {
  delete reg.groups[id]; reg.order = reg.order.filter((x) => x !== id);
  reg.invites = reg.invites.filter((i) => i.group !== id);
}
function removeFromGroup(reg, slot) {
  const g = groupOf(reg, slot);
  delete reg.of[slot];
  if (!g) return null;
  g.members = g.members.filter((s) => s !== slot);
  g.away = g.away.filter((s) => s !== slot);
  g.story.joined = g.story.joined.filter((s) => s !== slot);
  if (!g.members.length) { dropGroup(reg, g.id); return { gone: g.id, run: g.story.run }; }
  return { gone: null, run: null };
}

// ---- joining the session and "Mijn eigen verhaal"
// Een speler komt in de sessie: hij begint met zijn eigen verhaal (een groep van één) met zijn eigen voortgang (#429), tenzij hij al ergens zit.
// ownStory is zijn eigen stand uit zijn savegame ({ step, mission, label }); zonder is hij bij het begin.
// together: de standaard van een sessie. Wie binnenkomt speelt samen met de eerste groep (iedereen in één groep: alles loopt zoals voorheen); "Mijn eigen verhaal"
// is een keuze. Zonder together (of zonder groep om bij aan te sluiten) begint hij met zijn eigen verhaal.
export function join(reg, slot, ownStory = null, nu = 0, { together = false } = {}) {
  if (!reg || !isSlot(slot)) return null;
  const had = groupOf(reg, slot);
  if (had) { had.away = had.away.filter((s) => s !== slot); touch(reg); return had; }
  const first = together ? groups(reg).find((g) => g.members.length < MAX_MEMBERS) : null;
  if (first) {
    reg.own[slot] = { step: Math.max(0, Math.floor(Number(ownStory && ownStory.step) || (reg.own[slot] && reg.own[slot].step) || 0)), mission: null, label: '' };
    first.members = uniq([...first.members, slot]); first.story.joined = uniq([...first.story.joined, slot]); reg.of[slot] = first.id;
    touch(reg);
    return first;
  }
  const o = ownStory || {};
  reg.own[slot] = { step: Math.max(0, Math.floor(Number(o.step) || (reg.own[slot] && reg.own[slot].step) || 0)), mission: o.mission ? text(String(o.mission), MISSION_MAX) : null, label: text(o.label, LABEL_MAX) };
  const g = newGroup(reg, [slot], { ...emptyStory(nu), step: reg.own[slot].step, mission: reg.own[slot].mission, label: reg.own[slot].label }, nu);
  if (g) touch(reg);
  return g;
}

// "Mijn eigen verhaal": verlaat de groep. Midden in een missie speelt de vertrekker precies door waar de groep was (een eigen kopie van de stand met
// een eigen run, dus eigen NPC's en voertuigen); de achterblijvers veranderen niets (groep splitsen, punt 5). Is hij al alleen, dan doet het niets.
export function goOwn(reg, slot, nu = 0) {
  const g = groupOf(reg, slot);
  if (!g) return join(reg, slot, null, nu);
  if (g.members.length === 1) return g;
  return split(reg, g.id, [slot], nu).group;
}

// Een groep splitsen: `slots` verlaten de groep en vormen samen een nieuwe groep. Beide helften spelen de lopende missie door waar de groep was.
// Alleen wie in `slots` zit gaat mee; blijft er niemand over, dan is er niets te splitsen (geen lege groep). Geeft { group, left } of { group: null }.
export function split(reg, gid, slots, nu = 0, { auto = false } = {}) {
  const g = reg && reg.groups[gid];
  const leave = uniq(slots).filter((s) => g && g.members.includes(s));
  if (!g || !leave.length || leave.length >= g.members.length || reg.order.length >= MAX_GROUPS) return { group: null, left: [] };
  const story = copyStory(g.story);
  story.run = g.story.mission ? nextRun(reg) : g.story.run; // een lopende missie krijgt een eigen exemplaar; zonder missie is er niets te onderscheiden
  story.since = nu;
  story.joined = leave.slice();
  for (const s of leave) removeFromGroup(reg, s);
  g.story.joined = g.story.joined.filter((s) => g.members.includes(s));
  const ng = newGroup(reg, leave, story, nu);
  if (ng && auto) ng.auto = g.id;
  for (const s of leave) reg.own[s] = { step: story.step, mission: story.mission, label: story.label };
  touch(reg);
  return { group: ng, left: leave };
}

// ---- "Samen met ...": uitnodigen en antwoorden
// `from` nodigt `to` uit om bij zijn groep te komen (Samen met ...). Elke speler kan dat; er is geen hostrecht.
export function invite(reg, from, to, nu = 0) {
  if (!reg || !isSlot(from) || !isSlot(to) || from === to) return null;
  const a = groupOf(reg, from), b = groupOf(reg, to);
  if (!a || !b || a.id === b.id) return null;
  if (reg.invites.length >= MAX_INVITES) return null;
  if (reg.invites.some((i) => i.from === from && i.to === to)) return null;
  const inv = { from, to, group: a.id, until: nu + INVITE_SEC };
  reg.invites.push(inv); touch(reg);
  return inv;
}
export const invitesFor = (reg, slot) => (reg ? reg.invites.filter((i) => i.to === slot) : []);
// Geen antwoord is nee (zoals de J/N van Meedoen?). Geeft de verlopen uitnodigingen.
export function tickInvites(reg, nu) {
  if (!reg) return [];
  const old = reg.invites.filter((i) => nu >= i.until);
  if (old.length) { reg.invites = reg.invites.filter((i) => nu < i.until); touch(reg); }
  return old;
}
// `to` antwoordt op de oudste uitnodiging voor hem (of op die van `from`). Ja: hij voegt zich bij de groep van de uitnodiger.
export function answer(reg, to, yes, from = null, nu = 0) {
  if (!reg) return { ok: false };
  const inv = reg.invites.find((i) => i.to === to && (from == null || i.from === from));
  if (!inv) return { ok: false };
  reg.invites = reg.invites.filter((i) => i !== inv);
  touch(reg);
  if (!yes) return { ok: true, joined: false, from: inv.from };
  const target = reg.groups[inv.group];
  if (!target) return { ok: true, joined: false, from: inv.from, gone: true }; // de groep bestaat niet meer
  return { ok: true, joined: true, from: inv.from, ...joinGroup(reg, to, target.id, nu) };
}

// Een speler gaat bij een bestaande groep: zijn eigen stand wordt geparkeerd (#429: hij verliest niets) en hij speelt de stand van de groep. Een lopende
// missie van de groep neemt hem als late deelnemer mee (hij krijgt de beloning als de stap klaar is).
export function joinGroup(reg, slot, gid, nu = 0) {
  const target = reg && reg.groups[gid];
  if (!target || !isSlot(slot) || target.members.length >= MAX_MEMBERS) return { group: null };
  const old = groupOf(reg, slot);
  if (old && old.id === gid) return { group: target };
  const mine = old ? old.story : null;
  if (mine && old.members.length === 1) reg.parked[slot] = { step: mine.step, mission: mine.mission, label: mine.label };
  const out = old ? removeFromGroup(reg, slot) : null;
  target.members = uniq([...target.members, slot]);
  target.auto = null; // een bewuste keuze: de groep keert niet meer vanzelf terug
  target.story.joined = uniq([...target.story.joined, slot]);
  reg.of[slot] = target.id;
  touch(reg);
  return { group: target, ended: out && out.gone ? { group: out.gone, run: out.run } : null };
}

// Twee groepen worden één. `keep` houdt zijn stand en run; de leden van `other` parkeren hun eigen stand (#429) en spelen verder met die van `keep`.
// De run van `other` eindigt: zijn NPC's en voertuigen horen niet meer bij een groep (groupscene.releasedRuns). Geeft { group, endedRun }.
export function merge(reg, keep, other, nu = 0) {
  const a = reg && reg.groups[keep], b = reg && reg.groups[other];
  if (!a || !b || a === b) return { group: a || null, endedRun: null };
  const members = uniq([...a.members, ...b.members]);
  if (members.length > MAX_MEMBERS) return { group: null, endedRun: null };
  for (const s of b.members) { reg.parked[s] = { step: b.story.step, mission: b.story.mission, label: b.story.label }; reg.of[s] = a.id; }
  const endedRun = b.story.mission ? b.story.run : null;
  a.members = members; a.away = uniq([...a.away, ...b.away]);
  a.story.joined = uniq([...a.story.joined, ...b.members]);
  dropGroup(reg, b.id);
  touch(reg);
  return { group: a, endedRun };
}

// ---- verhaalstand per groep
// Begint een missie of stap voor de groep. De beloning (#429) gaat later naar wie dan in `joined` zit en nog lid is.
export function setStory(reg, gid, { step, mission, label } = {}, nu = 0) {
  const g = reg && reg.groups[gid];
  if (!g) return null;
  const st = g.story;
  if (Number.isInteger(step) && step >= 0) st.step = step;
  if (mission !== undefined) {
    const m = mission ? text(String(mission), MISSION_MAX) : null;
    if (m !== st.mission) { st.mission = m; st.run = nextRun(reg); st.joined = g.members.slice(); }
  }
  if (label !== undefined) st.label = text(label, LABEL_MAX);
  st.since = nu;
  for (const s of g.members) reg.own[s] = { step: st.step, mission: st.mission, label: st.label };
  touch(reg);
  return g;
}
// De stap is klaar: de beloning gaat naar wie meespeelde en nog lid is, en de groep gaat naar de volgende stap. Alleen die groep: anderen blijven staan.
export function finishStep(reg, gid, nu = 0) {
  const g = reg && reg.groups[gid];
  if (!g || !g.story.mission) return null;
  const pay = g.members.filter((s) => g.story.joined.includes(s));
  const run = g.story.run, was = g.story.mission;
  g.story.step += 1; g.story.mission = null; g.story.label = ''; g.story.since = nu; g.story.joined = g.members.slice();
  g.scene = null;
  g.clock = null;
  for (const s of g.members) reg.own[s] = { step: g.story.step, mission: null, label: '' };
  touch(reg);
  return { pay, run, mission: was, step: g.story.step };
}
// De missie loopt af zonder beloning (mislukt of gestopt).
export function failStep(reg, gid, nu = 0) {
  const g = reg && reg.groups[gid];
  if (!g || !g.story.mission) return null;
  const run = g.story.run;
  g.story.mission = null; g.story.label = ''; g.story.since = nu; g.story.joined = g.members.slice();
  g.scene = null; g.clock = null;
  for (const s of g.members) reg.own[s] = { step: g.story.step, mission: null, label: '' };
  touch(reg);
  return { run };
}

// ---- wegvallen, terugkomen, vertrekken
// Verbinding verbroken: de speler houdt zijn plek in zijn groep (hij kan terugkomen); de groep speelt door.
export function setAway(reg, slot, away = true) {
  const g = groupOf(reg, slot);
  if (!g) return false;
  const has = g.away.includes(slot);
  if (away && !has) g.away.push(slot); else if (!away && has) g.away = g.away.filter((s) => s !== slot);
  else return false;
  touch(reg); return true;
}
// Definitief weg (gekickt na een stem, vertrokken, of te lang weg). Zijn groep blijft, tenzij hij de laatste was: dan eindigt hun run.
export function leave(reg, slot) {
  if (!reg || groupOf(reg, slot) == null) { if (reg) { delete reg.own[slot]; delete reg.parked[slot]; } return { endedRun: null }; }
  const g = groupOf(reg, slot);
  const wasMission = g.story.mission;
  const out = removeFromGroup(reg, slot);
  reg.invites = reg.invites.filter((i) => i.from !== slot && i.to !== slot);
  delete reg.parked[slot];
  touch(reg);
  return { endedRun: out && out.gone && wasMission ? out.run : null };
}
// Ruim wie niet meer in de sessie zit (`connected` = de plekken die er nog zijn, wie weg is maar terug kan komen zit er ook bij).
export function prune(reg, present) {
  if (!reg) return [];
  const here = new Set(uniq(present));
  const ended = [];
  for (const g of groups(reg)) for (const s of g.members.slice()) if (!here.has(s)) { const r = leave(reg, s); if (r.endedRun) ended.push(r.endedRun); }
  return ended;
}

// ---- het netwerkknooppunt wisselt (#439): de groepen merken er niets van
// De knooppuntplek is alleen een gegeven voor het netwerk. Wie het wordt, verandert geen enkele groep, stap of beloning.
export function setHub(reg, slot) { if (!reg || !isSlot(slot) || reg.hub === slot) return false; reg.hub = slot; touch(reg); return true; }
// De slots kunnen hernummerd worden als een andere speler het knooppunt wordt: map = { oud: nieuw }. Een slot zonder nieuwe plek verlaat het register.
export function renumber(reg, map) {
  if (!reg || !map) return reg;
  const to = (s) => (Object.prototype.hasOwnProperty.call(map, s) && isSlot(map[s]) ? map[s] : null);
  const of = {}, own = {}, parked = {};
  for (const g of groups(reg)) {
    g.members = uniq(g.members.map(to).filter((s) => s != null));
    g.away = uniq(g.away.map(to).filter((s) => s != null));
    g.story.joined = uniq(g.story.joined.map(to).filter((s) => s != null));
    for (const s of g.members) of[s] = g.id;
  }
  for (const g of groups(reg)) if (!g.members.length) dropGroup(reg, g.id);
  for (const k of Object.keys(reg.own)) { const n = to(Number(k)); if (n != null) own[n] = reg.own[k]; }
  for (const k of Object.keys(reg.parked)) { const n = to(Number(k)); if (n != null) parked[n] = reg.parked[k]; }
  reg.invites = reg.invites.map((i) => ({ ...i, from: to(i.from), to: to(i.to) })).filter((i) => i.from != null && i.to != null && reg.groups[i.group]);
  reg.of = of; reg.own = own; reg.parked = parked;
  if (to(reg.hub) != null) reg.hub = to(reg.hub);
  touch(reg);
  return reg;
}

// ---- over de draad en in de momentopname
// Klein en begrensd (hoogstens 8 groepen van 16): past in één betrouwbaar bericht (MAX_JSON 2048) en in de herstelmomentopname.
export function snapshot(reg) {
  if (!reg) return null;
  return {
    v: SG_VERSION, rev: reg.rev | 0, hub: reg.hub | 0, seq: reg.seq | 0, runSeq: reg.runSeq | 0,
    g: groups(reg).map((g) => ({
      id: g.id, m: g.members.slice(), a: g.away.slice(), l: g.label,
      s: [g.story.step, g.story.mission, g.story.label, g.story.run, Math.round(g.story.since * 10) / 10, g.story.joined.slice()],
      sc: g.scene ? [g.scene.id, g.scene.kind, Math.round(g.scene.since * 10) / 10] : null,
      k: g.clock ? [Math.round(g.clock.offset * 100) / 100] : null,
      au: g.auto || null,
    })),
    o: Object.keys(reg.own).map((k) => [Number(k), reg.own[k].step, reg.own[k].mission, reg.own[k].label]),
    p: Object.keys(reg.parked).map((k) => [Number(k), reg.parked[k].step, reg.parked[k].mission, reg.parked[k].label]),
  };
}
// Leest een momentopname of bericht; null bij elke fout of een onbekende versie (de ontvanger vertrouwt niets). Een oudere versie zonder groepen geeft null.
export function restore(snap) {
  if (!snap || typeof snap !== 'object' || snap.v !== SG_VERSION || !Array.isArray(snap.g)) return null;
  const reg = createRegistry();
  reg.rev = Math.max(0, Math.floor(Number(snap.rev) || 0)); reg.hub = isSlot(snap.hub) ? snap.hub : 0;
  reg.seq = Math.max(0, Math.floor(Number(snap.seq) || 0)); reg.runSeq = Math.max(0, Math.floor(Number(snap.runSeq) || 0));
  for (const x of snap.g.slice(0, MAX_GROUPS)) {
    if (!x || typeof x.id !== 'string' || !Array.isArray(x.m) || !Array.isArray(x.s)) return null;
    const id = text(x.id, 12);
    if (!id || reg.groups[id]) return null;
    const members = uniq(x.m).slice(0, MAX_MEMBERS);
    if (!members.length || members.some((s) => reg.of[s] != null)) return null;
    const [step, mission, label, run, since, joined] = x.s;
    const g = {
      id, members, label: text(x.l, LABEL_MAX), away: uniq(x.a).filter((s) => members.includes(s)),
      story: { step: Math.max(0, Math.floor(Number(step) || 0)), mission: mission ? text(String(mission), MISSION_MAX) : null, label: text(label, LABEL_MAX), run: text(String(run || ''), 12), since: Number.isFinite(since) ? since : 0, joined: uniq(joined).filter((s) => members.includes(s)) },
      scene: Array.isArray(x.sc) && Number.isFinite(x.sc[0]) ? { id: x.sc[0], kind: text(String(x.sc[1]), 12), since: Number.isFinite(x.sc[2]) ? x.sc[2] : 0 } : null,
      clock: Array.isArray(x.k) && Number.isFinite(x.k[0]) ? { offset: x.k[0] } : null,
      auto: typeof x.au === 'string' ? text(x.au, 12) : null,
    };
    reg.groups[id] = g; reg.order.push(id);
    for (const s of members) reg.of[s] = id;
  }
  for (const r of Array.isArray(snap.o) ? snap.o.slice(0, 64) : []) if (Array.isArray(r) && isSlot(r[0])) reg.own[r[0]] = { step: Math.max(0, Math.floor(Number(r[1]) || 0)), mission: r[2] ? text(String(r[2]), MISSION_MAX) : null, label: text(r[3], LABEL_MAX) };
  for (const r of Array.isArray(snap.p) ? snap.p.slice(0, 64) : []) if (Array.isArray(r) && isSlot(r[0])) reg.parked[r[0]] = { step: Math.max(0, Math.floor(Number(r[1]) || 0)), mission: r[2] ? text(String(r[2]), MISSION_MAX) : null, label: text(r[3], LABEL_MAX) };
  return reg;
}
// Het bericht aan de spelers: elke speler krijgt het hele register (klein), zodat elke speler het kan overnemen. Ouder of gelijk register (rev) wordt genegeerd.
export const registryEvent = (reg) => ({ k: 'vgroepen', ...snapshot(reg) });
export function readRegistryEvent(b, current = null) {
  if (!b || b.k !== 'vgroepen') return current;
  const next = restore(b);
  if (!next) return current;
  if (current && next.rev <= current.rev) return current;
  return next;
}
export const snapshotBytes = (reg) => JSON.stringify(snapshot(reg) || {}).length;

// ---- koppeling met de bestaande opdrachtgroepen (#452, coopmissie.js): wie samen een opdracht speelt, zit in dezelfde story group
// missionGroups: [{ id, label, index, deelnemers: [slot], leider }]. De opdrachtgroep is de bron van wie meespeelt; het register volgt.
// - Wie samen een opdracht speelt komt in één groep (samengevoegd).
// - Wie in die groep zit maar niet meedoet (een kijker die N zei) blijft erin, zoals voorheen: de scènes gaan nog naar iedereen. Alleen als een tweede
//   opdracht tegelijk loopt met leden van dezelfde groep, wordt de eerste groep losgemaakt (auto): twee opdrachten tegelijk zijn twee verhalen.
// - Een losgemaakte groep zonder opdracht en zonder scène keert terug naar waar ze vandaan kwam (tenzij iemand bewust van groep wisselde).
export function followMissionGroups(reg, missionGroups, nu = 0) {
  if (!reg) return;
  const lijst = (missionGroups || []).map((mg) => ({ mg, ds: uniq(mg.deelnemers).filter((s) => groupOf(reg, s)) })).filter((x) => x.ds.length);
  for (const { mg, ds } of lijst) {
    const gids = new Set(ds.map((s) => groupIdOf(reg, s)));
    let target = reg.groups[groupIdOf(reg, mg.leider != null && ds.includes(mg.leider) ? mg.leider : ds[0])];
    for (const gid of gids) if (gid !== target.id && reg.groups[gid]) target = merge(reg, target.id, gid, nu).group || target;
    const rivals = lijst.some((o) => o.mg !== mg && o.mg.id !== mg.id && o.ds.some((s) => target.members.includes(s) && !ds.includes(s)));
    if (rivals && ds.length < target.members.length) {
      const sp = split(reg, target.id, ds, nu, { auto: true });
      if (sp.group) target = sp.group;
    }
    if (target.story.mission !== mg.id) setStory(reg, target.id, { mission: mg.id, label: mg.label || '', step: Number.isInteger(mg.index) ? mg.index : undefined }, nu);
  }
  // een opdracht die niet meer loopt: de stap eindigt hier zonder beloning (de uitbetaling loopt via de beloningslaag van de host, finishStep geeft de lijst)
  // Na een hostwissel is de lijst van opdrachtgroepen even leeg (de nieuwe host zet ze terug): een opdracht die deze host nog nooit zag of die pas kort geleden
  // begon, blijft staan; ze vervalt pas als ze hier eerst liep en nu weg is, of als ze na MISSION_GRACE_S nog steeds niet terugkwam.
  const live = new Set(lijst.map((x) => x.mg.id));
  const seen = reg.seen || (reg.seen = new Set());
  if (reg.t0 == null) reg.t0 = nu;
  for (const id of live) seen.add(id);
  const ended = [];
  for (const g of groups(reg)) if (g.story.mission && !live.has(g.story.mission) && (seen.has(g.story.mission) || nu - reg.t0 > MISSION_GRACE_S)) { const r = failStep(reg, g.id, nu); if (r) ended.push(r.run); }
  for (const g of groups(reg)) {
    if (g.auto && !g.story.mission && !g.scene && reg.groups[g.auto] && g.id !== g.auto) merge(reg, g.auto, g.id, nu);
    else if (g.auto && !reg.groups[g.auto]) g.auto = null;
  }
  return ended;
}
