// Audit van de stadiongeluiden (wens eigenaar 29-11): render elk geluid van sfx/stadiumbank.js offline en keur
//   clipping    : geen sample boven 0,95 en geen NaN of oneindig
//   gelijkstroom: het gemiddelde ligt dicht bij nul
//   loudness    : effectief niveau (rms x gain van FX_INFO) onder de grens per categorie; een fluit is scherp, dus lager dan het publiek
//   stilte      : geen geluid dat het grootste deel van de duur stil is (een kapotte envelop)
//   lengte      : korte klanken duren niet langer dan 4 s, de lus 8 s en eindigt op het begin (naadloos)
//   stemmen     : een burst van alle gebeurtenissen blijft binnen de stemlimiet van sfx/stadiumsound.js
// Gebruik: node scripts/audio_stadium_audit.mjs [--json]    (exit 1 bij een fout)
import '../game/js/sfx/fxbank.js';
import { renderData, bufferNames } from '../game/js/sfx/dsp.js';
import { FX_INFO } from '../game/js/sfx/fxbank.js';
import { MATCH_EVENTS, cuesFor, makeVoiceLimiter, admit, LIMITS, CUE_DUR, fxName, VARIANTS } from '../game/js/sfx/stadiumsound.js';

export const LIMIT_RMS = { sport: 0.3, omgeving: 0.2, voetstap: 0.12 };   // rms x gain
export function auditBank() {
  const fouten = [], rijen = [];
  const names = bufferNames().filter((n) => /^stadion_|^bed_stadion$/.test(n));
  for (const name of names) {
    const r = renderData(name, 22050); if (!r) { fouten.push(`${name}: niet te renderen`); continue; }
    let pk = 0, ss = 0, sum = 0, N = 0, quiet = 0;
    const win = Math.floor(r.sr * 0.1), ch = r.chs[0];
    for (const c of r.chs) for (let i = 0; i < c.length; i++) { const v = c[i]; if (!Number.isFinite(v)) { fouten.push(`${name}: NaN of oneindig`); break; } pk = Math.max(pk, Math.abs(v)); ss += v * v; sum += v; N++; }
    for (let w = 0; w + win <= ch.length; w += win) { let e = 0; for (let i = w; i < w + win; i++) e += ch[i] * ch[i]; if (Math.sqrt(e / win) < 0.004) quiet++; }
    const dur = ch.length / r.sr, rms = Math.sqrt(ss / N), info = FX_INFO[name], gain = info ? info.gain : 0.5, cat = info ? info.cat : 'omgeving';
    rijen.push({ name, dur: +dur.toFixed(2), peak: +pk.toFixed(3), rms: +rms.toFixed(3), eff: +(rms * gain).toFixed(3), cat });
    if (pk > 0.95) fouten.push(`${name}: clipping (piek ${pk.toFixed(3)})`);
    if (Math.abs(sum / N) > 0.01) fouten.push(`${name}: gelijkstroom ${(sum / N).toFixed(3)}`);
    if (info && rms * gain > (LIMIT_RMS[cat] || 0.25)) fouten.push(`${name}: te luid (${(rms * gain).toFixed(3)} > ${LIMIT_RMS[cat] || 0.25})`);
    if (rms < 0.01) fouten.push(`${name}: bijna stil`);
    if (quiet > (ch.length / win) * 0.9 && !/trommel|klap/.test(name)) fouten.push(`${name}: grotendeels stil`);
    if (dur > (name === 'bed_stadion' ? 8.7 : 4.2)) fouten.push(`${name}: te lang (${dur.toFixed(1)} s)`);
    if (!info && name !== 'bed_stadion') fouten.push(`${name}: geen FX_INFO`);
  }
  // de lus sluit op zichzelf aan: begin en eind van de gerenderde buffer liggen dicht bij elkaar
  const bed = renderData('bed_stadion', 22050);
  if (bed) { const c = bed.chs[0], n = c.length; const edge = Math.abs(c[0] - c[n - 1]); if (edge > 0.25) fouten.push(`bed_stadion: de lus sluit niet aan (${edge.toFixed(2)})`); }
  return { fouten, rijen, aantal: names.length };
}
// Alle gebeurtenissen kort na elkaar (een heftige minuut): de limiet houdt het onder LIMITS.max stemmen en LIMITS.crowdMax publieksstemmen.
export function auditVoices() {
  const fouten = [], lim = makeVoiceLimiter(); let maxLive = 0, maxCrowd = 0, t = 0;
  for (let ronde = 0; ronde < 30; ronde++) for (const type of MATCH_EVENTS) {
    t += 0.07;
    for (const c of cuesFor({ type, soort: 'schot', sterkte: 0.9, kleur: 'rood' }, { fill: 0.9, home: ronde % 2 === 0, leadHome: 2, seed: ronde })) {
      admit(lim, c.key, t + c.delay);
      lim.live = lim.live.filter((v) => v.until > t + c.delay);
      maxLive = Math.max(maxLive, lim.live.length); maxCrowd = Math.max(maxCrowd, lim.live.filter((v) => v.crowd).length);
    }
  }
  if (maxLive > LIMITS.max) fouten.push(`stemmen: ${maxLive} tegelijk (limiet ${LIMITS.max})`);
  if (maxCrowd > LIMITS.crowdMax) fouten.push(`publieksstemmen: ${maxCrowd} tegelijk (limiet ${LIMITS.crowdMax})`);
  if (!lim.dropped) fouten.push('de limiet laat in een heftige minuut nooit iets vallen: controleer de afkoeltijden');
  return { fouten, maxLive, maxCrowd, dropped: lim.dropped, played: lim.played };
}
// Elke sleutel die stadiumsound.js kan geven bestaat in de bank (met varianten).
export function auditKeys() {
  const fouten = [], names = new Set(bufferNames());
  for (const key of Object.keys(CUE_DUR)) { const n = VARIANTS[key] || 1; for (let i = 0; i < n; i++) { const name = fxName(key, i); if (!names.has(name)) fouten.push(`${key}: ${name} ontbreekt in de bank`); } }
  return { fouten };
}
if (process.argv[1] && process.argv[1].endsWith('audio_stadium_audit.mjs')) {
  const a = auditBank(), v = auditVoices(), k = auditKeys(), fouten = [...a.fouten, ...v.fouten, ...k.fouten];
  if (process.argv.includes('--json')) console.log(JSON.stringify({ a, v, k }, null, 1));
  else { for (const r of a.rijen) console.log(`${r.name.padEnd(28)} ${String(r.dur).padStart(5)}s piek ${r.peak} rms ${r.rms} eff ${r.eff} (${r.cat})`); console.log(`stemmen max ${v.maxLive}/${LIMITS.max}, publiek max ${v.maxCrowd}/${LIMITS.crowdMax}, gedropt ${v.dropped}, gespeeld ${v.played}`); }
  console.log(fouten.length ? fouten.map((f) => 'FOUT ' + f).join('\n') : `audio_stadium_audit: ${a.aantal} geluiden, alles goed`);
  process.exit(fouten.length ? 1 : 0);
}
