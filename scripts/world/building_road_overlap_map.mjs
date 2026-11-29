// Bovenaanzicht van de ergste gebouw-op-weg-plekken (voor de audit building_road_overlap_audit.mjs): schrijft een
// standalone pagina met per plek de wegen (breedte, brug/tunnel/voetpad gekleurd) en gebouwen.
//   node scripts/world/building_road_overlap_map.mjs <uitmap> [--window stadskanaal] [--n 12] [--gids a,b,c] [--all] [--after]
// --all neemt ook de panden die het spel zelf laat vallen (voor het beeld van voor de filter); --after tekent alleen wat het spel overhoudt.
import fs from 'node:fs';
import path from 'node:path';
import '../node3d.mjs';
import { worldDir } from '../lib/worldlocator.mjs';
const A = await import('./world_audit.mjs');
const PF = await import('../../game/js/propfilter.js');
const O = await import('./building_road_overlap_audit.mjs');
const args = process.argv.slice(2);
const out = path.resolve(args[0] || '.scr/stadskanaal-huis');
const arg = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const n = +(arg('--n') || 12);
const R = O.runOverlap(worldDir(), { window: arg('--window') === 'stadskanaal' ? O.STADSKANAAL_WINDOW : null, includeAll: args.includes('--all') });
const want = arg('--gids') ? new Set(arg('--gids').split(',').map(Number)) : null;
const pick = want ? R.rows.filter((r) => want.has(r.gid)) : (args.includes('--all') ? R.rows : R.bad).slice(0, n);
const W = A.loadWorld(worldDir());
const M = A.mapShim(W);
const after = args.includes('--after');
const R2 = 45;
const panels = pick.map((r) => {
  const roads = [...W.roads.near(r.x, r.y, R2 + 20)].map((q) => ({ p: q.pts, w: q.width || 4, c: q.cat, n: q.name }));
  const bridges = W.bridges.filter((q) => q.pts.some((p) => Math.abs(p[0] - r.x) < R2 + 40 && Math.abs(p[1] - r.y) < R2 + 40)).map((q) => ({ p: q.pts, w: q.width || 4, c: 'bridge' }));
  const bs = [...W.builds.near(r.x, r.y, R2 + 20)].filter((b) => !after || !PF.misplacedBuilding(M, b)).map((b) => ({ p: b.pts, g: b.gid, t: b.type, h: b.hm }));
  return { r, roads: roads.concat(bridges), bs };
});
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html><meta charset=utf-8><body style="margin:0;background:#222;color:#fff;font:12px sans-serif"><div id=g style="display:flex;flex-wrap:wrap"></div><script>
const P=${JSON.stringify(panels)};const R2=${R2};
for(const q of P){const d=document.createElement('div');d.style.margin='4px';const c=document.createElement('canvas');c.width=c.height=360;const k=360/(2*R2);
const x=c.getContext('2d');x.fillStyle='#4a6a3a';x.fillRect(0,0,360,360);
const T=(p)=>[(p[0]-q.r.x+R2)*k,(R2-(p[1]-q.r.y))*k];
for(const o of q.roads){x.beginPath();o.p.forEach((p,i)=>{const t=T(p);i?x.lineTo(t[0],t[1]):x.moveTo(t[0],t[1])});x.lineWidth=o.w*k;x.lineCap='butt';x.strokeStyle=o.c==='bridge'?'#c80':o.c==='foot'?'#a96':'#444';x.stroke();}
for(const b of q.bs){x.beginPath();b.p.forEach((p,i)=>{const t=T(p);i?x.lineTo(t[0],t[1]):x.moveTo(t[0],t[1])});x.closePath();x.fillStyle=b.g===q.r.gid?'rgba(255,40,40,.85)':'rgba(220,200,180,.85)';x.fill();x.strokeStyle='#000';x.lineWidth=1;x.stroke();}
d.appendChild(c);const l=document.createElement('div');l.textContent=q.r.type+' gid '+q.r.gid+' '+q.r.area+'m2 over '+q.r.over+'m2 ('+Math.round(q.r.share*100)+'%) '+q.r.hsrc+' @'+q.r.x+','+q.r.y;d.appendChild(l);g.appendChild(d);}
</script>`);
console.log('geschreven', pick.length, 'plekken');
