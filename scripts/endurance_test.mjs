// Het oordeel van de duurtest (scripts/release/endurance.mjs), op verzonnen metingen.
//   node scripts/endurance_test.mjs
import assert from 'node:assert/strict';
import { judge, parseCsv, LIMITS } from './release/endurance.mjs';

const columns = ['kind', 'seconds', ...Object.keys(LIMITS)];
const csv = (managed, end = true) =>
  [
    columns.join(','),
    ...managed.map((m, i) =>
      columns.map((c) => (c === 'kind' ? 'rest' : c === 'seconds' ? i : c === 'managedMb' ? m : 100)).join(','),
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
