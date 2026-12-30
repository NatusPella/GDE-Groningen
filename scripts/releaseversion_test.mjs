// The release scripts read versions the same way as the game does; skips once game/js is gone.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as own from './lib/releaseversion.mjs';

const game = new URL('../game/js/updatecheck.js', import.meta.url);
if (fs.existsSync(game)) {
  const theirs = await import(game.href);
  assert.equal(own.RELEASE_PREFIX, theirs.RELEASE_PREFIX);
  const versions = ['0.69.0', 'v0.69.1', '1.0.0-beta', 'dev', '', null, '1.2', '10000.0.0', ' v2.3.4 '];
  for (const a of versions) {
    assert.deepEqual(own.parseVersie(a), theirs.parseVersie(a), String(a));
    for (const b of versions) assert.equal(own.isNieuwer(a, b), theirs.isNieuwer(a, b), `${a} > ${b}`);
  }
}
assert.deepEqual(own.parseVersie('v1.2.3'), [1, 2, 3]);
assert.ok(own.isNieuwer('1.2.4', '1.2.3') && !own.isNieuwer('1.2.3', '1.2.3'));
console.log('releaseversion: ok');
