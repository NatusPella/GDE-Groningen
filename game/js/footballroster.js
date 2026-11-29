// Wie is wie op het veld (29-11, "Voetbal mag wel visueel veel beter"): puur, geen DOM en geen THREE (scripts/footballroster_test.mjs).
// De eigenaar zag Tammo en Tessa niet spelen. Daarom staan beide hoofdpersonen altijd in de opstelling van team 0: de speler bestuurt zijn eigen personage, de ander speelt als
// teamgenoot mee (de computer bestuurt hem), elk met het eigen gezicht en kapsel en het eigen rugnummer. Verder: unieke rugnummers per team, kapselvariatie en tenuekleuren die
// op het veld uit elkaar te houden zijn (twee teams, keepers en scheidsrechter).
// Samen spelen: de rol van elke speler volgt alleen uit sim.mensen (slot, char, team) en de volgorde van sim.spelers; host en gasten rekenen dus hetzelfde uit en zien dezelfde teams.
import { colorDistance } from './voetbalworld.js';

export const PROTAGONISTS = ['tammo', 'anita'];
export const PROTAGONIST_NAMES = { tammo: 'Tammo', anita: 'Tessa' };
export const isProtagonist = (c) => c === 'tammo' || c === 'anita';
export const otherProtagonist = (c) => (c === 'anita' ? 'tammo' : 'anita');
export const MIN_KIT_DISTANCE = 90;     // kleurafstand (RGB) waaronder twee tenues op het veld op elkaar lijken (zelfde drempel als awayKit)
export const REFEREE_KIT = Object.freeze({ shirt: 0x111111, broek: 0x111111, kousen: 0x111111 });
export const ASSISTANT_KIT = Object.freeze({ shirt: 0xf2d21b, broek: 0x111111 });

// De kapsels voor figuranten (modulaire mens kent deze namen): mannen en vrouwen krijgen een eigen lijst, het zaad kiest.
export const HAIR_MALE = ['short', 'buzz', 'curly', 'afro', 'bald', 'long', 'ponytail', 'bun'];
export const HAIR_FEMALE = ['ponytail', 'long', 'bun', 'bob', 'curly', 'short', 'afro', 'braid'];
export const HAIR_COLORS = [0x1b1716, 0x3b2a1e, 0x6b4a2b, 0xa47c3c, 0xc9a24b, 0x7a3b1f, 0x4a4a4a];
const SKINS = [0xe8c4a0, 0xd9b48f, 0xc08f6a, 0x9c6b48, 0x7a4e33, 0xf0d2b6];
const hash = (a, b = 0) => { let h = (Math.imul(a | 0, 2654435761) ^ Math.imul((b | 0) + 0x9e3779b9, 40503)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; return h >>> 0; };
export const hairFor = (seed, female) => { const l = female ? HAIR_FEMALE : HAIR_MALE; return l[hash(seed, 1) % l.length]; };
export const hairColorFor = (seed) => HAIR_COLORS[hash(seed, 2) % HAIR_COLORS.length];
export const skinFor = (seed) => SKINS[hash(seed, 3) % SKINS.length];

// --- tenuekleuren ------------------------------------------------------------------------------------------------------------

const WHITE = 0xf2f2f2, BLACK = 0x161616;
const shirtOf = (t) => (t && t.shirt != null ? t.shirt : 0x888888);
// Kies voor de uitploeg een shirt dat ver genoeg van de thuisploeg ligt: de eerste kandidaat die ver genoeg is, anders de verste.
export function pickAwayShirt(home, away) {
  const h = shirtOf(home);
  const cands = [shirtOf(away), away && away.keeperShirt, away && away.broek, away && away.accent, WHITE, BLACK, 0xf4c430].filter((c) => c != null);
  for (const c of cands) if (colorDistance(h, c) >= MIN_KIT_DISTANCE) return c;
  return cands.reduce((best, c) => (colorDistance(h, c) > colorDistance(h, best) ? c : best), cands[0]);
}
// De keepershirts wijken af van beide teams, van elkaar en van de scheidsrechter: uit het eigen keepershirt of een palet van opvallende kleuren.
const KEEPER_PALETTE = [0xf0c020, 0x2fbf6a, 0xe8523a, 0xd23fb0, 0x35b6e8, 0xff8a1f];
export function pickKeeperShirts(teams, referee = REFEREE_KIT.shirt) {
  const used = [shirtOf(teams[0]), shirtOf(teams[1]), referee];
  const out = [];
  const minTo = (c) => Math.min(...used.map((u) => colorDistance(c, u)));
  for (let t = 0; t < 2; t++) {
    const want = teams[t] && (teams[t].keeperShirt != null ? teams[t].keeperShirt : teams[t].keeper);
    const cands = (want != null ? [want] : []).concat(KEEPER_PALETTE);
    let pick = cands.find((c) => minTo(c) >= MIN_KIT_DISTANCE);
    if (pick == null) pick = cands.reduce((b, c) => (minTo(c) > minTo(b) ? c : b), cands[0]);
    out.push(pick); used.push(pick);
  }
  return out;
}
// De scheidsrechter draagt zwart, tenzij een team dat ook draagt: dan een felle kleur die van beide teams afwijkt.
const REFEREE_COLORS = [0x111111, 0xf4e11b, 0xff7a1a, 0x2fd0e0, 0xe83e8c];
export function pickReferee(shirts) {
  const minTo = (c) => Math.min(...shirts.map((u) => colorDistance(c, u)));
  return REFEREE_COLORS.find((c) => minTo(c) >= MIN_KIT_DISTANCE) ?? REFEREE_COLORS.reduce((b, c) => (minTo(c) > minTo(b) ? c : b), REFEREE_COLORS[0]);
}
// Het kleurplan van een wedstrijd: { shirts: [thuis, uit], keepers: [thuis, uit], referee }.
export function kitPlan(home, away) {
  const shirts = [shirtOf(home), pickAwayShirt(home, away)];
  const referee = pickReferee(shirts);
  const keepers = pickKeeperShirts([{ ...home, shirt: shirts[0] }, { ...away, shirt: shirts[1] }], referee);
  return { shirts, keepers, referee };
}
// De kleinste kleurafstand tussen alles wat tegelijk te zien is (de test eist minstens MIN_KIT_DISTANCE).
export function planDistances(plan) {
  const all = [...plan.shirts, ...plan.keepers, plan.referee];
  let min = Infinity;
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) min = Math.min(min, colorDistance(all[i], all[j]));
  return min;
}

