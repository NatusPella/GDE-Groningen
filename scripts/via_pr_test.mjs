// The release scripts put their commits on main through a pull request, never by pushing main.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { viaPr } from './release/via_pr.mjs';

const fake = ({ vooruit = '1', mislukt = 0, tak = 'main' } = {}) => {
  const log = [];
  let fouten = mislukt;
  const run = (cmd, args) => {
    log.push(args.join(' '));
    if (args[0] === 'rev-list') return vooruit;
    if (args[0] === 'rev-parse') return tak;
    if (args[1] === 'merge' && args[0] === 'pr' && fouten-- > 0) throw new Error('nog niet samenvoegbaar');
    return '';
  };
  return { log, run, wacht: () => {} };
};

const gewoon = fake();
assert.equal(viaPr('release-v1.2.3', 'Release v1.2.3', gewoon), true);
assert.ok(gewoon.log.includes('push -q --force origin HEAD:refs/heads/release-v1.2.3'));
assert.ok(gewoon.log.some((l) => l.startsWith('pr create') && l.includes('--base main')));
assert.ok(gewoon.log.some((l) => l.startsWith('pr merge') && l.includes('--merge')));
assert.ok(!gewoon.log.some((l) => /HEAD:main/.test(l)));
assert.ok(
  gewoon.log.findIndex((l) => l.startsWith('pr checks')) < gewoon.log.findIndex((l) => l.startsWith('pr merge')),
  'eerst groene checks, dan mergen',
);
assert.ok(gewoon.log.includes('merge -q --ff-only origin/main'));

const niets = fake({ vooruit: '0' });
assert.equal(viaPr('x', 'x', niets), false);
assert.ok(!niets.log.some((l) => l.startsWith('push') || l.startsWith('pr ')));

const traag = fake({ mislukt: 2 });
assert.equal(viaPr('x', 'x', traag), true);
assert.equal(traag.log.filter((l) => l.startsWith('pr merge')).length, 3);
assert.throws(() => viaPr('x', 'x', fake({ mislukt: 20 })), /samenvoegbaar/);

const rel = fs.readFileSync(new URL('../desktop/release.sh', import.meta.url), 'utf8');
assert.match(rel, /release\/via_pr\.mjs/);
assert.doesNotMatch(rel, /^git push -q$/m);
console.log('via_pr_test: ok');
