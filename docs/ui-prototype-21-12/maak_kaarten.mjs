// Tekent de kaarten van het prototype uit de echte wereldtegels, in een nieuw, voller kaartpalet (voorstel zeef-3).
// Vlakken zijn herkenbaar op kleur én helderheid; geel en felroze blijven vrij, want die zijn van de route en van gevaar.
// Draaien: node docs/ui-prototype-21-12/maak_kaarten.mjs <map met game/world>   (de wereld staat niet in git; alleen lezen)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchChrome, tmpProfile } from '../../scripts/qa/chrome_page_harness.mjs';
import { decodeCompressed } from '../../game/js/tilestore.js';
import { SECTION } from '../../game/js/gdt.js';
import { PIRAMIDE_OUD, PIRAMIDE_ZEEF1, piramideNieuw } from '../../game/js/kaartkleuren.js';
const here = path.dirname(fileURLToPath(import.meta.url));
const world = path.resolve(process.argv[2] || path.join(here, '../../game/world'));
const ZEEF3 = { land: '#f6ecd3', weide: '#dfe6b4', park: '#a5cf8b', bos: '#6fae72', water: '#58aecb', waterrand: '#1f6d8c', huis: ['#e8c6ad', '#e2bba2', '#ecccb2', '#dfbdac', '#e6caa6'], kerk: '#c2453c', weg: '#ffffff', wegrand: '#a08a6c', hoofdweg: '#f4a261', hoofdrand: '#8a4a1c', fiets: '#c8553d', voet: '#b59f7e', spoor: '#2b2822', spoorstip: '#f6ecd3', buiten: '#ddd3ba', zee: '#8fcbdc' };
const index = JSON.parse(fs.readFileSync(path.join(world, 'index.json'), 'utf8'));
const data = { green: [], water: [], buildings: [], roads: [], rails: [] };
const packs = {};
const round = (pts) => pts.map(([x, y]) => [Math.round(x), Math.round(y)]);
for (const m of Object.values(index.tiles)) {
  if (m.i < -4 || m.i > 4 || m.j < -4 || m.j > 3) continue;
  const b = packs[m.pack] ??= fs.readFileSync(path.join(world, index.packs[m.pack].file));
  const t = await decodeCompressed(new Uint8Array(b.subarray(m.off, m.off + m.len)));
  for (const s of t.sections) for (const r of s.rows || []) {
    if (s.type === SECTION.GREEN) data.green.push([r.kind, round(r.pts)]);
    else if (s.type === SECTION.WATER) data.water.push(round(r.pts));
    else if (s.type === SECTION.BUILDINGS) data.buildings.push([r.type === 'church' || /kerk|toren/i.test(r.name || '') ? 1 : 0, round(r.pts)]);
    else if (s.type === SECTION.ROADS) data.roads.push([r.cat, r.width, round(r.pts)]);
    else if (s.type === SECTION.RAILS) data.rails.push(round(r.pts));
  }
}
console.log(Object.entries(data).map(([k, v]) => `${k} ${v.length}`).join(', '));
// naam, middelpunt (wereldmeters), meters per pixel, breedte en hoogte in pixels
const VIEWS = [['kaart-stad', 60, 130, 3.1, 1800, 1100, 0], ['kaart-centrum', 80, 170, 1, 1800, 1300, 1], ['kaart-mini', 200, 0, .5, 1600, 1200, 1]];
// de kortste weg over de echte straten (Dijkstra op de knikpunten van de wegen), voor de route op kaart en minimap
const nodes = new Map();
for (const [cat, , pts] of data.roads) { if (cat === 'foot') continue; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1].join(), b = pts[i].join(), d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); for (const [x, y] of [[a, b], [b, a]]) { if (!nodes.has(x)) nodes.set(x, []); nodes.get(x).push([y, d]); } } }
const near = (x, y) => { let best = '', bd = 1e9; for (const k of nodes.keys()) { const [a, b] = k.split(','), d = Math.hypot(a - x, b - y); if (d < bd && nodes.get(k).length) { bd = d; best = k; } } return best; };
const route = (from, to) => { const s = near(...from), e = near(...to), dist = new Map([[s, 0]]), prev = new Map(), open = new Set([s]); while (open.size) { let u = null, ud = 1e9; for (const k of open) if (dist.get(k) < ud) { ud = dist.get(k); u = k; } open.delete(u); if (u === e) break; for (const [v, d] of nodes.get(u)) if (ud + d < (dist.get(v) ?? 1e9)) { dist.set(v, ud + d); prev.set(v, u); open.add(v); } } const out = [e]; while (prev.has(out[0])) out.unshift(prev.get(out[0])); return out.map((k) => k.split(',').map(Number)); };
const stad = JSON.parse(fs.readFileSync(path.join(here, '../../game/stad.json'), 'utf8')).meta;
const global = JSON.parse(fs.readFileSync(path.join(world, 'index-provincie.json'), 'utf8')).global;
const pt = (l, n) => l.slice(0, n).map((p) => [Math.round(p.x), Math.round(p.y)]);
const inCity = (l) => l.filter((p) => Math.abs(p.x) < 2600 && Math.abs(p.y) < 1700);
const spread = (l, min) => l.reduce((o, p) => (o.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > min) ? [...o, p] : o), []);
const kd = {
  beelden: Object.fromEntries(VIEWS.map(([n, x, y, m, w, h]) => [n, { x, y, m, w, h }])), grunn: { x0: global.map.x0, y0: global.map.y0, m: 40, w: 2048, h: 2560 },
  routes: { lopen: route([420, -60], [16, 256]), rijden: route([870, 330], [16, 256]) },
  punten: { horeca: pt(spread(inCity(stad.horeca), 330), 26), winkel: pt(spread(inCity(stad.shops), 260), 18), politie: pt(stad.policeStations, 2), dokter: pt([stad.hospital, ...stad.careSites], 7), garage: pt(spread(inCity(stad.garages), 500), 8) },
  buurten: spread(inCity(stad.neighbourhoodPoints), 420).map((p) => [p.name, Math.round(p.x), Math.round(p.y)]), plaatsen: global.places.filter((p) => p.pop > 7000 || ['Uithuizen', 'Zoutkamp', 'Bourtange', 'Warffum', 'Lauwersoog'].includes(p.name)).map((p) => [p.name, Math.round(p.x), Math.round(p.y)]),
};
fs.writeFileSync(path.join(here, 'kaartdata.js'), `// Gemaakt door maak_kaarten.mjs uit de wereld van het spel (kaartgegevens: OpenStreetMap-bijdragers). Niet met de hand wijzigen.\nwindow.GDE_KAART = ${JSON.stringify(kd)};\n`);
console.log('route', kd.routes.lopen.length, kd.routes.rijden.length, 'buurten', kd.buurten.length, kd.plaatsen.map((p) => p[0]).join(' '));
const prov = JSON.parse(fs.readFileSync(path.join(world, 'index-provincie.json'), 'utf8'));
const pm = prov.global.map;
const tiles = fs.readdirSync(path.join(world, 'provmap')).filter((f) => f.startsWith('z2-')).map((f) => [...f.match(/z2-(\d+)_(\d+)/).slice(1).map(Number), 'data:image/png;base64,' + fs.readFileSync(path.join(world, 'provmap', f)).toString('base64')]);
const tmp = path.join(tmpProfile('gde-kaartdata'), 'k.html');
fs.writeFileSync(tmp, `<script>const D=${JSON.stringify(data)},TILES=${JSON.stringify(tiles)};</script>`);
const c = await launchChrome({ debugPort: 9195, profileDir: tmpProfile('gde-kaarten'), url: pathToFileURL(tmp).href, args: [] });
const save = (name, url) => { const f = path.join(here, 'img', name + '.webp'); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log(name, Math.round(fs.statSync(f).size / 1024), 'kB'); };
try {
  for (let i = 0; i < 40 && !(await c.evalJs('typeof D!=="undefined"&&typeof TILES!=="undefined"')); i++) await new Promise((r) => setTimeout(r, 150));
  for (const [name, cx, cy, m, w, h, fine] of VIEWS) save(name, await c.evalJs(`(()=>{const P=${JSON.stringify(ZEEF3)},m=${m},c=document.createElement('canvas');c.width=${w};c.height=${h};const g=c.getContext('2d');g.fillStyle=P.land;g.fillRect(0,0,${w},${h});g.lineJoin=g.lineCap='round';
    const path=(pts,z)=>{g.beginPath();pts.forEach(([x,y],i)=>g[i?'lineTo':'moveTo']((x-${cx})/m+${w / 2},(y-${cy})/m+${h / 2}));if(z)g.closePath()};
    for(const [k,p] of D.green.sort((a,b)=>(b[0]==='meadow')-(a[0]==='meadow'))){path(p,1);g.fillStyle=k==='forest'||k==='wood'?P.bos:k==='meadow'?P.weide:P.park;g.fill()}
    for(const p of D.water){path(p,1);g.fillStyle=P.water;g.fill()}if(m<2.5)for(const p of D.water){path(p,1);g.strokeStyle=P.waterrand;g.lineWidth=2;g.stroke()}
    for(const [k,p] of D.buildings){path(p,1);g.fillStyle=k?P.kerk:P.huis[Math.abs(p[0][0]+p[0][1])%5];g.fill();if(m<.8){g.strokeStyle='rgba(120,70,45,.35)';g.lineWidth=1;g.stroke()}}
    const O={foot:0,cycle:1,minor:2,normal:3,major:4},R=D.roads.sort((a,b)=>O[a[0]]-O[b[0]]),B=(k,wd)=>k==='major'?Math.max(wd/m,${fine ? 6 : 3.6}):k==='normal'?Math.max(wd/m*.85,${fine ? 4 : 2}):k==='minor'?Math.max(wd/m*.7,${fine ? 2.6 : 1}):1.3;
    if(${fine})for(const [k,,p] of R)if(k==='foot'||k==='cycle'){path(p);g.strokeStyle=k==='cycle'?P.fiets:P.voet;g.globalAlpha=k==='cycle'?.75:.6;g.lineWidth=1.3;g.stroke();g.globalAlpha=1}
    for(const [k,wd,p] of R){if(k==='foot'||k==='cycle'||(!${fine}&&k==='minor'))continue;path(p);g.strokeStyle=k==='major'?P.hoofdrand:P.wegrand;g.lineWidth=B(k,wd)+${fine ? 2 : 1.4};g.stroke()}
    for(const [k,wd,p] of R){if(k==='foot'||k==='cycle')continue;path(p);g.strokeStyle=k==='major'?P.hoofdweg:P.weg;g.lineWidth=B(k,wd);g.stroke()}
    for(const p of D.rails){path(p);g.strokeStyle=P.spoor;g.lineWidth=${fine ? 5 : 3};g.setLineDash([]);g.stroke();g.strokeStyle=P.spoorstip;g.lineWidth=${fine ? 2.4 : 1.4};g.setLineDash([7,7]);g.stroke();g.setLineDash([])}
    return c.toDataURL('image/webp',.8)})()`));
  const van = pm.palet === 'zeef-2' ? piramideNieuw() : pm.palet === 'zeef-1' ? PIRAMIDE_ZEEF1 : PIRAMIDE_OUD;
  
  const raw = await c.evalJs(`(async()=>{const W=${512 * (1 + Math.max(...tiles.map((t) => t[0])))},H=${512 * (1 + Math.max(...tiles.map((t) => t[1])))},c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');for(const [x,y,s] of TILES){const i=new Image();i.src=s;await i.decode();g.drawImage(i,x*512,y*512)}window.PC=c;return [W,H]})()`);
  // de provinciekaart is een plaatje in vaste kleuren: elke pixel krijgt de kleur van zijn soort in het nieuwe palet
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const naar = Object.fromEntries(Object.entries({ green: ZEEF3.weide, forest: ZEEF3.bos, water: ZEEF3.water, waterEdge: ZEEF3.waterrand, building: '#c98a68', minor: '#cbb48c', normal: '#8a7350', major: ZEEF3.hoofdrand, cycle: ZEEF3.fiets, rail: ZEEF3.spoor }).map(([k, v]) => [k, hex(v)]));
  await c.evalJs(`(()=>{const V=${JSON.stringify(van)},N=${JSON.stringify(naar)},g=PC.getContext('2d'),d=g.getImageData(0,0,PC.width,PC.height),k=Object.keys(V);for(let i=0;i<d.data.length;i+=4){if(!d.data[i+3])continue;let b=k[0],q=1e9;for(const n of k){const o=V[n],e=(o[0]-d.data[i])**2+(o[1]-d.data[i+1])**2+(o[2]-d.data[i+2])**2;if(e<q){q=e;b=n}}for(let j=0;j<3;j++)d.data[i+j]=N[b][j]}g.putImageData(d,0,0)})()`);
  // land, zee en buurprovincies: de echte grens van de provincie; de zee ligt boven de kust
  const coast = global.edge.coast; let kust = [];
  for (const i of [48, 47, 49, 41, 39, 40, 37, 35, 36, 34, 33, 31, 30, 32, 21, 22, 24, 20, 9, 5, 2, 3, 6, 4]) kust = kust.concat(round(coast[i].pts));
  const zee = [[52000, -43500], [52000, -5000], ...kust, [-31000, -20100], [-31000, -43500]];
  const buur = [[-31000, -20100], [-28650, -20112], [-25190, -20974], [0, 0], [42193, -7925], [52000, -8500], [52000, 61000], [-31000, 61000]];
  save('kaart-grunn', await c.evalJs(`(()=>{const c=document.createElement('canvas');c.width=PC.width;c.height=PC.height;const g=c.getContext('2d'),Z=${JSON.stringify(ZEEF3)};const pad=(l)=>{g.beginPath();l.forEach(([x,y],i)=>g[i?'lineTo':'moveTo']((x-(${pm.x0}))/40,(y-(${pm.y0}))/40));g.closePath()};
    g.fillStyle=Z.zee;g.fillRect(0,0,c.width,c.height);pad(${JSON.stringify(buur)});g.fillStyle=Z.buiten;g.fill();for(const l of ${JSON.stringify(global.outline.map((l) => round(l)))}){pad(l);g.fillStyle=Z.land;g.fill();g.save();g.clip();g.drawImage(PC,0,0);g.restore();pad(l);g.strokeStyle='#1d1b17';g.lineWidth=5;g.lineJoin='round';g.stroke()}pad(${JSON.stringify(zee)});g.fillStyle=Z.zee;g.fill();g.beginPath();${JSON.stringify(kust)}.forEach(([x,y],i)=>g[i?'lineTo':'moveTo']((x-(${pm.x0}))/40,(y-(${pm.y0}))/40));g.strokeStyle='#1d1b17';g.lineWidth=5;g.stroke();return c.toDataURL('image/webp',.82)})()`));
  console.log(raw);
} finally { await c.close(); }