// --- rugnummers --------------------------------------------------------------------------------------------------------------

// Unieke rugnummers per team: de keeper 1, vaste nummers (de hoofdpersonen: hun eigen keuze) blijven, de rest krijgt het eerstvolgende vrije nummer.
// players: [{ i, rol }] van één team; fixed: { [i]: nummer }. Geeft een array op index i.
export function assignNumbers(players, fixed = {}) {
  const taken = new Set();
  const out = [];
  for (const p of players) if (fixed[p.i] >= 1 && fixed[p.i] <= 99 && !taken.has(fixed[p.i] | 0)) { out[p.i] = fixed[p.i] | 0; taken.add(out[p.i]); }
  const keeper = players.find((p) => p.rol === 'keeper' && out[p.i] == null);
  if (keeper) { let k = 1; while (taken.has(k)) k++; out[keeper.i] = k; taken.add(k); }
  let next = 2;
  for (const p of players) {
    if (out[p.i] != null) continue;
    while (taken.has(next)) next++;
    out[p.i] = next; taken.add(next);
  }
  return out;
}

// --- de opstelling -----------------------------------------------------------------------------------------------------------

const ROLE_PREF = { aanvaller: 0, middenvelder: 1, verdediger: 2, keeper: 9 };
// Wie speelt de ander als teamgenoot: in een carrière de speler die de naam draagt, anders de eerste computerspeler van het team (aanvaller eerst), nooit de keeper.
export function partnerIndex(sim, team, char, taken = new Set()) {
  const naam = PROTAGONIST_NAMES[char];
  const mine = sim.spelers.filter((p) => p.team === team && p.rol !== 'keeper' && !taken.has(p.id));
  const free = mine.filter((p) => !sim.mensen.some((m) => m.ctl === p.id));
  const named = free.find((p) => p.naam === naam);
  if (named) return named.id;
  const pool = free.length ? free : mine;
  if (!pool.length) return -1;
  return pool.slice().sort((a, b) => (ROLE_PREF[a.rol] ?? 5) - (ROLE_PREF[b.rol] ?? 5) || b.i - a.i)[0].id;
}

