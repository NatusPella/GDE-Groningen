// Regenerates commentary.json (priority and follow-up chance per moment) and text/football.commentary.nl.json
// from the JavaScript game: node godot/data-src/football/commentary.mjs
import { writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const { COMMENTATOREN, KINDS, COMMENTAAR } = await import(new URL('../../../game/js/voetbalcommentaardata.js', here));

const texts = { 'football.commentator.h': COMMENTATOREN.h.naam, 'football.commentator.r': COMMENTATOREN.r.naam };
const kinds = {};
for (const [id, k] of Object.entries(KINDS)) {
  const pool = COMMENTAAR[id] || { h: [], r: [] };
  kinds[id] = { prio: k.prio, chance: k.kans, h: (pool.h || []).length, r: (pool.r || []).length };
  // placeholders in the port are numbered: {0} player, {1} own team, {2} other team, {3} score, {4} round, {5} rounds, {6} division, {7} sponsor
  const names = ['speler', 'team', 'ander', 'stand', 'ronde', 'rondes', 'divisie', 'sponsor'];
  for (const who of ['h', 'r'])
    (pool[who] || []).forEach((t, i) => {
      texts[`football.commentary.${id}.${who}.${i}`] = t.replace(/\{([a-z]+)\}/g, (m, n) =>
        names.includes(n) ? `{${names.indexOf(n)}}` : m,
      );
    });
}
writeFileSync(new URL('commentary.json', here), JSON.stringify(kinds) + '\n');
writeFileSync(new URL('../../text/football.commentary.nl.json', here), JSON.stringify(texts, null, 2) + '\n');
console.log(Object.keys(kinds).length, 'moments,', Object.keys(texts).length - 2, 'lines');
