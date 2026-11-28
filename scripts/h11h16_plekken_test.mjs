// De vaste plekken van de reisscènes van H11 tot en met H16 op de echte kaart (zonder spel, zonder Electron): staat niemand en geen camera in een
// gebouw of in water, knipt de camera niet door een gebouw en kijkt hij niet door een gebouw naar de spreker? De plek (place in de spec) ligt
// op of bij een weg (het perron: op het spoor van het station). Zonder game/world met de provincie slaat de test zich over (exit 0).
//   node scripts/h11h16_plekken_test.mjs
// De wereld-audit met Electron (scripts/qa/cutscene_wereld_audit.mjs) blijft het eindoordeel (bomen, geparkeerde voertuigen); dit is de voorronde.
import { laadKaart } from './lib/kaart_plekken_h11h16.mjs';
import { toets, lokaleFrames, slechtste } from './lib/plek_toets_h11h16.mjs';
import { H11H16_SCENES, bouwScene } from './lib/h11h16_scenes.mjs';
import { sceneSpec } from '../game/js/cutscenes_akte1.js';
import { wgsToWorld } from '../game/js/rdnew.js';

let fails = 0, n = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', name, extra); } };

// alleen de scènes met een eigen plek op de kaart; een plek van het spel (het tuinbankje van Beppe) hangt van de wegen en de grens af en wordt in het spel gekozen
const mijn = H11H16_SCENES.map((s) => ({ ...s, spec: sceneSpec(s.key) })).filter((s) => s.spec && s.spec.place);
const punten = [];
for (const s of mijn) {
  const pl = s.spec.place;
  ok(Array.isArray(pl.at) && Number.isFinite(pl.at[0]), `${s.key}: de plek heeft coördinaten`);
  if (Array.isArray(pl.at)) punten.push([pl.at[0], pl.at[1]]);
}
const kaart = punten.length ? await laadKaart(punten, { marge: 200 }) : null;
if (!kaart) {
  console.log('h11h16_plekken_test: SKIP (geen game/world met de provincie); alleen de coördinaten zijn gecontroleerd');
  process.exit(fails ? 1 : 0);
}
// stations en spoor: het perron van Veendam staat naast het echte spoor
const SPOOR = new Set(['h14-perron']);
// bewuste uitzonderingen op de weg-eis: de scène speelt in een gebouw (de kantoorset zoekt zelf een pand) of heeft een plek van het spel
const BINNEN = new Set(['h11-inschrijving', 'K3']);

for (const s of mijn) {
  const pl = s.spec.place;
  const sp = s.spec;
  if (pl.spot) { ok(true, `${s.key}: plek van het spel (tuinbankje), terugval ${JSON.stringify(pl.at)}`); continue; }
  const p = (([x, y]) => ({ x, y, facing: (pl.facing || 0) * Math.PI / 180 }))(wgsToWorld(pl.at[0], pl.at[1]));
  const q = kaart.vraagXY(p.x, p.y);
  const b = bouwScene(s.key, s.scene, s.from || 0, { lead: sp.lead != null ? sp.lead : 0.6, tail: sp.tail || 0 });
  if (BINNEN.has(s.key)) {
    // de scène speelt in een echt pand (set 'loket' of 'kantoor'): het anker staat bij een gebouw, niet in open veld
    ok(kaart.afstandGebouw(p.x, p.y, 120) < 120, `${s.key}: er staat een gebouw bij de plek voor de binnenset (${kaart.afstandGebouw(p.x, p.y, 120).toFixed(0)} m)`);
    continue;
  }
  ok(!q.water, `${s.key}: de plek ligt niet in het water`);
  ok(!q.gebouw, `${s.key}: de plek ligt niet in een gebouw`);
  if (SPOOR.has(s.key)) {
    ok(kaart.map.railNear(p.x, p.y, 6).some((r) => !r.service), `${s.key}: er ligt een spoor naast de plek (de trein staat 3,6 m links van het anker)`);
    const trein = [p.x - Math.sin(p.facing) * 3.6, p.y + Math.cos(p.facing) * 3.6];
    ok(kaart.map.railNear(trein[0], trein[1], 2.5).length > 0, `${s.key}: de trein staat op het spoor`);
  } else {
    ok(q.wegAfstand <= 40, `${s.key}: de plek ligt hoogstens 40 m van een weg`, q.wegAfstand.toFixed(0));
  }
  const frames = lokaleFrames(b.comp, b.total, 0.5);
  const r = toets(kaart, frames, { x: p.x, y: p.y, facing: p.facing ?? 0, z: 0 });
  ok(r.acteur === 0, `${s.key}: niemand staat in een gebouw of in het water`, JSON.stringify(r));
  ok(r.camIn === 0, `${s.key}: de camera staat nooit in een gebouw`, JSON.stringify(r));
  ok(r.camDoor === 0, `${s.key}: de camera knipt niet door een gebouw`, JSON.stringify(r));
  ok(r.zicht === 0, `${s.key}: de camera kijkt niet door een gebouw naar de spreker`, JSON.stringify(r));
  ok(r.prop === 0, `${s.key}: geen voorwerp staat in een gebouw`, JSON.stringify(r));
  ok(slechtste(r) === 0, `${s.key}: de plek is schoon`);
}
console.log(`h11h16_plekken_test: ${n} controles${fails ? `, ${fails} MISLUKT` : ' ok'}`);
process.exit(fails ? 1 : 0);
