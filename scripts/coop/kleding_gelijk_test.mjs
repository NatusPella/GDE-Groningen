// Samen spelen: NPC-kleding is deterministisch uit gedeelde invoer (seed, rol, leeftijd, buurt, speluur, weerklasse). Twee gesimuleerde clients met VERSCHILLENDE lokale instellingen
// (andere grafische stand, perfoff, kwaliteit, een andere volgorde van laden, een ander Math.random en een andere klok) bouwen voor 500 zaden dezelfde stukken en kleuren; de NPC-rol en
// kleding-context gaan door de echte extra-codec; de speler-outfit gaat heen en terug door de outfit-code; en de keuzecode bevat geen Math.random of klok.   node scripts/coop/kleding_gelijk_test.mjs
import '../node3d.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
const imp = (p) => import(new URL('../../game/js/' + p, import.meta.url));
const G = await imp('outfitgenerator.js'), C = await imp('clothing.js'), X = await imp('coopextra.js'), LK = await imp('leeftijdkleding.js');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const hashVan = (lijst) => createHash('sha1').update(lijst.join('\n')).digest('hex');
const ROLLEN = ['student', 'volwassen', 'bejaard', 'sport', 'strand', 'voetganger', 'supporter', 'politie', 'brandweer'], LFT = ['student', 'volwassen', 'bejaard'], KLASSEN = G.WEERKLASSEN, BUURTEN = ['standaard', 'student', 'centrum', 'industrie', 'chic'];
const invoer = Array.from({ length: 500 }, (_, i) => ({ seed: 1000 + i * 7, rol: ROLLEN[i % ROLLEN.length], lft: LFT[(i >> 2) % 3], buurt: BUURTEN[(i >> 1) % 5], uur: (i * 5) % 24, klasse: KLASSEN[i % KLASSEN.length], dag: i % 9 }));
const run = (volgorde, instellingen) => {
  // een client met eigen instellingen, ander Math.random en een andere klok: de keuze mag er niet van afhangen
  const oud = { r: Math.random, d: Date.now, p: performance.now.bind(performance) }, ls = globalThis.localStorage;
  let t = instellingen.start; Math.random = () => ((t = (t * 1103515245 + 12345) >>> 0) / 4294967296); Date.now = () => 1.7e12 + instellingen.start * 1000; globalThis.__INSTELLINGEN = instellingen;
  process.env.GDE_PERFOFF = instellingen.perfoff;
  try {
    const out = new Map();
    for (const i of volgorde) {
      const e = invoer[i], g = G.outfitGenerator(e.rol, e.seed, e.klasse, e.uur, e.buurt, e.lft, { dag: e.dag });
      const adv = LK.adviesOutfit(e.seed, e.rol === 'student' ? 'student' : 'voetganger', { area: e.buurt }, e.lft);
      out.set(i, JSON.stringify([Object.entries(g.worn).sort(), Object.entries(adv).sort()]));
    }
    return invoer.map((_, i) => out.get(i));
  } finally { Math.random = oud.r; Date.now = oud.d; delete globalThis.__INSTELLINGEN; delete process.env.GDE_PERFOFF; void ls; }
};
const A = run(invoer.map((_, i) => i), { graphics: 'hoog', perfoff: '', kwaliteit: 3, start: 11 });
const B = run(invoer.map((_, i) => i).reverse(), { graphics: 'laag', perfoff: 'kledingverberg,schaduw', kwaliteit: 0, start: 99999 });
ok(hashVan(A) === hashVan(B), 'twee clients met andere instellingen kiezen dezelfde stukken en kleuren voor 500 NPC-zaden');
ok(new Set(A).size > 150, 'de invoer is gevarieerd');
// snapshot-rondreis voor een NPC met de echte codec: rol en kleding-context komen terug
const leeg = new Proxy({}, {});
for (const e of invoer.slice(0, 40)) {
  const ctx = { area: e.buurt, rain: e.klasse === 'regen' || e.klasse === 'onweer', hot: e.klasse === 'mooi' };
  const data = new Proxy({ uiterlijk: [{ id: 3, kleding: '#aa3322', huid: '#d9aa82', zaad: e.seed + 0.5, agent: false, tas: false, lf: 2, look: null, draagt: null, rol: e.rol === 'politie' ? null : e.rol, wctx: X.wctxCode(ctx) }] }, { get: (t, k) => (k in t ? t[k] : typeof k === 'string' ? [] : undefined) });
  const d = X.leesExtra(X.codeerExtra(data, { x: 0, y: 0 })), u = d && d.uiterlijk[0];
  ok(u && u.zaad === e.seed + 0.5 && (e.rol === 'politie' ? !u.rol : u.rol === e.rol), 'zaad en rol komen terug uit de snapshot');
  if (!u.rol) continue;   // zonder rol geen kleding-context (een agent heeft zijn vaste uniform)
  const c2 = X.wctxLees(u.wctx);
  ok(c2.area === ctx.area.replace(/[^a-z0-9_-]/gi, '') && c2.rain === ctx.rain && c2.hot === ctx.hot, 'kleding-context komt terug');
  { const host = JSON.stringify(Object.entries(LK.adviesOutfit(e.seed + 0.5, u.rol, { ...ctx, hair: true, body: true }, e.lft)).sort()), gast = JSON.stringify(Object.entries(LK.adviesOutfit(u.zaad, u.rol, { ...c2, hair: true, body: true }, e.lft)).sort()); ok(host === gast, 'de gast bouwt dezelfde outfit als de host'); }
}
// speler-outfit: outfit-code rondreis (het bestaande outfit-bericht): nieuwe stukken, badkleding en een gegenereerde startlook
for (const sl of [...G.startLooks('tammo'), ...G.startLooks('tessa'), { worn: { top: 'bikinitop_triangel.koraal', bottom: 'bikinibroekje.koraal', shoes: 'teenslippers.zwart', neck: 'handdoek.wit' } }]) {
  const back = C.decodeOutfit(C.encodeOutfit(sl.worn)); const srt = (o) => JSON.stringify(Object.entries(o).sort()); ok(srt(back) === srt(sl.worn), 'outfit-code rondreis: ' + JSON.stringify(sl.worn));
}
// geen Math.random, klok of lokale instelling in de keuzecode
for (const f of ['outfitgenerator.js', 'outfitrol.js', 'leeftijdkleding.js', 'pedlook.js']) { const s = fs.readFileSync(new URL('../../game/js/' + f, import.meta.url), 'utf8').replace(/\/\/[^\n]*/g, ''); ok(!/Math\.random|Date\.now|performance\.now|localStorage|perfOff|FLAGS\./.test(s), `${f}: geen willekeur, klok of lokale instelling in de keuze`); }
{ const s = fs.readFileSync(new URL('../../game/js/clothing.js', import.meta.url), 'utf8'), a = s.indexOf('export function npcOutfit'), b = s.indexOf('export function shopProfiles'); ok(!/Math\.random|Date\.now|performance\.now/.test(s.slice(a, b)), 'clothing.js npcOutfit/npcLook/pedRole: geen willekeur of klok'); }
console.log(`kleding_gelijk_test: ${n} controles OK`);
