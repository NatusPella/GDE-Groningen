// Tekent de plaatjes van de winkels met de echte modellen van het spel: een auto in losse tuninglagen, voertuigen, eten, spullen en wapens.
// Draaien: node docs/ui-prototype-21-12/maak_winkel.mjs   (three.js komt van dezelfde CDN als in het spel)
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { launchChrome, tmpProfile } from '../../scripts/qa/chrome_page_harness.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..', '..');
const port = 8900 + Math.floor(Math.random() * 90);
const server = spawn(process.execPath, [path.join(root, 'scripts/qa/serve_static.mjs'), root, String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 500));
const KLEUREN = ['rood', 'groen', 'zwart', 'wit', 'geel', 'oranje', 'blauw', 'paars', 'roze', 'turkoois'];
const LAGEN = { tint: ['1', '2', '3'], stripe: ['racing', 'flank', 'hood', 'checker'], rimStyle: ['spoke', 'mesh', 'disc', 'star', 'dish'], tire: ['whitewall', 'offroad'], lamps: ['halo', 'slit', 'wide', 'angry'], exhaust: ['twin', 'big', 'side'], roof: ['rack', 'box', 'bike', 'surf'] };
const PER_KLEUR = { spoiler: ['lip', 'wing', 'gt', 'duck'], kit: ['sport', 'wide', 'rally'] };
const VOERTUIG = ['mug', 'koopman', 'wervelwind', 'landjonker', 'klusbus', 'trekker', 'omafiets', 'stadsfiets', 'fatbike', 'bakfiets', 'brommer', 'stormvogel'];
const BOOT = ['sloep', 'kano', 'waterfiets', 'rubberboot'];
const PRODUCT = ['eierbal', 'kroket', 'frikandel', 'patat', 'kapsalon', 'hotdog', 'krentenbol', 'koffie', 'energie', 'drop', 'koek', 'kauwgom', 'ehbo', 'krant', 'strip', 'kraskaart', 'lot', 'kast', 'bank', 'lamp', 'bed', 'tv', 'plant', 'bureau', 'turbo', 'schijf', 'chip', 'band', 'vest'];
const WAPEN = ['pistol', 'shotgun', 'jachtgeweer', 'waterpistool', 'carbidbus', 'vuurwerk', 'knuppel', 'hockeystick', 'bezem', 'fietspomp', 'klomp', 'polsstok'];
const BOER = ['m:trekker-klein', 'm:trekker-groot', 'm:maaidorser', 'm:laadmachine', 'w:ploeg', 'w:zaaimachine', 'w:mestverspreider', 'w:spuit', 'dier:koe', 'dier:schaap', 'dier:kip', 'gebouw:schuur', 'gebouw:silo', 'gebouw:kas', 'gewas:aardappelen', 'gewas:bieten', 'gewas:graan', 'gewas:gras', 'gewas:uien', 'gewas:fruit'];
const page = async (job, n) => {
  const c = await launchChrome({ debugPort: 9500 + Math.floor(Math.random() * 90) + n * 100, profileDir: tmpProfile('gde-winkel' + n), url: `http://127.0.0.1:${port}/docs/ui-prototype-21-12/index.html`, args: ['--window-size=900,700'] });
  try {
    for (let i = 0; i < 60 && !(await c.evalJs(`location.origin.startsWith('http')&&document.readyState!=='loading'`)); i++) await new Promise((r) => setTimeout(r, 200));
    return await c.evalJs(`(async()=>{
      const T=await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');const imp=(f)=>import(location.origin+'/game/js/'+f+'.js');
      const V=await imp('models3d_vehicles'),G=await imp('garagepics'),L=await imp('vehiclelook'),D=await imp('shopdata'),B=await imp('boattypes'),P=await imp('shopmodels3d'),W=await imp('models3d_people');
      const R=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});R.outputColorSpace=T.SRGBColorSpace;R.setClearColor(0,0);
      const S=new T.Scene();S.add(new T.HemisphereLight(0xfff8ea,0x8a7f66,2));const sun=new T.DirectionalLight(0xffffff,2.4);sun.position.set(4,6,5);S.add(sun);const rim=new T.DirectionalLight(0xffffff,1.2);rim.position.set(-4,3,-4);S.add(rim);
      const cam=new T.PerspectiveCamera(26,1,.05,200);
      const teken=(mesh,w,h,az,el,vast)=>{R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();S.add(mesh);mesh.updateMatrixWorld(true);const b=vast||new T.Box3().setFromObject(mesh),q=b.getBoundingSphere(new T.Sphere());
        const d=q.radius/Math.sin(cam.fov*Math.PI/360)/Math.min(1,cam.aspect)*(vast?.66:1.02);cam.position.set(q.center.x+Math.sin(az)*Math.cos(el)*d,q.center.y+Math.sin(el)*d,q.center.z+Math.cos(az)*Math.cos(el)*d);cam.lookAt(q.center);R.render(S,cam);S.remove(mesh);
        const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(R.domElement,0,0);return g.getImageData(0,0,w,h)};
      const uit=(n,o)=>{const W=n.width,H=n.height,q=n.data,r=o&&o.data,k=new Uint8Array(W*H);let x0=W,y0=H,x1=-1,y1=-1;for(let p=0;p<k.length;p++){const i=p*4;if(q[i+3]<6)continue;if(!r||Math.abs(q[i]-r[i])+Math.abs(q[i+1]-r[i+1])+Math.abs(q[i+2]-r[i+2])>14||Math.abs(q[i+3]-r[i+3])>24)k[p]=1}
        const im=new ImageData(W,H);for(let p=0;p<k.length;p++){if(!k[p])continue;const x=p%W,y=p/W|0,i=p*4;for(let j=0;j<4;j++)im.data[i+j]=q[i+j];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}if(x1<0)return null;const c=document.createElement('canvas');c.width=x1-x0+1;c.height=y1-y0+1;c.getContext('2d').putImageData(im,-x0,-y0);return[x0,y0,c.width,c.height,c.toDataURL('image/webp',.84)]};
      const auto=(kleur,look)=>V.buildVehicleMesh(G.previewVehicle({...D.VEHICLE_STOCK.mug,color:kleur,tune:{hanger:'dice',...look}}));
      ${job}})()`);
  } finally { await c.close(); }
};
const kleurhex = `const K=Object.fromEntries(L.BODY_COLORS.map(c=>[c.id,c]));`;
const auto = (view, az, n) => page(`${kleurhex}const vast=new T.Box3().setFromObject(auto('#2e5f9e',{}));vast.expandByVector(new T.Vector3(0,.12,0));const z={};const A=[640,400,${az},.24,vast];
  const basis={};for(const k of ${JSON.stringify(KLEUREN)}){basis[k]=teken(auto(K[k].color,{}),...A);z['lak.'+k]=uit(basis[k])}
  for(const [f,l] of Object.entries(${JSON.stringify(LAGEN)}))for(const o of l)z[f+'.'+o]=uit(teken(auto(K.blauw.color,{[f]:o,...(f==='stripe'?{color2:'#f3ead3'}:{})}),...A),basis.blauw);
  for(const [f,l] of Object.entries(${JSON.stringify(PER_KLEUR)}))for(const o of l)for(const k of ${JSON.stringify(KLEUREN)})z[f+'.'+o+'.'+k]=uit(teken(auto(K[k].color,{[f]:o}),...A),basis[k]);
  return z`, n);
