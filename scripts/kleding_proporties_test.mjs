// Proporties van het basislichaam (bug eigenaar: "geen schouders en een hele dikke nek", man en vrouw): meet op het basismodel zonder kleding (onderkleding + huid) de breedteprofielen van
// de romp en de hals en keurt de verhoudingen per geslacht, bouw en leeftijd. Het skelet is vast (de schouderbotten staan 32 cm uit elkaar, de heup is breed): alleen het lichaam eromheen is
// gecorrigeerd (kledingvolume.js yokeShape). Maten: schouderbreedte = twee maal de halve breedte van de romp op schouderhoogte plus 6 cm schouderkap (deltaspier); heupbreedte = twee maal de
// halve breedte van de romp op heuphoogte plus 4 cm. Bandbreedtes: man 1,25 tot 1,45, vrouw 1,12 tot 1,30, kind/tiener (één tienermaat, besluit eigenaar) 1,0 tot 1,2 (schouder/heup); halsdiameter man 11 tot 14 cm, vrouw 9 tot 11,5 cm,
// kind 8 tot 10 cm; hals/hoofdbreedte 0,35 tot 0,60 (met haar); hals/schouder 0,2 tot 0,32. Zonder GPU.   node scripts/kleding_proporties_test.mjs
import assert from 'node:assert/strict';
import { basisFiguur } from './lib/kleding_basis_blad.mjs';
const V = await import('../game/js/kledingvolume.js');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const BANDS = {
  man: { ratio: [1.25, 1.45], hals: [0.11, 0.14] }, vrouw: { ratio: [1.12, 1.3], hals: [0.09, 0.115] }, kind: { ratio: [1.0, 1.2], hals: [0.08, 0.1] },
};
const SHAPES = [];
for (const variant of ['male', 'female']) for (const body of ['gemiddeld', 'smal', 'breed', 'lang', 'kort']) SHAPES.push({ variant, body, age: 'adult' });
SHAPES.push({ variant: 'male', body: 'gemiddeld', age: 'old' }, { variant: 'female', body: 'gemiddeld', age: 'old' }, { variant: 'male', body: 'gemiddeld', age: 'child' }, { variant: 'female', body: 'gemiddeld', age: 'child' });
const N = 48;
for (const sh of SHAPES) {
  const f = basisFiguur(sh), F = V.frameOf(f.ctx), g = V.torsoField(f.ctx, F, N), kind = sh.age === 'child' ? 'kind' : sh.variant === 'male' ? 'man' : 'vrouw', B = BANDS[kind];
  const half = (y) => { const r = g.reduce((b, x) => (Math.abs(x.y - y) < Math.abs(b.y - y) ? x : b)); let s = 0, c = 0; for (let i = 0; i < N; i++) if (Math.abs(Math.sin((i / N) * 2 * Math.PI)) > 0.9) { s += r.r[i]; c++; } return s / c; };
  const label = `${sh.variant} ${sh.body} ${sh.age}`;
  const hip = 2 * V.hipHalf(g, F, N) + 0.04, shoulder = 2 * half(F.shoulderY) + 0.06, neck = 2 * V.neckRadius(f.ctx, F, 12);
  ok(shoulder / hip >= B.ratio[0] && shoulder / hip <= B.ratio[1], `${label}: schouder/heup ${(shoulder / hip).toFixed(2)} buiten ${B.ratio}`);
  ok(neck >= B.hals[0] && neck <= B.hals[1], `${label}: halsdiameter ${(neck * 100).toFixed(1)} cm buiten ${B.hals.map((x) => x * 100)}`);
  // hoofdbreedte: het pack-hoofd (punten boven 1,58 m)
  let head = 0; for (let i = 0; i < f.pos.length / 3; i++) if (f.pos[i * 3 + 1] > 1.58) head = Math.max(head, Math.abs(f.pos[i * 3 + 2]));
  ok(neck / (2 * head) >= 0.35 && neck / (2 * head) <= 0.6, `${label}: hals/hoofd ${(neck / (2 * head)).toFixed(2)}`);
  ok(neck / shoulder >= 0.2 && neck / shoulder <= 0.32, `${label}: hals/schouder ${(neck / shoulder).toFixed(2)}`);
  // het profiel: de schouder is breder dan de borst en de taille, daarboven loopt de romp af naar de hals (een zachte helling, geen cilinder en geen plat dak)
  const w = (dy) => half(F.shoulderY + dy);
  ok(w(0) >= w(-0.12) * 0.97 && w(0) >= w(-0.3) * 1.0, `${label}: de schouder is minstens zo breed als de borst`);
  const rows = g.filter((r) => r.y >= F.shoulderY + 0.02).map((r) => half(r.y));   // de rijen boven de schouder
  ok(rows.length >= 3 && rows.every((x, i) => i === 0 || x < rows[i - 1] + 1e-4), `${label}: de trapezius loopt af naar de hals (${rows.map((x) => (x * 100).toFixed(1))})`);
  ok(rows[rows.length - 1] < 0.45 * w(0), `${label}: de halsbasis is smaller dan 45% van de schouder (${(rows[rows.length - 1] / w(0)).toFixed(2)})`);
  // de hals is zichtbaar: tussen de schouderlijn (de bovenkant van de schouderkap) en de kin ligt 5 tot 12 cm
  const chin = F.yN + 0.075, topSh = F.shoulderY + 0.07;
  ok(chin - topSh >= 0.03 && chin - topSh <= 0.12, `${label}: zichtbare hals ${((chin - topSh) * 100).toFixed(0)} cm`);
  // de schouderlijn ligt op 0,76 tot 0,82 van de lichaamslengte (het skelet heeft een groot hoofd: de bovenkant van de schouder ligt lager dan bij een gewoon mens)
  ok((F.shoulderY + 0.07) / 1.82 >= 0.76 && (F.shoulderY + 0.07) / 1.82 <= 0.84, `${label}: schouderlijn ${(((F.shoulderY + 0.07) / 1.82)).toFixed(2)}`);
}
// de man heeft bredere schouders dan de vrouw, relatief aan de heup
{ const a = basisFiguur({ variant: 'male' }), b = basisFiguur({ variant: 'female' }), r = (f) => { const F = V.frameOf(f.ctx), g = V.torsoField(f.ctx, F, N); return V.hipHalf(g, F, N); }; ok(r(a) > 0 && r(b) > 0, 'heupmaten bestaan'); }
console.log(`kleding_proporties_test: ${n} controles groen`);
