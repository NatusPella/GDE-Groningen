// #1644: de Opus-stagestap: bitrates, overslaan zonder ffmpeg, en met ffmpeg kleiner onder dezelfde naam zonder de bron te raken.
// node scripts/opusstep_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { opusBitrate, opusDieet, heeftOpus } from './lib/opusstep.mjs';

assert.equal(opusBitrate('voicelines/anita/a.mp3'), '32k');
assert.equal(opusBitrate('gmusic/a.mp3'), '96k');
assert.equal(opusBitrate('sfx/a.ogg'), '64k');
const zeg = [];
assert.equal(await opusDieet('.', { ffmpeg: 'geen-ffmpeg-hier', log: (t) => zeg.push(t) }), null);
assert.match(zeg[0], /geen ffmpeg/);
const lees = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
assert.match(lees('../desktop/build.mjs'), /GDE_AUDIO_OPUS === '1' && !RELATIVE\) await opusDieet\(path\.join\(OUT, 'audio'\)\)/, 'alleen in de gestagede desktopkopie');
assert.match(lees('../desktop/release.sh'), /GDE_AUDIO_OPUS="\$\{GDE_AUDIO_OPUS:-1\}"/);

if (!heeftOpus()) console.log('opusstep_test: ffmpeg met libopus ontbreekt, de omzetting zelf is niet getest');
else {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-opus-'));
  try {
    fs.mkdirSync(path.join(tmp, 'gmusic'));
    const f = path.join(tmp, 'gmusic', 'toon.mp3');
    assert.equal(spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=duration=3', '-b:a', '192k', f]).status, 0);
    const oud = fs.statSync(f).size;
    const r = await opusDieet(tmp, { log: () => {} });
    assert.equal(r.gedaan, 1);
    assert.ok(fs.statSync(f).size < oud);
    assert.equal(fs.readFileSync(f).subarray(0, 4).toString(), 'OggS', 'zelfde naam, Ogg-inhoud');
    assert.deepEqual(fs.readdirSync(path.join(tmp, 'gmusic')), ['toon.mp3']);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
console.log('opusstep_test: ok');
