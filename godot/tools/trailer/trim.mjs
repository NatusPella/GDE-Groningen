// Cuts a Movie Maker AVI (MJPEG + PCM, one video and one audio chunk per frame) down to the frames of the film,
// as written by --trailer-report. No ffmpeg. --stills=<dir> also saves a few of the frames as JPEG.
// Usage: node trim.mjs <raw.avi> <report.json> <out.avi> [--stills=<dir>]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [input, reportFile, output, ...rest] = process.argv.slice(2);
if (!output) throw new Error('usage: node trim.mjs raw.avi report.json out.avi [--stills=dir]');
const stills = rest.find((a) => a.startsWith('--stills='))?.slice(9);
const avi = readFileSync(input);
const report = JSON.parse(readFileSync(reportFile, 'utf8'));
const tag = (at) => avi.toString('latin1', at, at + 4);
if (tag(0) !== 'RIFF' || tag(8) !== 'AVI ') throw new Error('not an AVI');

let movi = -1,
  moviEnd = -1;
for (let at = 12; at + 8 <= avi.length; ) {
  const size = avi.readUInt32LE(at + 4);
  if (tag(at) === 'LIST' && tag(at + 8) === 'movi') {
    movi = at;
    moviEnd = at + 8 + size;
    break;
  }
  at += 8 + size + (size & 1);
}
if (movi < 0) throw new Error('no movi list');

// one frame: its video chunk and the audio chunks that follow it
const frames = [];
for (let at = movi + 12; at + 8 <= moviEnd; ) {
  const size = avi.readUInt32LE(at + 4),
    whole = 8 + size + (size & 1);
  if (tag(at) === '00db' || tag(at) === '00dc') frames.push([{ at, size, whole }]);
  else if (tag(at) === '01wb' && frames.length) frames.at(-1).push({ at, size, whole });
  at += whole;
}
// the app counts its own frames; the movie may be a frame ahead or behind, which the held frames at both ends hide
const offset = frames.length - 1 - report.last;
const wanted = [];
for (const [from, to] of report.kept) {
  for (let i = from + offset; i <= to + offset; i++) wanted.push(Math.min(Math.max(i, 0), frames.length - 1));
}

const chunks = [],
  index = [];
let written = 4,
  audioBytes = 0;
for (const i of wanted) {
  for (const chunk of frames[i]) {
    const entry = Buffer.alloc(16);
    avi.copy(entry, 0, chunk.at, chunk.at + 4);
    entry.writeUInt32LE(0x10, 4);
    entry.writeUInt32LE(written, 8);
    entry.writeUInt32LE(chunk.size, 12);
    index.push(entry);
    chunks.push(avi.subarray(chunk.at, chunk.at + chunk.whole));
    written += chunk.whole;
    if (tag(chunk.at) === '01wb') audioBytes += chunk.size;
  }
}

const head = Buffer.from(avi.subarray(0, movi));
const moviHead = Buffer.alloc(12);
moviHead.write('LIST', 0);
moviHead.writeUInt32LE(written, 4);
moviHead.write('movi', 8);
const idxHead = Buffer.alloc(8);
idxHead.write('idx1', 0);
idxHead.writeUInt32LE(index.length * 16, 4);

// the lengths in the header: total frames, frames of the video stream, sample blocks of the audio stream
const avih = head.indexOf('avih');
head.writeUInt32LE(wanted.length, avih + 8 + 16);
for (let at = head.indexOf('strh'); at >= 0; at = head.indexOf('strh', at + 4)) {
  const kind = head.toString('latin1', at + 8, at + 12);
  if (kind === 'vids') head.writeUInt32LE(wanted.length, at + 8 + 32);
  else if (kind === 'auds')
    head.writeUInt32LE(Math.floor(audioBytes / Math.max(1, head.readUInt32LE(at + 8 + 44))), at + 8 + 32);
}
const film = Buffer.concat([head, moviHead, ...chunks, idxHead, ...index]);
film.writeUInt32LE(film.length - 8, 4);
writeFileSync(output, film);

if (stills) {
  mkdirSync(stills, { recursive: true });
  let done = 0;
  for (const [from, to] of report.kept) {
    const video = frames[Math.min(Math.round((from + to) / 2) + offset, frames.length - 1)][0];
    writeFileSync(join(stills, `still-${done++}.jpg`), avi.subarray(video.at + 8, video.at + 8 + video.size));
  }
}
console.log(
  `${output}: ${wanted.length} van ${frames.length} beelden, ${(wanted.length / report.fps).toFixed(1)} s (verschil teller ${offset})`,
);
