// #1650: elke DJ-zender heeft minstens 12 regels, elke regel en elke zender-ident staat in de inspreeklijst
// (scripts/tts_jobs_v072_s12_stemmen.json) en past de richtlijn (Nederlands, zomer, geen "de Grunn").
// De regels blijven ondertitel met mompelstem tot de TTS-ronde ze heeft ingesproken (radio.js radioLine).
import { readFileSync } from 'node:fs';
import { CHANNELS } from '../game/js/radiochannels.js';
const lees = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const jobs = JSON.parse(lees('./tts_jobs_v072_s12_stemmen.json'));
let fout = 0; const ok = (c, m) => { if (!c) { fout++; console.log('FOUT', m); } };
const perTekst = new Map(jobs.map((j) => [j.text, j]));
ok(new Set(jobs.map((j) => j.file)).size === jobs.length, 'unieke bestandsnamen');
ok(new Set(jobs.map((j) => j.key)).size === jobs.length, 'unieke sleutels');
let verwacht = 0;
for (const z of CHANNELS) {
  const regels = z.lines || [];
  if (z.programme && z.programme.talk.includes('dj')) ok(regels.length >= 12, `${z.id}: minstens 12 DJ-regels (${regels.length})`);
  ok(new Set(regels).size === regels.length, `${z.id}: geen dubbele regel`);
  for (const t of [z.ident, ...regels]) {
    verwacht++;
    const j = perTekst.get(t);
    ok(!!j, `${z.id}: geen job voor "${t}"`);
    if (!j) continue;
    ok(j.lang === 'nl' && /standard Dutch/.test(j.style) && !/dialect|Grunnegs|Gronings dialect/i.test(j.style), `${z.id}: Nederlandse stijl`);
    ok(j.voice && j.who && j.tag && j.file.endsWith('.mp3'), `${z.id}: veld ontbreekt bij "${t}"`);
    ok(t.split(/\s+/).length <= 22, `${z.id}: langer dan 22 woorden: ${t}`);
    ok(!/de Grunn\b/.test(t) && !/\b(winter|sneeuw|ijs)\b/i.test(t), `${z.id}: Grunn of zomer: ${t}`);
  }
}
ok(jobs.length === verwacht, `elke job hoort bij een zender (${jobs.length} van ${verwacht})`);
// de stemmen: elke DJ houdt zijn eigen stem
const stemPerDj = new Map();
for (const j of jobs) { const s = stemPerDj.get(j.speaker); if (s && s !== j.voice) ok(false, `${j.speaker}: twee stemmen`); stemPerDj.set(j.speaker, j.voice); }
// de bedrading: de ident en de DJ-regel zoeken eerst een opname (lineVoiceFor) voor ze terugvallen op de mompelstem
const radio = lees('../game/js/radio.js');
ok(/lineVoiceFor\(djSpeaker\(z\), z\.ident\)/.test(radio), 'announceChannel zoekt een opname voor de ident');
ok(/radioLine\(djSpeaker\(z\), fresh\(z\.lines\)/.test(radio), 'een DJ-regel is een radioLine met terugval op tekst');
console.log(fout ? `radiodj_stemmen_test: ${fout} fout(en)` : `radiodj_stemmen_test: ok (${jobs.length} jobs)`);
process.exit(fout ? 1 : 0);
