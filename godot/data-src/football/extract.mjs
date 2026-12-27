// Regenerates clubs.json and the club names in text/football.nl.json from the JavaScript game (node, from anywhere).
import { writeFileSync, readFileSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const js = (m) => import(new URL(`../../../game/js/${m}.js`, here));
const [clubs, rules, players] = await Promise.all(['voetbalclubs', 'voetbalrules', 'voetbalplayers'].map(js));

const texts = JSON.parse(readFileSync(new URL('text.base.nl.json', here), 'utf8'));
const all = [...clubs.CLUBS, ...clubs.EUROPE_CLUBS];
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
    formations,
    firstNames: players.NAME_POOL.first,
    lastNames: players.NAME_POOL.last,
  }) + '\n',
);
writeFileSync(new URL('../../text/football.nl.json', here), JSON.stringify(texts, null, 2) + '\n');
console.log(all.length, 'clubs');
