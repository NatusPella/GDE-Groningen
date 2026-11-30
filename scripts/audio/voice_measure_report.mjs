// Leest measure.json van voice_measure.mjs en maakt statistieken en een lijst verdachte clips.
//   node scripts/audio/voice_measure_report.mjs <dir>   (schrijft suspects.json en stats.json in dezelfde map)
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
const all = JSON.parse(fs.readFileSync(path.join(dir, 'measure.json'), 'utf8'));
const nw = all.filter((x) => x.set === 'new' && !x.error);
const bs = all.filter((x) => x.set === 'base' && !x.error);
const med = (a) => { const s = a.filter((x) => x != null && isFinite(x)).sort((p, q) => p - q); return s.length ? s[s.length >> 1] : null; };
const pct = (a, p) => { const s = a.filter((x) => x != null && isFinite(x)).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : null; };
const EN = /\b(the|and|you|with|that|this|is|are|what|have|for|not|your|but|will)\b/i;
const sus = [];
const add = (x, reason, sev) => sus.push({ id: x.bank + '/' + x.src, who: x.who, text: x.text.slice(0, 90), reason, sev, bank: x.bank, via: x.via, lang: x.lang });

const cps = (x) => x.input.replace(/\s+/g, ' ').length / Math.max(0.2, x.dur - x.lead - x.trail);
const groups = {};
for (const x of nw) (groups[x.bank + '|' + x.lang] ||= []).push(x);
const gmed = {};
for (const [g, l] of Object.entries(groups)) gmed[g] = med(l.filter((x) => x.input.length >= 25).map(cps));
// reference pitch per figure from baseline clips; fall back on the new clips of the same figure when there is no baseline
const f0Base = {}, voiceBase = {};
for (const x of bs) { (f0Base[x.who] ||= []).push(x.f0); (voiceBase[x.who] ||= new Set()).add(x.voice); }
for (const k of Object.keys(f0Base)) f0Base[k] = med(f0Base[k]);
const f0New = {};
for (const x of nw) (f0New[x.who] ||= []).push(x.f0);
for (const k of Object.keys(f0New)) f0New[k] = med(f0New[k]);

for (const x of nw) {
  if (x.dur < 0.3) add(x, 'bijna leeg bestand (' + x.dur.toFixed(2) + ' s)', 'hoog');
  if (x.input.length >= 25) {
    const r = cps(x) / gmed[x.bank + '|' + x.lang];
    if (r > 1.7) add(x, 'te kort voor de tekst: ' + cps(x).toFixed(1) + ' tekens/s (' + r.toFixed(1) + 'x de mediaan), mogelijk afgekapt of woorden overgeslagen', r > 2.1 ? 'hoog' : 'middel');
    if (r < 0.5) add(x, 'te lang voor de tekst: ' + cps(x).toFixed(1) + ' tekens/s (' + r.toFixed(2) + 'x de mediaan), stiltes of dubbele tekst', r < 0.38 ? 'hoog' : 'middel');
  }
  if (x.lead > 0.6) add(x, 'stilte voor de spraak ' + x.lead.toFixed(2) + ' s', 'laag');
  if (x.trail > 0.8) add(x, 'stilte na de spraak ' + x.trail.toFixed(2) + ' s', 'laag');
  if (x.maxPause > 1.2) add(x, 'pauze midden in de clip ' + x.maxPause.toFixed(2) + ' s', 'middel');
  if (x.tailDb > -32 && x.dur > 0.5) add(x, 'abrupt einde (laatste 60 ms nog ' + x.tailDb.toFixed(0) + ' dBFS): afgekapte staart', 'middel');
  if (x.lufs != null && x.dur >= 1.5 && Math.abs(x.lufs + 18) > 2.5) add(x, 'loudness ' + x.lufs.toFixed(1) + ' LUFS (doel -18)', Math.abs(x.lufs + 18) > 4 ? 'middel' : 'laag');
  if (x.tp != null && x.tp > -1) add(x, 'true peak ' + x.tp.toFixed(1) + ' dBFS', 'middel');
  if (x.clip >= 5) add(x, 'clipping: ' + x.clip + ' samples bij volle schaal', 'hoog');
  const ref = f0Base[x.who] || f0New[x.who];
  if (x.f0 && ref) { const st = 12 * Math.log2(x.f0 / ref); if (Math.abs(st) > 5) add(x, 'grondtoon ' + x.f0.toFixed(0) + ' Hz tegen ' + ref.toFixed(0) + ' Hz voor deze figuur (' + st.toFixed(1) + ' halve tonen)', Math.abs(st) > 8 ? 'middel' : 'laag'); }
  if (voiceBase[x.who] && voiceBase[x.who].size && !voiceBase[x.who].has(x.voice)) add(x, 'andere stem (' + x.voice + ') dan de eerdere clips van deze figuur (' + [...voiceBase[x.who]].join('/') + ')', 'middel');
  if (EN.test(x.input) && (x.input.match(EN) || []).length && /\b(the|you|with|your|that)\b/i.test(x.input)) add(x, 'mogelijk Engelse tekst in de invoer', 'middel');
}
// consistency: voices per figure across new clips
const voices = {};
for (const x of nw) (voices[x.who] ||= {})[x.voice] = ((voices[x.who] || {})[x.voice] || 0) + 1;
const multiVoice = Object.entries(voices).filter(([, v]) => Object.keys(v).length > 1).map(([w, v]) => ({ who: w, voices: v }));

const stat = (l, f) => ({ n: l.length, p5: pct(l.map(f), 0.05), med: med(l.map(f)), p95: pct(l.map(f), 0.95) });
const byBank = {};
for (const x of nw) (byBank[x.bank + ' (' + x.via + ', ' + x.lang + ')'] ||= []).push(x);
const stats = {
  total: nw.length, base: bs.length,
  dur: stat(nw, (x) => x.dur), lufs: stat(nw.filter((x) => x.dur >= 1.5), (x) => x.lufs), tp: stat(nw, (x) => x.tp),
  lead: stat(nw, (x) => x.lead), trail: stat(nw, (x) => x.trail),
  baseLufs: stat(bs.filter((x) => x.dur >= 1.5), (x) => x.lufs),
  byBank: Object.fromEntries(Object.entries(byBank).map(([k, l]) => [k, { n: l.length, durMed: med(l.map((x) => x.dur)), lufsMed: med(l.filter((x) => x.dur >= 1.5).map((x) => x.lufs)), cpsMed: med(l.filter((x) => x.input.length >= 25).map(cps)), suspects: sus.filter((s) => l.some((x) => s.id === x.bank + '/' + x.src)).length }])),
  sevCount: sus.reduce((a, s) => ((a[s.sev] = (a[s.sev] || 0) + 1), a), {}),
  reasonKinds: sus.reduce((a, s) => { const k = s.reason.split(/[:\d(]/)[0].trim(); a[k] = (a[k] || 0) + 1; return a; }, {}),
  suspectClips: new Set(sus.map((s) => s.id)).size, multiVoice, errors: all.filter((x) => x.error).length,
};
fs.writeFileSync(path.join(dir, 'suspects.json'), JSON.stringify(sus, null, 1));
fs.writeFileSync(path.join(dir, 'stats.json'), JSON.stringify(stats, null, 1));
console.log(JSON.stringify(stats, null, 1));
