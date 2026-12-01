// Meet de luidheid (EBU R128, LUFS) en de true peak van elk G-Music-nummer en zet ze in het manifest
// (game/audio/gmusic/manifest.json: "lufs", "peak" bij een stil begin "start", bij een stil eind "end"), zodat de radio elk nummer op hetzelfde niveau
// afspeelt (game/js/radiolevel.js). Nodig na een nieuw nummer of een nieuwe versie van een nummer.
//   node scripts/audio_gmusic_loudness.mjs            toon afwijkingen (exit 1 als een nummer ontbreekt of afwijkt)
//   node scripts/audio_gmusic_loudness.mjs --write    meet alles opnieuw en schrijf het manifest (regeleinden blijven)
// Vereist ffmpeg in het pad.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'game', 'audio', 'gmusic');
const manifestPath = path.join(dir, 'manifest.json');
const write = process.argv.includes('--write');
const raw = fs.readFileSync(manifestPath, 'utf8');
const crlf = raw.includes('\r\n');
const tracks = JSON.parse(raw).tracks;

function measure(file) {
  return new Promise((resolve) => {
    const p = spawn('ffmpeg', ['-nostats', '-hide_banner', '-i', path.join(dir, file), '-af', 'ebur128=peak=true', '-f', 'null', '-'], { windowsHide: true });
    let err = '';
    p.stderr.on('data', (d) => { err += d; });
    p.on('close', () => {
      const tail = err.slice(err.lastIndexOf('Summary:'));
      const i = /I:\s+(-?[\d.]+) LUFS/.exec(tail);
      const pk = /Peak:\s+(-?[\d.]+) dBFS/.exec(tail);
      resolve(i && pk ? { lufs: Number(i[1]), peak: Number(pk[1]) } : null);
    });
    p.on('error', () => resolve(null));
  });
}

// stilte aan het begin (dode lucht bij een nieuw nummer): alleen vanaf 1 s, minus 0,15 s lucht, afgerond op 0,05
function measureStart(file) {
  return new Promise((resolve) => {
    const p = spawn('ffmpeg', ['-nostats', '-hide_banner', '-t', '12', '-i', path.join(dir, file), '-af', 'silencedetect=n=-45dB:d=0.2', '-f', 'null', '-'], { windowsHide: true });
    let err = '';
    p.stderr.on('data', (d) => { err += d; });
    p.on('close', () => {
      const a = /silence_start: (-?[\d.]+)/.exec(err);
      const b = /silence_end: ([\d.]+)/.exec(err);
      const lead = a && Number(a[1]) < 0.05 && b ? Number(b[1]) : 0;
      resolve(lead >= 1 ? Math.round((lead - 0.15) * 20) / 20 : 0);
    });
    p.on('error', () => resolve(0));
  });
}

// bijna-stilte aan het eind (onder -45 dB, tot het bestand ophoudt): het nummer is klaar 0,3 s na het begin ervan; alleen als dat 1 s of meer scheelt
function measureEnd(file) {
  return new Promise((resolve) => {
    const p = spawn('ffmpeg', ['-nostats', '-hide_banner', '-sseof', '-15', '-i', path.join(dir, file), '-af', 'silencedetect=n=-45dB:d=0.2', '-f', 'null', '-'], { windowsHide: true });
    let err = '';
    p.stderr.on('data', (d) => { err += d; });
    p.on('close', () => {
      const dur = /Duration:\s*(\d+):(\d+):([\d.]+)/.exec(err);
      const starts = [...err.matchAll(/silence_start: (-?[\d.]+)/g)];
      const ends = [...err.matchAll(/silence_end: ([\d.]+)/g)];
      if (!dur || !starts.length || !ends.length) return resolve(0);
      const total = Number(dur[1]) * 3600 + Number(dur[2]) * 60 + Number(dur[3]);
      const relStart = Number(starts[starts.length - 1][1]);
      const relEnd = Number(ends[ends.length - 1][1]);
      // de laatste stilte moet tot het einde van het venster lopen
      if (relEnd < 14.5) return resolve(0);
      const end = total - 15 + relStart + 0.3;
      resolve(total - end >= 1 ? Math.round(end * 20) / 20 : 0);
    });
    p.on('error', () => resolve(0));
  });
}

const out = new Map();
const queue = tracks.map((t) => t.file);
await Promise.all(Array.from({ length: 3 }, async () => {
  while (queue.length) {
    const f = queue.shift();
    const m = await measure(f);
    if (m) { m.start = await measureStart(f); m.end = await measureEnd(f); }
    out.set(f, m);
  }
}));

let bad = 0;
for (const t of tracks) {
  const m = out.get(t.file);
  if (!m) { console.error('geen meting voor', t.file); bad++; continue; }
  if (!Number.isFinite(t.lufs) || Math.abs(t.lufs - m.lufs) > 0.3 || !Number.isFinite(t.peak) || Math.abs(t.peak - m.peak) > 0.3) {
    if (!write) console.log(`${t.file}: manifest ${t.lufs}/${t.peak}, gemeten ${m.lufs}/${m.peak}`);
    bad++;
  }
}
if (!write) { console.log(bad ? `${bad} nummers wijken af of missen een meting` : 'alle nummers kloppen'); process.exit(bad ? 1 : 0); }

const eol = crlf ? '\r\n' : '\n';
const lines = raw.split(/\r?\n/).map((line) => {
  const m = /"file":\s*"([^"]+)"/.exec(line);
  if (!m) return line;
  const meet = out.get(m[1]);
  if (!meet) return line;
  const stripped = line.replace(/,\s*"lufs":\s*-?[\d.]+/, '').replace(/,\s*"peak":\s*-?[\d.]+/, '').replace(/,\s*"start":\s*[\d.]+/, '').replace(/,\s*"end":\s*[\d.]+/, '');
  return stripped.replace(/\s*\}(,?)\s*$/, `, "lufs": ${meet.lufs}, "peak": ${meet.peak}${meet.start ? `, "start": ${meet.start}` : ''}${meet.end ? `, "end": ${meet.end}` : ''} }$1`);
});
fs.writeFileSync(manifestPath, lines.join(eol));
JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
console.log(`${out.size} nummers gemeten en in het manifest gezet`);
