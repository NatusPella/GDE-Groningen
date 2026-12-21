// #1644 (besluit eigenaar 21-12: Opus-dieet): de stagestap die in de GESTAGEDE kopie het geluid kleiner maakt. De bron in game/audio blijft
// zoals hij is. Elk mp3- en ogg-bestand wordt Opus in een Ogg-houder onder DEZELFDE naam: Chromium herkent de houder aan de inhoud, dus
// verwijzingen, manifesten en checkAudio blijven kloppen (geprobeerd in headless Edge, ook met een .mp3-naam en audio/mpeg).
// Alleen voor de desktop-app (GDE_AUDIO_OPUS=1, desktop/release.sh): de webversie houdt mp3, omdat Safari Ogg Opus niet overal kent.
// Zonder ffmpeg met libopus gebeurt er niets, met een melding. Een bestand wordt alleen vervangen als het echt kleiner is.
import { execFile, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// spraak (mono) 32 kb/s, losse effecten (ogg) 64 kb/s, muziek en sfeer 96 kb/s
export function opusBitrate(rel) {
  const p = rel.split(path.sep).join('/');
  if (/^(voicelines|npc|police|nieuws)\//.test(p)) return '32k';
  return p.endsWith('.ogg') ? '64k' : '96k';
}

export function heeftOpus(ffmpeg = 'ffmpeg') {
  const r = spawnSync(ffmpeg, ['-hide_banner', '-encoders'], { encoding: 'utf8' });
  return r.status === 0 && /\blibopus\b/.test(r.stdout || '');
}

const lijst = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? lijst(path.join(dir, e.name)) : /\.(mp3|ogg)$/i.test(e.name) ? [path.join(dir, e.name)] : []));

const draai = (ffmpeg, args) => new Promise((ok, fout) => execFile(ffmpeg, args, (e, _o, err) => (e ? fout(new Error(String(err || e.message).trim())) : ok())));

// audioDir: de audiomap van de stage. Geeft { gedaan, voor, na } of null als ffmpeg ontbreekt.
export async function opusDieet(audioDir, { ffmpeg = 'ffmpeg', log = console.log, naast = os.availableParallelism() } = {}) {
  if (!heeftOpus(ffmpeg)) { log('geluid: geen ffmpeg met libopus gevonden; de stage houdt de bronbestanden (groter)'); return null; }
  const files = fs.existsSync(audioDir) ? lijst(audioDir) : [];
  let i = 0, gedaan = 0, voor = 0, na = 0;
  const werker = async () => {
    while (i < files.length) {
      const file = files[i++], tmp = file + '.opus';
      const oud = fs.statSync(file).size;
      voor += oud;
      await draai(ffmpeg, ['-v', 'error', '-y', '-i', file, '-map', '0:a:0', '-map_metadata', '-1', '-c:a', 'libopus', '-b:a', opusBitrate(path.relative(audioDir, file)), '-f', 'ogg', tmp]);
      const nieuw = fs.statSync(tmp).size;
      if (nieuw > 0 && nieuw < oud) { fs.renameSync(tmp, file); gedaan++; na += nieuw; } else { fs.rmSync(tmp); na += oud; }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, naast) }, werker));
  log(`geluid: ${gedaan} van ${files.length} bestanden naar Opus, ${(voor / 1e6).toFixed(0)} -> ${(na / 1e6).toFixed(0)} MB`);
  return { gedaan, voor, na };
}
