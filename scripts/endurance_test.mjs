// Het oordeel van de duurtest (scripts/release/endurance.mjs), op verzonnen metingen.
//   node scripts/endurance_test.mjs
import assert from 'node:assert/strict';
import { judge, parseCsv, games, gameArguments, LIMITS } from './release/endurance.mjs';

const columns = ['kind', 'seconds', ...Object.keys(LIMITS)];
const gcColumns = [...columns, 'gcPauseMs', 'gcMaxMs'];
const csv = (managed, end = true) =>
  [
    gcColumns.join(','),
    ...managed.map((m, i) =>
      gcColumns
        .map((c) => (c === 'kind' ? 'rest' : c === 'seconds' ? i * 400 : c === 'managedMb' ? m : c.startsWith('gc') ? 0 : 100))
        .join(','),
    ),
    ...(end ? ['end,3600'] : []),
  ].join('\n');

const steady = judge(parseCsv(csv([50, 400, 410, 405, 400, 415, 400, 405])), 3600);
assert.deepEqual(steady.problems, [], 'vlak geheugen, de eerste ronde telt niet');
assert.ok(steady.judged);
assert.match(judge(parseCsv(csv([400, 400, 400, 450, 500, 550, 600, 650])), 3600).problems.join(), /managedMb groeit/);
assert.match(judge(parseCsv(csv([400, 400, 400, 400, 400, 400, 400], false)), 3600).problems.join(), /niet afgemaakt/);
assert.match(judge(parseCsv(csv([400, 400])), 3600).problems.join(), /te weinig rustmetingen/);
assert.deepEqual(judge(parseCsv(csv([400, 400])), 300).problems, [], 'een korte rooktest oordeelt niet over groei');

// GC-pieken en samen spelen
const extra = [...columns, 'gcPauseMs', 'gcMaxMs', 'players'];
const samen = (rows) =>
  [
    extra.join(','),
    ...rows.map((r, i) =>
      extra.map((c) => (c === 'kind' ? 'rest' : c === 'seconds' ? i * 400 : (r[c] ?? (c === 'players' ? 2 : 100)))).join(','),
    ),
    'end,3600',
  ].join('\n');
const quiet = Array.from({ length: 9 }, (_, i) => ({ gcMaxMs: i ? 20 : 400, gcPauseMs: i * 1000 }));
const two = (rows) => judge(parseCsv(samen(rows)), 3600, LIMITS, { players: 2 }).problems.join();
assert.equal(two(quiet), '', 'de piek van de opwarmronde telt niet');
assert.match(two(quiet.map((r, i) => (i === 5 ? { ...r, gcMaxMs: 180 } : r))), /GC-piek van 180 ms/);
assert.match(two(quiet.map((r, i) => ({ ...r, gcPauseMs: i * 20000 }))), /van de tijd/);
assert.match(two(quiet.map((r, i) => (i === 4 ? { ...r, players: 1 } : r))), /niet steeds 2 spelers/);
assert.match(
  judge(parseCsv(['kind,seconds', 'rest,1', 'end,3600'].join('\n')), 300, {}).problems.join(),
  /geen GC-meting/,
);

// elk spel een eigen map, alleen loopback
assert.deepEqual(games(1), ['']);
assert.deepEqual(games(3), ['gastheer', 'gast1', 'gast2']);
const options = { out: 'u', world: 'w', seconds: 60, players: 2, port: 31000, code: 'geen-code' };
assert.ok(gameArguments('gastheer', options).includes('--bind=127.0.0.1'));
assert.ok(gameArguments('gast1', options).includes('--address=127.0.0.1:31000'));
assert.ok(!gameArguments('', { ...options, players: 1 }).includes('--qa-state'));
