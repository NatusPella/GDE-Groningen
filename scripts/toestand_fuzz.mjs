// Toestands-fuzz (QA 13-12): willekeurige invoerreeksen tegen een headless spelkern, met de invarianten van game/js/invariantswatch.js.
//   node scripts/toestand_fuzz.mjs [--kern=solo|samen|alles] [--seed=1] [--runs=20] [--acties=120] [--uit=<map>] [--mutant=<naam>]
//   --stop-na=<n>: stop na n runs met een schending (standaard: alle runs)
//   node scripts/toestand_fuzz.mjs --replay=<bestand.json>      speelt een bewaarde (verkleinde) reeks opnieuw af
// Elke run heeft een zaad (seed, seed+1, ...): hetzelfde zaad geeft dezelfde reeks en dezelfde afloop. Een schending wordt verkleind
// (ddmin) en als JSON in --uit bewaard (standaard .scr/fuzz); dat bestand is de reproductie. Bekende schendingen staan met hun
// handtekening in scripts/qa/fuzz/bekend.json: die worden gemeld maar maken de run niet rood (een ratel: nieuw is rood).
// Exit 0: niets nieuws; 1: een nieuwe schending; 2: verkeerd gebruik. Geen Electron, geen netwerk buiten het geheugen, geen echte opslag.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fuzzZaad, speel, handtekening, reproBestand } from './qa/fuzz/fuzzlib.mjs';

const HIER = path.dirname(fileURLToPath(import.meta.url));
export const BEKEND = path.join(HIER, 'qa', 'fuzz', 'bekend.json');

export async function kernen() {
  const solo = await import('./qa/fuzz/kern_solo.mjs');
  const samen = await import('./qa/fuzz/kern_samen.mjs');
  return { solo: { maak: solo.maakSoloKern, vocab: solo.VOCAB }, samen: { maak: samen.maakSamenKern, vocab: samen.VOCAB } };
}

export const leesBekend = (bestand = BEKEND) => { try { return JSON.parse(fs.readFileSync(bestand, 'utf8')); } catch (e) { return { solo: [], samen: [] }; } };
export const isBekend = (bekend, kern, sig) => (bekend[kern] || []).some((b) => b.handtekening === sig);

// -> { runs, schendingen: [...], nieuw: [...], waarschuwingen: {id: n}, ms }
export async function fuzz({ kern, seed = 1, runs = 20, acties = 120, mutant = null, budget = 300, bekend = leesBekend(), meld = null, stopNa = Infinity }) {
  const K = (await kernen())[kern];
  if (!K) throw new Error('onbekende kern: ' + kern);
  const t0 = Date.now(), schendingen = [], waarschuwingen = {}, gezien = new Set(), dekking = {};
  for (let i = 0; i < runs; i++) {
    const r = await fuzzZaad(K.maak, K.vocab, seed + i, { acties, opt: mutant ? { mutant } : {}, budget, verkleinen: true, alGezien: (sig) => gezien.has(sig) }); // dezelfde schending een tweede keer: melden, niet opnieuw verkleinen
    for (const v of r.waarschuwingen || []) waarschuwingen[v.id] = (waarschuwingen[v.id] || 0) + 1;
    for (const d of r.dekking || []) dekking[d] = (dekking[d] || 0) + 1;
    if (!r.ok) {
      r.kern = kern; r.bekend = isBekend(bekend, kern, r.handtekening); r.dubbel = gezien.has(r.handtekening); gezien.add(r.handtekening);
      schendingen.push(r);
    }
    if (meld) meld(r, i);
    if (schendingen.length >= stopNa) break;
  }
  return { kern, runs, acties, schendingen, nieuw: schendingen.filter((s) => !s.bekend), waarschuwingen, dekking, ms: Date.now() - t0 };
}

const actieTekst = (a) => Object.entries(a).map(([k, v]) => (k === 'a' ? v : `${k}=${typeof v === 'object' ? JSON.stringify(v).slice(0, 70) : v}`)).join(' ');

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const arg = (k, d = null) => { const a = args.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
  const num = (k, d) => { const v = Number(arg(k)); return Number.isFinite(v) && arg(k) !== null ? v : d; };
  const uit = path.resolve(arg('uit', path.join(HIER, '..', '.scr', 'fuzz')));
  let code = 0;
  try {
    if (arg('replay')) {
      const f = JSON.parse(fs.readFileSync(arg('replay'), 'utf8'));
      const K = (await kernen())[f.kern];
      const r = await speel(K.maak, f.acties, { ...(f.opt || {}), seed: f.seed });
      if (r.ok) console.log(`replay ${path.basename(arg('replay'))}: geen schending meer (${f.acties.length} acties)`);
      else { console.log(`replay ${path.basename(arg('replay'))}: ${handtekening(r.schending)} na actie ${r.index + 1}/${f.acties.length}: ${r.schending.tekst}`); code = 1; }
    } else {
      const welke = arg('kern', 'alles') === 'alles' ? ['solo', 'samen'] : [arg('kern')];
      for (const kern of welke) {
        const r = await fuzz({ kern, seed: num('seed', 1), runs: num('runs', 20), acties: num('acties', 120), mutant: arg('mutant'), budget: num('budget', 300), stopNa: num('stop-na', Infinity) });
        console.log(`${kern}: ${r.runs} runs van ${r.acties} acties in ${(r.ms / 1000).toFixed(1)} s, ${r.schendingen.length} met een schending (${r.nieuw.length} nieuw)`);
        const d = Object.entries(r.dekking);
        if (d.length) console.log('  bereikt: ' + d.map(([id, n]) => `${id} (${n})`).join(', '));
        const w = Object.entries(r.waarschuwingen);
        if (w.length) console.log('  waarschuwingen: ' + w.map(([id, n]) => `${id} (${n} runs)`).join(', '));
        for (const s of r.schendingen) {
          if (s.dubbel) { console.log(`  zaad ${s.seed}: ${s.handtekening} (als hierboven)`); continue; }
          fs.mkdirSync(uit, { recursive: true });
          const bestand = path.join(uit, `fuzz-${kern}-${s.seed}.json`);
          fs.writeFileSync(bestand, JSON.stringify(reproBestand(kern, s, arg('mutant') ? { mutant: arg('mutant') } : {}), null, 1));
          console.log(`  ${s.bekend ? 'BEKEND' : 'NIEUW'} zaad ${s.seed}: ${s.handtekening}: ${s.schending.tekst}`);
          console.log(`    verkleind van ${s.lengte} naar ${s.klein.length} acties (${s.beurten} beurten): ${bestand}`);
          for (const a of s.klein.slice(0, 12)) console.log('      ' + actieTekst(a));
        }
        if (r.nieuw.length) code = 1;
      }
    }
  } catch (e) { console.error(e && e.stack ? e.stack : e); code = 2; }
  process.exit(code);
}