// Eén rij per sim.spelers[i]: { id, team, rol, kind: 'mens' | 'partner' | 'keeper' | 'veld', char (of null), female, number, hairStyle, hair, skin, seed, name }.
// opts: { mijnTeam, numbers: { tammo, anita } (hun rugnummers), vrouwen: Set namen }.
export function buildRoster(sim, { mijnTeam = 0, numbers = {}, vrouwen = new Set() } = {}) {
  const rows = sim.spelers.map((p) => ({ id: p.id, team: p.team, rol: p.rol, kind: p.rol === 'keeper' ? 'keeper' : 'veld', char: null, female: vrouwen.has(p.naam), number: 0, seed: 9811 + p.id * 13, name: p.naam }));
  const taken = new Set();
  // 1. de mensen spelen hun eigen personage
  for (const m of sim.mensen) {
    const r = rows[m.ctl];
    if (!r || !isProtagonist(m.char) || r.char) continue;
    r.kind = 'mens'; r.char = m.char; r.female = m.char === 'anita'; r.name = PROTAGONIST_NAMES[m.char]; taken.add(r.id);
  }
  // 2. de hoofdpersonen die niemand speelt, spelen als computerteamgenoot in het team van de speler
  const present = new Set(rows.filter((r) => r.char).map((r) => r.char));
  const own = sim.mensen.find((m) => isProtagonist(m.char) && m.team === mijnTeam) || sim.mensen.find((m) => isProtagonist(m.char));
  const team = own ? own.team : mijnTeam;
  for (const c of PROTAGONISTS) {
    if (present.has(c)) continue;
    const i = partnerIndex(sim, team, c, taken);
    if (i < 0 || rows[i].char) continue;
    const r = rows[i];
    r.kind = 'partner'; r.char = c; r.female = c === 'anita'; r.name = PROTAGONIST_NAMES[c]; taken.add(i); present.add(c);
  }
  // 3. rugnummers: unieke nummers per team, de hoofdpersonen houden hun eigen nummer
  for (let t = 0; t < 2; t++) {
    const players = sim.spelers.filter((p) => p.team === t);
    const fixed = {};
    for (const p of players) { const r = rows[p.id]; if (r.char && numbers[r.char] >= 1 && p.rol !== 'keeper') fixed[p.i] = numbers[r.char]; }
    const nums = assignNumbers(players, fixed);
    for (const p of players) rows[p.id].number = nums[p.i];
  }
  // 4. kapsel en huid voor de figuranten (de hoofdpersonen komen uit hun eigen uiterlijk)
  for (const r of rows) {
    if (r.char) continue;
    r.hairStyle = hairFor(r.seed, r.female); r.hair = hairColorFor(r.seed); r.skin = skinFor(r.seed);
  }
  return rows;
}

// De controle van de eigenaar: staan Tammo en Tessa allebei in de opstelling (in team `team`), elk op een eigen speler?
export function protagonistsPresent(rows, team = null) {
  const out = {};
  for (const c of PROTAGONISTS) { const r = rows.find((x) => x.char === c && (team == null || x.team === team)); out[c] = r ? r.id : -1; }
  return out;
}

// De scheidsrechter en twee assistenten: vaste plekken (assistent langs de zijlijn op de helft van het veld, de scheidsrechter volgt de bal op afstand).
export function officialsStart(P) {
  return [
    { rol: 'scheids', x: 0, y: 0, kit: REFEREE_KIT },
    { rol: 'assistent', x: P.B / 2 + 1.1, y: -P.L / 4, kit: ASSISTANT_KIT },
    { rol: 'assistent', x: P.B / 2 + 1.1, y: P.L / 4, kit: ASSISTANT_KIT },
  ];
}
// De scheidsrechter loopt op afstand mee met de bal, niet in de weg: een zachte volger, geklemd binnen de lijnen. Wijzigt ref (x, y, speed, face).
export function refereeStep(ref, ball, P, dt, vmax = 5.2) {
  const tx = Math.max(-P.B / 2 + 1, Math.min(P.B / 2 - 1, ball.x * 0.6 + (ball.x >= 0 ? -3 : 3))), ty = Math.max(-P.L / 2 + 2, Math.min(P.L / 2 - 2, ball.y * 0.85 - 2));
  const dx = tx - ref.x, dy = ty - ref.y, d = Math.hypot(dx, dy);
  ref.face = Math.atan2(ball.y - ref.y, ball.x - ref.x);
  if (d < 0.25) { ref.speed = 0; return ref; }
  const v = Math.min(vmax, d * 1.4), s = Math.min(d, v * dt);
  ref.x += dx / d * s; ref.y += dy / d * s; ref.speed = dt > 0 ? s / dt : 0;
  return ref;
}
