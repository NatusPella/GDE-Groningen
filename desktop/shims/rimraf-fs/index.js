'use strict';
// Stand-in for rimraf 2.x, only for `temp` (via electron-winstaller, see the
// overrides in desktop/package.json). rimraf 2 and 3 pull in glob 7, which has
// open advisories and no patched 7.x; rimraf 4+ dropped the callback API that
// temp uses. temp only calls rimraf(path, opts, cb) and rimraf.sync(path, opts)
// with literal paths, so fs.rm covers it. maxBusyTries maps to maxRetries.
const fs = require('fs');

function rmOptions(opts) {
  const tries = opts && Number.isFinite(opts.maxBusyTries) ? opts.maxBusyTries : 3;
  return { recursive: true, force: true, maxRetries: tries, retryDelay: 100 };
}

function rimraf(p, opts, cb) {
  if (typeof opts === 'function') { cb = opts; opts = {}; }
  if (typeof cb !== 'function') throw new TypeError('rimraf: callback function required');
  fs.rm(p, rmOptions(opts), (err) => cb(err || null));
}

rimraf.sync = function rimrafSync(p, opts) {
  fs.rmSync(p, rmOptions(opts));
};

module.exports = rimraf;
