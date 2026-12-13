// #1641: een verzameling die je bewegen beter maakt: adem en een tikje loopsnelheid, per trede van vier beloningen.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { bewegingsBonus, bewegingsTekst, BEWEGING_TREDEN_MAX, earnedRewards, REWARDS } from '../game/js/collectrewards.js';
import { getBewegingsBonus, setBewegingsBonus } from '../game/js/bewegingsbonus.js';

assert.deepEqual(bewegingsBonus({}), { trede: 0, adem: 1, loop: 1 }, 'niets gevonden: niets verandert');
assert.equal(bewegingsTekst(bewegingsBonus({})), '');
const veel = { geheimen: new Set(['kamer', 'ufo', 'peerd', 'jelle', 'automaat', 'bankje', 'eendjes', 'fiets']), eierballen: 30, eierbalwijken: 8, dorpseierballen: 8, streekverzamel: 24, streekgeheimen: 8, wereldeinden: 12, herkenningspunten: 300, gebieden: 30 };
const b = bewegingsBonus(veel);
assert.equal(b.trede, BEWEGING_TREDEN_MAX, 'alles gevonden: de hoogste trede');
assert.equal(b.adem, 0.75); assert.equal(b.loop, 1.05);
assert.equal(earnedRewards(veel).length, REWARDS.length);
const mid = bewegingsBonus({ geheimen: new Set(['kamer', 'ufo', 'peerd', 'jelle']), eierballen: 0 });
assert.equal(mid.trede, 1); assert.ok(mid.adem < 1 && mid.loop > 1);
assert.match(bewegingsTekst(mid), /trede 1 van 5/);
assert.ok(bewegingsBonus(veel).loop <= 1.05 && bewegingsBonus(veel).adem >= 0.75, 'klein: geen voordeel dat een missie breekt');

setBewegingsBonus(b); assert.equal(getBewegingsBonus().loop, 1.05);
setBewegingsBonus({ adem: NaN }); assert.deepEqual(getBewegingsBonus(), { trede: 0, adem: 1, loop: 1 }, 'rommel geeft de neutrale bonus');

const src = (f) => fs.readFileSync(new URL(`../game/js/${f}.js`, import.meta.url), 'utf8');
assert.match(src('player'), /RUN_SPEED \* getBewegingsBonus\(\)\.loop/, 'rennen volgt de bonus');
assert.match(src('player'), /getBewegingsBonus\(\)\.adem/, 'zwemadem volgt de bonus');
assert.match(src('collectrewardslive'), /setBewegingsBonus\(bb\)/, 'de telling zet de bonus');
console.log('bewegingsbonus_test OK');
