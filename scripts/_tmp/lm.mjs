import { HERKENNINGSPUNTEN as H } from '../../game/js/herkenningspunten.js';
import { wgsToWorld } from '../../game/js/rdnew.js';
const areas = {
 centrum:[53.2194,6.5665], noorden:[53.2268,6.5586], oost:[53.2130,6.5763], zuid:[53.2050,6.5650], west:[53.2200,6.5400], paddepoel:[53.2345,6.5370],
 haren:[53.1745,6.6050], ommeland:[53.2194,6.5665]
};
const kinds={}; H.forEach(p=>kinds[p.soort]=(kinds[p.soort]||0)+1); console.log(kinds);
for (const [k,[la,lo]] of Object.entries(areas)) { const [x,y]=wgsToWorld(la,lo); const c={}; for (const r of [500,1000,1500,2500,4000]) c[r]=H.filter(p=>Math.hypot(p.x-x,p.y-y)<=r).length; console.log(k, Math.round(x),Math.round(y), JSON.stringify(c)); }
const [x,y]=wgsToWorld(53.2194,6.5665); console.log(H.filter(p=>Math.hypot(p.x-x,p.y-y)<=1500).map(p=>p.naam+'/'+p.soort).join('; ').slice(0,1500));
