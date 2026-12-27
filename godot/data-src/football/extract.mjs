// Regenerates clubs.json and the club names in text/football.nl.json from the JavaScript game (node, from anywhere).
import { writeFileSync, readFileSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const js = (m) => import(new URL(`../../../game/js/${m}.js`, here));
const [clubs, rules, players, parks, rank, beats] = await Promise.all(['voetbalclubs', 'voetbalrules', 'voetbalplayers', 'voetbalparken', 'footballrank', 'voetbalbeats'].map(js));

// keep the keys that only live in the text file itself
const existing = JSON.parse(readFileSync(new URL('../../text/football.nl.json', here), 'utf8'));
const texts = { ...existing, ...JSON.parse(readFileSync(new URL('text.base.nl.json', here), 'utf8')) };
// the Talentenklasse: the eight fixed local clubs round the city, the story village club first
const local = parks.fallbackIndex().clubs.map((c) => ({ ...c, division: 'talent' }));
const all = [...clubs.CLUBS, ...local, ...clubs.EUROPE_CLUBS];
for (const c of all) texts[`football.club.${c.id}`] = c.naam;
for (const [id, t] of Object.entries(players.TALENTS)) texts[`football.talent.${id}`] = t.naam;

const formations = {};
for (const [format, size] of [
  ['klein', 5],
  ['groot', 11],
]) {
  rules.zetFormaat(format);
  formations[size] = rules.formationList(format).map((s) => ({ role: s.rol, u: s.u, d: s.d }));
}
// the story beats and the moments of each rank; {wie} is who speaks, the partner of the career player
for (const b of beats.BEATS) for (const who of ['anita', 'tammo']) texts[`football.beat.${b.id}.${who === 'anita' ? 'tessa' : 'tammo'}`] = `${b[who].wie}: ${b[who].tekst}`;
for (const r of rank.RANK_SCENES) r.regels.forEach(([wie, tekst], i) => { texts[`football.rank.${r.rang}.${i}`] = `${wie === 'Anita' ? 'Tessa' : wie}: ${tekst}`; });
writeFileSync(
  new URL('clubs.json', here),
  JSON.stringify({
    clubs: all.map((c) => ({
      id: c.id,
      division: c.division,
      strength: c.sterkte,
      budget: c.budget,
      shirt: c.shirt,
      shorts: c.broek,
      keeper: c.keeper,
      pattern: c.patroon,
      accent: c.accent,
    })),
    rankLines: Object.fromEntries(rank.RANK_SCENES.map((r) => [r.rang, r.regels.length])),
    formations,
    firstNames: players.NAME_POOL.first,
    lastNames: players.NAME_POOL.last,
  }) + '\n',
);
writeFileSync(new URL('../../text/football.nl.json', here), JSON.stringify(texts, null, 2) + '\n');
console.log(all.length, 'clubs');
