// Kleding-generator (blok C, outfitgenerator.js): 200 zaden per rol geven genoeg onderscheidbare outfits, geen identieke buren, geen schreeuwende kleuren, hooguit een patroonstuk,
// de weer- en leeftijdsregels kloppen, de startlooks bestaan en alles is deterministisch. Zonder GPU.   node scripts/kleding_variatie_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const G = await import('../game/js/outfitgenerator.js');
const D = await import('../game/js/clothingdata.js');
const K = await import('../game/js/kledingcatalogus.js');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const sleutel = (w) => Object.entries(w).sort().map(([s, p]) => s + '=' + p).join(',');
const LOUD = new Set(['felrood', 'knalroze', 'geel', 'oranje', 'turquoise', 'mosterd']);
const PAT = (id) => (K.CAT_META[id] && K.CAT_META[id].stof && K.CAT_META[id].stof.startsWith('print_')) || id === 'breton_shirt' || id === 'bandshirt' || id === 'visserstrui';
const alle = new Set();
for (const [rol, lft] of [['student', 'student'], ['volwassen', 'volwassen'], ['bejaard', 'bejaard'], ['sport', 'student'], ['strand', 'student']]) {
  const set = new Set(); let vorige = null, identiek = 0;
  for (let s = 1; s <= 200; s++) {
    const g = G.outfitGenerator(rol, s, 'mooi', 14, 'buurt', lft), k = sleutel(g.worn);
    set.add(k); alle.add(k);
    if (vorige === k) identiek++;
    vorige = k;
    for (const [slot, p] of Object.entries(g.worn)) { const x = D.parsePiece(p); ok(x && x.item.slot === slot, `${rol}/${s}: ${p} past in ${slot}`); }
    ok(Object.values(g.worn).filter((p) => LOUD.has(D.parsePiece(p).color)).length <= 1, `${rol}/${s}: hooguit een felle kleur (${k})`);
    ok(Object.values(g.worn).filter((p) => PAT(p.split('.')[0])).length <= 1, `${rol}/${s}: hooguit een patroonstuk`);
    ok(g.worn.shoes && (g.worn.bottom || (g.worn.top && D.parsePiece(g.worn.top).item.kind === 'dress')), `${rol}/${s}: schoenen en onderstuk`);
  }
  ok(identiek <= 2, `${rol}: (bijna) geen identieke buren (${identiek})`);
  ok(set.size >= (rol === 'bejaard' || rol === 'strand' ? 60 : 100), `${rol}: ${set.size} onderscheidbare outfits uit 200`);
}
ok(alle.size >= 200, `samen ${alle.size} onderscheidbare outfits (>= 200)`);
// recepten per rol
const T = G.RECEPT_TELLING;
ok(T.student === 12 && T.volwassen === 8 && T.bejaard === 6 && T.sport === 5 && T.strand === 4, 'recepten per rol');
// uniformen en supporter: vaste pools met kleurvarianten
for (const rol of ['politie', 'brandweer', 'ambulance', 'gemeente', 'supporter']) { const a = G.outfitGenerator(rol, 3, 'mooi', 12, 'x', 'volwassen'); ok(a.worn.top || a.worn.outer, `${rol}: een outfit`); }
ok(new Set(Array.from({ length: 40 }, (_, s) => sleutel(G.outfitGenerator('politie', s, 'mooi', 12, 'x', 'volwassen').worn))).size >= 3, 'politie heeft kleurvarianten');
// weer: bij mooi weer weinig dikke stukken (<= 12%), bij slecht weer 35 tot 80%
const dik = (kl, rol, lft) => { let c = 0; const N = 400; for (let s = 1; s <= N; s++) if (Object.values(G.outfitGenerator(rol, s, kl, 14, 'x', lft).worn).some((p) => G.DIK.has(p.split('.')[0]))) c++; return c / N; };
for (const rol of ['student', 'volwassen', 'bejaard']) {
  const lft = rol === 'bejaard' ? 'bejaard' : rol === 'student' ? 'student' : 'volwassen';
  const mooi = dik('mooi', rol, lft); ok(mooi <= 0.12, `${rol}: mooi weer ${mooi}`);
  for (const kl of ['koel', 'wind', 'regen', 'onweer']) { const x = dik(kl, rol, lft); ok(x >= 0.35 && x <= 0.85, `${rol}/${kl}: ${x}`); }
}
// de weerklasse komt uit dag en uur en is deterministisch; zomerverdeling
const telling = {}; for (let d = 0; d < 400; d++) for (const u of [8, 14, 20]) { const k = G.kledingweer(null, u, d).klasse; telling[k] = (telling[k] || 0) + 1; }
ok(telling.mooi / 1200 > 0.35 && telling.mooi / 1200 < 0.55 && (telling.regen || 0) > 40, 'zomerverdeling van de weerklassen');
ok(G.kledingweer(null, 14, 7).klasse === G.kledingweer(null, 14, 7).klasse && G.kledingweer('regen', 3).nat, 'weerklasse deterministisch en gedeeld');
// leeftijd: een bejaarde draagt (bijna) nooit een bikini, crop of sportbh, een student wel eens een crop; het advies is een kans, geen filter
const tel = (lft, ids, rol) => { let c = 0; for (let s = 1; s <= 300; s++) if (Object.values(G.outfitGenerator(rol, s, 'mooi', 14, 'x', lft).worn).some((p) => ids.includes(p.split('.')[0]))) c++; return c; };
ok(tel('bejaard', ['crop_cami', 'crop_longsleeve', 'bikinitop_triangel', 'sportbh_racerback', 'halter_minijurk', 'rokje_ruches'], 'bejaard') === 0, 'bejaarden-recepten kennen geen crop of bikini');
ok(tel('student', ['crop_cami', 'crop_longsleeve', 'halter_bloem'], 'student') > 20, 'studenten dragen vaker crops');
const w1 = tel('student', ['comfortschoenen'], 'volwassen'), w2 = tel('bejaard', ['comfortschoenen'], 'volwassen'); ok(w1 <= w2, 'het advies weegt mee');
// startlooks
for (const k of ['tammo', 'tessa']) { const s = G.startLooks(k); ok(s.length >= 6 && s.length <= 8, `${k}: ${s.length} startlooks`); ok(new Set(s.map((x) => sleutel(x.worn))).size === s.length, `${k}: startlooks verschillen`); }
// determinisme
ok(sleutel(G.outfitGenerator('student', 77, 'regen', 9, 'a', 'student').worn) === sleutel(G.outfitGenerator('student', 77, 'regen', 9, 'a', 'student').worn), 'zelfde invoer, zelfde outfit');
console.log(`kleding_variatie_test: ${n} controles OK`);
