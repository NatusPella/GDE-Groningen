// Takes the unlock gate over from the JavaScript game (game/js/unlockgate.js, unlockrule.js, loopbaan.js):
// which story step opens which world, and which activity and side job belongs to which world.
//   node godot/data-src/progress/unlock.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gateWorlds } from '../../../game/js/unlockgate.js';
import { ACTIVITY_WORLD } from '../../../game/js/unlockrule.js';
import { vakVanBaan } from '../../../game/js/loopbaan.js';
import { STEPS, PARTS } from '../../../game/js/storyarc.js';

const here = new URL('.', import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, here), 'utf8'));
const order = new Map();
for (const file of readdirSync(new URL('../story/', here)).filter((f) => /^act\d+\.json$/.test(f)))
  for (const s of read(`../story/${file}`).steps) order.set(s.id, s.order);

const parts = Object.keys(PARTS);
// a step the port does not have: the next one it does have
const known = (id) => {
  for (let i = STEPS.findIndex((s) => s.id === id); i >= 0 && i < STEPS.length; i++)
    if (order.has(STEPS[i].id)) return STEPS[i].id;
  throw new Error(`no step from ${id} on`);
};
const firstOfPart = (part) => STEPS.find((s) => parts.indexOf(s.part) >= parts.indexOf(part)).id;

const text = {};
const worlds = gateWorlds().map((w) => {
  text[`unlock.${w.id}`] = w.hint || `Vraag het ${w.by}.`;
  return { id: w.id, step: known(w.atStep || firstOfPart(w.part)) };
});
const jobIds = new Set();
for (const j of read('../sidejobs/jobs.json').jobs ?? read('../sidejobs/jobs.json')) jobIds.add(j.id);
for (const j of read('../economy/jobs.json').jobs ?? read('../economy/jobs.json')) jobIds.add(j.id);
const jobs = {};
for (const id of [...jobIds].sort()) if (worlds.some((w) => w.id === vakVanBaan(id))) jobs[id] = vakVanBaan(id);

// the vehicles that wait for a story step (game/js/shops.js VEHICLE_UNLOCKS; that file needs a browser)
const vehicles = { pinautomaat: 'M02', vetgekaapt: 'M07', fatbike: 'M08', ringweg: 'M23', ontzet: 'M26' };
writeFileSync(
  new URL('unlock.json', here),
  `${JSON.stringify({ worlds, activities: ACTIVITY_WORLD, jobs, vehicles }, null, 1)}\n`,
);
writeFileSync(new URL('../../text/unlock.nl.json', here), `${JSON.stringify(text, null, 1)}\n`);
