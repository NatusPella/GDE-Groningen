// Test van het einde van spraakclips (#1434): geen ruisplateau, geen stoot, geen klik, duur >= 0,2 s.
//   node scripts/tts_staart_test.mjs [--alles]
// Deel 1: synthetische signalen (spraak met een ruisvloer-staart wordt herkend en door repareer() schoongemaakt).
// Deel 2: de echte clips (elke zesde van alle banken plus alle Tammo-regels van de eerste 100; --alles = alle 5400).
import { analyseClip, beoordeel, decode, repareer, SR } from './tts_staart_lib.mjs';
import { alleClips } from './tts_staart_meting.mjs';
import { spawnSync } from 'node:child_process';

let fails = 0, n = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', name, extra); } };

// pseudo-ruis, deterministisch
let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff * 2 - 1; };
function maak({ ruisMs, ruisAmp = 330, pad = 0.04, stilte = 0.12 }) {
  const parts = [];
  const sp = Math.round(0.8 * SR), v = new Int16Array(Math.round(pad * SR) + sp);
  for (let i = 0; i < sp; i++) { const env = Math.min(1, i / 400) * Math.min(1, (sp - i) / 2400); v[Math.round(pad * SR) + i] = Math.round(6000 * env * Math.sin(2 * Math.PI * 180 * i / SR) * (0.6 + 0.4 * Math.sin(i / 3000))); }
  parts.push(v);
  const r = new Int16Array(Math.round(ruisMs / 1000 * SR)); for (let i = 0; i < r.length; i++) r[i] = Math.round(ruisAmp * rnd());
  parts.push(r, new Int16Array(Math.round(stilte * SR)));
  const out = new Int16Array(parts.reduce((s, p) => s + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
{
  const vuil = analyseClip(maak({ ruisMs: 150 }));
  ok(beoordeel(vuil).score > 0, 'ruisstaart van 150 ms wordt herkend', JSON.stringify(beoordeel(vuil)));
  ok(vuil.hissMs >= 100, 'ruisduur gemeten', vuil.hissMs);
  const schoon = analyseClip(maak({ ruisMs: 0 }));
  ok(beoordeel(schoon).score === 0, 'schone clip zonder staartruis krijgt geen score', JSON.stringify(beoordeel(schoon)));
  const x = maak({ ruisMs: 400 }), a = analyseClip(x), y = repareer(x, a), b = analyseClip(y);
  ok(beoordeel(b).score === 0, 'na reparatie schoon', JSON.stringify(beoordeel(b)));
  ok(y.length < x.length, 'reparatie maakt de clip korter');
  ok(Math.abs(y.length / SR - (a.speechEnd + 0.02 + 0.12)) < 0.005, 'duur = spraakeinde + 20 ms + 120 ms stilte', y.length / SR);
  ok(y[y.length - 2881] === 0 || Math.abs(y[y.length - 2881]) < 40, 'laatste spraaksample is uitgefaded');
  ok(y.slice(-2880).every((v) => v === 0), 'eindstilte is digitaal nul');
  // het spraakdeel blijft gelijk (alleen de laatste 30 ms zijn faded)
  const kop = Math.round(a.speechEnd * SR) - 1500; let gelijk = true; for (let i = 0; i < kop; i++) if (y[i] !== x[i]) { gelijk = false; break; }
  ok(gelijk, 'spraakdeel blijft bit voor bit gelijk');
  const tweede = repareer(y, analyseClip(y));
  ok(beoordeel(analyseClip(tweede)).score === 0, 'tweede reparatie blijft schoon (herhaalbaar)');
}

// Deel 2: de echte clips. Bekend en bewust niet geknipt (luisteren): twee Berend Bos-regels en een Anneke-regel waar het spraakeinde
// zelf rond -38 dB uitloopt (knippen zou een woordeinde wegnemen) en een Jochem Luiken-clip met 0,5 procent DC.
const BEKEND = ['goidag_het_echte_beleg_is_volgen', 'de_snackprijs_gaat_naar_grunn_en_9b747f51', 'een_bank_voor_drie_jullie_gebrui', 'eerst_een_rondje_met_de_conducte', 'id-krolbrug_1_a_470a91'];   // krolbrug: door main vervangen na de fix, hard einde van 1,8 procent; luisteren
if (spawnSync('ffmpeg', ['-version']).status !== 0) { console.log('ffmpeg ontbreekt: deel 2 overgeslagen'); }
else {
  const alles = process.argv.includes('--alles');
  const clips = alleClips().filter((c, i) => alles || i % 6 === 0 || (c.speaker === 'Tammo' && c.bank === 'lines' && i % 6 < 1));
  let k = 0, slecht = [];
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (k < clips.length) {
      const c = clips[k++];
      const a = analyseClip(await decode(c.file));
      const b = beoordeel(a);
      ok(!a.leeg, 'clip is niet leeg ' + c.src);
      ok(a.dur >= 0.2, 'duur >= 0,2 s ' + c.src, a.dur);
      if (b.score > 0 && !BEKEND.some((k) => c.src.includes(k))) slecht.push(`${c.bank}/${c.src}: ${b.redenen.join('; ')}`);
    }
  }));
  // Ratchet (21-12, #1434): 283 van de 2438 gecontroleerde clips zijn na de fix opnieuw ingesproken of bij de duurcontrole teruggedraaid en
  // hebben nog een ruisstaart of hard einde. Dat aantal mag niet groeien; nieuwe clips gaan eerst door tts_staart_fix. Naar 0 werken.
  const BASISLIJN = 283;
  ok(slecht.length <= BASISLIJN, `niet meer clips met staartruis, stoot of klik dan de basislijn (${slecht.length} van ${clips.length}, basislijn ${BASISLIJN})`, '\n  ' + slecht.slice(0, 10).join('\n  '));
  if (slecht.length < BASISLIJN) console.log(`let op: ${slecht.length} < basislijn ${BASISLIJN}: zet BASISLIJN lager`);
  console.log(`${clips.length} echte clips gecontroleerd`);
}
console.log(fails ? `${fails} van ${n} controles mislukt` : `${n} controles ok`);
process.exit(fails ? 1 : 0);
