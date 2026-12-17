// De dure kant van het verkeer tijdens een rit: per frame de kosten van het bijwerken van het wegennet van de AI (trafficRoadGraph, applyRoadDelta)
// en van het kruispuntmodel (junctionModel: stadsmodel na signalVer, tegelknopen na junctionVer), over de echte tegels van een gestagede wereld
// (A7 en spoor, virtuele klok, zoals streamdrive.mjs). Dit zijn de pieken van Perf K (#1460): 10 tot 27 ms in een enkel frame in junctionYieldLimit,
// cityJunctionModel, signalised en buildPathInto.
//   node scripts/perf/trafficgraph_drive.mjs [--world=<map met world/>] [--root=<map met game/js>] [--route=a7|spoor|beide] [--speed=33] [--hz=30] [--meter]
// --meter: een levend frame-meetpunt (zoals in het spel), zodat het wegennet een grote wijzigingslijst over frames spreidt
// --root: een andere kopie van game/js (bv. de basis uit git archive) om voor en na naast elkaar te zetten.
import '../node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { findWorld } from '../lib/worldlocator.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argS = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const ROOT = path.resolve(argS('root', path.join(HERE, '..', '..')));
const WORLD = path.resolve(argS('world', process.env.GAME_WORLD || findWorld(path.join(HERE, '..', '..')) || path.join(HERE, '..', '..', 'desktop', 'build', 'game', 'world')));
const SPEED = Number(argS('speed', 33)), HZ = Number(argS('hz', 30));
const ROUTE = argS('route', 'beide');
export async function laadRit({ root = ROOT, wereld = WORLD, route: routeNaam = ROUTE, speed = SPEED, hz = HZ } = {}) {
  const imp = (f) => import(pathToFileURL(path.join(root, 'game', 'js', f)).href);
  const TW = await imp('tileworld.js');
  const TR = await imp('vehicle/traffic.js');
  const JN = await imp('junctions.js');
  const FB = (await imp('framebudget.js')).frameBudget;
  const source = {
    async read(file, off, len) { const fd = fs.openSync(path.join(wereld, file), 'r'); const b = new Uint8Array(len); fs.readSync(fd, b, 0, len, off); fs.closeSync(fd); return b; },
    async readAll(file) { return new Uint8Array(fs.readFileSync(path.join(wereld, file))); },
  };
  let clock = 0;
  const { world, store, index } = await TW.loadTileWorld('world/', { source, pool: false, now: () => clock, extra: [{ name: 'index-provincie.json' }, { name: 'index-corridor.json' }] });
  const g = index.layers.provincie.global;
  const place = (n) => { const q = g.places.find((x) => x.name === n) || g.stations.find((x) => x.name === n || x.key === n); if (!q) throw new Error('no place ' + n); return [q.x, q.y]; };
  const A7 = ['Groningen', 'Hoogezand', 'Zuidbroek', 'Scheemda', 'Winschoten', 'Bad Nieuweschans'].map(place);
  const RAIL = ['Groningen', 'Winsum', 'Warffum', 'Uithuizen', 'Roodeschool', 'Eemshaven'].map(place);
  const route = routeNaam === 'a7' ? A7 : routeNaam === 'spoor' ? RAIL : [...A7, ...RAIL.slice(1)];
  const acc = [0];
  for (let i = 1; i < route.length; i++) acc.push(acc[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]));
  const len = acc[acc.length - 1];
  const at = (s) => { s = Math.min(len, s); let i = 1; while (i < acc.length - 1 && acc[i] < s) i++; const t = (s - acc[i - 1]) / ((acc[i] - acc[i - 1]) || 1); return [route[i - 1][0] + (route[i][0] - route[i - 1][0]) * t, route[i - 1][1] + (route[i][1] - route[i - 1][1]) * t]; };

  // perFrame(f, world, { x, y }) mag per frame een vergelijking doen; maxFrames kapt de rit af. Per frame: follow, dan trafficRoadGraph en junctionModel.
  async function rij({ perFrame = null, maxFrames = Infinity, metGraaf = true, meter = false } = {}) {
    if (meter) { FB.reset(); FB.openFrame(); FB.closeFrame(); } // een levend frame-meetpunt: het wegennet verwerkt grote lijsten over frames
    const dt = 1000 / hz;
    const [x0, y0] = at(0);
    store.prefetch(x0, y0, { radius: 1500 });
    for (let k = 0; k < 100; k++) { clock += 20; await new Promise((r) => setImmediate(r)); world.tileQueue.run(1e9); }
    const rec = { graph: [], model: [], jv: 0, sv: 0, frames: 0 };
    let lastJ = -1, lastS = -1;
    for (let f = 0; f * dt / 1000 * speed < len && f < maxFrames; f++) {
      const s = f * dt / 1000 * speed, [x, y] = at(s), [x1, y1] = at(s + speed * 0.1);
      clock += dt;
      world.follow(x, y, { vx: (x1 - x) * 10, vy: (y1 - y) * 10, radius: 1500 }, 2);
      await new Promise((r) => setImmediate(r));
      if (meter) FB.openFrame();
      let t = performance.now();
      if (metGraaf) TR.trafficRoadGraph(world);
      rec.graph.push(performance.now() - t);
      t = performance.now();
      JN.junctionModel(world);
      rec.model.push(performance.now() - t);
      if (world.junctionVer !== lastJ) { rec.jv++; lastJ = world.junctionVer; }
      if (world.signalVer !== lastS) { rec.sv++; lastS = world.signalVer; }
      if (meter) FB.closeFrame();
      rec.frames++;
      if (perFrame) await perFrame(f, world, { x, y });
    }
    return rec;
  }
  return { world, TR, JN, rij, lengte: len };
}

export const heeftRitWereld = (wereld = WORLD) => fs.existsSync(path.join(wereld, 'index-provincie.json'));

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { rij, lengte } = await laadRit();
  const rec = await rij({ meter: process.argv.includes('--meter') });
  const stat = (a) => { const b = [...a].sort((x, y) => x - y), q = (p) => b[Math.min(b.length - 1, Math.floor(b.length * p))] || 0; return { n: b.length, sum: +b.reduce((x, y) => x + y, 0).toFixed(0), p99: +q(0.99).toFixed(2), max: +(b[b.length - 1] || 0).toFixed(1), over2: b.filter((v) => v > 2).length, over5: b.filter((v) => v > 5).length, over10: b.filter((v) => v > 10).length }; };
  console.log(`route ${ROUTE} ${(lengte / 1000).toFixed(1)} km, junctionVer-ophogingen ${rec.jv}, signalVer-ophogingen ${rec.sv}`);
  console.log('wegennet (ms per frame):', JSON.stringify(stat(rec.graph)));
  console.log('kruispuntmodel (ms per frame):', JSON.stringify(stat(rec.model)));
}