const opties = `const O=(f,l)=>l.map(o=>{const q=L.optionOf(f,o);return{id:o,naam:q.label,prijs:q.price??0}});`;
try {
  const [voor, achter, rest] = await Promise.all([
    auto('voor', -Math.PI / 2 - 0.62 + Math.PI * 1, 0), auto('achter', -Math.PI / 2 + 0.62, 1),
    page(`${kleurhex}${opties}const z={plaat:{},opties:{},info:{}};
      const zet=(id,mesh,w,h,az,el)=>{try{if(mesh)z.plaat[id]=uit(teken(mesh,w,h,az,el)).slice(2)}catch(e){z.info['FOUT '+id]=String(e)}};
      for(const k of ${JSON.stringify(VOERTUIG)}){const s=D.VEHICLE_STOCK[k];if(!s)continue;z.info[k]={naam:s.label,prijs:s.price,top:s.model.playerTop||0,soort:s.type};zet(k,V.buildVehicleMesh(G.previewVehicle(s)),420,280,.95,.2)}
      for(const k of ${JSON.stringify(BOOT)})zet('boot_'+k,V.buildVehicleMesh(G.previewVehicle({kind:'boat',nameIdx:0,color:'#2e6b9e',model:{...B.BOAT_KINDS[k]}})),420,280,.95,.3);
      for(const k of ${JSON.stringify(PRODUCT)}){const id=P.productKey(k);if(id)zet(k,P.buildProductMesh(id),230,200,.5,.35)}
      for(const k of ${JSON.stringify(WAPEN)})zet('w_'+k,W.buildWeaponMesh(k),300,200,.35,.15);
      zet('snackwagen',V.buildVehicleMesh(G.previewVehicle({kind:'car',nameIdx:0,color:'#e8505b',tune:{display:'bord',awning:'zon',snackName:'tamtes'},model:{name:'foodtruck',len:5.4,wid:2.1,color:'#e8505b'}})),440,300,.75,.22);
      const FP=await imp('farmpics'),FM=await imp('farmmodels3d');for(const k of ${JSON.stringify(BOER)}){try{const s=FP.fpSpec(k);if(!s){z.info['FOUT '+k]='onbekend';continue}zet(k,s.kind==='farm'?FM.farmBody(s.farm):V.buildVehicleMesh(G.previewVehicle(s)),340,230,.8,.32)}catch(e){z.info['FOUT '+k]=String(e)}}
      z.kleuren=${JSON.stringify(KLEUREN)}.map(k=>({id:k,naam:K[k].label,hex:K[k].color}));for(const [f,l] of Object.entries(${JSON.stringify({ ...LAGEN, ...PER_KLEUR })}))z.opties[f]=O(f,l);return z`, 2),
  ]);
  const f = path.join(here, 'winkel.js');
  fs.writeFileSync(f, `// Gemaakt door maak_winkel.mjs uit de modellen van het spel. Niet met de hand wijzigen.\nwindow.GDE_WINKEL = ${JSON.stringify({ maat: [640, 400], auto: { voor, achter }, ...rest })};\n`);
  console.log('winkel.js', Math.round(fs.statSync(f).size / 1024), 'kB', Object.keys(rest.plaat).length, 'plaatjes', Object.keys(rest.info).filter((k) => k.startsWith('FOUT')).map((k) => k + rest.info[k]).join(' '), 'leeg:', Object.keys(voor).filter((k) => !voor[k]).join(' '));
} finally { server.kill(); }
