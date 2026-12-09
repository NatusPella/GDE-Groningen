// Treinhoorn (#1467): blaast een trein hooguit één keer per vertrek van een halte, ook als de klok heen en weer springt?
// Draait de echte railway.js (rooster, ambient treinen, blokstelsel) op de echte kaart met het echte rooster, in beeldstappen van 1/30 s.
//  1. Gewone klok (een speluur per echte minuut): elke hoorn klinkt op het spoor bij een halte, nooit op (0, 0).
//  2. Klok die heen en weer springt (zaagtand van 0,4 s, zoals een gast die zijn klok bijstelt of een harnas dat hem vastzet):
//     per plek van 50 m hooguit twee hoorns in 60 s (voor de fix: een hoorn per 0,4 s, 5.276 in 6,5 minuut).
// Zonder gebouwde wereld (game/world of GAME_WORLD) slaat hij over.
//   GAME_WORLD=<wereld> node scripts/treinhoorn_test.mjs [--minuten=4]
import fs from 'node:fs';
import { heeftStationkaart, laadStationKaart } from './lib/stationkaart.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const MINUTEN = +arg('minuten', 4);
if (!heeftStationkaart()) { console.log('treinhoorn_test: geen gebouwde wereld, overgeslagen'); process.exit(0); }

let fouten = 0, controles = 0;
const ok = (c, m) => { controles++; if (!c) { fouten++; console.log('FOUT', m); } };
const K = await laadStationKaart();
const RW = K.RW;
const { createServiceSource } = await import('../game/js/trainservice.js');
const rooster = JSON.parse(fs.readFileSync(new URL('../game/trainschedule.json', import.meta.url), 'utf8'));
const mkWorld = (x, y) => ({ map: K.map, vehicles: [], pedestrians: [], player: { x, y, angle: 0, vx: 0, vy: 0, z: 0, gz: 0, radius: 0.35 }, companion: null, time: 0, clock: 0, money: 0, wanted: 0, input: { isDown: () => false, wasPressed: () => false, consume() {}, reset() {} }, onRespawn: [], audioEvents: [], particles: [], addMessage() {}, health: 100, armor: 0 });
const DT = 1 / 30;
// de haltes op de kaart: een hoorn hoort daar te klinken (de trein vertrekt; hooguit een treinlengte verder)
const haltes = [];
for (const r of RW.getRoutes()) for (const s of r.stops) if (!s.offmap && s.s >= -50 && s.s <= r.len + 50) haltes.push(RW.routePoint(r, s.s));
const bijHalte = (x, y) => haltes.some((p) => Math.hypot(p[0] - x, p[1] - y) < 250);
let hoofd = null;
for (const r of RW.getRoutes()) { const s = r.stops.find((q) => q.name === 'Groningen Hoofdstation' && !q.offmap); if (s) { hoofd = RW.routePoint(r, s.s); break; } }

function draai({ van, seconden, klok, px, py }) {
  RW.initRailway(mkWorld(0, 0));
  RW.setTreinDienst(createServiceSource({ rooster: () => rooster, routes: RW.getRoutes, dagsoort: () => 'werk', klok: (w) => w.clock || 0, opties: RW.treinDienstOpties }));
  const w = mkWorld(px + 8, py + 8);
  const hoorns = [];
  const stappen = Math.round(seconden / DT);
  for (let i = 0; i < stappen; i++) {
    w.time += DT;
    w.clock = klok(van, i * DT);
    w.audioEvents.length = 0;
    RW.updateRailway(DT, w);
    for (const e of w.audioEvents) if (e.kind === 'train_horn') hoorns.push({ x: e.x, y: e.y, t: w.time });
  }
  return hoorns;
}
const perCel = (hoorns) => {
  const m = new Map();
  for (const h of hoorns) { const k = `${Math.round(h.x / 50)},${Math.round(h.y / 50)}`; m.set(k, (m.get(k) || 0) + 1); }
  return m;
};

// 1. gewone klok
{
  const hoorns = draai({ van: 7.5, seconden: MINUTEN * 60, klok: (van, s) => (van + s / 60) % 24, px: hoofd[0], py: hoofd[1] });
  ok(hoorns.length > 20, `gewone klok: er vertrekken treinen (${hoorns.length} hoorns in ${MINUTEN} min)`);
  const los = hoorns.filter((h) => !bijHalte(h.x, h.y));
  ok(los.length === 0, `gewone klok: ${los.length} hoorns niet bij een halte, bv. ${los.slice(0, 3).map((h) => `${h.x.toFixed(0)},${h.y.toFixed(0)}`).join(' ')}`);
  console.log(`gewone klok: ${hoorns.length} hoorns in ${MINUTEN} min, ${los.length} buiten een halte`);
}
// 2. klok die heen en weer springt: een zaagtand van 0,4 s rond een vaste tijd, op een paar tijden van de dag
for (const van of [7.5, 12.2, 17.75, 20.4]) {
  const hoorns = draai({ van, seconden: 60, klok: (v, s) => (v + (s % 0.4) / 60) % 24, px: hoofd[0], py: hoofd[1] });
  const cellen = perCel(hoorns);
  const ergste = Math.max(0, ...cellen.values());
  ok(ergste <= 2, `springende klok om ${van}: ${ergste} hoorns op één plek in 60 s (${hoorns.length} in totaal)`);
  console.log(`springende klok om ${van}: ${hoorns.length} hoorns in 60 s, hooguit ${ergste} op één plek`);
}
console.log(`treinhoorn_test: ${controles - fouten}/${controles} goed`);
process.exit(fouten ? 1 : 0);
